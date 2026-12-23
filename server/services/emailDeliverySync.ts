import { and, eq, gt, gte, inArray, isNotNull, isNull } from 'drizzle-orm';
import { emailEvents, emailSends } from '@shared/schema';
import type { db } from '../db';
import { buildCampaignId } from '../utils/convexEmailTracker';
import { getConvexClient, internal } from '../utils/convexClient';
import { syncScheduledTask } from './emailSendStatus';

type Delivery = {
  _id: string;
  tenantId: string;
  campaignId: string;
  sendType: string;
  eventType: string;
  providerMessageId?: string;
  occurredAt: number;
  metadata?: { error?: string; message?: string };
};

type Client = NonNullable<ReturnType<typeof getConvexClient>>;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function recordDelivery(tx: Transaction, event: Delivery) {
  if (event.sendType !== 'individual' || !['delivered', 'failed', 'suppressed'].includes(event.eventType) ||
      !event.campaignId.startsWith('individual:') || !event.providerMessageId) return;

  // Claim the transition once, including when two workers see the same event.
  const occurredAt = new Date(event.occurredAt);
  if (!Number.isFinite(occurredAt.getTime())) return;
  const delivered = event.eventType === 'delivered';
  const reason = event.metadata?.error || event.metadata?.message || event.eventType;
  const [send] = await tx.update(emailSends)
    .set({
      status: event.eventType, deliveredAt: delivered ? occurredAt : null,
      errorMessage: delivered ? null : String(reason).slice(0, 1000), updatedAt: new Date(),
    })
    .where(and(
      eq(emailSends.tenantId, event.tenantId),
      eq(emailSends.id, event.campaignId.slice('individual:'.length)),
      eq(emailSends.providerMessageId, event.providerMessageId),
      eq(emailSends.status, 'sent'),
      isNull(emailSends.deliveredAt),
    )).returning();
  if (!send) return;
  await syncScheduledTask(tx, send);
  await tx.insert(emailEvents).values({
    emailSendId: send.id,
    eventType: event.eventType,
    eventData: JSON.stringify({ source: 'convex', eventId: event._id, providerMessageId: event.providerMessageId }),
    occurredAt,
  });
}

async function deliveries(client: Client, tenantId: string, providerMessageIds: string[]) {
  try {
    return await client.query(internal.emailTracking.getIndividualDeliveries, { tenantId, providerMessageIds });
  } catch (error) {
    // While Convex and the API roll out independently the previous gateway
    // only exposes recent events. Never match these by recipient address.
    if (!(error instanceof Error && error.message === 'Tracking service returned 404')) throw error;
    return client.query(internal.emailTracking.getTenantRecentEvents, { tenantId, sendType: 'individual', limit: 100 });
  }
}

const batchSize = 100;
const week = 7 * 24 * 60 * 60 * 1000;

export async function syncEmailDeliveries(database: typeof db, client: Client | null = getConvexClient()) {
  if (!client) return;
  const cutoff = new Date(Date.now() - week);
  let cursor: string | undefined;
  for (;;) {
    const rows = await database.select({
      id: emailSends.id, tenantId: emailSends.tenantId, providerMessageId: emailSends.providerMessageId,
    }).from(emailSends).where(and(
      eq(emailSends.status, 'sent'), isNull(emailSends.deliveredAt), isNotNull(emailSends.providerMessageId),
      inArray(emailSends.emailType, ['scheduled', 'yearly_contact', 'individual']),
      gte(emailSends.sentAt, cutoff),
      cursor ? gt(emailSends.id, cursor) : undefined,
    )).orderBy(emailSends.id).limit(batchSize);
    if (!rows.length) return;

    const tenants = new Map<string, Map<string, string>>();
    for (const row of rows) {
      if (!row.providerMessageId) continue;
      const sends = tenants.get(row.tenantId) ?? new Map<string, string>();
      // A message and its CC recipients share a provider ID. Only the primary
      // send has its own matching Convex campaign.
      sends.set(buildCampaignId('individual', row.id), row.providerMessageId);
      tenants.set(row.tenantId, sends);
    }
    for (const [tenantId, sends] of tenants) {
      try {
        const events = await deliveries(client, tenantId, [...new Set(sends.values())]);
        for (const event of events) {
          if (event.tenantId !== tenantId || !event.providerMessageId ||
              sends.get(event.campaignId) !== event.providerMessageId) continue;
          await database.transaction(tx => recordDelivery(tx, event));
        }
      } catch (error) {
        console.error('[Email delivery sync] Failed to reconcile tenant', tenantId, error);
      }
    }
    if (rows.length < batchSize) return;
    cursor = rows[rows.length - 1].id;
  }
}
