import assert from 'node:assert/strict';
import test from 'node:test';
import { fitToLimit, planResourceChanges } from '../server/services/planResources';

type Row = Parameters<typeof fitToLimit>[0][number];
const row = (n: number, extra: Partial<Row> = {}): Row =>
  ({ id: `r${n}`, name: `Row ${n}`, suspended: false, pinned: n === 0, createdAt: new Date(2026, 0, n + 1), ...extra });
const team = (size: number) => Array.from({ length: size }, (_, n) => row(n));
const ids = (rows: Row[]) => rows.map(r => r.id);
const apply = (rows: Row[], limit: number | null) => {
  const { lock, restore } = fitToLimit(rows, limit);
  return rows.map(r => ({ ...r, suspended: lock.includes(r) || (r.suspended && !restore.includes(r)) }));
};
const inUse = (rows: Row[]) => ids(rows.filter(r => !r.suspended));

test('a downgrade locks the newest rows and never the pinned one', () => {
  assert.deepEqual(ids(fitToLimit(team(5), 3).lock), ['r3', 'r4']);
  assert.deepEqual(ids(fitToLimit([row(0, { createdAt: new Date(2030, 0, 1) }), row(1), row(2)], 1).lock), ['r1', 'r2']);
  // Free allows 0 shops, but the default shop stays
  assert.deepEqual(inUse(apply(team(3), 0)), ['r0']);
});

test('Pro to Free and back to Pro restores everything', () => {
  const free = apply(team(8), 1);
  assert.deepEqual(inUse(free), ['r0']);
  assert.deepEqual(apply(free, 20), team(8));
  assert.deepEqual(apply(free, null), team(8));
});

test('a partial upgrade restores only up to the new limit, oldest first', () => {
  const plus = apply(apply(team(8), 1), 3);
  assert.deepEqual(inUse(plus), ['r0', 'r1', 'r2']);
  assert.deepEqual(inUse(apply(plus, 20)), ids(team(8)));
});

test('repeating a plan change does nothing, and rows in use keep their slot', () => {
  const plus = apply(team(8), 3);
  assert.deepEqual(fitToLimit(plus, 3), { lock: [], restore: [] });
  // The owner swapped r1 for r5; a later sync must not swap them back
  const swapped = plus.map(r => r.id === 'r5' ? { ...r, suspended: false } : r.id === 'r1' ? { ...r, suspended: true } : r);
  assert.deepEqual(fitToLimit(swapped, 3), { lock: [], restore: [] });
});

test('every plan keeps one shop: the default one, or the oldest without a default', async () => {
  const shop = (n: number, extra = {}) => ({ id: `s${n}`, name: `Shop ${n}`, isDefault: false, suspended: false, createdAt: new Date(2026, 0, n + 1), ...extra });
  const locks = async (shops: object[], maxShops: number | null) => {
    const results = [[], shops, []]; // limits override, shops, users
    const tx = { select: () => ({ from: () => ({ where: async () => results.shift() }) }) };
    const { shops: change } = await planResourceChanges(tx as any, 't', { maxShops, maxUsers: 1 });
    return { lock: change.lock.map(s => s.id), restore: change.restore.map(s => s.id) };
  };
  assert.deepEqual(await locks([shop(0), shop(1, { isDefault: true }), shop(2)], 0), { lock: ['s0', 's2'], restore: [] });
  assert.deepEqual(await locks([shop(2), shop(0), shop(1)], 0), { lock: ['s1', 's2'], restore: [] });
  assert.deepEqual(await locks([shop(0, { suspended: true }), shop(1, { suspended: true })], 0), { lock: [], restore: ['s0'] });
  assert.deepEqual(await locks([shop(0), shop(1)], null), { lock: [], restore: [] });
});
