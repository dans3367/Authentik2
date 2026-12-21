/**
 * Tenant Deletion Service
 *
 * Implements the account deletion flow with a 30-day grace period:
 *
 *   1. requestTenantDeletion  – Owner initiates deletion. Marks tenant pending,
 *      cancels Stripe subscription at period end, invalidates all sessions.
 *   2. cancelTenantDeletion   – Owner cancels deletion during the grace period.
 *      Resumes the subscription if step 1 was what ended it.
 *   3. purgeTenant            – Called by the scheduled worker once the grace
 *      period expires. Ends Stripe billing, hard-deletes the tenant and its
 *      users, and wipes R2 assets. Non-cascaded records are anonymized (not deleted) to preserve
 *      bounce protection and audit history for other tenants.
 *
 * All three functions are designed to be idempotent and safe to retry.
 */

import Stripe from 'stripe';
import { eq, and, or, lte, inArray } from 'drizzle-orm';
import { db } from '../db';
import {
  tenants,
  betterAuthUser,
  betterAuthSession,
  subscriptions,
  shops,
  masterEmailDesign,
  bouncedEmails,
  campaigns,
  newsletters,
  rolePermissions,
  convexNewsletterSends,
  convexNewsletterEvents,
  convexNewsletterStats,
} from '@shared/schema';
import { deleteR2Prefix, deleteImageFromR2 } from '../config/r2';
import {
  invalidateUserSecurity,
  invalidateTenantSecurity,
  invalidateTenantPlanCache,
} from '../utils/userSecurityCache';
import { logActivity } from '../utils/activityLogger';
import { enhancedEmailService } from '../emailService';
import { escapeHtml, renderTaskyEmail, taskyButton, taskyDetails, taskyNote } from '../../shared/taskyEmail';

const GRACE_PERIOD_DAYS = 30;
const GRACE_PERIOD_MS = GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000;

export const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' as any })
  : null;

// Marks a subscription that account deletion set to end, so that cancelling the deletion
// resumes it but leaves alone one the Owner had already chosen to end.
const STRIPE_DELETION_FLAG = 'ended_by_account_deletion';

/** The tenant's real Stripe subscriptions, leaving out locally created placeholder ids. */
async function stripeSubscriptions(tenantId: string) {
  const rows = await db.select().from(subscriptions).where(eq(subscriptions.tenantId, tenantId));
  return rows.filter((sub) => sub.stripeSubscriptionId.startsWith('sub_'));
}

export interface RequestTenantDeletionParams {
  tenantId: string;
  userId: string;
  reason?: string;
}

export interface DeletionStatus {
  pending: boolean;
  requestedAt: Date | null;
  scheduledPurgeAt: Date | null;
  requestedByUserId: string | null;
  reason: string | null;
}

// ─── Status lookup ──────────────────────────────────────────────────────────

export async function getDeletionStatus(tenantId: string): Promise<DeletionStatus> {
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, tenantId),
    columns: {
      deletionRequestedAt: true,
      deletionScheduledAt: true,
      deletionRequestedByUserId: true,
      deletionReason: true,
    },
  });

  return {
    pending: !!tenant?.deletionScheduledAt,
    requestedAt: tenant?.deletionRequestedAt ?? null,
    scheduledPurgeAt: tenant?.deletionScheduledAt ?? null,
    requestedByUserId: tenant?.deletionRequestedByUserId ?? null,
    reason: tenant?.deletionReason ?? null,
  };
}

// ─── Request deletion ───────────────────────────────────────────────────────

export async function requestTenantDeletion(
  params: RequestTenantDeletionParams,
): Promise<DeletionStatus> {
  const { tenantId, userId, reason } = params;
  const now = new Date();
  const scheduledPurgeAt = new Date(now.getTime() + GRACE_PERIOD_MS);

  // 1. Mark tenant pending deletion and deactivate it.
  await db.transaction(async (tx) => {
    await tx
      .update(tenants)
      .set({
        deletionRequestedAt: now,
        deletionScheduledAt: scheduledPurgeAt,
        deletionRequestedByUserId: userId,
        deletionReason: reason ?? null,
        isActive: false,
        updatedAt: now,
      })
      .where(eq(tenants.id, tenantId));
  });

  // 2. Cancel Stripe subscription at period end (best-effort — the purge cancels it for good).
  try {
    for (const sub of stripe ? await stripeSubscriptions(tenantId) : []) {
      if (sub.cancelAtPeriodEnd || sub.status === 'canceled') continue;
      try {
        await stripe!.subscriptions.update(sub.stripeSubscriptionId, {
          cancel_at_period_end: true,
          metadata: { [STRIPE_DELETION_FLAG]: 'true' },
        });
        await db
          .update(subscriptions)
          .set({ cancelAtPeriodEnd: true, updatedAt: now })
          .where(eq(subscriptions.id, sub.id));
      } catch (err) {
        console.error(
          `[TenantDeletion] Failed to cancel Stripe subscription ${sub.stripeSubscriptionId}:`,
          err,
        );
      }
    }
  } catch (err) {
    console.error(`[TenantDeletion] Stripe cleanup error for tenant ${tenantId}:`, err);
  }

  // 3. Invalidate every session in this tenant and bump tokenValidAfter on every user.
  try {
    const tenantUsers = await db
      .select({ id: betterAuthUser.id, email: betterAuthUser.email })
      .from(betterAuthUser)
      .where(eq(betterAuthUser.tenantId, tenantId));

    for (const user of tenantUsers) {
      await db.delete(betterAuthSession).where(eq(betterAuthSession.userId, user.id));
      await db
        .update(betterAuthUser)
        .set({ tokenValidAfter: now, updatedAt: now })
        .where(eq(betterAuthUser.id, user.id));
      invalidateUserSecurity(user.id, 'status_change', { tenantId });
    }

    invalidateTenantSecurity(tenantId);
    invalidateTenantPlanCache(tenantId);

    // 4. Send confirmation email to Owner (best-effort).
    const owner = tenantUsers.find((u) => u.id === userId) || tenantUsers[0];
    if (owner?.email) {
      try {
        await enhancedEmailService.sendCustomEmail(
          owner.email,
          'Your account is scheduled for deletion',
          buildDeletionRequestedEmailHtml(scheduledPurgeAt),
          { metadata: { type: 'account_deletion_requested', tenantId } },
        );
      } catch (err) {
        console.error('[TenantDeletion] Failed to send deletion requested email:', err);
      }
    }
  } catch (err) {
    console.error(`[TenantDeletion] Session invalidation error for tenant ${tenantId}:`, err);
  }

  // 5. Audit log.
  try {
    await logActivity({
      tenantId,
      userId,
      entityType: 'tenant',
      entityId: tenantId,
      activityType: 'deletion_requested',
      description: `Account deletion scheduled for ${scheduledPurgeAt.toISOString()}`,
      metadata: { reason: reason ?? null, scheduledPurgeAt: scheduledPurgeAt.toISOString() },
    });
  } catch (err) {
    console.error('[TenantDeletion] Activity log error:', err);
  }

  return {
    pending: true,
    requestedAt: now,
    scheduledPurgeAt,
    requestedByUserId: userId,
    reason: reason ?? null,
  };
}

// ─── Stripe helpers ─────────────────────────────────────────────────────────

/** Resume the subscriptions that requesting deletion had set to end. */
async function resumeStripeSubscriptions(tenantId: string): Promise<void> {
  if (!stripe) return;
  for (const sub of await stripeSubscriptions(tenantId)) {
    try {
      const current = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
      if (!current.metadata?.[STRIPE_DELETION_FLAG] || current.status === 'canceled') continue;
      await stripe.subscriptions.update(current.id, {
        cancel_at_period_end: false,
        metadata: { [STRIPE_DELETION_FLAG]: '' },
      });
      await db
        .update(subscriptions)
        .set({ cancelAtPeriodEnd: false, updatedAt: new Date() })
        .where(eq(subscriptions.id, sub.id));
    } catch (err) {
      console.error(`[TenantDeletion] Failed to resume Stripe subscription ${sub.stripeSubscriptionId}:`, err);
    }
  }
}

/** End billing immediately. Throws unless every subscription is known to have ended. */
async function cancelStripeSubscriptionsNow(tenantId: string): Promise<void> {
  for (const sub of await stripeSubscriptions(tenantId)) {
    if (!stripe) throw new Error('Stripe is not configured');
    try {
      const current = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
      if (current.status === 'canceled' || current.status === 'incomplete_expired') continue;
      await stripe.subscriptions.cancel(current.id);
    } catch (err: any) {
      if (err?.code !== 'resource_missing') throw err;
    }
  }
}

// ─── Cancel deletion ────────────────────────────────────────────────────────

export async function cancelTenantDeletion(tenantId: string): Promise<DeletionStatus> {
  const now = new Date();

  // Only reactivate tenants that are actually pending — never touch a tenant
  // whose scheduled purge has already run or was never requested.
  const [existing] = await db
    .select({
      deletionRequestedByUserId: tenants.deletionRequestedByUserId,
      deletionScheduledAt: tenants.deletionScheduledAt,
    })
    .from(tenants)
    .where(eq(tenants.id, tenantId));

  if (!existing?.deletionScheduledAt) {
    return {
      pending: false,
      requestedAt: null,
      scheduledPurgeAt: null,
      requestedByUserId: null,
      reason: null,
    };
  }

  await db
    .update(tenants)
    .set({
      deletionRequestedAt: null,
      deletionScheduledAt: null,
      deletionRequestedByUserId: null,
      deletionReason: null,
      isActive: true,
      updatedAt: now,
    })
    .where(eq(tenants.id, tenantId));

  await resumeStripeSubscriptions(tenantId);

  invalidateTenantSecurity(tenantId);
  invalidateTenantPlanCache(tenantId);

  // Notify the Owner that deletion was cancelled.
  try {
    if (existing.deletionRequestedByUserId) {
      const owner = await db.query.betterAuthUser.findFirst({
        where: eq(betterAuthUser.id, existing.deletionRequestedByUserId),
        columns: { email: true },
      });
      if (owner?.email) {
        await enhancedEmailService.sendCustomEmail(
          owner.email,
          'Your account deletion was cancelled',
          buildDeletionCancelledEmailHtml(),
          { metadata: { type: 'account_deletion_cancelled', tenantId } },
        );
      }
    }
  } catch (err) {
    console.error('[TenantDeletion] Failed to send cancellation email:', err);
  }

  try {
    await logActivity({
      tenantId,
      userId: existing.deletionRequestedByUserId || undefined,
      entityType: 'tenant',
      entityId: tenantId,
      activityType: 'deletion_cancelled',
      description: 'Account deletion cancelled by Owner',
    });
  } catch (err) {
    console.error('[TenantDeletion] Activity log error:', err);
  }

  return {
    pending: false,
    requestedAt: null,
    scheduledPurgeAt: null,
    requestedByUserId: null,
    reason: null,
  };
}

// ─── Purge ─────────────────────────────────────────────────────────────────

/**
 * Hard-delete a tenant and every record that references it.
 * Called by the scheduled purge worker after the grace period expires.
 *
 * Steps:
 *   1. Stop Stripe billing. If that fails we keep the tenant and retry on the next
 *      run: without our record of the subscription nobody could stop the charges.
 *   2. Delete all database rows in one transaction, but only if the tenant is still due.
 *   3. Best-effort R2 cleanup, then the final email. Both wait for the delete, so a
 *      failed or cancelled purge never loses files or claims to have finished.
 */
export async function purgeTenant(tenantId: string): Promise<{
  success: boolean;
  r2Deleted: number;
  r2Errors: number;
}> {
  const notPurged = { success: false, r2Deleted: 0, r2Errors: 0 };
  const isDue = and(eq(tenants.id, tenantId), lte(tenants.deletionScheduledAt, new Date()));

  const tenant = await db.query.tenants.findFirst({ where: isDue });
  if (!tenant) {
    console.warn(`[TenantDeletion] Tenant ${tenantId} is not due for purge, skipping`);
    return notPurged;
  }
  console.log(`[TenantDeletion] Starting purge for tenant ${tenantId}`);

  // ── 1. Stop billing ────────────────────────────────────────────────────────
  try {
    await cancelStripeSubscriptionsNow(tenantId);
  } catch (err) {
    console.error(`[TenantDeletion] Could not stop billing for tenant ${tenantId}, will retry:`, err);
    return notPurged;
  }

  // ── 2. Delete the data ─────────────────────────────────────────────────────
  // Read what the later steps need while the rows still exist.
  const tenantUsers = await db
    .select({
      id: betterAuthUser.id,
      email: betterAuthUser.email,
      role: betterAuthUser.role,
      avatarUrl: betterAuthUser.avatarUrl,
    })
    .from(betterAuthUser)
    .where(eq(betterAuthUser.tenantId, tenantId));
  const images = [
    ...(await db
      .select({ logoUrl: shops.logoUrl, bannerUrl: shops.bannerUrl })
      .from(shops)
      .where(eq(shops.tenantId, tenantId))),
    ...(await db
      .select({ logoUrl: masterEmailDesign.logoUrl, bannerUrl: masterEmailDesign.bannerUrl })
      .from(masterEmailDesign)
      .where(eq(masterEmailDesign.tenantId, tenantId))),
  ];

  try {
    const deleted = await db.transaction(async (tx) => {
      // Lock the row and check again, in case the Owner cancelled a moment ago.
      const [due] = await tx.select({ id: tenants.id }).from(tenants).where(isDue).for('update');
      if (!due) return false;

      // Keep bounced addresses, which protect every tenant, but forget where they came
      // from. A bounce can point at this tenant's newsletter or campaign alone.
      await tx
        .update(bouncedEmails)
        .set({ sourceTenantId: null, sourceNewsletterId: null, sourceCampaignId: null })
        .where(
          or(
            eq(bouncedEmails.sourceTenantId, tenantId),
            inArray(
              bouncedEmails.sourceNewsletterId,
              tx.select({ id: newsletters.id }).from(newsletters).where(eq(newsletters.tenantId, tenantId)),
            ),
            inArray(
              bouncedEmails.sourceCampaignId,
              tx.select({ id: campaigns.id }).from(campaigns).where(eq(campaigns.tenantId, tenantId)),
            ),
          ),
        );

      // These tables have a tenant_id but no foreign key, so nothing cascades to them.
      await tx.delete(rolePermissions).where(eq(rolePermissions.tenantId, tenantId));
      await tx.delete(convexNewsletterSends).where(eq(convexNewsletterSends.tenantId, tenantId));
      await tx.delete(convexNewsletterEvents).where(eq(convexNewsletterEvents.tenantId, tenantId));
      await tx.delete(convexNewsletterStats).where(eq(convexNewsletterStats.tenantId, tenantId));

      // Cascades to every table that references tenants.
      await tx.delete(tenants).where(eq(tenants.id, tenantId));
      // Users have no foreign key to tenants either. They go last, once the contacts and
      // newsletters pointing at them are gone. Cascades to their sessions and passwords.
      await tx.delete(betterAuthUser).where(eq(betterAuthUser.tenantId, tenantId));
      return true;
    });
    if (!deleted) {
      console.log(`[TenantDeletion] Tenant ${tenantId} was cancelled before the purge ran, skipping`);
      return notPurged;
    }
  } catch (err) {
    console.error(`[TenantDeletion] Hard delete failed for tenant ${tenantId}:`, err);
    return notPurged;
  }

  for (const user of tenantUsers) invalidateUserSecurity(user.id, 'user_deleted', { tenantId });
  invalidateTenantSecurity(tenantId);
  invalidateTenantPlanCache(tenantId);

  // ── 3. R2 cleanup and final email ──────────────────────────────────────────
  let r2Deleted = 0;
  let r2Errors = 0;
  try {
    const urls = [
      ...images.flatMap((image) => [image.logoUrl, image.bannerUrl]),
      // Avatars are keyed by user, so the tenant prefixes below miss them.
      ...tenantUsers.map((user) => user.avatarUrl),
    ];
    for (const url of urls) {
      if (!url) continue;
      await deleteImageFromR2(url);
      r2Deleted++;
    }

    const prefixes = [
      `card-images/${tenantId}/`,
      `form-headers/${tenantId}/`,
      `newsletter-images/${tenantId}/`,
      `newsletter-logos/${tenantId}/`,
      `newsletter-assets/${tenantId}/`,
    ];
    for (const prefix of prefixes) {
      const result = await deleteR2Prefix(prefix);
      r2Deleted += result.deleted;
      r2Errors += result.errors;
    }
  } catch (err) {
    console.error(`[TenantDeletion] R2 cleanup error for tenant ${tenantId}:`, err);
    r2Errors++;
  }

  const owner =
    tenantUsers.find((user) => user.id === tenant.deletionRequestedByUserId) ||
    tenantUsers.find((user) => user.role === 'Owner');
  if (owner) {
    try {
      await enhancedEmailService.sendCustomEmail(
        owner.email,
        'Your account has been permanently deleted',
        buildDeletionCompletedEmailHtml(tenant.name || 'your account'),
        { metadata: { type: 'account_deletion_completed', tenantId } },
      );
    } catch (err) {
      console.error('[TenantDeletion] Failed to send final deletion email:', err);
    }
  }

  console.log(
    `[TenantDeletion] Purge complete for tenant ${tenantId} — r2Deleted: ${r2Deleted}, r2Errors: ${r2Errors}`,
  );

  return { success: true, r2Deleted, r2Errors };
}

// ─── Email templates ────────────────────────────────────────────────────────

const deletionAppName = () => process.env.APP_NAME || 'Zendwise';
const deletionFooter = 'Didn\u2019t request this? Contact support right away.';

function buildDeletionRequestedEmailHtml(scheduledPurgeAt: Date): string {
  const dateStr = scheduledPurgeAt.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const appName = deletionAppName();
  const baseUrl = process.env.BASE_URL || process.env.FRONTEND_URL || 'https://web.zendwise.work';
  return renderTaskyEmail({
    appName,
    title: 'Your account is scheduled for deletion',
    preheader: `Your account and all its data will be deleted on ${dateStr}. You can still cancel.`,
    tone: 'pink',
    icon: '&#128465;&#65039;',
    eyebrow: 'Deletion scheduled',
    heading: 'Your account is scheduled for deletion',
    intro: 'We received a request to delete your account. Your subscription will cancel at the end of the current billing period, and every active session has been signed out.',
    body: [
      taskyDetails([{ label: 'Permanent deletion on', value: dateStr }]),
      taskyNote(
        'yellow',
        `Changed your mind? You have ${GRACE_PERIOD_DAYS} days.`,
        'Sign back in and choose <strong>Cancel deletion</strong>.',
      ),
      '<div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>',
      taskyButton('Sign in to cancel', `${baseUrl}/auth`),
    ].join('\n'),
    signoff: `<strong style="color:#14151c;">The ${escapeHtml(appName)} Team</strong>`,
    footer: deletionFooter,
  });
}

function buildDeletionCancelledEmailHtml(): string {
  const appName = deletionAppName();
  return renderTaskyEmail({
    appName,
    title: 'Your account deletion was cancelled',
    preheader: 'Good news: your account is fully active again.',
    tone: 'green',
    icon: '&#127881;',
    eyebrow: 'Deletion cancelled',
    heading: 'Welcome back, your account is safe',
    intro: 'The pending deletion of your account has been cancelled. Everything is fully active again, exactly as you left it.',
    body: '',
    signoff: `<strong style="color:#14151c;">The ${escapeHtml(appName)} Team</strong>`,
    footer: deletionFooter,
  });
}

function buildDeletionCompletedEmailHtml(accountName: string): string {
  const appName = deletionAppName();
  return renderTaskyEmail({
    appName,
    title: 'Your account has been permanently deleted',
    preheader: `${accountName} and all its data have been deleted.`,
    tone: 'lilac',
    icon: '&#128075;',
    eyebrow: 'Account deleted',
    heading: 'Your account has been deleted',
    intro: `This confirms that <strong style="color:#14151c;">${escapeHtml(accountName)}</strong> and all of its data have been permanently removed from our systems.`,
    body: '',
    signoff: `Thank you for being part of ${escapeHtml(appName)}.<br><strong style="color:#14151c;">The ${escapeHtml(appName)} Team</strong>`,
    footer: deletionFooter,
  });
}
