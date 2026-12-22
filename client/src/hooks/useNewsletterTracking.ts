/**
 * Real-time email tracking hooks.
 *
 * Backed by Convex's emailTracking module which unifies newsletter and
 * individual one-off email events. Hook names retain the "Newsletter"
 * prefix for backwards compat with existing call sites — for newsletter
 * data, pass the newsletter UUID as the campaignId.
 *
 * Refresh via authenticated API reads.
 */

import { useTrackingQuery } from "@/hooks/useTrackingQuery";
import type { Id } from "../../../convex/_generated/dataModel";

export function useNewsletterStats(newsletterId: string | undefined) {
  return useTrackingQuery("getCampaignStats",
    newsletterId ? { campaignId: newsletterId } : "skip"
  );
}

export function useTenantNewsletterStats(tenantId: string | undefined) {
  return useTrackingQuery("getTenantCampaignStats",
    tenantId ? { tenantId, sendType: "newsletter" } : "skip"
  );
}

export function useTenantRecentEvents(
  tenantId: string | undefined,
  limit?: number,
  sendType?: "newsletter" | "individual",
) {
  return useTrackingQuery("getTenantRecentEvents",
    tenantId ? { tenantId, limit, sendType } : "skip",
  );
}

export function useNewsletterSends(
  newsletterId: string | undefined,
  options?: { status?: string; limit?: number }
) {
  return useTrackingQuery("getCampaignSends",
    newsletterId
      ? {
          campaignId: newsletterId,
          status: options?.status,
          limit: options?.limit,
        }
      : "skip"
  );
}

export function useNewsletterEvents(
  newsletterId: string | undefined,
  options?: { eventType?: string; limit?: number }
) {
  return useTrackingQuery("getCampaignEvents",
    newsletterId
      ? {
          campaignId: newsletterId,
          eventType: options?.eventType,
          limit: options?.limit,
        }
      : "skip"
  );
}

export function useEmailTrajectory(trackedSendId: Id<"trackedEmailSends"> | undefined) {
  return useTrackingQuery("getEmailTrajectory",
    trackedSendId ? { trackedSendId } : "skip"
  );
}

export function useStatusBreakdown(newsletterId: string | undefined) {
  return useTrackingQuery("getStatusBreakdown",
    newsletterId ? { campaignId: newsletterId } : "skip"
  );
}
