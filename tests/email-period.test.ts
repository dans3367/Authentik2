import assert from 'node:assert/strict';
import test from 'node:test';
import { emailPeriod } from '../server/utils/emailPeriod';

const period = (start: string, end: string, now: string) => {
  const result = emailPeriod({ currentPeriodStart: new Date(start), currentPeriodEnd: new Date(end) }, new Date(now));
  return [result.start.toISOString(), result.end.toISOString()].map((date) => date.replace(':00.000Z', ''));
};

test('a monthly plan uses its billing period as it is', () => {
  assert.deepEqual(period('2026-12-05T09:30Z', '2027-01-05T09:30Z', '2026-12-21T00:00Z'), ['2026-12-05T09:30', '2027-01-05T09:30']);
  // Stripe bills Jan 31, Feb 28, Mar 31: the last days of March must not start another month
  assert.deepEqual(period('2027-02-28T09:30Z', '2027-03-31T09:30Z', '2027-03-29T00:00Z'), ['2027-02-28T09:30', '2027-03-31T09:30']);
});

test('a yearly plan gets a new month on the same day each month', () => {
  const at = (now: string) => period('2026-03-10T09:30Z', '2027-03-10T09:30Z', now);
  assert.deepEqual(at('2026-03-10T09:30Z'), ['2026-03-10T09:30', '2026-04-10T09:30']);
  assert.deepEqual(at('2026-12-10T09:29Z'), ['2026-11-10T09:30', '2026-12-10T09:30']);
  assert.deepEqual(at('2026-12-10T09:30Z'), ['2026-12-10T09:30', '2027-01-10T09:30']);
  assert.deepEqual(at('2027-03-01T00:00Z'), ['2027-02-10T09:30', '2027-03-10T09:30']);
});

test('months do not drift, overlap or leave gaps, even from the 31st or a leap day', () => {
  for (const [start, end] of [
    ['2026-01-31T23:15Z', '2027-01-31T23:15Z'],
    ['2028-02-29T00:00Z', '2029-02-28T00:00Z'],
    ['2026-08-30T12:00Z', '2027-08-30T12:00Z'],
  ]) {
    const subscription = { currentPeriodStart: new Date(start), currentPeriodEnd: new Date(end) };
    let now = subscription.currentPeriodStart;
    let months = 0;
    for (; now < subscription.currentPeriodEnd; months++) {
      const current = emailPeriod(subscription, now);
      assert.equal(current.start.getTime(), now.getTime());
      assert.deepEqual(emailPeriod(subscription, new Date(current.end.getTime() - 1)), current);
      now = current.end;
    }
    assert.equal(months, 12);
    assert.equal(now.getTime(), subscription.currentPeriodEnd.getTime());
  }
});

test('Free and admin-assigned periods, which nothing renews, still reset every month', () => {
  assert.deepEqual(period('2026-06-01T08:00Z', '2026-07-01T08:00Z', '2026-12-21T00:00Z'), ['2026-12-01T08:00', '2027-01-01T08:00']);
  assert.deepEqual(period('2025-06-15T08:00Z', '2026-06-15T08:00Z', '2026-12-21T00:00Z'), ['2026-12-15T08:00', '2027-01-15T08:00']);
});

test('without a subscription it is the calendar month', () => {
  const { start, end } = emailPeriod(undefined, new Date(2026, 11, 21));
  assert.deepEqual([start, end], [new Date(2026, 11, 1), new Date(2027, 0, 1)]);
});
