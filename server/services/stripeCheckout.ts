import type Stripe from 'stripe';
import type { Subscription, SubscriptionPlan } from '@shared/schema';

export const checkoutOrigin = () =>
  new URL(process.env.BASE_URL || process.env.FRONTEND_URL || 'https://web.zendwise.work').origin;

export function trialEligible(previous?: Pick<Subscription, 'trialStart' | 'trialEnd' | 'stripeSubscriptionId'> & {
  plan: Pick<SubscriptionPlan, 'price'>;
} | null) {
  return !previous || (Number(previous.plan.price) === 0 && !previous.trialStart &&
    !previous.trialEnd && !previous.stripeSubscriptionId.startsWith('sub_') &&
    !previous.stripeSubscriptionId.startsWith('free_returning_'));
}

export function hasAccess(sub?: Pick<Subscription, 'status' | 'trialEnd'> | null) {
  return sub?.status === 'active' ||
    (sub?.status === 'trialing' && !!sub.trialEnd && sub.trialEnd.getTime() > Date.now());
}

export function stripeId(value: string | { id: string } | null | undefined) {
  return typeof value === 'string' ? value : value?.id;
}

export function subscriptionState(sub: Stripe.Subscription) {
  // On Basil and later each item carries its own billing period.
  const item = sub.items.data[0];
  const legacy = sub as Stripe.Subscription & { current_period_start?: number; current_period_end?: number };
  const start = item?.current_period_start ?? legacy.current_period_start ?? sub.trial_start;
  const end = item?.current_period_end ?? legacy.current_period_end ?? sub.trial_end;
  if (!start || !end || (sub.status === 'trialing' && !sub.trial_end)) {
    throw new Error('Missing Stripe subscription dates');
  }
  return {
    status: sub.status,
    currentPeriodStart: new Date(start * 1000),
    currentPeriodEnd: new Date(end * 1000),
    trialStart: sub.trial_start ? new Date(sub.trial_start * 1000) : null,
    trialEnd: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    canceledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000) : null,
    isYearly: item?.price.recurring?.interval === 'year',
  };
}

export function checkoutParams(
  plan: Pick<SubscriptionPlan, 'id' | 'price' | 'yearlyPrice' | 'stripePriceId' | 'stripeYearlyPriceId' | 'trialDays'>,
  cycle: 'monthly' | 'yearly',
  customer: string,
  eligible: boolean,
  context: { userId: string; tenantId?: string; setupType: 'new_signup' | 'existing_user' | 'upgrade'; previousId?: string },
): Stripe.Checkout.SessionCreateParams {
  const metadata = { ...context, app: 'zendwise', planId: plan.id, billingCycle: cycle };
  const path = context.setupType === 'upgrade' ? '/subscribe' : '/select-plan';
  const base = checkoutOrigin() + path;
  const common = {
    customer, metadata, payment_method_types: ['card'] as Stripe.Checkout.SessionCreateParams.PaymentMethodType[],
    success_url: base + '?success=true&session_id={CHECKOUT_SESSION_ID}',
    cancel_url: base + '?canceled=true',
  };
  if (Number(plan.price) === 0) return { ...common, mode: 'setup' };

  const price = cycle === 'yearly' ? plan.stripeYearlyPriceId : plan.stripePriceId;
  if (!price || !(Number(cycle === 'yearly' ? plan.yearlyPrice : plan.price) > 0)) {
    throw new Error('Missing recurring price');
  }
  return {
    ...common, mode: 'subscription', payment_method_collection: 'always',
    line_items: [{ price, quantity: 1 }],
    subscription_data: {
      metadata,
      ...(eligible && plan.trialDays ? {
        trial_period_days: plan.trialDays,
        trial_settings: { end_behavior: { missing_payment_method: 'cancel' } },
      } : {}),
    },
  };
}

export function matchesPlan(sub: Stripe.Subscription, plan: SubscriptionPlan, yearly: boolean) {
  const item = sub.items.data[0];
  return sub.items.data.length === 1 && item.quantity === 1 &&
    item.price.id === (yearly ? plan.stripeYearlyPriceId : plan.stripePriceId) &&
    item.price.recurring?.interval === (yearly ? 'year' : 'month') &&
    item.price.currency === 'usd' &&
    item.price.unit_amount === Math.round(Number(yearly ? plan.yearlyPrice : plan.price) * 100);
}
