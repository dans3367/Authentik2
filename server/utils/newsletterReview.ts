import { and, eq, getTableColumns, isNull, sql } from 'drizzle-orm';
import { betterAuthUser, newsletterReviewerSettings, newsletters } from '@shared/schema';
import { getEffectivePermissions, getMembership } from '../middleware/auth-middleware';
import { db } from '../db';

const { reviewerApprovalCode: _privateCode, ...safeColumns } = getTableColumns(newsletters);
export const newsletterResponseColumns = safeColumns;

export async function eligibleReviewer(tenantId: string, id: string) {
  const user = await db.query.betterAuthUser.findFirst({
    where: and(eq(betterAuthUser.id, id), eq(betterAuthUser.tenantId, tenantId), eq(betterAuthUser.isActive, true)),
    columns: { id: true, email: true, firstName: true, lastName: true, name: true, role: true },
  });
  if (!user?.email || !['Manager', 'Administrator', 'Owner'].includes(user.role)) return null;
  if (user.role === 'Owner' && !(await getMembership(user.id))?.validOwner) return null;
  const policy = await getEffectivePermissions(user.role, tenantId);
  return policy['newsletters.view'] && policy['newsletters.send'] ? user : null;
}

// PostgreSQL changes xmin on every update. Compare it inside the write so a
// stale request can't overwrite an edit, recall, decision or another send.
export async function readForTransition(tenantId: string, id: string) {
  const [row] = await db.select({ ...getTableColumns(newsletters), version: sql<string>`xmin::text` })
    .from(newsletters).where(and(eq(newsletters.id, id), eq(newsletters.tenantId, tenantId), isNull(newsletters.deletedAt)));
  return row;
}

type Snapshot = Awaited<ReturnType<typeof readForTransition>>;

export function unchanged(row: Snapshot) {
  return and(eq(newsletters.id, row.id), eq(newsletters.tenantId, row.tenantId),
    isNull(newsletters.deletedAt), sql`xmin::text = ${row.version}`);
}

export function designatedReviewer(tenantId: string, reviewerId: string) {
  return sql`exists (select 1 from ${newsletterReviewerSettings}
    where ${newsletterReviewerSettings.tenantId} = ${tenantId}
    and ${newsletterReviewerSettings.enabled} and ${newsletterReviewerSettings.reviewerId} = ${reviewerId})`;
}

// Recheck the policy in the same statement that reserves delivery. An
// approval is valid only for the locked document and an independent reviewer.
export function canDispatch(row: Snapshot) {
  const approved = row.requiresReviewerApproval && row.reviewStatus === 'approved' &&
    row.reviewedAt && row.reviewerId && row.reviewerId !== row.userId;
  return and(unchanged(row), approved ? undefined : sql`
    coalesce(${newsletters.requiresReviewerApproval}, false) = false
    and not exists (select 1 from ${newsletterReviewerSettings}
      where ${newsletterReviewerSettings.tenantId} = ${row.tenantId} and ${newsletterReviewerSettings.enabled})`);
}

export const changedMessage = { message: 'The newsletter or review settings changed. Refresh and try again.' };
