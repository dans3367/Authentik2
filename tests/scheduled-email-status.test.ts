import assert from 'node:assert/strict';
import test from 'node:test';
import { lifecycleHooks, resourceCatalog } from '@trigger.dev/core/v3';
import { wait } from '@trigger.dev/sdk/v3';
import { eq, sql } from 'drizzle-orm';
import { emailActivity, emailEvents, emailSends, triggerTasks } from '../shared/schema';
import { recordSendStatus } from '../server/services/emailSendStatus';
import { recordDelivery, syncEmailDeliveries } from '../server/services/emailDeliverySync';

test('scheduled sends retry the callback alone and skip an already finalized send', async t => {
  const env = process.env;
  process.env = { ...env, CUSTOMER_EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 're_test', INTERNAL_SERVICE_SECRET: 'test', API_URL: 'https://internal.invalid' };
  t.after(() => { process.env = env; });
  let run: Function;
  let recover: Function;
  let failure: Function;
  t.mock.method(lifecycleHooks, 'registerTaskFailureHook', (id: string, hook: any) => {
    if (id === 'schedule-contact-email') failure = hook.fn;
  });
  t.mock.method(resourceCatalog, 'registerTaskMetadata', ({ id, fns }: any) => {
    if (id === 'schedule-contact-email') run = fns.run;
    if (id === 'retry-scheduled-email-status') recover = fns.run;
  });
  t.mock.method(wait, 'until', async () => {});
  const { retryScheduledEmailStatus } = await import('../src/trigger/scheduleContactEmail');
  const recovery = t.mock.method(retryScheduledEmailStatus, 'trigger', async () => ({}));
  const payload = {
    tenantId: 'tenant', contactId: 'contact', emailTrackingId: 'tracking', subject: 'Hello', html: 'Test',
    to: 'contact@example.org', from: 'admin@zendwise.com', scheduledForUTC: new Date(0).toISOString(),
  };
  const invoke = () => run(payload, { ctx: { run: { id: 'run_test' } } });
  const statuses: string[] = [];
  let providerCalls = 0;
  let finalized = false;
  let reject = false;
  let allowed = true;
  let unavailable = true;
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    if (String(url).endsWith('/delivery-sender')) return Response.json({ address: 'admin@zendwise.com', scope: 'resend', fromName: 'Shop', replyTo: 'shop@example.org' });
    if (url.endsWith('/validate-scheduled-contact-email')) return Response.json({ allowed });
    if (url.endsWith('/update-email-send')) {
      const { status } = JSON.parse(String(options.body));
      statuses.push(status);
      if (finalized) return Response.json({ skipped: true, status: 'delivered' });
      if (status === 'sent' && unavailable) return new Response(null, { status: 503 });
      return Response.json({ status });
    }
    if (url.endsWith('/log-email-activity')) return Response.json({ success: true });
    assert.equal(url, 'https://api.resend.com/emails');
    providerCalls++;
    return reject ? Response.json({ message: 'rejected' }, { status: 422 }) : Response.json({ id: 'provider' });
  });
  const accepted = await invoke();
  assert.equal(accepted.success, true);
  assert.equal(accepted.backendSynced, false);
  assert.equal(providerCalls, 1);
  assert.deepEqual(statuses, ['pending', 'sent', 'sent', 'sent', 'sent', 'sent']);
  assert.equal(recovery.mock.callCount(), 1);
  const [body] = recovery.mock.calls[0].arguments;
  assert.equal(body.providerMessageId, 'provider');
  assert.equal('html' in body, false);
  unavailable = false;
  await recover(body);
  assert.equal(providerCalls, 1);
  assert.equal(statuses.at(-1), 'sent');
  finalized = true;
  assert.equal((await invoke()).skipped, true);
  assert.equal(providerCalls, 1);

  finalized = false;
  allowed = false;
  assert.equal((await invoke()).blocked, true);
  assert.equal(statuses.at(-1), 'suppressed');
  assert.equal(providerCalls, 1);
  allowed = true;
  reject = true;
  await assert.rejects(invoke(), /rejected/);
  assert.equal(statuses.at(-1), 'pending', 'a transient failure is not a terminal callback');
  await failure({ payload, error: new Error('permanent failure') });
  assert.equal(statuses.at(-1), 'failed');
  assert.equal(statuses.filter(s => s === 'failed').length, 1);
});

// Run with node -r dotenv/config --import tsx --test tests/scheduled-email-status.test.ts.
// Only temporary tables are visible to the code under test.
test('Postgres task and send transitions, tenant isolation and delivery replay', { skip: !process.env.DATABASE_URL }, async t => {
  const { db, pool } = await import('../server/db');
  t.after(() => pool.end());
  await db.transaction(async tx => {
    await tx.execute(sql`set local search_path = pg_temp`);
    await tx.execute(sql`create temporary table email_sends (like public.email_sends including defaults) on commit drop`);
    await tx.execute(sql`create temporary table email_activity (like public.email_activity including defaults) on commit drop`);
    await tx.execute(sql`create temporary table email_events (like public.email_events including defaults) on commit drop`);
    await tx.execute(sql`create temporary table trigger_tasks (like public.trigger_tasks including defaults) on commit drop`);
    for (const id of ['success', 'failed', 'suppressed', 'cancelled', 'other', 'yearly']) {
      await tx.insert(emailSends).values({
        id, tenantId: 'mine', contactId: 'same', recipientEmail: 'contact@example.org',
        senderEmail: 'admin@zendwise.com', subject: 'Hello', emailType: id === 'yearly' ? 'yearly_contact' : 'scheduled',
        provider: 'resend', status: 'pending',
      });
      await tx.insert(triggerTasks).values({
        id, tenantId: 'mine', relatedId: 'same', relatedType: 'scheduled_email', taskId: 'schedule-contact-email',
        payload: JSON.stringify({ emailTrackingId: id }), status: id === 'cancelled' ? 'cancelled' : 'triggered',
      });
    }
    await tx.insert(triggerTasks).values({
      id: 'wrong-tenant', tenantId: 'other', relatedId: 'same', relatedType: 'scheduled_email',
      taskId: 'schedule-contact-email', payload: JSON.stringify({ emailTrackingId: 'success' }), status: 'triggered',
    });
    const task = async (id: string) => (await tx.select().from(triggerTasks).where(eq(triggerTasks.id, id)))[0];
    await recordSendStatus(tx, 'success', { status: 'pending' });
    assert.equal((await task('success')).status, 'running');
    assert.ok((await task('success')).startedAt);
    const sent = {
      status: 'sent' as const, providerMessageId: 'provider',
      scheduledForUTC: new Date().toISOString(), occurredAt: new Date(Date.now() - 4000),
    };
    const accepted = await recordSendStatus(tx, 'success', sent);
    assert.equal((await task('success')).status, 'completed');
    assert.deepEqual((await task('success')).completedAt, accepted?.row.sentAt);
    assert.equal((await recordSendStatus(tx, 'success', sent))?.changed, false);
    const activities = await tx.select().from(emailActivity);
    assert.equal(activities.length, 1);
    assert.deepEqual(activities[0].occurredAt, sent.occurredAt);
    assert.deepEqual(accepted?.row.sentAt, sent.occurredAt);
    assert.equal((await task('wrong-tenant')).status, 'triggered');
    assert.equal((await task('other')).status, 'triggered');
    await recordSendStatus(tx, 'yearly', { ...sent, providerMessageId: 'yearly' });
    assert.equal((await task('yearly')).status, 'completed');
    for (const status of ['failed', 'suppressed'] as const) {
      await recordSendStatus(tx, status, { status, errorMessage: 'reason' });
      const row = await task(status);
      assert.equal(row.status, 'failed');
      assert.equal(row.errorMessage, 'reason');
      assert.equal(row.errorCode, status === 'suppressed' ? 'suppressed' : null);
      assert.ok(row.completedAt);
    }
    await recordSendStatus(tx, 'cancelled', { status: 'failed' });
    assert.equal((await task('cancelled')).status, 'cancelled');

    const event = {
      _id: 'event', campaignId: 'individual:success', providerMessageId: 'provider', tenantId: 'mine',
      eventType: 'delivered', sendType: 'individual', occurredAt: Date.now(),
    };
    for (const mismatch of [{ tenantId: 'other' }, { providerMessageId: 'wrong' }, { campaignId: 'individual:yearly' },
      { eventType: 'opened' }, { sendType: 'newsletter' }]) {
      await recordDelivery(tx, { ...event, ...mismatch });
    }
    assert.equal((await tx.select().from(emailEvents)).length, 0);
    await recordSendStatus(tx, 'other', sent); // same provider ID as a CC
    const client = { query: async () => [event, event] };
    await syncEmailDeliveries(tx as typeof db, client as any);
    await recordDelivery(tx, event);
    for (const status of ['pending', 'sent', 'failed', 'suppressed'] as const) {
      const replay = await recordSendStatus(tx, 'success', { ...sent, status });
      assert.equal(replay?.row.status, 'delivered');
      assert.deepEqual(replay.row.deliveredAt, new Date(event.occurredAt));
      assert.equal(replay.changed, false);
    }
    const events = await tx.select().from(emailEvents);
    assert.equal(events.length, 1);
    assert.equal(events[0].emailSendId, 'success');
    const [cc] = await tx.select().from(emailSends).where(eq(emailSends.id, 'other'));
    assert.equal(cc.status, 'sent');
    await recordDelivery(tx, {
      ...event, campaignId: 'individual:yearly', providerMessageId: 'yearly',
      eventType: 'suppressed', metadata: { message: 'provider suppression' },
    });
    const [suppressed] = await tx.select().from(emailSends).where(eq(emailSends.id, 'yearly'));
    assert.equal(suppressed.status, 'suppressed');
    assert.equal(suppressed.errorMessage, 'provider suppression');
    assert.equal(suppressed.deliveredAt, null);
  });
});
