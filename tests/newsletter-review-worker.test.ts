import assert from 'node:assert/strict';
import test from 'node:test';
import { resourceCatalog } from '@trigger.dev/core/v3';
import { metadata, wait } from '@trigger.dev/sdk/v3';

test('review mail includes the code and correct link, and a delayed job needs fresh authorization', async t => {
  const originalEnv = process.env;
  process.env = { ...originalEnv, API_URL: 'https://api.example.test', FRONTEND_URL: 'https://app.example.test',
    INTERNAL_SERVICE_SECRET: 'local-test', RESEND_API_KEY: 're_test', EMAIL_FROM: 'admin@zendwise.com' };
  t.after(() => { process.env = originalEnv; });
  type Run = (payload: unknown, params: { ctx: { run: { id: string } } }) => Promise<unknown>;
  const tasks = new Map<string, Run>();
  t.mock.method(resourceCatalog, 'registerTaskMetadata', ({ id, fns }: { id: string; fns: { run: Run } }) => {
    tasks.set(id, fns.run);
  });
  t.mock.method(metadata, 'set', () => {});
  t.mock.method(wait, 'until', async () => {});
  await import('../src/trigger/newsletterReviewNotification');
  const { sendNewsletterTask } = await import('../src/trigger/newsletter');
  const delivery = t.mock.method(sendNewsletterTask, 'triggerAndWait', async () => ({ ok: true, output: 'queued' }));
  const ctx = { ctx: { run: { id: 'test-job' } } };
  const messages: any[] = [];
  let allowed = false;
  let providerDown = false;
  t.mock.method(globalThis, 'fetch', async (url: URL | string, opts: RequestInit) => {
    const body = JSON.parse(String(opts.body));
    if (String(url) === 'https://api.resend.com/emails') {
      messages.push(body);
      return providerDown ? Response.json({ message: 'Temporary error' }, { status: 503 }) : Response.json({ id: 'ok' });
    }
    assert.equal(String(url), 'https://api.example.test/api/newsletters/internal/letter/claim-schedule');
    assert.deepEqual(body, { action: 'claim-schedule', newsletterId: 'letter', tenantId: 'team', userId: 'employee', runId: 'test-job' });
    assert.ok(new Headers(opts.headers).has('x-internal-signature'));
    return Response.json({ allowed }, { status: allowed ? 200 : 403 });
  });
  const letter = { tenantId: 'team', newsletterId: 'letter' };
  const request = { ...letter, newsletterTitle: 'Weekly news', newsletterSubject: 'Updates', submitterName: 'Sam',
    submitterEmail: 'sam@example.test', reviewerName: 'Jo', reviewerEmail: 'jo@example.test',
    submittedAt: new Date().toISOString(), approvalCode: '123456' };
  const notify = tasks.get('send-newsletter-review-notification')!;
  await notify(request, ctx);
  assert.equal(messages[0].to, request.reviewerEmail);
  for (const part of [messages[0].html, messages[0].text]) {
    assert.ok(part.includes(request.approvalCode));
    assert.ok(part.includes('https://app.example.test/newsletters/letter?reviewer=true'));
  }
  providerDown = true;
  await assert.rejects(notify(request, ctx), /Temporary error/);

  const job = { ...letter, jobId: 'job', userId: 'employee', groupUUID: 'group', subject: 'Updates', content: '<p>News</p>',
    recipients: [{ id: 'recipient', email: 'recipient@example.test' }], scheduledFor: new Date().toISOString() };
  const schedule = tasks.get('schedule-newsletter')!;
  await assert.rejects(schedule(job, ctx), /not authorized/);
  assert.equal(delivery.mock.callCount(), 0);
  allowed = true;
  assert.equal(await schedule(job, ctx), 'queued');
  assert.equal(delivery.mock.callCount(), 1);
});
