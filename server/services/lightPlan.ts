import { and, eq } from 'drizzle-orm';
import { newsletters } from '@shared/schema';
import type { db } from '../db';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Keep the planned date, editor data and audience with the draft. The delivery
// claim checks both status and run ID, so a failed cancellation or an immediate
// re-upgrade cannot send the old job. Only contact Trigger.dev after commit.
export async function pauseNewsletters(tx: Transaction, tenantId: string) {
  const scheduled = and(eq(newsletters.tenantId, tenantId), eq(newsletters.status, 'scheduled'));
  const rows = await tx.select({ run: newsletters.triggerRunId }).from(newsletters).where(scheduled).for('update');
  if (!rows.length) return [];
  await tx.update(newsletters).set({ status: 'draft', triggerRunId: null, updatedAt: new Date() }).where(scheduled);
  return rows.flatMap(row => row.run ? [row.run] : []);
}

export async function cancelNewsletterRuns(ids: string[]) {
  const { runs } = await import('@trigger.dev/sdk/v3');
  for (const id of ids) {
    try {
      await runs.cancel(id);
    } catch (error) {
      console.error('[Light plan] Could not cancel a paused newsletter run:', error);
    }
  }
}
