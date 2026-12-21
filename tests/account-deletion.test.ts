/**
 * Account deletion, end to end against a real Postgres.
 *
 * Destructive, so it only runs when TEST_DATABASE_URL names a database with "test" in
 * its name and the app schema loaded:
 *   TEST_DATABASE_URL=postgresql://localhost:5432/my_test npx tsx --test tests/account-deletion.test.ts
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { after, mock } from 'node:test';

const url = process.env.TEST_DATABASE_URL;
const usable = !!url && /test/i.test(new URL(url).pathname);

if (!usable) {
  test('account deletion', { skip: 'set TEST_DATABASE_URL to a database with "test" in its name' }, () => {});
} else {
  process.env.DATABASE_URL = url;
  // Never reach real services from here, whatever .env holds.
  for (const key of ['RESEND_API_KEY', 'TRIGGER_SECRET_KEY', 'AHA_API_KEY', 'AWS_SES_ACCESS_KEY_ID',
    'AWS_SES_SECRET_ACCESS_KEY', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_ACCOUNT_ID', 'CONVEX_URL', 'REDIS_URL']) {
    process.env[key] = '';
  }
  process.env.STRIPE_SECRET_KEY = 'sk_test_not_a_real_key'; // every call is mocked below

  const { eq, sql } = await import('drizzle-orm');
  const { db, pool } = await import('../server/db');
  const s = await import('../shared/schema');
  const deletion = await import('../server/services/tenantDeletionService');
  after(() => pool.end());

  /** Stands in for Stripe, holding one subscription. */
  function fakeStripe(initial: Record<string, unknown> = {}) {
    const sub: any = { id: `sub_${randomUUID()}`, status: 'active', cancel_at_period_end: false, metadata: {}, ...initial };
    const api = deletion.stripe!.subscriptions as any;
    mock.restoreAll();
    mock.method(api, 'retrieve', async () => ({ ...sub }));
    mock.method(api, 'update', async (_id: string, { metadata, ...change }: any) => {
      Object.assign(sub, change);
      for (const [key, value] of Object.entries(metadata ?? {})) value ? sub.metadata[key] = value : delete sub.metadata[key];
      return { ...sub };
    });
    mock.method(api, 'cancel', async () => Object.assign(sub, { status: 'canceled' }));
    return sub;
  }

  async function subscribe(a: { tenantId: string; owner: string }, stripeSubscriptionId: string, cancelAtPeriodEnd = false) {
    const [plan] = await db.insert(s.subscriptionPlans)
      .values({ name: 'Test', displayName: 'Test', description: '', price: '1', stripePriceId: 'price_test', features: [], isActive: false }).returning();
    await db.insert(s.subscriptions).values({
      tenantId: a.tenantId, userId: a.owner, planId: plan.id, stripeSubscriptionId, stripeCustomerId: 'cus_test',
      status: 'active', currentPeriodStart: now, currentPeriodEnd: new Date(Date.now() + 300 * DAY), cancelAtPeriodEnd,
    });
  }

  const now = new Date();
  const DAY = 86_400_000;

  async function user(tenantId: string, role: string) {
    const id = randomUUID();
    await db.insert(s.betterAuthUser).values({
      id, name: role, email: `${id}@example.test`, emailVerified: true, role, tenantId, createdAt: now, updatedAt: now,
    });
    await db.insert(s.betterAuthAccount).values({
      id: randomUUID(), accountId: id, providerId: 'credential', userId: id, password: 'hash', createdAt: now, updatedAt: now,
    });
    await db.insert(s.betterAuthSession).values({
      id: randomUUID(), token: randomUUID(), userId: id, expiresAt: new Date(Date.now() + DAY), createdAt: now, updatedAt: now,
    });
    return id;
  }

  /** A tenant using every kind of row that has tripped up deletion. */
  async function seed() {
    const tenantId = randomUUID();
    await db.insert(s.tenants).values({ id: tenantId, name: 'Acme', slug: `acme-${tenantId}` });
    const owner = await user(tenantId, 'Owner');
    const employee = await user(tenantId, 'Employee');
    await db.insert(s.shops).values({ tenantId, name: 'Shop', phone: '1', email: 'shop@example.test', managerId: employee });
    await db.insert(s.companies).values({ tenantId, ownerId: owner, name: 'Acme', setupCompleted: true });
    const [contact] = await db.insert(s.emailContacts)
      .values({ tenantId, email: `${randomUUID()}@example.test`, addedByUserId: employee }).returning();
    const [newsletter] = await db.insert(s.newsletters)
      .values({ tenantId, userId: owner, reviewerId: employee, title: 'N', subject: 'N', content: '' }).returning();
    const [campaign] = await db.insert(s.campaigns)
      .values({ tenantId, userId: owner, reviewerId: employee, name: 'C' }).returning();
    const [bounce] = await db.insert(s.bouncedEmails).values({
      email: `${randomUUID()}@example.test`, firstBouncedAt: now, lastBouncedAt: now,
      sourceTenantId: tenantId, sourceNewsletterId: newsletter.id, sourceCampaignId: campaign.id,
    }).returning();
    await db.insert(s.rolePermissions).values({ tenantId, role: 'Employee', permissions: '{}' });
    await db.insert(s.convexNewsletterSends)
      .values({ tenantId, newsletterId: newsletter.id, groupUUID: 'g', recipientEmail: 'r@example.test' });
    return { tenantId, owner, employee, contact, newsletter, campaign, bounce };
  }

  /** Rows left per table that has a tenant_id column. Empty means nothing survived. */
  async function leftovers(tenantId: string) {
    const tables = await db.execute<{ table_name: string }>(
      sql`select table_name from information_schema.columns where column_name = 'tenant_id' and table_schema = 'public'`);
    const found: Record<string, number> = {};
    for (const { table_name } of tables) {
      const [{ n }] = await db.execute<{ n: number }>(
        sql`select count(*)::int as n from ${sql.identifier(table_name)} where tenant_id = ${tenantId}`);
      if (n) found[table_name] = n;
    }
    return found;
  }

  const expire = (tenantId: string) => db.update(s.tenants)
    .set({ deletionScheduledAt: new Date(Date.now() - 1000) }).where(eq(s.tenants.id, tenantId));
  const tenant = (id: string) => db.query.tenants.findFirst({ where: eq(s.tenants.id, id) });

  test('requesting deletion schedules it in 30 days and signs everyone out', async () => {
    const a = await seed();
    const status = await deletion.requestTenantDeletion({ tenantId: a.tenantId, userId: a.owner, reason: 'bye' });
    assert.equal(status.pending, true);
    assert.ok(Math.abs(status.scheduledPurgeAt!.getTime() - Date.now() - 30 * DAY) < 60_000);
    for (const id of [a.owner, a.employee]) {
      assert.equal((await db.select().from(s.betterAuthSession).where(eq(s.betterAuthSession.userId, id))).length, 0);
    }
    assert.equal((await tenant(a.tenantId))?.isActive, false);
  });

  test('cancelling restores the tenant and keeps its data', async () => {
    const a = await seed();
    await deletion.requestTenantDeletion({ tenantId: a.tenantId, userId: a.owner });
    await deletion.cancelTenantDeletion(a.tenantId);
    const row = await tenant(a.tenantId);
    assert.equal(row?.isActive, true);
    assert.equal(row?.deletionScheduledAt, null);
    assert.equal((await leftovers(a.tenantId)).better_auth_user, 2);
  });

  test('purging removes every tenant row, users included, and nothing of another tenant', async () => {
    const [a, other] = [await seed(), await seed()];
    const before = await leftovers(other.tenantId);
    await deletion.requestTenantDeletion({ tenantId: a.tenantId, userId: a.owner });
    await expire(a.tenantId);

    assert.equal((await deletion.purgeTenant(a.tenantId)).success, true);

    assert.equal(await tenant(a.tenantId), undefined);
    assert.deepEqual(await leftovers(a.tenantId), {});
    for (const id of [a.owner, a.employee]) {
      assert.equal((await db.select().from(s.betterAuthAccount).where(eq(s.betterAuthAccount.userId, id))).length, 0);
    }
    assert.deepEqual(await leftovers(other.tenantId), before);
    // The bounce list protects every tenant, so the address stays but its source does not.
    const bounce = await db.query.bouncedEmails.findFirst({ where: eq(s.bouncedEmails.id, a.bounce.id) });
    assert.ok(bounce);
    assert.equal(bounce.sourceTenantId, null);
  });

  test('a bounce first recorded elsewhere does not block the purge', async () => {
    const [a, other] = [await seed(), await seed()];
    await db.update(s.bouncedEmails).set({ sourceTenantId: other.tenantId }).where(eq(s.bouncedEmails.id, a.bounce.id));
    await deletion.requestTenantDeletion({ tenantId: a.tenantId, userId: a.owner });
    await expire(a.tenantId);
    assert.equal((await deletion.purgeTenant(a.tenantId)).success, true);
  });

  test('a tenant that cancelled, or is still in its grace period, is never purged', async () => {
    const a = await seed();
    await deletion.purgeTenant(a.tenantId);
    assert.ok(await tenant(a.tenantId), 'never requested');
    await deletion.requestTenantDeletion({ tenantId: a.tenantId, userId: a.owner });
    await deletion.purgeTenant(a.tenantId);
    assert.ok(await tenant(a.tenantId), 'still in grace period');
  });

  test('a team member who added contacts or reviewed work can be deleted', async () => {
    const { storage } = await import('../server/storage');
    const a = await seed();
    await storage.deleteUser(a.employee, a.tenantId);
    assert.equal(await db.query.betterAuthUser.findFirst({ where: eq(s.betterAuthUser.id, a.employee) }), undefined);
    assert.ok(await db.query.emailContacts.findFirst({ where: eq(s.emailContacts.id, a.contact.id) }), 'contact kept');
    assert.ok(await db.query.newsletters.findFirst({ where: eq(s.newsletters.id, a.newsletter.id) }), 'newsletter kept');
  });

  test('cancelling the deletion resumes the subscription it had ended', async () => {
    const a = await seed();
    const sub = fakeStripe();
    await subscribe(a, sub.id);
    await deletion.requestTenantDeletion({ tenantId: a.tenantId, userId: a.owner });
    assert.equal(sub.cancel_at_period_end, true);
    await deletion.cancelTenantDeletion(a.tenantId);
    assert.equal(sub.cancel_at_period_end, false);
    assert.deepEqual(sub.metadata, {});
    const row = await db.query.subscriptions.findFirst({ where: eq(s.subscriptions.tenantId, a.tenantId) });
    assert.equal(row?.cancelAtPeriodEnd, false);
  });

  test('cancelling the deletion does not restart a subscription the owner had ended', async () => {
    const a = await seed();
    const sub = fakeStripe({ cancel_at_period_end: true });
    await subscribe(a, sub.id, true);
    await deletion.requestTenantDeletion({ tenantId: a.tenantId, userId: a.owner });
    await deletion.cancelTenantDeletion(a.tenantId);
    assert.equal(sub.cancel_at_period_end, true);
  });

  test('purging ends billing, and keeps the tenant for a retry when it cannot', async () => {
    const a = await seed();
    const sub = fakeStripe();
    await subscribe(a, sub.id);
    await deletion.requestTenantDeletion({ tenantId: a.tenantId, userId: a.owner });
    await expire(a.tenantId);

    mock.method(deletion.stripe!.subscriptions as any, 'cancel', async () => { throw new Error('Stripe is down'); });
    assert.equal((await deletion.purgeTenant(a.tenantId)).success, false);
    assert.ok(await tenant(a.tenantId));

    mock.method(deletion.stripe!.subscriptions as any, 'cancel', async () => Object.assign(sub, { status: 'canceled' }));
    assert.equal((await deletion.purgeTenant(a.tenantId)).success, true);
    assert.equal(sub.status, 'canceled');
    assert.equal(await tenant(a.tenantId), undefined);
  });
}
