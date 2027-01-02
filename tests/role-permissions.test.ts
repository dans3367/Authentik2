import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { DEFAULT_ROLE_PERMISSIONS, getAssignableRoles, isRole, resolvePermissions, validOverrides } from '../shared/rolePermissions';

test('all roles use one complete permission set, with immutable Owner privileges', () => {
  const keys = Object.keys(DEFAULT_ROLE_PERMISSIONS.Owner).sort();
  for (const role of ['Employee', 'Manager', 'Administrator', 'Owner']) {
    const policy = resolvePermissions(role);
    assert.deepEqual(Object.keys(policy).sort(), keys);
    assert.equal(policy['loyalty.manage'], ['Owner', 'Administrator'].includes(role));
    assert.equal(policy['loyalty.checkout'], true);
    assert.equal(policy['billing.manage_subscription'], role === 'Owner');
    assert.equal(policy['billing.delete_account'], role === 'Owner');
    assert.equal(policy['appointments.manage_availability'], ['Owner', 'Administrator'].includes(role));
  }
  assert.equal(resolvePermissions('Owner', '{"users.edit":false}')['users.edit'], true);
  assert.equal(resolvePermissions('Manager', '{"users.view":false}')['users.view'], false);
  assert.equal(resolvePermissions('Employee', '{"forms.edit":true}')['forms.edit'], true);
});

test('role assignment requires strictly lower rank and rejects unknown roles', () => {
  assert.deepEqual(getAssignableRoles('Owner'), ['Employee', 'Manager', 'Administrator']);
  assert.deepEqual(getAssignableRoles('Administrator'), ['Employee', 'Manager']);
  assert.deepEqual(getAssignableRoles('Manager'), ['Employee']);
  assert.deepEqual(getAssignableRoles('Employee'), []);
  for (const value of ['', 'User', 'admin', 'owner', '__proto__', 'constructor']) {
    assert.equal(isRole(value), false);
    assert.deepEqual(getAssignableRoles(value), []);
    assert.throws(() => resolvePermissions(value));
  }
});

test('corrupt policy data, invented keys and owner-only grants cannot enable access', () => {
  for (const input of [[], null, 1, true, { 'shops.view': 'false' }, { 'users.create': 1 },
    { 'billing.delete_account': true }, { 'billing.manage_subscription': true },
    { 'users.invalid': true }, { constructor: false }]) {
    assert.equal(validOverrides(input), false);
    assert.throws(() => resolvePermissions('Administrator', JSON.stringify(input)));
  }
  assert.throws(() => resolvePermissions('Manager', '{'));
});

// Set TEST_ROLES_DATABASE_URL to a local Postgres with the app schema installed.
// Copy only table definitions. All connections can see only temporary tables.
const url = process.env.TEST_ROLES_DATABASE_URL;
test('Express role and tenant boundaries with signed Better Auth sessions', {
  skip: !url && 'set TEST_ROLES_DATABASE_URL for local temporary-table tests',
}, async t => {
  const local = new URL(url!);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(local.hostname));
  local.search = '?search_path=pg_temp';
  process.env.DATABASE_URL = local.href;
  process.env.BETTER_AUTH_SECRET = randomUUID() + randomUUID();
  process.env.BASE_URL = 'http://localhost:5002';
  process.env.NODE_ENV = 'test';
  process.env.INTERNAL_SERVICE_SECRET = randomUUID();
  for (const key of ['TRIGGER_SECRET_KEY', 'RESEND_API_KEY', 'CONVEX_URL', 'CONVEX_SITE_URL']) delete process.env[key];

  process.env.EMAIL_PROVIDER = 'resend';
  const { resend } = await import('../shared/mail/resend');
  t.mock.method(resend, 'send', async () => ({ data: { id: 'test' }, error: null }));
  const { pool } = await import('../server/db');
  t.after(() => pool.end());
  assert.equal((await pool`show search_path`)[0].search_path, 'pg_temp');
  for (const table of ['tenants', 'companies', 'better_auth_user', 'better_auth_session', 'role_permissions',
    'temp_2fa_sessions', 'refresh_tokens', 'bounced_emails', 'newsletters', 'convex_newsletter_stats', 'newsletter_reviewer_settings',
    'newsletter_send_confirmation', 'activity_logs', 'email_contacts', 'master_email_design', 'unsubscribe_tokens',
    'loyalty_programs', 'loyalty_members', 'loyalty_events', 'loyalty_stamp_requests', 'loyalty_push_subscriptions']) {
    await pool`create temporary table ${pool(table)} (like public.${pool(table)} including defaults including indexes)`;
  }
  const { storage } = await import('../server/storage');
  const { signSessionToken } = await import('../server/utils/sessionCookie');
  const { authenticateToken, requireTenant, requireRole, requireExactRole, requirePermission } =
    await import('../server/middleware/auth-middleware');
  let plan = true;
  t.mock.method(storage, 'getTenantPlan', async () => ({
    planName: 'Test', allowUsersManagement: plan, allowRolesManagement: plan,
  }));
  t.mock.method(storage, 'isLightTenant', async () => false);
  const app = express();
  app.use(express.json());
  app.use('/api', (await import('../server/routes/trackingRoutes')).trackingRoutes);
  app.use('/api/newsletters', (await import('../server/routes/newsletterRoutes')).newsletterRoutes);
  app.use('/api/users', (await import('../server/routes/userRoutes')).userRoutes);
  app.use('/api/roles', (await import('../server/routes/roleRoutes')).roleRoutes);
  app.use('/api/admin', (await import('../server/routes/adminRoutes')).adminRoutes);
  app.use('/api/company', (await import('../server/routes/companyRoutes')).companyRoutes);
  app.use('/api/suppression', (await import('../server/routes/suppressionManagementRoutes')).default);
  app.use('/api', (await import('../server/routes/email/contactRoutes')).contactRoutes);
  app.use('/api/templates', (await import('../server/routes/templateRoutes')).templateRoutes);
  app.use('/api/appointments', (await import('../server/routes/appointmentRoutes')).default);
  app.use('/api/loyalty', (await import('../server/routes/loyaltyRoutes')).loyaltyRoutes);
  app.use('/api/promotions', (await import('../server/routes/promotionRoutes')).promotionRoutes);
  app.use('/api', (await import('../server/routes/segmentListRoutes')).segmentListRoutes);
  app.get('/probe', authenticateToken, requireTenant, requirePermission('users.view'), (_, res) => res.sendStatus(204));
  app.get('/bad-role', authenticateToken, requireRole(['Manager', 'User']), (_, res) => res.sendStatus(204));
  app.get('/exact', authenticateToken, requireExactRole('Manager'), (_, res) => res.sendStatus(204));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  process.env.PORT = String(address.port);
  const base = 'http://127.0.0.1:' + address.port;

  const tenant = randomUUID(), other = randomUUID();
  for (const id of [tenant, other]) {
    await pool`insert into tenants (id, name, slug) values (${id}, 'Test', ${id})`;
  }
  async function member(role: string, tenantId: string = tenant) {
    const id = randomUUID(), token = randomUUID(), email = id + '@example.test';
    await pool`insert into better_auth_user
      (id, name, email, email_verified, tenant_id, role, created_at, updated_at, two_factor_secret, email_verification_token)
      values (${id}, 'Test', ${email}, true, ${tenantId}, ${role}, now(), now(), 'private', 'private')`;
    await pool`insert into better_auth_session (id, user_id, token, created_at, updated_at, expires_at)
      values (${randomUUID()}, ${id}, ${token}, now(), now(), now() + interval '7 days')`;
    return { id, email, cookie: 'better-auth.session_token=' + encodeURIComponent(signSessionToken(token)) };
  }
  const owner = await member('Owner'), admin = await member('Administrator');
  const manager = await member('Manager'), employee = await member('Employee');
  const peer = await member('Administrator'), outsider = await member('Employee', other);
  await pool`insert into companies (tenant_id, owner_id, name) values (${tenant}, ${owner.id}, 'Test')`;

  async function check(actor: { cookie: string }, method: string, path: string, status: number, data?: unknown) {
    const res = await fetch(base + path, {
      method, headers: { cookie: actor.cookie, 'content-type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(data),
    });
    const body = await res.text();
    assert.equal(res.status, status, method + ' ' + path + ' returned ' + res.status + ' ' + body.slice(0, 120));
    return body;
  }

  await t.test('session management follows Better Auth membership and role boundaries', async () => {
    const target = await member('Employee');
    const list = JSON.parse(await check(admin, 'GET', '/api/admin/sessions', 200)).sessions;
    assert.ok(list.every((row: any) => !('token' in row) && row.userId !== outsider.id));
    const find = (id: string) => list.find((row: any) => row.userId === id).id;
    await check(admin, 'DELETE', '/api/admin/sessions', 404, { sessionId: find(peer.id) });
    await check(admin, 'DELETE', '/api/admin/sessions', 404, { sessionId: find(owner.id) });
    await check(admin, 'DELETE', '/api/admin/sessions', 200, { sessionId: find(target.id) });
    await check(target, 'GET', '/probe', 401);
  });

  await t.test('invalid, inactive, placeholder and conflicting memberships are denied', async () => {
    await check({ cookie: '' }, 'GET', '/probe', 401);
    for (const actor of [await member('Owner'), await member('User'),
      await member('Owner', '00000000-0000-0000-0000-000000000000'),
      await member('Owner', '2f6f5ec2-a56f-47d0-887d-c6b9c1bb56ff'),
      await member('Manager', 'prefix-' + tenant), await member('Manager', randomUUID())]) {
      await check(actor, 'GET', '/probe', 403);
    }
    await check(owner, 'GET', '/probe', 204);
    await check(owner, 'GET', '/bad-role', 403);
    await check(employee, 'GET', '/bad-role', 403);
    await check(manager, 'GET', '/exact', 204);
    await check(owner, 'GET', '/exact', 403);
    await check(manager, 'GET', '/probe', 204);
    await pool`update tenants set is_active=false where id=${tenant}`;
    await check(manager, 'GET', '/probe', 403);
    await pool`update tenants set is_active=true where id=${tenant}`;
    await pool`update better_auth_user set is_active=false where id=${manager.id}`;
    await check(manager, 'GET', '/probe', 403);
    await pool`update better_auth_user set is_active=true where id=${manager.id}`;
  });

  await t.test('every management alias protects Owners, peers, self and other tenants', async () => {
    for (const router of ['admin', 'roles', 'company']) {
      const route = (id: string) => '/api/' + router + '/users/' + id + '/role';
      await check(admin, 'PATCH', route(employee.id), 403, { role: 'Owner' });
      await check(admin, 'PATCH', route(employee.id), 403, { role: 'Administrator' });
      await check(admin, 'PATCH', route(admin.id), 400, { role: 'Manager' });
      await check(admin, 'PATCH', route(owner.id), 403, { role: 'Employee' });
      await check(admin, 'PATCH', route(peer.id), 403, { role: 'Manager' });
      await check(owner, 'PATCH', route(outsider.id), 404, { role: 'Manager' });
      await check(manager, 'PATCH', route(employee.id), 403, { role: 'Manager' });
    }
    for (const prefix of ['/api/users/', '/api/admin/users/', '/api/company/users/']) {
      await check(admin, 'DELETE', prefix + peer.id, 403);
      await check(admin, 'DELETE', prefix + owner.id, 403);
    }
    const users = await check(manager, 'GET', '/api/users', 200);
    assert.ok(!users.includes('private') && !users.includes(outsider.id));
    await check(employee, 'GET', '/api/users', 403);
    const picker = JSON.parse(await check(employee, 'GET', '/api/users/assignable', 200));
    assert.ok(picker.users.every((row: object) => !('email' in row) && !('role' in row)));
    plan = false;
    await check(admin, 'PATCH', '/api/admin/users/' + employee.id + '/role', 403, { role: 'Manager' });
    plan = true;
  });

  const policy = (permissions: object, role = 'Administrator', expected = 200) =>
    check(owner, 'PUT', '/api/roles/permissions', expected, { role, permissions });
  await t.test('only managers of the loyalty program can publish, and checkout access can be revoked', async () => {
    const settings = { reward: 'Free tea', goal: 10, theme: 'forest', active: true, version: 0 };
    await check(employee, 'PUT', '/api/loyalty', 403, settings);
    const program = JSON.parse(await check(owner, 'PUT', '/api/loyalty', 200, settings));
    assert.equal(JSON.parse(await check(outsider, 'GET', '/api/loyalty', 200)).program, null);
    const code = '123456';
    await pool`insert into loyalty_members (program_id, email, checkout_code, checkout_expires, stamps)
      values (${program.id}, 'member@example.test', ${code}, now() + interval '1 minute', 9)`;
    const data = { action: 'lookup', version: 1, code };
    const card = JSON.parse(await check(employee, 'POST', '/api/loyalty/checkout', 200, data));
    await policy({ 'loyalty.checkout': false }, 'Employee');
    const stamp = { ...data, id: card.id, action: 'stamp' };
    await check(employee, 'POST', '/api/loyalty/checkout', 403, stamp);
    await check(employee, 'GET', '/api/loyalty/requests', 403);
    await policy({}, 'Employee');
    assert.deepEqual(JSON.parse(await check(employee, 'POST', '/api/loyalty/checkout', 200, stamp)),
      { stamps: 0, rewards: 1 });
    await check(employee, 'POST', '/api/loyalty/checkout', 409, stamp);

    const [{ id }] = await pool`insert into loyalty_stamp_requests (member_id) values (${card.id}) returning id`;
    const queue = '/api/loyalty/requests';
    const url = queue + '/' + id;
    const alerts = queue + '/pending';
    assert.deepEqual(JSON.parse(await check(employee, 'GET', alerts, 200)), { active: true, ids: [id] });
    assert.deepEqual(JSON.parse(await check(outsider, 'GET', alerts, 200)), { active: false, ids: [] });
    const birthday = { birthday: '1993-03-01' };
    await check(employee, 'POST', url + '/birthday', 403, birthday);
    await check(owner, 'POST', url + '/birthday', 200, birthday);
    assert.equal(JSON.parse(await check(employee, 'GET', queue, 200)).pending[0].birthday, birthday.birthday);
    await policy({ 'contacts.view': false }, 'Employee');
    assert.equal(JSON.parse(await check(employee, 'GET', queue, 200)).pending[0].birthday, null);
    await policy({ 'loyalty.checkout': false }, 'Employee');
    const review = { action: 'approve', version: 1 };
    await check(employee, 'GET', alerts, 403);
    await check(employee, 'PUT', '/api/loyalty/push', 403, {});
    await check(employee, 'POST', url + '/review', 403, review);
    await policy({}, 'Employee');
    await check(employee, 'POST', url + '/review', 200, review);
    await check(employee, 'POST', url + '/review', 409, review);
    const board = JSON.parse(await check(owner, 'GET', queue, 200));
    assert.equal(board.pending.length, 0);
    assert.deepEqual(JSON.parse(await check(owner, 'GET', alerts, 200)), { active: true, ids: [] });
    assert.equal(board.recent[0].status, 'approved');
    assert.equal(board.recent[0].stamps, 1);
  });

  await t.test('push follows the request tenant, staff session and current checkout permission', async t => {
    const { generateVAPIDKeys } = await import('web-push');
    const { notifyStampRequest, pushTransport } = await import('../server/services/loyaltyPush');
    const vapid = generateVAPIDKeys();
    process.env.VAPID_SUBJECT = 'mailto:owner@example.test';
    process.env.VAPID_PRIVATE_KEY = vapid.privateKey;
    process.env.VAPID_PUBLIC_KEY = vapid.publicKey;
    const send = t.mock.method(pushTransport, 'send', async () => ({ statusCode: 201 }));
    const deviceOwner = await member('Employee');
    const endpoint = 'https://fcm.googleapis.com/fcm/send/test-subscription';
    const keys = { p256dh: generateVAPIDKeys().publicKey, auth: Buffer.alloc(16, 1).toString('base64url') };
    const path = '/api/loyalty/push';
    await check(deviceOwner, 'PUT', path, 200, { endpoint, keys });
    await check(deviceOwner, 'PUT', path, 200, { endpoint, keys });
    await check(outsider, 'PUT', path, 200, { endpoint: endpoint + '-other', keys });
    const status = JSON.parse(await check(outsider, 'POST', path + '/status', 200, { endpoint }));
    assert.deepEqual(status, { enabled: false, publicKey: vapid.publicKey });
    await check(outsider, 'DELETE', path, 200, { endpoint });
    const [{ id }] = await pool`insert into loyalty_stamp_requests (member_id)
      select id from loyalty_members where email = 'member@example.test' returning id`;
    await notifyStampRequest(id);
    assert.equal(send.mock.callCount(), 1);
    assert.equal(send.mock.calls[0].arguments[0].endpoint, endpoint);
    await policy({ 'loyalty.checkout': false }, 'Employee');
    await notifyStampRequest(id);
    await policy({}, 'Employee');
    assert.equal(send.mock.callCount(), 1);
    await pool`delete from better_auth_session where user_id = ${deviceOwner.id}`;
    await notifyStampRequest(id);
    assert.equal(send.mock.callCount(), 1);
  });

  await t.test('dashboard lists active newsletter summaries across pages for the current tenant only', async () => {
    await pool`insert into newsletters (tenant_id, user_id, title, subject, content)
      select ${tenant}, ${employee.id}, 'Draft', 'Subject', 'Body' from generate_series(1, 101)`;
    await pool`insert into newsletters (tenant_id, user_id, title, subject, content, archived_at, deleted_at, email_type)
      values (${tenant}, ${employee.id}, 'Archived', 'Subject', 'Body', now(), null, 'newsletter'),
             (${tenant}, ${employee.id}, 'Deleted', 'Subject', 'Body', null, now(), 'newsletter'),
             (${tenant}, ${employee.id}, 'Promotion', 'Subject', 'Body', null, null, 'promotion'),
             (${other}, ${outsider.id}, 'Other', 'Subject', 'Body', null, null, 'newsletter')`;
    const first = JSON.parse(await check(employee, 'GET', '/api/newsletters?view=dashboard', 200));
    const next = JSON.parse(await check(employee, 'GET', '/api/newsletters?view=dashboard&offset=100', 200));
    assert.equal(first.hasMore, true);
    assert.equal(next.hasMore, false);
    const newsletters = [...first.newsletters, ...next.newsletters];
    assert.equal(new Set(newsletters.map(row => row.id)).size, 101);
    for (const row of newsletters) {
      assert.equal(row.title, 'Draft');
      assert.ok(row.id && !('content' in row) && !('puckData' in row) && !('selectedContactIds' in row));
    }
  });

  await t.test('Employee newsletters require an independent review before immediate or scheduled delivery', async t => {
    const { sendReviewNotificationTask } = await import('../src/trigger/newsletterReviewNotification');
    const { sendNewsletterTask, scheduleNewsletterTask } = await import('../src/trigger/newsletter');
    const { generateInternalSignature } = await import('../server/middleware/internal-service-auth');
    const notifications: any[] = [], deliveries: any[] = [], schedules: any[] = [];
    let queueAvailable = true;
    t.mock.method(sendReviewNotificationTask, 'trigger', async (payload: any) => {
      if (!queueAvailable) throw new Error('Queue unavailable');
      notifications.push(payload);
      return { id: randomUUID() };
    });
    t.mock.method(sendNewsletterTask, 'trigger', async (payload: any) => {
      deliveries.push(payload);
      return { id: randomUUID() };
    });
    t.mock.method(scheduleNewsletterTask, 'trigger', async (payload: any) => {
      const id = randomUUID();
      schedules.push({ ...payload, id });
      return { id };
    });
    const contact = randomUUID();
    await pool`insert into email_contacts (id,tenant_id,email) values (${contact},${tenant},'recipient@example.test')`;
    const path = '/api/newsletters';
    const draft = { title: 'Team news', subject: 'Weekly updates', content: '<p>Welcome to our weekly newsletter.</p>' };
    const settings = { enabled: true, reviewerId: manager.id };
    const later = { scheduledAt: new Date(Date.now() + 3600000).toISOString() };
    const configure = (enabled: boolean) => check(owner, 'PUT', path + '/reviewer-settings', 200, { ...settings, enabled });
    async function ready() {
      const row = JSON.parse(await check(employee, 'POST', path, 201, draft));
      assert.equal(row.userId, employee.id);
      const url = path + '/' + row.id;
      await check(employee, 'PUT', url, 200, { status: 'ready_to_send', recipientType: 'selected', selectedContactIds: [contact] });
      return url;
    }
    const submit = (url: string, status = 200) => check(employee, 'POST', url + '/submit-for-review', status, {});
    const decision = () => ({ approvalCode: notifications.at(-1).approvalCode });
    await check(employee, 'PUT', path + '/reviewer-settings', 403, settings);
    await check(owner, 'PUT', path + '/reviewer-settings', 400, { ...settings, reviewerId: employee.id });
    await configure(true);
    assert.deepEqual(JSON.parse(await check(employee, 'GET', path + '/review-status', 200)), { enabled: true, isReviewer: false });
    await check(employee, 'GET', path + '/reviewer-settings', 403);
    await check(employee, 'POST', path + '/send-preview', 403, { to: 'outside@example.test', subject: draft.subject, html: draft.content });
    const url = await ready();
    await check(employee, 'POST', url + '/send', 400, {});
    await check(employee, 'POST', url + '/schedule', 400, later);
    queueAvailable = false;
    await submit(url, 503);
    queueAvailable = true;
    assert.equal(JSON.parse(await check(employee, 'GET', url, 200)).newsletter.status, 'ready_to_send');
    assert.doesNotMatch(await submit(url), /reviewerApprovalCode/);
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].reviewerEmail, manager.email);
    assert.match(notifications[0].approvalCode, /^\d{6}$/);
    assert.doesNotMatch(await check(manager, 'GET', url, 200), /reviewerApprovalCode/);
    await submit(url, 400);
    await check(employee, 'POST', url + '/approve', 403, decision());
    await check(admin, 'POST', url + '/approve-and-send', 403, decision());
    await check(employee, 'PUT', url, 403, { content: 'Edited' });
    await check(employee, 'POST', url + '/send', 400, {});
    await check(employee, 'POST', url + '/schedule', 400, later);
    await check(manager, 'POST', url + '/approve', 400, { approvalCode: '000000' });
    await check(manager, 'POST', url + '/reject', 200, { notes: 'Please revise' });
    await check(employee, 'POST', url + '/send', 400, {});
    await check(employee, 'PUT', url, 200, { status: 'ready_to_send', subject: 'Revised' });
    await submit(url);
    await check(employee, 'POST', url + '/recall-review', 200, {});
    await check(manager, 'POST', url + '/approve', 400, decision());
    await check(employee, 'PUT', url, 200, { status: 'ready_to_send' });
    await submit(url);
    await check(manager, 'POST', url + '/approve', 200, decision());
    await check(employee, 'PUT', url, 403, { recipientType: 'all' });
    assert.equal(deliveries.length + schedules.length, 0);
    await check(employee, 'POST', url + '/send', 200, {});
    await check(employee, 'POST', url + '/send', 409, {});
    assert.equal(deliveries.length, 1);
    assert.equal(deliveries[0].subject, 'Revised');
    assert.equal(deliveries[0].userId, employee.id);
    assert.deepEqual(deliveries[0].recipients.map((r: any) => r.id), [contact]);

    const second = await ready();
    await submit(second);
    const result = JSON.parse(await check(manager, 'POST', second + '/approve-and-send', 200, decision()));
    assert.equal(result.sendTriggered, true);
    assert.equal(deliveries.length, 2);
    // A two-person team can assign the Owner to review Employee drafts.
    await check(owner, 'PUT', path + '/reviewer-settings', 200, { enabled: true, reviewerId: owner.id });
    const own = JSON.parse(await check(owner, 'POST', path, 201, draft));
    await check(owner, 'PUT', path + '/' + own.id, 200, { status: 'ready_to_send' });
    await submit(path + '/' + own.id, 400);
    const confirmation = await ready();
    await submit(confirmation);
    assert.equal(notifications.at(-1).reviewerEmail, owner.email);
    await check(owner, 'PUT', path + '/send-confirmation-settings', 200, { enabled: true });
    const held = JSON.parse(await check(owner, 'POST', confirmation + '/approve-and-send', 200, decision()));
    assert.equal(held.sendTriggered, false);
    assert.equal(held.requiresSendConfirmation, true);
    assert.equal(deliveries.length, 2);
    await check(owner, 'PUT', path + '/send-confirmation-settings', 200, { enabled: false });
    await configure(true);
    const reassigned = await ready();
    await submit(reassigned);
    await check(owner, 'PUT', path + '/reviewer-settings', 200, { enabled: true, reviewerId: admin.id });
    await check(manager, 'POST', reassigned + '/approve', 403, decision());
    await check(employee, 'POST', reassigned + '/recall-review', 200, {});
    await configure(true);
    await policy({ 'newsletters.send': false }, 'Manager');
    await submit(await ready(), 409);
    await check(owner, 'POST', '/api/roles/permissions/reset', 200, { role: 'Manager' });
    const scheduled = await ready();
    await submit(scheduled);
    await check(manager, 'POST', scheduled + '/approve', 200, decision());
    await check(employee, 'POST', scheduled + '/schedule', 200, later);
    async function claim(job: any, expected: number) {
      await pool`update newsletters set scheduled_at = now() - interval '1 second' where id = ${job.newsletterId}`;
      const body = { action: 'claim-schedule', newsletterId: job.newsletterId, tenantId: tenant, userId: employee.id, runId: job.id };
      const timestamp = Date.now();
      const res = await fetch(base + path + '/internal/' + job.newsletterId + '/claim-schedule', {
        method: 'POST', headers: {
          'content-type': 'application/json', 'x-internal-service': 'trigger.dev',
          'x-internal-timestamp': String(timestamp), 'x-internal-signature': generateInternalSignature(body, timestamp),
        }, body: JSON.stringify(body),
      });
      assert.equal(res.status, expected);
    }
    await claim(schedules[0], 200);
    await claim(schedules[0], 409);
    await configure(false);
    await check(employee, 'POST', await ready() + '/send', 200, {});
    await check(employee, 'POST', await ready() + '/schedule', 200, later);
    await configure(true);
    await claim(schedules[1], 403);
    await configure(false);
    const revoked = await ready();
    await check(employee, 'POST', revoked + '/schedule', 200, later);
    await policy({ 'newsletters.send': false }, 'Employee');
    await claim(schedules[2], 403);
    await check(employee, 'POST', revoked + '/send', 403, {});
    await check(owner, 'POST', '/api/roles/permissions/reset', 200, { role: 'Employee' });
  });

  await t.test('tracking enforces permissions and derives tenancy solely from the signed session', async t => {
    const url = '/api/newsletters/tracking';
    const query = { operation: 'getTenantRecentEvents' };
    const key = randomUUID();
    const oldSite = process.env.CONVEX_SITE_URL;
    const oldKey = process.env.CONVEX_TRACKING_SECRET;
    t.after(() => {
      if (oldSite) process.env.CONVEX_SITE_URL = oldSite;
      else delete process.env.CONVEX_SITE_URL;
      if (oldKey) process.env.CONVEX_TRACKING_SECRET = oldKey;
      else delete process.env.CONVEX_TRACKING_SECRET;
    });
    process.env.CONVEX_SITE_URL = 'https://tracking.invalid';
    process.env.CONVEX_TRACKING_SECRET = key;
    const original = globalThis.fetch;
    const calls: unknown[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL, init: RequestInit) => {
      if (String(input).startsWith(base + '/')) return original(input, init);
      assert.equal(String(input), 'https://tracking.invalid/tracking');
      assert.equal(new Headers(init.headers).get('authorization'), 'Bearer ' + key);
      calls.push(JSON.parse(String(init.body)));
      return Response.json([]);
    });
    await check({ cookie: '' }, 'POST', url, 401, query);
    await check(employee, 'POST', url, 400, { ...query, tenantId: other });
    await check(owner, 'POST', url, 400, { operation: 'exportAllSends' });
    await check(employee, 'POST', url, 403, { ...query, sendType: 'individual' });
    await check(employee, 'POST', url, 200, query);
    await check(employee, 'POST', url, 403, { operation: 'getTenantEventPage', sendType: 'individual' });
    await check(employee, 'POST', url, 200, { operation: 'getTenantEventPage', cursor: 'page-two' });
    await check(employee, 'POST', url, 400, { operation: 'getTenantCampaignStats', sendType: 'newsletter',
      campaignIds: Array(101).fill(randomUUID()) });
    await check(outsider, 'POST', url, 400, { operation: 'listByTenant' });
    await check(outsider, 'POST', url, 200, { ...query, sendType: 'newsletter' });
    await policy({ 'newsletters.view': false, 'contacts.view': false }, 'Employee');
    await check(employee, 'GET', '/api/newsletters?view=dashboard', 403);
    await check(employee, 'POST', url, 403, query);
    await check(employee, 'POST', '/api/email-contacts/engagement', 403, { recipientEmail: employee.email });
    assert.deepEqual(calls, [
      { name: 'emailTracking:getTenantRecentEvents', args: { tenantId: tenant, sendType: 'newsletter' } },
      { name: 'emailTracking:getTenantEventPage', args: { tenantId: tenant, cursor: 'page-two', sendType: 'newsletter' } },
      { name: 'emailTracking:getTenantRecentEvents', args: { tenantId: other, sendType: 'newsletter' } },
    ]);
    await check(owner, 'POST', '/api/roles/permissions/reset', 200, { role: 'Employee' });
  });

  await t.test('revocations, delegation and plan limits apply immediately to existing sessions', async () => {
    await policy({ 'users.edit': 'false' }, 'Manager', 400);
    await policy({ 'billing.delete_account': true }, 'Employee', 400);
    await policy({}, 'Owner', 400);
    await check(admin, 'PUT', '/api/roles/permissions', 403, { role: 'Manager', permissions: {} });
    await policy({ 'users.manage_roles': false, 'users.toggle_status': false });
    const data = { firstName: 'Test', lastName: 'Member', email: employee.email, role: 'Employee' };
    for (const path of ['/api/users/', '/api/admin/users/']) {
      await check(admin, 'PUT', path + employee.id, 403, { ...data, role: 'Manager' });
      await check(admin, 'PUT', path + employee.id, 403, { ...data, isActive: false });
      await check(admin, 'PATCH', path + employee.id + '/status', 403, { isActive: false });
    }
    for (const router of ['admin', 'company', 'roles']) {
      await check(admin, 'PATCH', '/api/' + router + '/users/' + employee.id + '/role', 403, { role: 'Manager' });
    }
    await policy({ 'forms.view': false });
    await check(admin, 'PATCH', '/api/roles/users/' + employee.id + '/role', 403, { role: 'Manager' });
    await check(owner, 'POST', '/api/roles/permissions/reset', 200, { role: 'Administrator' });
    await check(admin, 'PATCH', '/api/company/users/' + employee.id + '/role', 200, { role: 'Manager' });
    await check(employee, 'GET', '/probe', 204);
    await check(admin, 'PATCH', '/api/admin/users/' + employee.id + '/role', 200, { role: 'Employee' });
    await check(employee, 'GET', '/probe', 403);
    await policy({ 'users.view': true }, 'Employee');
    await check(employee, 'GET', '/probe', 204);
    await check(outsider, 'GET', '/probe', 403);
    await check(owner, 'POST', '/api/roles/permissions/reset-all', 200, {});
    await check(employee, 'GET', '/probe', 403);
  });

  await t.test('malformed stored policy fails closed without restoring default grants', async () => {
    await pool`insert into role_permissions (tenant_id, role, permissions, updated_by)
      values (${tenant}, 'Manager', '{"users.view":"true"}', ${owner.id})`;
    await check(manager, 'GET', '/probe', 503);
    await check(owner, 'POST', '/api/roles/permissions/reset', 200, { role: 'Manager' });
    await check(manager, 'GET', '/probe', 204);
  });

  await t.test('resource routes enforce the matrix before executing handlers', async () => {
    for (const [method, path] of [['PATCH', '/api/appointments/id'], ['POST', '/api/appointments/id/send-reschedule-email'],
      ['POST', '/api/templates'], ['POST', '/api/email-contacts/bulk-import'],
      ['POST', '/api/email-contacts/id/schedule'], ['DELETE', '/api/segment-lists/id'], ['POST', '/api/promotions'],
      ['GET', '/api/admin/sessions'], ['PUT', '/api/appointments/auto-reminder-settings']]) {
      await check(employee, method, path, 403, {});
    }
    await check(manager, 'DELETE', '/api/templates/id', 403);
    await policy({ 'templates.create': false }, 'Manager');
    await check(manager, 'POST', '/api/templates', 403, {});
  });

  await t.test('suppression clearance never crosses tenants', async () => {
    for (const id of [tenant, other]) {
      await pool`insert into bounced_emails (email,source_tenant_id,first_bounced_at,last_bounced_at)
        values (${id + '@example.test'},${id},now(),now())`;
    }
    await check(owner, 'DELETE', '/api/suppression/remove/' + other + '@example.test', 404, {});
    await check(admin, 'POST', '/api/suppression/clear-all', 403, {});
    await check(owner, 'POST', '/api/suppression/clear-all', 200, { confirmationCode: 'CLEAR_ALL_SUPPRESSIONS' });
    const records = await pool`select source_tenant_id from bounced_emails where is_active`;
    assert.deepEqual(records.map(r => r.source_tenant_id), [other]);
  });

  await t.test('full edits revoke sessions on deactivation and preserve omitted status', async () => {
    const data = { firstName: 'Test', lastName: 'Member', email: employee.email, role: 'Employee' };
    await check(admin, 'PUT', '/api/users/' + employee.id, 200, { ...data, isActive: false });
    await check(employee, 'GET', '/probe', 401);
    await check(admin, 'PUT', '/api/admin/users/' + employee.id, 200, data);
    const [row] = await pool`select is_active from better_auth_user where id=${employee.id}`;
    assert.equal(row.is_active, false);
  });
});
