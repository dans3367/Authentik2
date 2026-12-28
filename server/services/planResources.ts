import { and, eq, gt, inArray, isNull, or } from 'drizzle-orm';
import { betterAuthUser, shops, subscriptions, tenantLimits, tenants, type SubscriptionPlan } from '@shared/schema';
import type { db } from '../db';
import { invalidateTenantPlanCache, invalidateUserSecurity } from '../utils/userSecurityCache';
import { cancelNewsletterRuns, pauseNewsletters } from './lightPlan';
import { hasAccess } from './stripeCheckout';

// Changing plans never deletes anything. Users and shops beyond the plan's limits
// are locked (suspendedByDowngrade) and unlocked again once a plan has room for
// them. Everything else (contacts, history, custom role permissions, ...) is left
// untouched and is only gated by the plan.

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type PlanLimits = Pick<SubscriptionPlan, 'maxShops' | 'maxUsers'>;

interface LockableRow {
  id: string;
  name: string;
  suspended: boolean;
  /** Never locked: account owners and the default shop. Still takes up a slot. */
  pinned: boolean;
  createdAt: Date | null;
}

/**
 * Decide which rows to lock and unlock for a limit (null = unlimited).
 * Rows in use keep their slot, then the oldest locked rows are restored, so
 * repeating the same plan change is a no-op.
 */
export function fitToLimit<T extends LockableRow>(rows: T[], limit: number | null) {
  const ordered = [...rows].sort((a, b) =>
    Number(b.pinned) - Number(a.pinned) ||
    Number(a.suspended) - Number(b.suspended) ||
    (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0) ||
    a.id.localeCompare(b.id));
  const slots = limit === null ? rows.length : Math.max(limit, rows.filter(row => row.pinned).length);
  return {
    lock: ordered.slice(slots).filter(row => !row.suspended),
    restore: ordered.slice(0, slots).filter(row => row.suspended),
  };
}

/** Take this before touching a tenant's subscription so plan changes cannot interleave. */
export async function lockTenant(tx: Transaction, tenantId: string) {
  await tx.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, tenantId)).for('update');
}

/** What moving the tenant to `plan` would lock and restore. Reads only. */
export async function planResourceChanges(tx: Pick<Transaction, 'select'>, tenantId: string, plan: PlanLimits) {
  const [[override], shopRows, userRows] = await Promise.all([
    tx.select({ maxShops: tenantLimits.maxShops, maxUsers: tenantLimits.maxUsers }).from(tenantLimits)
      .where(and(eq(tenantLimits.tenantId, tenantId), eq(tenantLimits.isActive, true),
        or(isNull(tenantLimits.expiresAt), gt(tenantLimits.expiresAt, new Date())))),
    tx.select({
      id: shops.id, name: shops.name, isDefault: shops.isDefault,
      suspended: shops.suspendedByDowngrade, createdAt: shops.createdAt,
    }).from(shops).where(eq(shops.tenantId, tenantId)),
    // Users an admin deactivated by hand hold no slot and must stay deactivated.
    tx.select({
      id: betterAuthUser.id, name: betterAuthUser.name, email: betterAuthUser.email, role: betterAuthUser.role,
      suspended: betterAuthUser.suspendedByDowngrade, createdAt: betterAuthUser.createdAt,
    }).from(betterAuthUser).where(and(eq(betterAuthUser.tenantId, tenantId),
      or(eq(betterAuthUser.isActive, true), eq(betterAuthUser.suspendedByDowngrade, true)))),
  ]);

  const shopList = shopRows.map(shop => ({ ...shop, suspended: !!shop.suspended, pinned: !!shop.isDefault }));
  const userList = userRows.map(user => ({
    ...user, name: user.name || user.email, suspended: !!user.suspended, pinned: user.role === 'Owner',
  }));
  // Every plan keeps the main shop, even one that allows 0. That is the default shop, or
  // the oldest one in use for an account that has no shop marked as default.
  const shopLimit = override?.maxShops ?? plan.maxShops;
  const maxShops = shopLimit === null ? null : Math.max(shopLimit, 1);
  const maxUsers = override?.maxUsers ?? plan.maxUsers;
  return {
    shops: { ...fitToLimit(shopList, maxShops), limit: maxShops, current: shopList.filter(s => !s.suspended).length },
    users: { ...fitToLimit(userList, maxUsers), limit: maxUsers, current: userList.filter(u => !u.suspended).length },
  };
}

export interface PlanSyncResult {
  suspendedShops: number;
  suspendedUsers: number;
  restoredShops: number;
  restoredUsers: number;
  changedUserIds: string[];
  pausedRunIds: string[];
  /** The tenant is now on a plan without newsletters */
  light: boolean;
}

/**
 * Bring a tenant's locked users and shops in line with its current plan. Call it in
 * the same transaction as every plan change, then planSyncCommitted() afterwards.
 *
 * Does nothing without an accessible subscription: a failed payment or a cancellation
 * already blocks the app, and must not reshuffle who is locked.
 */
export async function syncPlanResources(
  tx: Transaction, tenantId: string, { restoreOnly = false } = {},
): Promise<PlanSyncResult> {
  await lockTenant(tx, tenantId);
  const result: PlanSyncResult = {
    suspendedShops: 0, suspendedUsers: 0, restoredShops: 0, restoredUsers: 0, changedUserIds: [], pausedRunIds: [], light: false,
  };
  const subscription = await tx.query.subscriptions.findFirst({
    where: eq(subscriptions.tenantId, tenantId), with: { plan: true },
  });
  if (!subscription?.plan || !hasAccess(subscription)) return result;

  result.light = subscription.plan.featureSet === 'light';
  if (result.light && !restoreOnly) result.pausedRunIds = await pauseNewsletters(tx, tenantId);

  const changes = await planResourceChanges(tx, tenantId, subscription.plan);
  const now = new Date();
  const locked = { suspendedByDowngrade: true, suspendedAt: now, updatedAt: now };
  const restored = { suspendedByDowngrade: false, suspendedAt: null, updatedAt: now };
  const ids = (rows: { id: string }[]) => rows.map(row => row.id);

  if (!restoreOnly && changes.shops.lock.length) {
    await tx.update(shops).set(locked).where(inArray(shops.id, ids(changes.shops.lock)));
    result.suspendedShops = changes.shops.lock.length;
  }
  if (!restoreOnly && changes.users.lock.length) {
    await tx.update(betterAuthUser).set({ ...locked, isActive: false })
      .where(inArray(betterAuthUser.id, ids(changes.users.lock)));
    result.suspendedUsers = changes.users.lock.length;
    result.changedUserIds.push(...ids(changes.users.lock));
  }
  if (changes.shops.restore.length) {
    await tx.update(shops).set(restored).where(inArray(shops.id, ids(changes.shops.restore)));
    result.restoredShops = changes.shops.restore.length;
  }
  if (changes.users.restore.length) {
    await tx.update(betterAuthUser).set({ ...restored, isActive: true })
      .where(inArray(betterAuthUser.id, ids(changes.users.restore)));
    result.restoredUsers = changes.users.restore.length;
    result.changedUserIds.push(...ids(changes.users.restore));
  }
  return result;
}

/** Drop cached plan and access state once the transaction has committed. */
export function planSyncCommitted(tenantId: string, result: PlanSyncResult) {
  invalidateTenantPlanCache(tenantId);
  for (const id of result.changedUserIds) invalidateUserSecurity(id, 'status_change', { tenantId });
  if (result.pausedRunIds.length) {
    cancelNewsletterRuns(result.pausedRunIds)
      .catch(error => console.error('[Light plan] Could not cancel newsletter runs:', error));
  }
}
