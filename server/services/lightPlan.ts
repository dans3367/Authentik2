import { and, eq } from 'drizzle-orm';
import { newsletters } from '@shared/schema';
import { db } from '../db';
import { syncNewsletterToConvex } from '../utils/convexNewsletterListSync';

/**
 * Put a tenant's scheduled newsletters back to draft. Their runs already wait at
 * Trigger.dev and would otherwise still send after a move to Light. The drafts keep
 * their content, so an upgrade only needs a new date.
 */
export async function unscheduleNewsletters(tenantId: string) {
  const scheduled = await db.query.newsletters.findMany({
    where: and(eq(newsletters.tenantId, tenantId), eq(newsletters.status, 'scheduled')),
  });
  if (!scheduled.length) return;

  const { runs } = await import('@trigger.dev/sdk/v3');
  for (const newsletter of scheduled) {
    try {
      // If the run cannot be cancelled it will still send, so leave it showing as scheduled.
      if (newsletter.triggerRunId) await runs.cancel(newsletter.triggerRunId);
      const change = { status: 'draft', scheduledAt: null, triggerRunId: null, updatedAt: new Date() };
      await db.update(newsletters).set(change)
        .where(and(eq(newsletters.id, newsletter.id), eq(newsletters.status, 'scheduled')));
      syncNewsletterToConvex({ ...newsletter, ...change });
    } catch (error) {
      console.error(`[Light plan] Could not unschedule newsletter ${newsletter.id}:`, error);
    }
  }
}
