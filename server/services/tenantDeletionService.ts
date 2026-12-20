/**
 * Tenant Deletion Service
 *
 * Implements the account deletion flow with a 30-day grace period:
 *
 *   1. requestTenantDeletion  – Owner initiates deletion. Marks tenant pending,
 *      cancels Stripe subscription at period end, invalidates all sessions.
 *   2. cancelTenantDeletion   – Owner cancels deletion during the grace period.
 *   3. purgeTenant            – Called by the scheduled worker once the grace
 *      period expires. Hard-deletes the tenant (DB cascade) and wipes R2
 *      assets. Non-cascaded records are anonymized (not deleted) to preserve
 *      bounce protection and audit history for other tenants.
 *
 * All three functions are designed to be idempotent and safe to retry.
 */

import Stripe from 'stripe';
import { eq, and } from 'drizzle-orm';
import { db } from '../db';
import {
  tenants,
  betterAuthUser,
  betterAuthSession,
  subscriptions,
  shops,
  masterEmailDesign,
  bouncedEmails,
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

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' as any })
  : null;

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

  // 2. Cancel Stripe subscription at period end (best-effort — log but don't fail).
  try {
    const tenantSubscriptions = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.tenantId, tenantId));

    if (stripe) {
      for (const sub of tenantSubscriptions) {
        if (sub.stripeSubscriptionId) {
          try {
            await stripe.subscriptions.update(sub.stripeSubscriptionId, {
              cancel_at_period_end: true,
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
 *   1. Send final "account deleted" email to the Owner (while we still have the email).
 *   2. Best-effort R2 cleanup: known URLs first, then tenant-scoped prefixes.
 *   3. Anonymize non-cascaded rows (activity_logs, bounced_emails, Convex mirrors).
 *   4. DELETE FROM tenants → DB fans out via FK cascade to ~40 tables.
 *   5. Return cleanup stats for logging/monitoring.
 */
export async function purgeTenant(tenantId: string): Promise<{
  success: boolean;
  r2Deleted: number;
  r2Errors: number;
}> {
  console.log(`[TenantDeletion] Starting purge for tenant ${tenantId}`);

  // ── 1. Final email (before we lose the Owner's email address) ──────────────
  let ownerEmail: string | undefined;
  try {
    const tenantInfo = await db.query.tenants.findFirst({
      where: eq(tenants.id, tenantId),
      columns: { name: true, deletionRequestedByUserId: true },
    });

    if (tenantInfo?.deletionRequestedByUserId) {
      const owner = await db.query.betterAuthUser.findFirst({
        where: eq(betterAuthUser.id, tenantInfo.deletionRequestedByUserId),
        columns: { email: true },
      });
      ownerEmail = owner?.email;
    }
    if (!ownerEmail) {
      // Fall back to any Owner in the tenant.
      const anyOwner = await db
        .select({ email: betterAuthUser.email })
        .from(betterAuthUser)
        .where(and(eq(betterAuthUser.tenantId, tenantId), eq(betterAuthUser.role, 'Owner')))
        .limit(1);
      ownerEmail = anyOwner[0]?.email;
    }

    if (ownerEmail) {
      try {
        await enhancedEmailService.sendCustomEmail(
          ownerEmail,
          'Your account has been permanently deleted',
          buildDeletionCompletedEmailHtml(tenantInfo?.name || 'your account'),
          { metadata: { type: 'account_deletion_completed', tenantId } },
        );
      } catch (err) {
        console.error('[TenantDeletion] Failed to send final deletion email:', err);
      }
    }
  } catch (err) {
    console.error('[TenantDeletion] Final email lookup failed:', err);
  }

  // ── 2. R2 cleanup ──────────────────────────────────────────────────────────
  let r2Deleted = 0;
  let r2Errors = 0;

  try {
    // 2a. Known, directly-stored image URLs (shops, master_email_design).
    const tenantShops = await db
      .select({ logoUrl: shops.logoUrl, bannerUrl: shops.bannerUrl })
      .from(shops)
      .where(eq(shops.tenantId, tenantId));

    for (const shop of tenantShops) {
      if (shop.logoUrl) {
        await deleteImageFromR2(shop.logoUrl);
        r2Deleted++;
      }
      if (shop.bannerUrl) {
        await deleteImageFromR2(shop.bannerUrl);
        r2Deleted++;
      }
    }

    const designs = await db
      .select({ logoUrl: masterEmailDesign.logoUrl, bannerUrl: masterEmailDesign.bannerUrl })
      .from(masterEmailDesign)
      .where(eq(masterEmailDesign.tenantId, tenantId));

    for (const design of designs) {
      if (design.logoUrl) {
        await deleteImageFromR2(design.logoUrl);
        r2Deleted++;
      }
      if (design.bannerUrl) {
        await deleteImageFromR2(design.bannerUrl);
        r2Deleted++;
      }
    }

    // 2b. Tenant-scoped prefixes — catches card images, newsletter images,
    //     newsletter logos, and newsletter asset rehosts.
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

    // 2c. User avatars — keyed by userId, not tenantId. Delete each user's avatar individually.
    const tenantUsers = await db
      .select({ avatarUrl: betterAuthUser.avatarUrl })
      .from(betterAuthUser)
      .where(eq(betterAuthUser.tenantId, tenantId));

    for (const user of tenantUsers) {
      if (user.avatarUrl) {
        await deleteImageFromR2(user.avatarUrl);
        r2Deleted++;
      }
    }
  } catch (err) {
    console.error(`[TenantDeletion] R2 cleanup error for tenant ${tenantId}:`, err);
    r2Errors++;
  }

  // ── 3. Handle non-cascaded records ─────────────────────────────────────────
  // Note: activity_logs.tenantId is NOT NULL with FK CASCADE, so those rows
  // will be wiped automatically by the tenant delete (step 4). Preserving
  // them across tenant deletion would require making tenantId nullable.
  //
  // bounced_emails: the FK has no ON DELETE action, so we MUST null these
  // refs before deleting the tenant or the delete will fail. Keeping the
  // rows preserves the global bounce suppression list for other tenants.
  try {
    await db
      .update(bouncedEmails)
      .set({
        sourceTenantId: null,
        sourceNewsletterId: null,
        sourceCampaignId: null,
      })
      .where(eq(bouncedEmails.sourceTenantId, tenantId));
  } catch (err) {
    console.error('[TenantDeletion] bounced_emails anonymize error:', err);
  }

  // role_permissions: no FK, delete outright (tenant-specific config)
  try {
    await db.delete(rolePermissions).where(eq(rolePermissions.tenantId, tenantId));
  } catch (err) {
    console.error('[TenantDeletion] role_permissions cleanup error:', err);
  }

  // Convex mirror tables: no FK, manual cascade
  try {
    await db.delete(convexNewsletterSends).where(eq(convexNewsletterSends.tenantId, tenantId));
    await db.delete(convexNewsletterEvents).where(eq(convexNewsletterEvents.tenantId, tenantId));
    await db.delete(convexNewsletterStats).where(eq(convexNewsletterStats.tenantId, tenantId));
  } catch (err) {
    console.error('[TenantDeletion] Convex mirror cleanup error:', err);
  }

  // ── 4. Hard delete the tenant row ──────────────────────────────────────────
  // DB FK cascade fans this out to shops, contacts, newsletters, forms, etc.
  try {
    await db.delete(tenants).where(eq(tenants.id, tenantId));
  } catch (err) {
    console.error(`[TenantDeletion] Hard delete failed for tenant ${tenantId}:`, err);
    return { success: false, r2Deleted, r2Errors };
  }

  invalidateTenantSecurity(tenantId);
  invalidateTenantPlanCache(tenantId);

  // ── 5. Final audit log (anonymous — tenant is gone, so no tenantId/userId) ──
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
        'Sign back in and choose <strong>Cancel deletion</strong> under Profile &rarr; Danger Zone.',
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
