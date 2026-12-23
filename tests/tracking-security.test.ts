import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import http from '../convex/http';
import * as archive from '../convex/archive';
import * as tracking from '../convex/emailTracking';
import * as newsletters from '../convex/newsletterTracking';
import * as exportsModule from '../convex/convexExport';
import * as webhooks from '../convex/webhookHandlers';

test('only HTTP handlers are public in tracking, webhook and export modules', () => {
  for (const module of [tracking, newsletters, exportsModule, webhooks, archive]) {
    for (const [name, fn] of Object.entries(module)) {
      assert.ok(fn.isInternal || fn.isHttp, name);
    }
  }
  assert.equal(http.lookup('/webhooks/ses', 'POST'), null);
});

test('the tracking gateway requires a server credential and excludes bulk exports', async t => {
  const saved = process.env.CONVEX_TRACKING_SECRET;
  t.after(() => {
    if (saved) process.env.CONVEX_TRACKING_SECRET = saved;
    else delete process.env.CONVEX_TRACKING_SECRET;
  });
  const key = randomUUID();
  // Convex exposes the underlying handlers at runtime for local testing.
  const route = http.lookup('/tracking', 'POST')![0];
  const ctx = { runQuery: async () => ['ok'] };
  const call = (token: string, name = 'emailTracking:getTenantRecentEvents') =>
    Reflect.get(route, '_handler')(ctx, new Request('https://tracking.invalid/tracking', {
      method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify({ name, args: {} }),
    }));
  delete process.env.CONVEX_TRACKING_SECRET;
  assert.equal((await call('undefined')).status, 401);
  process.env.CONVEX_TRACKING_SECRET = key;
  assert.equal((await call('bad')).status, 401);
  assert.equal((await call(key, 'convexExport:exportAllSends')).status, 404);
  assert.equal((await call(key, 'archive:readBatch')).status, 404);
  assert.equal((await call(key, 'emailTracking:replayWebhook')).status, 404);
  assert.equal((await call(key, 'newsletterListItems:upsertItem')).status, 404);
  assert.deepEqual(await (await call(key)).json(), ['ok']);
});

test('trajectory returns no data for a different tenant or an individual email', async () => {
  for (const send of [{ tenantId: 'other', sendType: 'newsletter' }, { tenantId: 'mine', sendType: 'individual' }]) {
    const ctx = { db: { get: async () => send } };
    assert.equal(await Reflect.get(tracking.getEmailTrajectory, '_handler')(ctx, { trackedSendId: 'test', tenantId: 'mine' }), null);
  }
});

test('delivery reconciliation only returns matching individual provider outcomes within the tenant', async () => {
  const event = {
    _id: 'delivery', tenantId: 'mine', providerMessageId: 'message', sendType: 'individual',
    campaignId: 'individual:send', eventType: 'delivered', occurredAt: 123,
  };
  const rows = [
    { ...event, _id: 'wrong-tenant', tenantId: 'other' },
    { ...event, _id: 'wrong-provider', providerMessageId: 'other' },
    { ...event, _id: 'newsletter', sendType: 'newsletter' },
    { ...event, _id: 'open', eventType: 'opened' },
    event,
  ];
  const ctx = { db: { query(table: string) {
    assert.equal(table, 'trackedEmailEvents');
    return {
      withIndex(index: string, match: Function) {
        assert.equal(index, 'by_provider_event');
        const matching = rows.filter(row => match({ eq: (key: keyof typeof event, value: string) => row[key] === value }));
        return { filter(predicate: Function) {
          return { first: async () => matching.find(row => predicate({
            field: (key: keyof typeof event) => row[key],
            eq: (a: string, b: string) => a === b,
            and: (...values: boolean[]) => values.every(Boolean),
            or: (...values: boolean[]) => values.some(Boolean),
          })) };
        } };
      },
    };
  } } };
  const query = Reflect.get(tracking.getIndividualDeliveries, '_handler');
  const result = await query(ctx, { tenantId: 'mine', providerMessageIds: ['message', 'absent'] });
  assert.deepEqual(result.map((row: typeof event) => row._id), ['delivery']);
  await assert.rejects(query(ctx, { tenantId: 'mine', providerMessageIds: Array(101).fill('message') }), /Too many/);
});

test('a delayed send delta cannot change finalized counts or erase later engagement', async () => {
  const row = { _id: 'stats', campaignId: 'campaign', status: 'sending', sent: 0, failed: 0, queued: 2, opened: 0 };
  const ctx = { db: {
    query: () => ({ withIndex: () => ({ first: async () => ({ ...row }), unique: async () => ({ ...row }) }) }),
    patch: async (_: string, values: object) => Object.assign(row, values),
  } };
  const complete = () => Reflect.get(tracking.completeEmailCampaign, '_handler')(ctx, {
    campaignId: row.campaignId, sentCount: 1, failedCount: 1,
  });
  await complete();
  await Reflect.get(tracking.applyStatsDelta, '_handler')(ctx, {
    campaignId: row.campaignId, deltas: { sent: 1, failed: 1, queued: -2, opened: 1 },
  });
  assert.deepEqual([row.sent, row.failed, row.queued, row.opened], [1, 1, 0, 1]);
  await complete();
  assert.deepEqual([row.sent, row.failed, row.queued, row.opened], [1, 1, 0, 1]);
});

test('an early webhook never resolves to another tenant by address', async () => {
  const writes: unknown[] = [];
  const ctx = {
    runQuery: async (_: unknown, args: any) => args.providerMessageId ? null : {
      tenantId: 'other', campaignId: 'old', sendType: 'newsletter',
    },
    runMutation: async (_: unknown, args: any) => { writes.push(args); },
  };
  await Reflect.get(webhooks.handleResendWebhook, '_handler')(ctx, {
    payload: { type: 'email.delivered', data: { email_id: 'new', to: ['same@example.org'] } },
  });
  assert.equal(writes.length, 1);
  assert.equal((writes[0] as any).tenantId, undefined);
  assert.equal((writes[0] as any).providerMessageId, 'new');
});

test('provider ID alone cannot select a different recipient or a conflicting campaign', async () => {
  const row = { tenantId: 'tenant', campaignId: 'campaign', recipientEmail: 'same@example.org' };
  const rejected: any[] = [];
  const ctx = {
    db: {
      query: (table: string) => {
        assert.equal(table, 'trackedEmailSends');
        return { withIndex: (index: string) => {
          assert.equal(index, 'by_provider_message');
          return { take: async () => [row] };
        } };
      },
      insert: async (table: string, values: any) => {
        assert.equal(table, 'unmatchedWebhooks');
        rejected.push(values);
      },
    },
  };
  for (const [email, tags] of [
    ['wrong@example.org', {}],
    [row.recipientEmail, { tenantId: 'other' }],
    [row.recipientEmail, [{ name: 'newsletterId', value: 'other' }]],
  ]) {
    await Reflect.get(tracking.ingestWebhook, '_handler')(ctx, {
      providerMessageId: 'provider', recipientEmail: email, eventType: 'opened',
      metadata: { tags }, occurredAt: 0, attempt: 6,
    });
  }
  assert.equal(rejected.length, 3);
});

test('batch retries send the same tracking payload and split at 25 recipients', async t => {
  const { trackEmailBatch } = await import('../server/utils/convexEmailTracker');
  const original = process.env;
  process.env = { ...original, CONVEX_SITE_URL: 'https://tracking.invalid', CONVEX_TRACKING_SECRET: randomUUID() };
  t.after(() => { process.env = original; });
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(String(url), 'https://tracking.invalid/tracking');
    requests.push(String(init.body));
    return Response.json(null, { status: requests.length === 1 ? 503 : 200 });
  });
  await trackEmailBatch({
    tenantId: 'tenant', campaignId: 'campaign', sendType: 'newsletter',
    recipients: Array.from({ length: 51 }, (_, i) => ({ recipientEmail: i + '@example.org', status: 'sent' })),
  });
  assert.equal(requests[0], requests[1]);
  assert.deepEqual(requests.map(body => JSON.parse(body).args.recipients.length), [25, 25, 25, 1]);
  assert.ok(requests.every(body => JSON.parse(body).name === 'emailTracking:trackEmailBatch'));
});
