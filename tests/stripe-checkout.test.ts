import assert from 'node:assert/strict';
import test from 'node:test';
import type Stripe from 'stripe';
import { checkoutParams, hasAccess, matchesPlan, subscriptionState, trialEligible } from '../server/services/stripeCheckout';
import type { SubscriptionPlan } from '../shared/schema';

const signup = { userId: 'buyer', setupType: 'new_signup' as const };
const plus = { id: 'plus', price: '49.00', yearlyPrice: '470.40', stripePriceId: 'monthly',
  stripeYearlyPriceId: 'annual', trialDays: 7 } as SubscriptionPlan;
const free = { plan: { price: '0.00' }, stripeSubscriptionId: 'free_1', trialStart: null, trialEnd: null };
const start = Math.floor(Date.now() / 1000);
const end = start + 7 * 86400;
const sub = {
  status: 'trialing', trial_start: start, trial_end: end, cancel_at_period_end: false,
  items: { data: [{ quantity: 1, current_period_start: start, current_period_end: end,
    price: { id: 'annual', currency: 'usd', unit_amount: 47040, recurring: { interval: 'year' } } }] },
} as Stripe.Subscription;

for (const plan of [plus, { ...plus, id: 'pro', price: '79.00', yearlyPrice: '758.40' }]) {
  for (const cycle of ['monthly', 'yearly'] as const) {
    test(plan.id + ' ' + cycle + ' starts a seven-day card trial', () => {
      const params = checkoutParams(plan, cycle, 'cus_test', trialEligible(), signup);
      assert.equal(params.mode, 'subscription');
      assert.equal(params.payment_method_collection, 'always');
      assert.equal(params.subscription_data?.trial_period_days, 7);
      assert.equal(params.subscription_data?.trial_settings?.end_behavior.missing_payment_method, 'cancel');
      assert.deepEqual(params.line_items, [{ price: cycle === 'yearly' ? 'annual' : 'monthly', quantity: 1 }]);
      assert.equal(params.metadata?.planId, plan.id);
      assert.deepEqual(params.metadata, params.subscription_data.metadata);
      assert.match(params.success_url!, /select-plan\?success=true&session_id=\{CHECKOUT_SESSION_ID\}$/);
    });
  }
}

test('Free collects a card without creating a recurring charge', () => {
  const params = checkoutParams({ ...plus, price: '0.00', trialDays: 0 }, 'monthly', 'cus_test', true, signup);
  assert.equal(params.mode, 'setup');
  assert.equal(params.subscription_data, undefined);
  assert.equal(params.line_items, undefined);
});

test('only the first move to a paid plan qualifies, including upgrades from Free', () => {
  assert.equal(trialEligible(free), true);
  assert.equal(trialEligible({ ...free, trialStart: new Date() }), false);
  assert.equal(trialEligible({ ...free, stripeSubscriptionId: 'free_returning_1' }), false);
  assert.equal(trialEligible({ ...free, stripeSubscriptionId: 'sub_trial' }), false);
  assert.equal(trialEligible({ ...free, plan: plus }), false);
  const params = checkoutParams(plus, 'monthly', 'cus_test', false, { ...signup, setupType: 'upgrade' });
  assert.equal(params.subscription_data?.trial_period_days, undefined);
  assert.match(params.cancel_url!, /subscribe\?canceled=true$/);
});

test('Stripe item dates and the trial deadline are preserved, including scheduled cancellation', () => {
  const state = subscriptionState({ ...sub, cancel_at_period_end: true });
  assert.equal(state.currentPeriodStart.getTime(), start * 1000);
  assert.equal(state.currentPeriodEnd.getTime(), end * 1000);
  assert.equal(state.trialStart?.getTime(), start * 1000);
  assert.equal(state.trialEnd?.getTime(), end * 1000);
  assert.equal(state.isYearly, true);
  assert.equal(state.cancelAtPeriodEnd, true);
  assert.equal(hasAccess(state), true);
  assert.equal(hasAccess({ ...state, trialEnd: new Date(0) }), false);
  assert.equal(hasAccess({ ...state, status: 'past_due' }), false);
  assert.equal(hasAccess({ ...state, status: 'canceled' }), false);
  assert.equal(hasAccess({ ...state, status: 'active', trialEnd: new Date(0) }), true);
  assert.throws(() => subscriptionState({ ...sub, trial_end: null }));
});

test('checkout refuses the wrong plan price, amount, or interval', () => {
  assert.equal(matchesPlan(sub, plus, true), true);
  assert.equal(matchesPlan(sub, { ...plus, yearlyPrice: '49.00' }, true), false);
  assert.equal(matchesPlan(sub, { ...plus, stripeYearlyPriceId: 'another' }, true), false);
  assert.equal(matchesPlan(sub, plus, false), false);
  assert.throws(() => checkoutParams({ ...plus, stripeYearlyPriceId: null }, 'yearly', 'cus', true, signup));
});
