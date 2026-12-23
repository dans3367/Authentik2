// Run with CONVEX_LOCAL_BACKEND=/path/to/convex-local-backend node --import tsx tests/tracking-load.ts
// Only disposable, loopback-bound instances. No app dotenv files or cloud configuration.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { getArchiveClient, getConvexClient, internal } from '../server/utils/convexClient';

const backend = process.env.CONVEX_LOCAL_BACKEND;
if (!backend) throw new Error('Set CONVEX_LOCAL_BACKEND to a local Convex binary');
const cwd = mkdtempSync(join(tmpdir(), 'tracking-test-'));
const port = 19000 + Math.floor(Math.random() * 10000);
const url = 'http://127.0.0.1:' + port;
const instance = ['--instance-name', 'tracking-local', '--instance-secret', randomBytes(32).toString('hex')];
const env = { HOME: cwd, PATH: process.env.PATH, CI: '1', CONVEX_DISABLE_TELEMETRY: '1' };
const child = spawn(
  backend,
  [...instance, '--disable-beacon', '-i', '127.0.0.1', '-p', String(port), '--site-proxy-port', String(port + 1)],
  { cwd, env, stdio: 'ignore' },
);
try {
  const key = execFileSync(backend, ['keygen', 'admin-key', ...instance], { cwd, env, encoding: 'utf8' }).trim();
  cpSync('convex', join(cwd, 'convex'), { recursive: true });
  cpSync('package.json', join(cwd, 'package.json'));
  symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'));
  const cli = (...args: string[]) =>
    execFileSync(resolve('node_modules/.bin/convex'), args, {
      cwd,
      timeout: 30000,
      env: { ...env, CONVEX_SELF_HOSTED_URL: url, CONVEX_SELF_HOSTED_ADMIN_KEY: key },
      encoding: 'utf8',
    });
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error('Local Convex failed to start');
    if (
      await fetch(url + '/version').then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await sleep(100);
  }
  assert.equal(child.exitCode, null);
  assert.ok((await fetch(url + '/version')).ok);
  cli('dev', '--once', '--typecheck', 'disable', '--codegen', 'disable');
  process.env.CONVEX_SITE_URL = 'http://127.0.0.1:' + (port + 1);
  process.env.CONVEX_TRACKING_SECRET = randomUUID();
  cli('env', 'set', 'CONVEX_TRACKING_SECRET', process.env.CONVEX_TRACKING_SECRET);
  process.env.CONVEX_ARCHIVE_SECRET = randomUUID();
  cli('env', 'set', 'CONVEX_ARCHIVE_SECRET', process.env.CONVEX_ARCHIVE_SECRET);
  const client = getConvexClient()!;
  const archive = getArchiveClient()!;
  await assert.rejects(client.query(internal.archive.readBatch, {}), /404/);
  await assert.rejects(archive.query(internal.emailTracking.getTenantRecentEvents, { tenantId: 't0' }), /404/);
  const f = internal.emailTracking;
  const started = Date.now();
  const campaigns = Number(process.env.CAMPAIGNS || 4);
  const size = Number(process.env.RECIPIENTS || 100);
  const durations: number[] = [];
  async function exercise(index: number) {
    const common = { tenantId: 't' + index, campaignId: 'c' + index, sendType: 'newsletter' };
    const rows = Array.from({ length: size }, (_, i) => ({
      recipientEmail: i + '@example.invalid',
      providerMessageId: index + '-' + i,
      status: 'sent' as const,
    }));
    const webhook = (i: number, type: string, id = type, tenant = common.tenantId) =>
      client.action(internal.webhookHandlers.handleResendWebhook, {
        eventId: id + '-' + rows[i].providerMessageId,
        payload: {
          type: 'email.' + type,
          data: { email_id: rows[i].providerMessageId, to: [rows[i].recipientEmail], tags: { tenantId: tenant } },
        },
      });
    await client.mutation(f.initEmailCampaign, { ...common, totalRecipients: size });
    await webhook(0, 'clicked');
    for (let i = 0; i < size; i += 25) {
      const recipients = rows.slice(i, i + 25);
      const start = Date.now();
      await client.mutation(f.trackEmailBatch, { ...common, recipients });
      durations.push(Date.now() - start);
      if (!i) await client.mutation(f.trackEmailBatch, { ...common, recipients });
    }
    await webhook(0, 'opened', 'wrong', 'different');
    await webhook(0, 'opened');
    await webhook(0, 'opened');
    for (let i = 0; i < size; i += 5) {
      await Promise.all(rows.slice(i, i + 5).map((_, j) => webhook(i + j, 'delivered')));
    }
    const finish = { campaignId: common.campaignId, sentCount: size, failedCount: 0 };
    await client.mutation(f.completeEmailCampaign, finish);
    await client.mutation(f.completeEmailCampaign, finish);
    await webhook(0, 'delivered');
    const args = { tenantId: common.tenantId, campaignId: common.campaignId };
    assert.equal(await client.query(f.getCampaignStats, { ...args, tenantId: 'wrong' }), null);
    for (let i = 0; i < 100; i++) {
      const stats = await client.query(f.getCampaignStats, args);
      if (stats?.delivered === size && stats.uniqueClicks === 1) break;
      await sleep(250);
    }
    const stats = await client.query(f.getCampaignStats, args);
    assert.ok(stats);
    assert.deepEqual(
      [stats.sent, stats.queued, stats.delivered, stats.uniqueOpens, stats.uniqueClicks, stats.clicked],
      [size, 0, size, 1, 1, 1],
    );
    const opens = await client.query(f.getCampaignEvents, { ...args, eventType: 'opened' });
    assert.equal(opens.length, 1);
    const summary = await client.query(f.getRecipientEngagement, {
      tenantId: common.tenantId,
      recipientEmail: rows[0].recipientEmail,
    });
    assert.deepEqual([summary.totalSends, summary.sent, summary.opened, summary.clicked], [1, 1, 1, 1]);
  }
  await Promise.all(Array.from({ length: campaigns }, (_, i) => exercise(i)));
  const sendDuration = Date.now() - started;
  // Two recipients can share one provider ID. Resolve the CC even when it appears second.
  const shared = {
    tenantId: 'individual',
    campaignId: 'individual:send',
    sendType: 'individual',
    totalRecipients: 2,
    recipients: ['primary', 'cc'].map((name) => ({
      recipientEmail: name + '@example.invalid',
      providerMessageId: 'shared',
      status: 'sent' as const,
    })),
  };
  await client.mutation(f.trackEmailBatch, shared);
  await client.mutation(f.trackEmailBatch, shared);
  await client.action(internal.webhookHandlers.handleSESWebhook, {
    eventId: 'ses-open',
    payload: { eventType: 'Open', mail: { messageId: 'shared', destination: ['cc@example.invalid'] } },
  });
  await client.action(internal.webhookHandlers.handleAhaSendWebhook, {
    eventId: 'aha-accepted',
    payload: { type: 'message.delivered', data: { id: 'shared', recipient: 'primary@example.invalid' } },
  });
  for (const { recipientEmail } of shared.recipients) {
    const summary = await client.query(f.getRecipientEngagement, { tenantId: shared.tenantId, recipientEmail });
    assert.equal(summary.totalSends, 1);
    assert.equal(summary.opened, Number(recipientEmail.startsWith('cc@')));
  }
  const delivery = await client.query(f.getIndividualDeliveries, {
    tenantId: shared.tenantId,
    providerMessageIds: ['shared'],
  });
  assert.equal(delivery[0].eventType, 'delivered');
  await assert.rejects(client.mutation(f.trackEmailBatch, { ...shared, tenantId: 'different' }), /500/);
  const initial = await archive.query(internal.archive.readBatch, {});
  assert.equal(initial.stats.length, campaigns);
  assert.equal(await archive.mutation(internal.archive.prune, {}), 0);
  const older = initial.sends[0];
  await client.action(internal.webhookHandlers.handlePostmarkWebhook, {
    eventId: 'late',
    payload: {
      RecordType: 'Open',
      MessageID: older.providerMessageId,
      Recipient: older.recipientEmail,
    },
  });
  await archive.mutation(internal.archive.acknowledge, {
    stats: [],
    sends: [{ id: older._id, version: older.version ?? 0, stored: true }],
    events: [],
  });
  const next = await archive.query(internal.archive.readBatch, {});
  assert.ok(next.sends.some((row) => row._id === older._id && row.openCount === older.openCount + 1));
  const first = await client.query(f.getTenantEventPage, { tenantId: 't0' });
  if (first.nextCursor) {
    const more = await client.query(f.getTenantEventPage, { tenantId: 't0', cursor: first.nextCursor });
    assert.ok(
      more.events.length &&
        more.events.every((row) => row.tenantId === 't0' && !first.events.some((a) => a._id === row._id)),
    );
  }
  const pgBin = process.env.TEST_POSTGRES_BIN;
  if (pgBin) {
    const pg = (cmd: string, ...args: string[]) =>
      execFileSync(join(pgBin, cmd), args, { cwd, env, encoding: 'utf8' });
    pg('initdb', '-D', 'data', '-A', 'trust', '-U', 'tracking', '--no-locale', '-E', 'UTF8');
    pg('pg_ctl', '-D', 'data', '-l', 'postgres.log', '-o', '-k ' + cwd + " -c listen_addresses=''", '-w', 'start');
    try {
      const { default: postgres } = await import('postgres');
      const { drizzle } = await import('drizzle-orm/postgres-js');
      const { syncTrackingArchive } = await import('../server/services/trackingArchive');
      const schema = await import('../shared/schema');
      const sql = postgres({ host: cwd, user: 'tracking', database: 'postgres', max: 1 });
      try {
        await sql
          .unsafe(readFileSync('migrations/036_add_convex_newsletter_tracking_tables.sql', 'utf8'))
          .simple();
        await sql`create table newsletters (id varchar primary key, tenant_id varchar not null)`;
        for (let i = 0; i < campaigns; i++) await sql`insert into newsletters values (${'c' + i}, ${'t' + i})`;
        const db = drizzle(sql, { schema });
        const broken = {
          ...archive,
          mutation: async () => {
            throw new Error('lost receipt');
          },
        };
        await assert.rejects(syncTrackingArchive(db, broken), /lost receipt/);
        for (let pass = 0; pass <= (campaigns * size) / 900; pass++) await syncTrackingArchive(db, archive);
        const [counts] = await sql`select (select count(*)::int from convex_newsletter_sends) as recipients,
          (select count(*)::int from convex_newsletter_events) as events,
          (select sum(delivered)::int from convex_newsletter_stats) as delivered`;
        assert.deepEqual(
          [counts.recipients, counts.events, counts.delivered],
          [campaigns * size, campaigns * (size * 2 + 2) + 1, campaigns * size],
        );
        console.log('Postgres archive verified', counts);
      } finally {
        await sql.end();
      }
    } finally {
      pg('pg_ctl', '-D', 'data', '-m', 'fast', '-w', 'stop');
    }
  }
  durations.sort((a, b) => a - b);
  console.log({
    campaigns,
    recipientsEach: size,
    batches: durations.length,
    p95BatchMs: durations[Math.ceil(durations.length * 0.95) - 1],
    elapsedMs: sendDuration,
  });
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    const stopped = new Promise((resolve) => child.once('exit', resolve));
    child.kill();
    await stopped;
  }
  rmSync(cwd, { recursive: true, force: true });
}
