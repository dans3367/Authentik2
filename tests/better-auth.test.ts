// TEST_AUTH_DATABASE_URL must be a local app database. Only copy schema
// definitions and run with node --import tsx --test tests/better-auth.test.ts.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { tasks } from '@trigger.dev/sdk/v3';
import cookieParser from 'cookie-parser';
import express from 'express';
import { authenticator } from 'otplib';

const dbUrl = process.env.TEST_AUTH_DATABASE_URL;

test('Better Auth and custom login share secure sessions, TOTP and credential revocation', {
  skip: !dbUrl, timeout: 30000,
}, async t => {
  const url = new URL(dbUrl!);
  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
  const schema = 'auth_test_' + randomUUID().replaceAll('-', '');
  url.search = '?search_path=' + schema;
  const origin = 'https://auth.example.test';
  Object.assign(process.env, {
    DATABASE_URL: url.href, BASE_URL: origin, BETTER_AUTH_SECRET: randomUUID(),
    NODE_ENV: 'test', REDIS_URL: '', TRIGGER_SECRET_KEY: '', COOKIES_SECURE: 'true',
  });
  let resetToken = '';
  let welcome = 0;
  t.mock.method(tasks, 'trigger', async (_task: string, payload: any) => {
    if (payload.type === 'password-reset') resetToken = payload.resetToken;
    if (payload.type === 'welcome') welcome++;
    return { id: randomUUID() };
  });
  const { pool } = await import('../server/db');
  t.after(async () => {
    await pool`drop schema if exists ${pool(schema)} cascade`;
    await pool.end();
  });
  await pool`create schema ${pool(schema)}`;
  assert.equal((await pool`select current_schema() as name`)[0].name, schema);
  for (const name of ['tenants', 'companies', 'better_auth_user', 'better_auth_account', 'better_auth_session',
    'better_auth_verification', 'trigger_tasks', 'temp_2fa_sessions', 'refresh_tokens', 'role_permissions']) {
    await pool`create table ${pool(name)} (like public.${pool(name)} including defaults including indexes)`;
  }
  // Keep the login router's periodic maintenance out of this isolated schema.
  const interval = globalThis.setInterval;
  const timeout = globalThis.setTimeout;
  const timers = [
    t.mock.method(globalThis, 'setInterval', (fn: () => void, ms: number) => interval(fn, ms).unref()),
    t.mock.method(globalThis, 'setTimeout', (fn: () => void, ms: number, ...args: unknown[]) =>
      ms === 30000 ? timeout(fn, ms, ...args).unref() : timeout(fn, ms, ...args)),
  ];
  const { mountBetterAuth } = await import('../server/routes/betterAuthRoutes');
  const { signSessionToken, SESSION_COOKIE_NAME } = await import('../server/utils/sessionCookie');
  const app = express();
  mountBetterAuth(app);
  app.use(express.json(), cookieParser());
  app.use('/api/auth', (await import('../server/routes/loginRoutes')).loginRoutes);
  app.use('/api/user', (await import('../server/routes/authRoutes')).authRoutes);
  app.use('/api/2fa', (await import('../server/routes/twoFactorRoutes')).twoFactorRoutes);
  app.use('/api/admin', (await import('../server/routes/adminRoutes')).adminRoutes);
  for (const timer of timers) timer.mock.restore();
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');

  function request(path: string, cookie = '', body?: unknown, method = body ? 'POST' : 'GET') {
    return fetch('http://127.0.0.1:' + address.port + '/api/' + path, {
      method, headers: { origin, cookie, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  function cookies(res: Response) {
    return res.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  }
  const session = async (cookie: string) => (await request('auth/get-session', cookie)).json();
  const password = randomUUID() + 'Aa1!';
  const email = 'test@example.test';
  const signup = await request('auth/sign-up/email', '', { email, password, name: 'Test Owner' });
  assert.equal(signup.status, 200);
  assert.equal(SESSION_COOKIE_NAME, '__Secure-better-auth.session_token');
  const initial = cookies(signup);
  const user = (await session(initial)).user;
  assert.equal(user.email, email);
  assert.equal(user.twoFactorEnabled, false);
  assert.equal(user.twoFactorSecret, undefined);
  assert.equal((await request('auth/sign-in/email', '', { email, password })).status, 404);
  const updatedEmail = 'new@example.test';
  assert.equal((await request('auth/change-email-unverified', initial, { password, newEmail: updatedEmail })).status, 200);
  const [link] = await pool`select email_verification_token as token from better_auth_user`;
  const confirm = () => request('auth/verify-email', '', { token: link.token });
  assert.deepEqual((await Promise.all([confirm(), confirm()])).map(r => r.status).sort(), [200, 400]);
  assert.equal(welcome, 1);
  const tenant = randomUUID();
  await pool`insert into tenants (id, name, slug) values (${tenant}, 'Test', ${tenant})`;
  await pool`update better_auth_user set tenant_id = ${tenant}`;
  const login = (pw: string, rememberMe = false) =>
    request('auth/check-2fa-requirement', '', { email: updatedEmail, password: pw, rememberMe });
  const browser = await login(password);
  assert.equal(browser.status, 200);
  const ephemeral = cookies(browser);
  assert.match(browser.headers.getSetCookie()[0], /HttpOnly; Secure; SameSite=Lax/i);
  assert.doesNotMatch(browser.headers.getSetCookie()[0], /Max-Age|Expires/i);
  assert.ok(ephemeral.includes('__Secure-better-auth.dont_remember='));
  const ephemeralId = (await session(ephemeral)).session.id;
  await pool`update better_auth_session set expires_at = ${new Date(Date.now() + 5*86400000).toISOString()} where id = ${ephemeralId}`;
  assert.equal((await request('auth/get-session', ephemeral)).headers.has('set-cookie'), false);
  const remembered = await login(password, true);
  assert.match(remembered.headers.getSetCookie()[0], /Max-Age=604800/);
  const current = cookies(remembered);
  const currentId = (await session(current)).session.id;
  await pool`update better_auth_session set expires_at = ${new Date(Date.now() + 5 * 86400000).toISOString()} where id = ${currentId}`;
  assert.equal((await request('user/user-sessions', current)).headers.has('set-cookie'), false);
  assert.ok((await request('auth/get-session', current)).headers.has('set-cookie'));
  const sessions = (await (await request('user/user-sessions', current)).json()).sessions;
  assert.deepEqual(sessions.filter((s: any) => s.isCurrent).map((s: any) => s.id), [currentId]);
  const adminList = await (await request('admin/sessions', current)).json();
  assert.equal(adminList.sessions.length, 3);
  assert.ok(adminList.sessions.every((s: any) => !('token' in s)));
  const impersonation = 'impersonation_' + randomUUID();
  await pool`insert into better_auth_session (id, user_id, token, created_at, updated_at, expires_at)
    values (${randomUUID()}, ${user.id}, ${impersonation}, ${new Date().toISOString()}, ${new Date().toISOString()}, ${new Date(Date.now() + 3600000).toISOString()})`;
  const fixed = await session(SESSION_COOKIE_NAME + '=' + encodeURIComponent(signSessionToken(impersonation)));
  assert.ok(new Date(fixed.session.expiresAt).getTime() - Date.now() < 3601000);

  const newPassword = randomUUID() + 'Aa1!';
  const change = (currentPassword: string) => request('auth/change-password', current, { currentPassword, newPassword });
  assert.equal((await change('incorrect')).status, 400);
  assert.equal((await change(password)).status, 200);
  assert.equal(await session(ephemeral), null);
  assert.equal((await session(current)).user.id, user.id);
  assert.equal((await login(password)).status, 401);

  const otherDevice = cookies(await login(newPassword));
  const setup = await (await request('2fa/setup', current, {})).json();
  const secret = new URL(setup.otpauth).searchParams.get('secret')!;
  const code = () => authenticator.generate(secret);
  assert.equal((await request('2fa/enable', otherDevice, { token: code() })).status, 400);
  assert.equal((await request('2fa/enable', current, { token: code() })).status, 200);
  assert.equal(await session(otherDevice), null);
  const challenge = await login(newPassword);
  assert.equal((await challenge.json()).requires2FA, true);
  assert.equal(await session(cookies(challenge)), null);
  const verify = () => request('auth/verify-2fa', cookies(challenge), { token: code() });
  const responses = await Promise.all([verify(), verify()]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 401]);
  const verified = cookies(responses.find(r => r.ok)!);
  assert.equal((await session(verified)).user.twoFactorEnabled, true);
  assert.equal((await (await request('auth/2fa-status', verified)).json()).verified, true);
  assert.equal((await request('auth/sign-out', verified, {})).status, 200);
  assert.equal(await session(verified), null);

  assert.equal((await request('auth/forgot-password', '', { email: updatedEmail })).status, 200);
  assert.ok(resetToken);
  const reset = () => request('auth/reset-password', '', { token: resetToken, password: randomUUID() + 'Ab1!' });
  assert.deepEqual((await Promise.all([reset(), reset()])).map(r => r.status).sort(), [200, 400]);
  assert.equal(await session(current), null);
  assert.equal((await pool`select id from temp_2fa_sessions`).length, 0);
});
