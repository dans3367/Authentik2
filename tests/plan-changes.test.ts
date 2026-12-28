import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq, getTableColumns, getTableName } from 'drizzle-orm';
import * as schema from '../shared/schema';
import { isDowngrade } from '../shared/planFeatures';
import { changePlan, changeRenewal, lockedSubscription, reconcilePlan } from '../server/services/planChanges';
import { trialEligible } from '../server/services/stripeCheckout';
import type Stripe from 'stripe';

const memory = new PGlite();
const db = drizzle(memory, { schema });
const { tenants, subscriptions, subscriptionPlans, shops, betterAuthUser, tenantLimits, newsletters, emailContacts } = schema;
const start = Math.floor(Date.now() / 1000) - 86400;
const end = start + 30 * 86400;
const renewal = end + 365 * 86400;
const at = (seconds: number) => new Date(seconds * 1000);
const plan = (id: string, price: number, limit: number) => ({
  id, name: id, displayName: id, featureSet: id === 'light' ? 'light' : 'full',
  price: String(price), yearlyPrice: String(price * 10), stripePriceId: id + '_month',
  stripeYearlyPriceId: id + '_year', maxUsers: limit, maxShops: limit, features: [], isActive: true,
} as schema.SubscriptionPlan);
const pro = plan('pro', 79, 10);
const plus = plan('plus', 49, 3);
const light = plan('light', 10, 1);
const free = plan('free', 0, 1);

before(async () => {
  // Use the application's Drizzle columns and relations with an isolated PostgreSQL database.
  for (const table of [tenants, subscriptions, subscriptionPlans, shops, betterAuthUser, tenantLimits, newsletters, emailContacts]) {
    const columns = Object.values(getTableColumns(table)).map(c => `"${c.name}" ${c.getSQLType()}`);
    await memory.exec(`CREATE TABLE "${getTableName(table)}" (${columns.join(', ')})`);
  }
  await db.insert(subscriptionPlans).values([pro, plus, light, free]);
  await db.insert(tenants).values({ id: 'tenant', name: 'test', slug: 'test' });
  await memory.exec(`
    INSERT INTO newsletters (tenant_id, title, content) VALUES ('tenant', 'Saved', 'custom layout');
    INSERT INTO email_contacts (tenant_id, email) VALUES ('tenant', 'customer@example.test');
  `);
});
after(() => memory.close());

const item = (price: string, from = start, until = end) => ({
  id: 'si_1', quantity: 1, current_period_start: from, current_period_end: until,
  price: { id: price, recurring: { interval: price.endsWith('year') ? 'year' : 'month' } },
});
let sub: any;
let updates: Stripe.SubscriptionUpdateParams[];
let schedule: any;
const stripe = {
  subscriptions: {
    retrieve: async () => ({ ...sub, schedule }),
    update: async (_id: string, update: Stripe.SubscriptionUpdateParams) => {
      updates.push(update);
      if (update.metadata) Object.assign(sub.metadata, update.metadata);
      if (update.cancel_at_period_end !== undefined) sub.cancel_at_period_end = update.cancel_at_period_end;
      if (update.items) sub.items.data = [item(update.items[0].price!, end, renewal)];
      return sub;
    },
  },
  subscriptionSchedules: {
    create: async ({ from_subscription }: { from_subscription: string }) => {
      assert.equal(from_subscription, sub.id);
      return schedule = { id: 'sched_1', current_phase: { start_date: start, end_date: end } };
    },
    update: async (_id: string, params: Stripe.SubscriptionScheduleUpdateParams) => Object.assign(schedule, params),
    release: async () => { schedule = null; },
  },
} as unknown as Stripe;

beforeEach(async () => {
  updates = [];
  schedule = null;
  sub = { id: 'sub_1', customer: 'cus_1', status: 'active', metadata: {},
    items: { data: [item('pro_month')] }, cancel_at_period_end: false };
  await memory.exec(`
    TRUNCATE subscriptions, better_auth_user, shops;
    INSERT INTO shops (id,tenant_id,name,is_default,suspended_by_downgrade)
      SELECT i::text,'tenant','shop'||i,i=1,false FROM generate_series(1,5) i;
    INSERT INTO better_auth_user (id,tenant_id,name,role,is_active,suspended_by_downgrade)
      SELECT i::text,'tenant','name'||i,CASE WHEN i=1 THEN 'Owner' ELSE 'Employee' END,i<>6,false
      FROM generate_series(1,6) i;
  `);
  await db.insert(subscriptions).values({
    id: 'local', tenantId: 'tenant', userId: '1', planId: pro.id, stripeSubscriptionId: 'sub_1',
    stripeCustomerId: 'cus_1', status: 'active', currentPeriodStart: at(start), currentPeriodEnd: at(end),
    cancelAtPeriodEnd: false, isYearly: false,
  });
});

type Tx = Parameters<typeof lockedSubscription>[0];
type Current = NonNullable<Awaited<ReturnType<typeof lockedSubscription>>>;
const locked = <T>(fn: (tx: Tx, current: Current) => Promise<T>) => db.transaction(async transaction => {
  const tx = transaction as unknown as Tx;
  return fn(tx, (await lockedSubscription(tx, 'tenant'))!);
});
const read = () => locked(async (_, current) => current);
const change = (target: schema.SubscriptionPlan, yearly = false) => locked((tx, current) => changePlan(tx, stripe, current, target, yearly));
const reconcile = () => locked((tx, current) => reconcilePlan(tx, stripe, current));
const undo = () => locked((tx, current) => changeRenewal(tx, stripe, current, 'undo'));
async function verifyResources(count: number) {
  const users = await db.select().from(betterAuthUser);
  const stores = await db.select().from(shops);
  assert.equal(stores.length, 5);
  assert.equal(users.length, 6);
  assert.equal(users.filter(u => u.isActive).length, count);
  assert.equal(stores.filter(s => !s.suspendedByDowngrade).length, count);
  assert.equal(users.find(u => u.id === '6')?.isActive, false);
  assert.equal(users.find(u => u.id === '1')?.isActive, true);
  assert.equal(stores.find(s => s.id === '1')?.suspendedByDowngrade, false);
  assert.equal((await db.query.newsletters.findFirst())?.content, 'custom layout');
  assert.equal((await db.query.emailContacts.findFirst())?.email, 'customer@example.test');
}

test('a lower yearly tier keeps paid access until renewal, then partial and full upgrades restore saved data', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: at(start + 86400) });
  await db.update(newsletters).set({
    status: 'scheduled', scheduledAt: at(end + 86400), triggerRunId: 'old-job',
    selectedContactIds: ['saved-audience'], puckData: 'editable',
  });
  assert.equal(isDowngrade(free, light), false);
  assert.equal((await change(light, true)).effectiveDate?.getTime(), end * 1000);
  assert.equal(updates.length, 0);
  assert.equal(schedule.phases[0].items[0].price, 'pro_month');
  assert.equal(schedule.phases[0].end_date, end);
  assert.equal(schedule.phases[1].start_date, end);
  assert.equal(schedule.phases[1].items[0].price, 'light_year');
  assert.equal(schedule.phases[1].proration_behavior, 'none');
  assert.equal(schedule.end_behavior, 'release');
  await reconcile();
  const before = await read();
  assert.equal(before.planId, 'pro');
  assert.equal(before.downgradeTargetPlanId, 'light');
  assert.equal(before.scheduledPlanIsYearly, true);
  await verifyResources(5);
  t.mock.timers.setTime(end * 1000);
  sub.items.data = [item('light_year', end, renewal)];
  schedule.current_phase = { start_date: end, end_date: renewal };
  assert.equal((await db.query.newsletters.findFirst())?.status, 'scheduled');
  const applied = await reconcile();
  assert.equal(applied?.resources.suspendedShops, 4);
  assert.deepEqual(applied?.resources.pausedRunIds, ['old-job']);
  assert.equal(await reconcile(), undefined);
  assert.equal((await read()).downgradeTargetPlanId, null);
  assert.equal((await read()).planId, 'light');
  await verifyResources(1);
  await change(plus);
  assert.equal(schedule, null);
  assert.equal(updates[0].payment_behavior, 'error_if_incomplete');
  assert.equal(updates[0].proration_behavior, 'always_invoice');
  await verifyResources(3);
  await change(pro);
  await verifyResources(5);
  const draft = await db.query.newsletters.findFirst();
  assert.equal(draft?.status, 'draft');
  assert.equal(draft?.triggerRunId, null);
  assert.equal(draft?.scheduledAt?.getTime(), (end + 86400) * 1000);
  assert.equal(draft?.puckData, 'editable');
  assert.deepEqual(draft?.selectedContactIds, ['saved-audience']);
});

test('a trial keeps its deadline and can undo both paid and Free downgrades', async () => {
  sub.status = 'trialing';
  sub.trial_end = end;
  await db.update(subscriptions).set({ status: 'trialing', trialEnd: at(end) });
  await change(plus);
  assert.equal(schedule.phases[0].trial_end, end);
  await assert.rejects(change(light), /pending change/);
  await undo();
  assert.equal(schedule, null);
  await change(free);
  assert.equal(sub.cancel_at_period_end, true);
  await reconcile();
  assert.equal((await read()).planId, 'pro');
  await undo();
  assert.equal(sub.cancel_at_period_end, false);
  assert.equal((await read()).downgradeTargetPlanId, null);
  await verifyResources(5);
});

test('a Free switch waits for cancellation at the boundary and retains trial history', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: at(start + 86400) });
  await change(free);
  sub.status = 'canceled';
  await reconcile();
  assert.equal((await read()).planId, 'pro');
  t.mock.timers.setTime(end * 1000);
  await reconcile();
  const current = await read();
  assert.equal(current.planId, 'free');
  assert.equal(current.status, 'active');
  assert.equal(trialEligible(current), false);
  assert.equal(current.downgradeTargetPlanId, null);
  await verifyResources(1);
});

test('an external price cut is deferred and payment recovery synchronizes the new limits', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: at(start + 86400) });
  sub.items.data = [item('plus_month')];
  await reconcile();
  assert.equal((await read()).planId, 'pro');
  await verifyResources(5);
  t.mock.timers.setTime(end * 1000);
  sub.status = 'past_due';
  sub.items.data = [item('plus_month', end, renewal)];
  await reconcile();
  await verifyResources(5);
  sub.status = 'active';
  await reconcile();
  await verifyResources(3);
});

test('a manually managed subscription also waits for its period boundary', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: at(start + 86400) });
  await db.update(subscriptions).set({ stripeSubscriptionId: 'admin_override_1' }).where(eq(subscriptions.id, 'local'));
  await change(plus);
  await reconcile();
  await verifyResources(5);
  t.mock.timers.setTime(end * 1000);
  await reconcile();
  await verifyResources(3);
  assert.equal((await read()).planId, 'plus');
});

test('a failed schedule leaves no locks and does not detach a third-party schedule', async t => {
  t.mock.method(stripe.subscriptionSchedules, 'update', async () => { throw new Error('unavailable'); });
  await assert.rejects(change(plus), /unavailable/);
  assert.equal(schedule, null);
  schedule = { id: 'other', metadata: {} };
  await assert.rejects(change(plus), /separate billing schedule/);
  assert.equal(schedule.id, 'other');
  assert.equal((await read()).downgradeTargetPlanId, null);
  await verifyResources(5);
});

test('annual to monthly uses the original annual end even when the invoice arrives before the price change', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: at(start + 86400) });
  await db.update(subscriptions).set({ isYearly: true, currentPeriodEnd: at(renewal) });
  sub.items.data = [item('pro_year', start, renewal)];
  await change(plus);
  assert.equal(schedule.phases[0].end_date, renewal);
  assert.equal(schedule.phases[1].items[0].price, 'plus_month');
  t.mock.timers.setTime(renewal * 1000);
  sub.items.data = [item('pro_year', renewal, renewal + 365 * 86400)];
  await reconcile();
  assert.equal((await read()).currentPeriodEnd.getTime(), renewal * 1000);
  sub.items.data = [item('plus_month', renewal, renewal + 30 * 86400)];
  await reconcile();
  assert.equal((await read()).isYearly, false);
  await verifyResources(3);
});

test('canceling renewal replaces a scheduled downgrade and reactivation keeps the original plan', async () => {
  await change(plus);
  await locked((tx, current) => changeRenewal(tx, stripe, current, 'cancel'));
  assert.equal(schedule, null);
  assert.equal(sub.cancel_at_period_end, true);
  await locked((tx, current) => changeRenewal(tx, stripe, current, 'reactivate'));
  assert.equal(sub.cancel_at_period_end, false);
  assert.equal((await read()).downgradeTargetPlanId, null);
  assert.equal((await read()).planId, 'pro');
  await verifyResources(5);
});
