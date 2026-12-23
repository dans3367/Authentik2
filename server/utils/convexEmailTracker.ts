/**
 * Convex Email Tracker (server-side)
 *
 * Unified live tracking for newsletter campaigns and one-off individual
 * emails. Failed status writes can retry independently of provider delivery.
 */

import type { FunctionArgs } from 'convex/server';
import { getConvexClient, internal } from './convexClient';

export type SendType = 'newsletter' | 'individual';

export function buildCampaignId(sendType: SendType, sourceId: string): string {
    return sendType === 'individual' ? `individual:${sourceId}` : sourceId;
}

export async function initEmailCampaign(params: {
    tenantId: string;
    sendType: SendType;
    campaignId: string;
    totalRecipients: number;
    shopId?: string;
}): Promise<void> {
    try {
        const client = getConvexClient();
        if (!client) return;
        await client.mutation(internal.emailTracking.initEmailCampaign, {
            tenantId: params.tenantId,
            sendType: params.sendType,
            campaignId: params.campaignId,
            totalRecipients: params.totalRecipients,
            shopId: params.shopId,
        });
    } catch (error) {
        await recover({ kind: 'init', args: params }, error);
    }
}

type TrackingBatch = FunctionArgs<typeof internal.emailTracking.trackEmailBatch>;
export type TrackingWrite =
    | { kind: 'batch'; args: TrackingBatch }
    | { kind: 'init'; args: FunctionArgs<typeof internal.emailTracking.initEmailCampaign> }
    | { kind: 'complete'; args: FunctionArgs<typeof internal.emailTracking.completeEmailCampaign> };

async function recover(write: TrackingWrite, error: unknown) {
    console.warn('[ConvexEmailTracker] Scheduling tracking-only retry', write.kind, write.args.campaignId, error);
    try {
        const { retryEmailTracking } = await import('../../src/trigger/retryEmailTracking');
        await retryEmailTracking.trigger(write, { delay: '5s' });
    } catch (queueError) {
        console.error('[ConvexEmailTracker] Could not queue tracking retry', write.kind, write.args.campaignId, queueError);
    }
}

export type TrackedRecipient = TrackingBatch['recipients'][number];

export async function trackEmailBatch({ recipients, ...campaign }: TrackingBatch): Promise<void> {
    const client = getConvexClient();
    if (!client) return;
    for (let start = 0; start < recipients.length; start += 25) {
        const args = { ...campaign, recipients: recipients.slice(start, start + 25) };
        try {
            await client.mutation(internal.emailTracking.trackEmailBatch, args);
        } catch (error) {
            await recover({ kind: 'batch', args }, error);
        }
    }
}

export async function trackEmailCampaignEvent(params: {
    tenantId: string;
    sendType: SendType;
    campaignId: string;
    recipientEmail: string;
    providerMessageId?: string;
    eventType: 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced' | 'complained' | 'unsubscribed' | 'failed' | 'suppressed' | 'reacted';
    metadata?: Record<string, any>;
}): Promise<void> {
    try {
        const client = getConvexClient();
        if (!client) return;
        await client.mutation(internal.emailTracking.trackEmailEvent, {
            tenantId: params.tenantId,
            sendType: params.sendType,
            campaignId: params.campaignId,
            recipientEmail: params.recipientEmail,
            providerMessageId: params.providerMessageId,
            eventType: params.eventType,
            metadata: params.metadata,
        });
    } catch (error) {
        console.error('[ConvexEmailTracker] trackEmailCampaignEvent failed:', error);
    }
}

export async function completeEmailCampaign(params: {
    campaignId: string;
    sentCount: number;
    failedCount: number;
}): Promise<void> {
    try {
        const client = getConvexClient();
        if (!client) return;
        await client.mutation(internal.emailTracking.completeEmailCampaign, {
            campaignId: params.campaignId,
            sentCount: params.sentCount,
            failedCount: params.failedCount,
        });
    } catch (error) {
        await recover({ kind: 'complete', args: params }, error);
    }
}

export async function getCampaignStats(tenantId: string, campaignId: string): Promise<{
    totalRecipients: number;
    sent: number;
    delivered: number;
    opened: number;
    uniqueOpens: number;
    clicked: number;
    uniqueClicks: number;
    bounced: number;
    complained: number;
    failed: number;
    suppressed: number;
    unsubscribed: number;
} | null> {
    try {
        const client = getConvexClient();
        if (!client) return null;

        const stats = await client.query(internal.emailTracking.getCampaignStats, {
            tenantId, campaignId,
        });

        if (!stats) return null;

        return {
            totalRecipients: stats.totalRecipients ?? 0,
            sent: stats.sent ?? 0,
            delivered: stats.delivered ?? 0,
            opened: stats.opened ?? 0,
            uniqueOpens: stats.uniqueOpens ?? 0,
            clicked: stats.clicked ?? 0,
            uniqueClicks: stats.uniqueClicks ?? 0,
            bounced: stats.bounced ?? 0,
            complained: stats.complained ?? 0,
            failed: stats.failed ?? 0,
            suppressed: stats.suppressed ?? 0,
            unsubscribed: stats.unsubscribed ?? 0,
        };
    } catch (error) {
        console.error('[ConvexEmailTracker] getCampaignStats failed:', error);
        return null;
    }
}

export async function getCampaignSends(tenantId: string, campaignId: string, limit: number = 100): Promise<Array<{
    recipientEmail: string;
    recipientId?: string;
    status: string;
    sentAt?: number;
    deliveredAt?: number;
    firstOpenedAt?: number;
    firstClickedAt?: number;
    openCount: number;
    clickCount: number;
    error?: string;
}>> {
    try {
        const client = getConvexClient();
        if (!client) return [];

        const sends = await client.query(internal.emailTracking.getCampaignSends, {
            tenantId, campaignId,
            limit,
        });

        return sends || [];
    } catch (error) {
        console.error('[ConvexEmailTracker] getCampaignSends failed:', error);
        return [];
    }
}

export async function getCampaignEvents(tenantId: string, campaignId: string, limit: number = 50): Promise<Array<{
    recipientEmail: string;
    eventType: string;
    occurredAt: number;
    metadata?: any;
}>> {
    try {
        const client = getConvexClient();
        if (!client) return [];

        const events = await client.query(internal.emailTracking.getCampaignEvents, {
            tenantId, campaignId,
            limit,
        });

        return events || [];
    } catch (error) {
        console.error('[ConvexEmailTracker] getCampaignEvents failed:', error);
        return [];
    }
}
