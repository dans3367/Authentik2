import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useRealtimeNewsletters } from "@/hooks/useRealtimeNewsletters";
import { apiRequest } from "@/lib/queryClient";
import type { LibraryItem } from "@/utils/newsletter-report";
import { NewsletterCard } from "@/components/ui/newsletter-card";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useAppSelector } from "@/store";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowUpRight } from "lucide-react";

type NewsletterSummary = Pick<LibraryItem,
  "id" | "title" | "subject" | "status" | "recipientType" | "recipientCount" |
  "uniqueOpenCount" | "opens" | "clickCount" | "sentAt" | "scheduledAt" | "updatedAt" | "createdAt"
>;

type FilterKey = "all" | "sent" | "scheduled" | "draft" | "live";

const FILTERS: Record<FilterKey, string> = {
  all: "newsletter.ui.all",
  sent: "newsletter.status.sent",
  scheduled: "newsletter.status.scheduled",
  draft: "newsletter.status.draft",
  live: "newsletter.status.sending",
};

const STATUS_KEYS: Record<string, string> = {
  pending_review: "pendingReview",
  ready_to_send: "readyToSend",
};

const DRAFT_STATUSES = new Set(["draft", "ready_to_send", "pending_review"]);

function matchesFilter(item: NewsletterSummary, filter: FilterKey): boolean {
  switch (filter) {
    case "all":
      return true;
    case "sent":
      return item.status === "sent";
    case "scheduled":
      return item.status === "scheduled";
    case "draft":
      return DRAFT_STATUSES.has(item.status);
    case "live":
      return item.status === "sending";
  }
}

function RateBar({ value, label }: { value: number | null; label: string }) {
  const pct = value == null ? null : Math.max(0, Math.min(100, value));
  return (
    <span className="db-rate">
      <span className="db-label">{label}</span>
      {pct == null ? (
        "—"
      ) : (
        <>
          <span className="db-track">
            <span style={{ width: `${pct}%` }} />
          </span>
          {pct.toFixed(1)}%
        </>
      )}
    </span>
  );
}

function getRates(item: NewsletterSummary) {
  if (item.status !== "sent" || !item.recipientCount) {
    return { openRate: null as number | null, clickRate: null as number | null };
  }
  const openRate = ((item.opens ?? item.uniqueOpenCount ?? 0) / item.recipientCount) * 100;
  const clickRate = ((item.clickCount ?? 0) / item.recipientCount) * 100;
  return { openRate, clickRate };
}

function timestamp(item: NewsletterSummary) {
  return new Date(item.sentAt ?? item.scheduledAt ?? item.updatedAt ?? item.createdAt ?? 0).getTime();
}

const MAX_ROWS = 6;

export function NewsletterStatsCard() {
  const { t, i18n } = useTranslation();
  const { user } = useReduxAuth();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);

  // The saved list is available even when live tracking is offline.
  const { data, isLoading, refetch } = useQuery<{ newsletters: NewsletterSummary[] }>({
    queryKey: ["/api/newsletters", "dashboard", user?.tenantId, user?.id, user?.role, selectedShopId],
    queryFn: async ({ signal }) => {
      const response = await apiRequest("GET", "/api/newsletters?emailType=newsletter&view=dashboard", undefined, { signal });
      return response.json();
    },
    enabled: !!user,
    staleTime: 5000,
    retry: 1,
  });
  const { newsletters: items } = useRealtimeNewsletters(data?.newsletters, user?.tenantId, selectedShopId);

  const [filter, setFilter] = useState<FilterKey>("all");

  const sorted = useMemo(() => {
    const rank: Record<string, number> = {
      sending: 0,
      scheduled: 1,
      sent: 2,
      ready_to_send: 3,
      pending_review: 3,
      draft: 4,
    };
    return [...items].sort((a, b) => {
      const ra = rank[a.status] ?? 5;
      const rb = rank[b.status] ?? 5;
      if (ra !== rb) return ra - rb;
      return timestamp(b) - timestamp(a);
    });
  }, [items]);

  const filtered = useMemo(() => sorted.filter((item) => matchesFilter(item, filter)), [sorted, filter]);

  const rows = filtered.slice(0, MAX_ROWS);
  const total = sorted.length;

  if (!total && !isLoading) {
    if (data) return <NewsletterCard />;
    return (
      <Card className="db-card db-start" role="alert">
        <h2>{t("newsletter.error.loadFailed")}</h2>
        <button className="nl-btn" onClick={() => refetch()}>{t("newsletter.error.tryAgain")}</button>
      </Card>
    );
  }

  const loading = isLoading && !total;

  const openLabel = t("newsletter.ui.rate");
  const clickLabel = t("newsletter.view.clickRate");
  const recipientsLabel = t("newsletter.view.recipients");

  return (
    <Card className="db-card db-recent">
      <div className="db-heading db-head">
        <h3 className="db-title">
          {t("dashboard.home.recent")}
          {!loading && <span className="db-count">{total}</span>}
        </h3>
        <div className="db-seg" role="group" aria-label={t("dashboard.home.recent")}>
          {(Object.keys(FILTERS) as FilterKey[]).map((key) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {t(FILTERS[key])}
            </button>
          ))}
        </div>
        <Link className="db-link" href="/newsletter">
          {t("dashboard.home.viewAll")} <ArrowUpRight size={15} />
        </Link>
      </div>
      {loading ? (
        <div className="space-y-2 p-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-12 rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="text-center py-12">{t("dashboard.home.empty")}</p>
      ) : (
        <div className="db-list">
          <div className="db-row db-columns" aria-hidden>
            <span>{t("newsletter.ui.name")}</span>
            <span>{t("newsletter.ui.status")}</span>
            <span>{recipientsLabel}</span>
            <span>{openLabel}</span>
            <span>{clickLabel}</span>
          </div>
          {rows.map((item) => {
            const { openRate, clickRate } = getRates(item);
            const date = item.sentAt ?? item.scheduledAt;
            const audience =
              item.recipientType === "tags"
                ? t("dashboard.home.audienceTags")
                : item.recipientType === "selected"
                  ? t("dashboard.home.audienceSelected")
                  : t("dashboard.home.audienceAll");
            return (
              <Link key={item.id} href={`/newsletters/${item.id}`} className="db-row">
                <span className="db-subject">
                  <strong>{item.title || item.subject || t("newsletter.ui.untitled")}</strong>
                  <small>
                    {audience}
                    {date &&
                      " · " +
                        new Date(date).toLocaleString(i18n.language, {
                          month: "short",
                          day: "numeric",
                          ...(item.status === "scheduled" ? { hour: "numeric", minute: "2-digit" } : {}),
                        })}
                  </small>
                </span>
                <span className="db-status" data-status={item.status}>
                  {t("newsletter.status." + (STATUS_KEYS[item.status] ?? item.status), item.status)}
                </span>
                <span className="db-recipients">
                  <span className="db-label">{recipientsLabel}</span>
                  {item.recipientCount ? item.recipientCount.toLocaleString(i18n.language) : "—"}
                </span>
                <RateBar value={openRate} label={openLabel} />
                <RateBar value={clickRate} label={clickLabel} />
                <ArrowUpRight size={17} />
              </Link>
            );
          })}
        </div>
      )}
    </Card>
  );
}
