import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import http from '../convex/http';
import * as tracking from '../convex/emailTracking';
import * as newsletters from '../convex/newsletterTracking';
import * as items from '../convex/newsletterListItems';
import * as exportsModule from '../convex/convexExport';
import * as webhooks from '../convex/webhookHandlers';

test('only HTTP handlers are public in tracking, webhook and export modules', () => {
  for (const module of [tracking, newsletters, items, exportsModule, webhooks]) {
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
  const call = (token: string, name = 'newsletterListItems:listByTenant') =>
    Reflect.get(route, '_handler')(ctx, new Request('https://tracking.invalid/tracking', {
      method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify({ name, args: {} }),
    }));
  delete process.env.CONVEX_TRACKING_SECRET;
  assert.equal((await call('undefined')).status, 401);
  process.env.CONVEX_TRACKING_SECRET = key;
  assert.equal((await call('bad')).status, 401);
  assert.equal((await call(key, 'convexExport:exportAllSends')).status, 404);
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
