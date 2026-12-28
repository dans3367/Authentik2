import type { Subscription } from '@shared/schema';

const DAY = 24 * 60 * 60 * 1000;

/** Counted from the original date each time, so Jan 31 goes to Feb 28 and then back to Mar 31. */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const daysInMonth = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(date.getUTCDate(), daysInMonth));
  return result;
}

/**
 * The month that a plan's monthly email limit covers at `now`; `end` is when it resets.
 *
 * The billing period is not always that month. Yearly plans are billed for a whole year,
 * and Free and admin-assigned plans keep the period they were created with, as nothing
 * renews it. Those are split into months from the day the period started.
 */
export function emailPeriod(
  subscription?: Pick<Subscription, 'currentPeriodStart' | 'currentPeriodEnd'> | null,
  now = new Date(),
): { start: Date; end: Date } {
  if (!subscription) {
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    };
  }
  const billingStart = new Date(subscription.currentPeriodStart);
  const billingEnd = new Date(subscription.currentPeriodEnd);
  const monthly = billingEnd.getTime() - billingStart.getTime() <= 32 * DAY;
  if (monthly && now < billingEnd) return { start: billingStart, end: billingEnd };

  const anchor = monthly ? billingEnd : billingStart;
  let months = Math.max(
    0,
    (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + now.getUTCMonth() - anchor.getUTCMonth(),
  );
  if (months > 0 && addMonths(anchor, months) > now) months--;
  const start = addMonths(anchor, months);
  const end = addMonths(anchor, months + 1);
  // The renewal starts a new period, so no month runs past it
  return { start, end: now < billingEnd && billingEnd < end ? billingEnd : end };
}
