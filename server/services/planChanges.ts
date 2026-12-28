import type Stripe from 'stripe';
import { eq, or } from 'drizzle-orm';
import { subscriptions, subscriptionPlans, type Subscription, type SubscriptionPlan } from '@shared/schema';
import { isDowngrade } from '@shared/planFeatures';
import type { db } from '../db';
import { addMonths } from '../utils/emailPeriod';
import { lockTenant, syncPlanResources } from './planResources';
import { hasAccess, stripeId, subscriptionState } from './stripeCheckout';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Current = Subscription & { plan: SubscriptionPlan };

export class PlanChangeError extends Error {}

export const clearSchedule = {
  downgradeTargetPlanId: null, downgradeScheduledAt: null, scheduledPlanIsYearly: false,
};

export function periodEnd(sub: Pick<Subscription, 'status' | 'trialEnd' | 'currentPeriodEnd'>) {
  return sub.status === 'trialing' && sub.trialEnd ? sub.trialEnd : sub.currentPeriodEnd;
}

export async function lockedSubscription(tx: Transaction, tenantId: string) {
  await lockTenant(tx, tenantId);
  return tx.query.subscriptions.findFirst({
    where: eq(subscriptions.tenantId, tenantId), with: { plan: true },
  });
}

async function liveSubscription(stripe: Stripe, current: Current) {
  const sub = await stripe.subscriptions.retrieve(current.stripeSubscriptionId, { expand: ['schedule'] });
  if (stripeId(sub.customer) !== current.stripeCustomerId || sub.items.data.length !== 1) {
    throw new PlanChangeError('Cannot verify this billing account.');
  }
  return sub;
}

function ownedSchedule(sub: Stripe.Subscription) {
  const schedule = sub.schedule;
  return schedule && typeof schedule !== 'string' && schedule.metadata?.zendwiseSubscription === sub.id
    ? schedule : null;
}

// Stripe keeps a schedule attached during the first period on the new tier.
// Release only our own schedule, never one set up outside the application.
export async function releasePlanSchedule(stripe: Stripe, sub: Stripe.Subscription) {
  if (!sub.schedule) return;
  const schedule = ownedSchedule(sub);
  if (!schedule) throw new PlanChangeError('This subscription has a separate billing schedule. Contact support.');
  await stripe.subscriptionSchedules.release(schedule.id);
}

async function editableSubscription(stripe: Stripe, current: Current) {
  const sub = await liveSubscription(stripe, current);
  const state = subscriptionState(sub);
  const price = state.isYearly ? current.plan.stripeYearlyPriceId : current.plan.stripePriceId;
  if (!hasAccess(state) || sub.items.data[0].price.id !== price ||
      periodEnd(state).getTime() <= Date.now() || periodEnd(current).getTime() !== periodEnd(state).getTime()) {
    throw new PlanChangeError('Your billing period or plan changed. Refresh and try again.');
  }
  return sub;
}

async function schedulePrice(stripe: Stripe, sub: Stripe.Subscription, price: string, metadata: Stripe.Metadata) {
  const end = periodEnd(subscriptionState(sub)).getTime() / 1000;
  const item = sub.items.data[0];
  const schedule = await stripe.subscriptionSchedules.create({ from_subscription: sub.id });
  try {
    if (!schedule.current_phase || schedule.current_phase.start_date >= end) {
      throw new PlanChangeError('Billing period changed. Please refresh.');
    }
    const discounts = sub.discounts?.map(discount => ({ discount: stripeId(discount) }));
    const itemSettings = {
      quantity: item.quantity ?? 1,
      discounts: item.discounts?.map(discount => ({ discount: stripeId(discount) })),
      tax_rates: item.tax_rates?.map(tax => tax.id),
    };
    await stripe.subscriptionSchedules.update(schedule.id, {
      end_behavior: 'release', proration_behavior: 'none',
      metadata: { zendwiseSubscription: sub.id },
      phases: [{
        start_date: schedule.current_phase.start_date, end_date: end,
        discounts, items: [{ price: item.price.id, ...itemSettings }],
        ...(sub.status === 'trialing' ? { trial_end: end } : {}),
        proration_behavior: 'none',
      }, {
        start_date: end, discounts, items: [{ price, ...itemSettings }], metadata,
        duration: { interval: metadata.billingCycle === 'yearly' ? 'year' : 'month', interval_count: 1 },
        proration_behavior: 'none',
      }],
    });
  } catch (error) {
    // Creating from an existing subscription and adding phases are two Stripe calls.
    // Detach the incomplete schedule without canceling the customer's subscription.
    await stripe.subscriptionSchedules.release(schedule.id);
    throw error;
  }
}

async function applyPlan(tx: Transaction, current: Current, plan: SubscriptionPlan,
  state: Partial<Subscription>, effectiveDate: Date) {
  const [subscription] = await tx.update(subscriptions).set({
    ...state, ...clearSchedule, previousPlanId: current.planId, planId: plan.id, updatedAt: new Date(),
  }).where(eq(subscriptions.id, current.id)).returning();
  const resources = await syncPlanResources(tx, current.tenantId);
  return { subscription, plan, oldPlan: current.plan, effectiveDate, resources };
}

export async function changePlan(tx: Transaction, stripe: Stripe | null, current: Current,
  target: SubscriptionPlan, yearly: boolean) {
  const isYearly = Number(target.price) > 0 && yearly;
  const downgrade = isDowngrade(current.plan, target);
  if (current.downgradeTargetPlanId || current.cancelAtPeriodEnd) {
    throw new PlanChangeError('Cancel the pending change or resume renewal before changing plans.');
  }
  if (!hasAccess(current) || (current.planId === target.id && !!current.isYearly === isYearly)) {
    throw new PlanChangeError('Subscription changed. Please refresh.');
  }
  const now = new Date();
  let state: Partial<Subscription> = {};
  if (current.stripeSubscriptionId.startsWith('sub_')) {
    if (!stripe) throw new PlanChangeError('Billing is not configured.');
    const sub = await editableSubscription(stripe, current);
    if (sub.cancel_at_period_end || sub.cancel_at) throw new PlanChangeError('Resume renewal first.');
    const price = isYearly ? target.stripeYearlyPriceId : target.stripePriceId;
    if (Number(target.price) && !price) throw new PlanChangeError('Price unavailable.');
    if (ownedSchedule(sub)?.phases.some(phase => phase.start_date > now.getTime() / 1000)) {
      throw new PlanChangeError('A billing change is already scheduled.');
    }
    await releasePlanSchedule(stripe, sub);
    const metadata = { tenantId: current.tenantId, planId: target.id, billingCycle: isYearly ? 'yearly' : 'monthly' };
    if (Number(target.price) === 0) {
      state = subscriptionState(await stripe.subscriptions.update(sub.id, {
        cancel_at_period_end: true, metadata: { zendwiseFreePlan: target.id },
      }));
    } else if (downgrade) {
      await schedulePrice(stripe, sub, price!, metadata);
    } else {
      const updated = await stripe.subscriptions.update(sub.id, {
        items: [{ id: sub.items.data[0].id, price: price! }], metadata,
        payment_behavior: 'error_if_incomplete',
        proration_behavior: sub.status === 'trialing' ? 'none' : 'always_invoice',
      });
      return { changed: await applyPlan(tx, current, target, subscriptionState(updated), now) };
    }
  } else if (!downgrade || current.status !== 'active') {
    throw new PlanChangeError('This plan requires checkout.');
  }

  // No resource changes, plan-change email, or new billing period until renewal.
  const effectiveDate = periodEnd(current);
  await tx.update(subscriptions).set({
    ...state, downgradeTargetPlanId: target.id, downgradeScheduledAt: now,
    scheduledPlanIsYearly: isYearly, updatedAt: now,
  }).where(eq(subscriptions.id, current.id));
  return { scheduled: true as const, effectiveDate };
}

export async function changeRenewal(tx: Transaction, stripe: Stripe | null, current: Current,
  action: 'cancel' | 'reactivate' | 'undo') {
  if (action === 'undo' && !current.downgradeTargetPlanId) throw new PlanChangeError('No scheduled plan change.');
  if (action === 'reactivate' && current.downgradeTargetPlanId) throw new PlanChangeError('Cancel the scheduled change first.');
  let state: Partial<Subscription> = {};
  if (current.stripeSubscriptionId.startsWith('sub_')) {
    if (!stripe) throw new PlanChangeError('Billing is not configured.');
    const sub = await editableSubscription(stripe, current);
    await releasePlanSchedule(stripe, sub);
    if (action !== 'undo' || sub.cancel_at_period_end) {
      state = subscriptionState(await stripe.subscriptions.update(sub.id, {
        cancel_at_period_end: action === 'cancel', metadata: { zendwiseFreePlan: '' },
      }));
    }
  } else if (action !== 'undo' || periodEnd(current).getTime() <= Date.now()) {
    throw new PlanChangeError('No pending renewal to change.');
  }
  await tx.update(subscriptions).set({ ...state, ...clearSchedule, updatedAt: new Date() })
    .where(eq(subscriptions.id, current.id));
  return { cancelAtPeriodEnd: state.cancelAtPeriodEnd ?? false };
}

async function applyLocalPlan(tx: Transaction, current: Current, plan: SubscriptionPlan, isYearly: boolean) {
  const start = periodEnd(current);
  const end = addMonths(start, isYearly ? 12 : 1);
  return applyPlan(tx, current, plan, {
    status: 'active', isYearly, currentPeriodStart: start, currentPeriodEnd: end,
    cancelAtPeriodEnd: false, canceledAt: null,
    ...(Number(plan.price) === 0 ? { stripeSubscriptionId: 'free_returning_' + crypto.randomUUID() } : {}),
  }, start);
}

// All webhook types, payment retries and missed-event recovery use the same
// locked snapshot. An invoice must never advance the date before the plan.
export async function reconcilePlan(tx: Transaction, stripe: Stripe | null, current: Current) {
  const end = periodEnd(current);
  const now = new Date();
  const pending = current.downgradeTargetPlanId;
  if (!current.stripeSubscriptionId.startsWith('sub_')) {
    if (!pending || end > now || !['active', 'trialing'].includes(current.status)) return;
    const plan = await tx.query.subscriptionPlans.findFirst({ where: eq(subscriptionPlans.id, pending) });
    if (!plan) throw new PlanChangeError('Scheduled plan is missing.');
    return applyLocalPlan(tx, current, plan, !!current.scheduledPlanIsYearly);
  }
  if (!stripe) throw new PlanChangeError('Billing is not configured.');
  const sub = await liveSubscription(stripe, current);
  const state = subscriptionState(sub);
  const freeId = sub.metadata.zendwiseFreePlan;
  if (sub.status === 'canceled' && freeId && (!pending || pending === freeId)) {
    const free = await tx.query.subscriptionPlans.findFirst({ where: eq(subscriptionPlans.id, freeId) });
    if (free && Number(free.price) === 0) {
      if (end > now) return;
      return applyLocalPlan(tx, current, free, false);
    }
  }

  const price = sub.items.data[0].price.id;
  const plan = await tx.query.subscriptionPlans.findFirst({
    where: or(eq(subscriptionPlans.stripePriceId, price), eq(subscriptionPlans.stripeYearlyPriceId, price)),
  });
  // Stripe can roll the item dates forward just before the new phase's price
  // arrives. Keep the original boundary until the scheduled price is visible.
  const schedule = ownedSchedule(sub);
  if (pending && schedule && plan?.id === current.planId && end <= now &&
      schedule.phases.some(phase => phase.metadata?.planId === pending) && sub.status !== 'canceled') {
    return;
  }
  if (plan && plan.id !== current.planId && sub.status !== 'canceled') {
    // Even a direct Stripe Dashboard price change cannot cut short paid access.
    if (isDowngrade(current.plan, plan) && now < end) {
      await tx.update(subscriptions).set({
        downgradeTargetPlanId: plan.id, scheduledPlanIsYearly: state.isYearly,
        downgradeScheduledAt: current.downgradeScheduledAt ?? now, updatedAt: now,
      }).where(eq(subscriptions.id, current.id));
      return;
    }
    return applyPlan(tx, current, plan, state, pending === plan.id ? end : now);
  }

  // Recover a schedule even if Stripe succeeded and the local commit failed.
  const next = schedule?.phases.find(phase => phase.start_date === schedule.current_phase?.end_date);
  const target = sub.status === 'canceled' ? null :
    (sub.cancel_at_period_end ? freeId : next?.metadata?.planId);
  await tx.update(subscriptions).set({
    ...state, updatedAt: now,
    ...(target ? {
      downgradeTargetPlanId: target, scheduledPlanIsYearly: next?.metadata?.billingCycle === 'yearly',
      downgradeScheduledAt: current.downgradeScheduledAt ?? now,
    } : clearSchedule),
  }).where(eq(subscriptions.id, current.id));
  if (!hasAccess(current) && hasAccess(state)) {
    // A previous payment failure suppressed resource sync when the tier changed.
    return { subscription: { ...current, ...state }, plan: current.plan, oldPlan: current.plan,
      effectiveDate: now, resources: await syncPlanResources(tx, current.tenantId) };
  }
}
