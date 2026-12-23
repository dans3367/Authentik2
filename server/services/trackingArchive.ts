import { inArray, sql } from "drizzle-orm";
import type { db } from "../db";
import {
  newsletters,
  convexNewsletterStats as stats,
  convexNewsletterSends as sends,
  convexNewsletterEvents as events,
} from "@shared/schema";
import { getArchiveClient, internal } from "../utils/convexClient";

const date = (ms?: number) => (ms == null ? null : new Date(ms));
const archive = internal.archive;

// Serialise snapshots across API replicas. After commit, the receipt only clears
// unchanged versions. A failed receipt replays the same upserts on the next tick.
export async function syncTrackingArchive(database: typeof db, client = getArchiveClient()) {
  if (!client) return;
  for (let page = 0; page < 20; page++) {
    const receipt = await database.transaction(async (tx) => {
      const [lock] = await tx.execute(
        sql`select pg_try_advisory_xact_lock(hashtext('newsletter-archive')) as acquired`,
      );
      if (!lock.acquired) return null;
      const batch = await client.query(archive.readBatch, {});
      const all = [...batch.stats, ...batch.sends, ...batch.events];
      if (!all.length) return null;
      const ids = [...new Set(all.map((r) => r.campaignId))];
      // A deleted tenant's data must never be recreated by an overdue archive.
      const owners = await tx
        .select({ id: newsletters.id, tenantId: newsletters.tenantId })
        .from(newsletters)
        .where(inArray(newsletters.id, ids))
        .for("key share");
      const tenants = new Map(owners.map((row) => [row.id, row.tenantId]));
      const owned = (row: (typeof all)[number]) => tenants.get(row.campaignId) === row.tenantId;
      if (all.some((row) => !owned(row)))
        console.warn("[Tracking archive] Quarantined records without a matching SQL newsletter");

      const summaries = batch.stats.filter(owned).map((row) => ({
        convexId: row._id,
        newsletterId: row.campaignId,
        tenantId: row.tenantId,
        status: row.status,
        totalRecipients: row.totalRecipients,
        queued: row.queued,
        sent: row.sent,
        delivered: row.delivered,
        opened: row.opened,
        uniqueOpens: row.uniqueOpens,
        clicked: row.clicked,
        uniqueClicks: row.uniqueClicks,
        bounced: row.bounced,
        complained: row.complained,
        failed: row.failed,
        suppressed: row.suppressed ?? 0,
        unsubscribed: row.unsubscribed,
        startedAt: date(row.startedAt),
        completedAt: date(row.completedAt),
        lastEventAt: date(row.lastEventAt),
        createdAt: date(row.originalCreatedAt ?? row._creationTime),
      }));
      if (summaries.length)
        await tx
          .insert(stats)
          .values(summaries)
          .onConflictDoUpdate({
            target: stats.newsletterId,
            setWhere: sql`${stats.tenantId} = excluded.tenant_id`,
            set: {
              convexId: sql`excluded.convex_id`,
              status: sql`excluded.status`,
              totalRecipients: sql`excluded.total_recipients`,
              queued: sql`excluded.queued`,
              sent: sql`excluded.sent`,
              delivered: sql`excluded.delivered`,
              opened: sql`excluded.opened`,
              uniqueOpens: sql`excluded.unique_opens`,
              clicked: sql`excluded.clicked`,
              uniqueClicks: sql`excluded.unique_clicks`,
              bounced: sql`excluded.bounced`,
              complained: sql`excluded.complained`,
              failed: sql`excluded.failed`,
              suppressed: sql`excluded.suppressed`,
              unsubscribed: sql`excluded.unsubscribed`,
              startedAt: sql`excluded.started_at`,
              completedAt: sql`excluded.completed_at`,
              lastEventAt: sql`excluded.last_event_at`,
              updatedAt: new Date(),
            },
          });

      const recipients = batch.sends.filter(owned).map((row) => ({
        convexId: row._id,
        tenantId: row.tenantId,
        newsletterId: row.campaignId,
        groupUUID: row.groupUUID ?? row.campaignId,
        recipientEmail: row.recipientEmail,
        recipientId: row.recipientId,
        recipientName: row.recipientName,
        providerMessageId: row.providerMessageId,
        status: row.status,
        error: row.error,
        sentAt: date(row.sentAt),
        deliveredAt: date(row.deliveredAt),
        firstOpenedAt: date(row.firstOpenedAt),
        lastOpenedAt: date(row.lastOpenedAt),
        firstClickedAt: date(row.firstClickedAt),
        openCount: row.openCount,
        clickCount: row.clickCount,
        createdAt: date(row.originalCreatedAt ?? row._creationTime),
      }));
      if (recipients.length)
        await tx
          .insert(sends)
          .values(recipients)
          .onConflictDoUpdate({
            target: sends.convexId,
            setWhere: sql`${sends.tenantId} = excluded.tenant_id`,
            set: {
              providerMessageId: sql`excluded.provider_message_id`,
              status: sql`excluded.status`,
              error: sql`excluded.error`,
              sentAt: sql`excluded.sent_at`,
              deliveredAt: sql`excluded.delivered_at`,
              firstOpenedAt: sql`excluded.first_opened_at`,
              lastOpenedAt: sql`excluded.last_opened_at`,
              firstClickedAt: sql`excluded.first_clicked_at`,
              openCount: sql`excluded.open_count`,
              clickCount: sql`excluded.click_count`,
              updatedAt: new Date(),
            },
          });

      const history = batch.events.filter(owned).map((row) => ({
        convexId: row._id,
        tenantId: row.tenantId,
        newsletterId: row.campaignId,
        newsletterSendId: row.trackedSendId,
        recipientEmail: row.recipientEmail,
        providerMessageId: row.providerMessageId,
        eventType: row.eventType,
        metadata: row.metadata,
        occurredAt: new Date(row.occurredAt),
        createdAt: date(row.originalCreatedAt ?? row._creationTime),
      }));
      if (history.length) await tx.insert(events).values(history).onConflictDoNothing({ target: events.convexId });

      return {
        stats: batch.stats.map((row) => ({ id: row._id, version: row.version ?? 0, stored: owned(row) })),
        sends: batch.sends.map((row) => ({ id: row._id, version: row.version ?? 0, stored: owned(row) })),
        events: batch.events.map((row) => ({ id: row._id, stored: owned(row) })),
      };
    });
    if (!receipt) break;
    await client.mutation(archive.acknowledge, receipt);
    if (Math.max(receipt.stats.length, receipt.sends.length, receipt.events.length) < 100) break;
  }
  await client.mutation(archive.prune, {});
}
