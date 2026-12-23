import { useMemo } from "react";
import { useTrackingQuery } from "@/hooks/useTrackingQuery";
import type { LibraryItem } from "@/utils/newsletter-report";

// PostgreSQL owns the list and historical summaries. Only live campaigns need an overlay.
export function useRealtimeNewsletters<T extends Pick<LibraryItem, "id"> & Partial<LibraryItem>>(
  items: T[] | undefined,
  tenantId: string | undefined,
) {
  const campaignIds = (items ?? [])
    .filter(
      (n) =>
        n.status === "sending" || (n.status === "sent" && n.sentAt && Date.now() - +new Date(n.sentAt) < 86400000),
    )
    .map((n) => n.id);
  const active = new Set(campaignIds);
  // A deployment may still be filling its SQL archive. Load missing history once, without polling it.
  const missing = (items ?? [])
    .filter((n) => n.status === "sent" && n.delivered == null && !active.has(n.id))
    .map((n) => n.id);
  const history = useTrackingQuery(
    "getTenantCampaignStats",
    tenantId && missing.length ? { tenantId, campaignIds: missing, sendType: "newsletter" } : "skip",
  );
  const live = useTrackingQuery(
    "getTenantCampaignStats",
    tenantId && campaignIds.length ? { tenantId, campaignIds, sendType: "newsletter" } : "skip",
    true,
  );
  const newsletters = useMemo(() => {
    if (!live?.length && !history?.length) return items ?? [];
    const byId = new Map([...(history ?? []), ...(live ?? [])].map((stats) => [stats.campaignId, stats]));
    return (items ?? []).map((item) => {
      const stats = byId.get(item.id);
      return stats
        ? {
            ...item,
            recipientCount: stats.totalRecipients,
            delivered: stats.delivered,
            opens: stats.uniqueOpens,
            totalOpens: stats.opened,
            clickCount: stats.uniqueClicks,
          }
        : item;
    });
  }, [items, live, history]);
  return { newsletters };
}
