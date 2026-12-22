/**
 * Real-time Newsletter List Hook
 *
 * Merges TanStack Query data (primary) with Convex real-time data (overlay)
 * to refresh kanban data through the authenticated API.
 *
 * Fallback: If Convex is unavailable, returns TanStack data as-is.
 */

import { useMemo } from "react";
import { useTrackingQuery } from "@/hooks/useTrackingQuery";
import { useTenantNewsletterStats } from "./useNewsletterTracking";
import type { NewsletterWithUser } from "@shared/schema";

type NewsletterListItem = NewsletterWithUser & {
  delivered?: number;
  opens?: number;
  totalOpens?: number;
  publishedAt?: string | null;
  webSlug?: string | null;
};

/**
 * Merge TanStack Query newsletters with Convex real-time data.
 *
 * @param tanstackNewsletters - The newsletters fetched via TanStack Query (existing, unchanged)
 * @param tenantId - Current user's tenant ID
 * @param shopId - Selected shop ID (null/undefined for all shops)
 * @param archived - Whether we're looking at the archived view
 * @param emailType - Filter by email type ('newsletter' or 'promotion')
 */
export function useRealtimeNewsletters(
  tanstackNewsletters: NewsletterListItem[] | undefined,
  tenantId: string | undefined,
  shopId?: string | null,
  archived?: boolean,
  emailType?: string,
) {
  // Subscribe to Convex real-time list items
  const convexItems = useTrackingQuery("listByTenant",
    tenantId 
      ? { tenantId, shopId: shopId ?? undefined, archived: archived ?? false, emailType: emailType ?? "newsletter" } 
      : "skip",
  );

  // Subscribe to live metrics for sending newsletters
  const tenantStats = useTenantNewsletterStats(tenantId);

  const merged = useMemo(() => {
    const base = tanstackNewsletters ?? [];

    // If Convex data isn't loaded yet, return TanStack data as-is
    if (!convexItems) return base;

    // Build a map of Convex items by newsletterId for O(1) lookup
    const convexMap = new Map(convexItems.map((item) => [item.newsletterId, item]));

    // Overlay mutable fields from Convex onto TanStack items
    const updatedItems = base.map((newsletter) => {
      const convexItem = convexMap.get(newsletter.id);
      if (!convexItem) return newsletter;

      // Remove from convexMap so we can detect Convex-only items below
      convexMap.delete(newsletter.id);

      // A delayed mirror must not undo a newer approval, recall or rejection.
      if (newsletter.updatedAt && new Date(newsletter.updatedAt).getTime() >= convexItem.updatedAt) return newsletter;

      // Overlay kanban-visible mutable fields
      return {
        ...newsletter,
        title: convexItem.title,
        subject: convexItem.subject,
        status: convexItem.status,
        recipientCount: convexItem.recipientCount,
        openCount: convexItem.openCount,
        uniqueOpenCount: convexItem.uniqueOpenCount,
        clickCount: convexItem.clickCount,
        reviewStatus: convexItem.reviewStatus ?? newsletter.reviewStatus,
        reviewerId: convexItem.reviewerId ?? newsletter.reviewerId,
        reviewNotes: convexItem.reviewNotes ?? newsletter.reviewNotes,
        scheduledAt: convexItem.scheduledAt
          ? new Date(convexItem.scheduledAt)
          : null,
        sentAt: convexItem.sentAt ? new Date(convexItem.sentAt) : null,
        archivedAt: convexItem.archivedAt
          ? new Date(convexItem.archivedAt)
          : null,
        recipientType: convexItem.recipientType ?? newsletter.recipientType,
      };
    });

    // Filter out items that appear deleted/archived in Convex but are still in TanStack cache.
    // Because `listByTenant` is called with a fixed `archived` flag, the Convex query
    // *omits* rows whose archived state doesn't match. So a missing Convex entry can mean
    // either "not tracked in Convex" OR "filtered out because it just got archived/unarchived".
    // We disambiguate by also honouring the TanStack row's own `archivedAt`.
    const filtered = updatedItems.filter((n) => {
      const convexItem = convexItems.find((c) => c.newsletterId === n.id);

      if (convexItem) {
        if (convexItem.deletedAt) return false;
        if (!archived && convexItem.archivedAt) return false;
        if (archived && !convexItem.archivedAt) return false;
        return true;
      }

      // No Convex row matched the current view's archived filter. Trust the TanStack
      // row's archivedAt so a freshly (un)archived item drops out of the wrong view
      // even before Convex's subscription catches up.
      const tanstackArchived = !!n.archivedAt;
      if (!archived && tanstackArchived) return false;
      if (archived && !tanstackArchived) return false;
      return true;
    });

    // Add Convex-only items (created by other users since last TanStack fetch)
    // remaining items in convexMap were not in TanStack data
    const convexOnlyItems: NewsletterListItem[] = [];
    convexMap.forEach((item) => {
      convexOnlyItems.push({
        id: item.newsletterId,
        tenantId: item.tenantId,
        userId: "", // Not available from Convex mirror
        title: item.title,
        subject: item.subject,
        content: "", // Not stored in Convex mirror
        status: item.status,
        emailType: item.emailType,
        recipientType: item.recipientType ?? "all",
        recipientCount: item.recipientCount,
        openCount: item.openCount,
        uniqueOpenCount: item.uniqueOpenCount,
        clickCount: item.clickCount,
        reviewStatus: item.reviewStatus ?? null,
        reviewerId: item.reviewerId ?? null,
        reviewNotes: item.reviewNotes ?? null,
        scheduledAt: item.scheduledAt ? new Date(item.scheduledAt) : null,
        sentAt: item.sentAt ? new Date(item.sentAt) : null,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
        archivedAt: item.archivedAt ? new Date(item.archivedAt) : null,
        deletedAt: null,
        reactionsEnabled: true,
        publishToBlog: true,
        requiresReviewerApproval: false,
        selectedContactIds: null,
        selectedTagIds: null,
        puckData: null,
        triggerRunId: null,
        reviewerApprovalCode: null,
        reviewedAt: null,
        publishedAt: null,
        webSlug: null,
        user: {
          id: "",
          email: "",
          name: [item.authorFirstName, item.authorLastName]
            .filter(Boolean)
            .join(" ") || "Unknown",
          firstName: item.authorFirstName ?? null,
          lastName: item.authorLastName ?? null,
        } as any,
      } as any);
    });

    return [...filtered, ...convexOnlyItems];
  }, [tanstackNewsletters, convexItems, archived]);

  // Tracking can arrive before the list mirror, or for a campaign missing from it.
  const newsletters = useMemo(() => {
    if (!tenantStats?.length) return merged;
    const statsById = new Map(tenantStats.map(stats => [stats.campaignId, stats]));
    return merged.map(item => {
      const stats = statsById.get(item.id);
      if (!stats) return item;
      return {
        ...item,
        recipientCount: stats.totalRecipients,
        delivered: stats.delivered,
        opens: stats.uniqueOpens,
        totalOpens: stats.opened,
        clickCount: stats.uniqueClicks,
      };
    });
  }, [merged, tenantStats]);

  return {
    newsletters,
    isRealtime: convexItems !== undefined,
  };
}
