import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useQuery as useConvexQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useAppSelector } from "@/store";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowUpRight, Newspaper } from "lucide-react";

type NewsletterItem = {
  _id: string;
  newsletterId: string;
  title: string;
  subject: string;
  status: string;
  emailType: string;
  recipientCount: number;
  openCount: number;
  uniqueOpenCount: number;
  clickCount: number;
  scheduledAt?: number;
  sentAt?: number;
  createdAt: number;
  updatedAt: number;
  recipientType?: string;
};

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

function matchesFilter(item: NewsletterItem, filter: FilterKey): boolean {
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

function getRates(item: NewsletterItem) {
  if (item.status !== "sent" || !item.recipientCount) {
    return { openRate: null as number | null, clickRate: null as number | null };
  }
  const openRate = (item.uniqueOpenCount / item.recipientCount) * 100;
  const clickRate = (item.clickCount / item.recipientCount) * 100;
  return { openRate, clickRate };
}

const MAX_ROWS = 6;

export function NewsletterStatsCard() {
  const { t, i18n } = useTranslation();
  const { user } = useReduxAuth();
  const tenantId = (user as any)?.tenantId as string | undefined;
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);

  const items = useConvexQuery(
    api.newsletterListItems.listByTenant,
    tenantId
      ? {
          tenantId,
          shopId: selectedShopId ?? undefined,
          archived: false,
          emailType: "newsletter",
        }
      : "skip",
  ) as NewsletterItem[] | undefined;

  const [filter, setFilter] = useState<FilterKey>("all");

  const sorted = useMemo(() => {
    if (!items) return [];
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
      const ta = a.sentAt ?? a.scheduledAt ?? a.updatedAt;
      const tb = b.sentAt ?? b.scheduledAt ?? b.updatedAt;
      return tb - ta;
    });
  }, [items]);

  const filtered = useMemo(() => sorted.filter((item) => matchesFilter(item, filter)), [sorted, filter]);

  const rows = filtered.slice(0, MAX_ROWS);
  const total = sorted.length;

  const isLoading = items === undefined;

  const openLabel = t("newsletter.ui.rate");
  const clickLabel = t("newsletter.view.clickRate");
  const recipientsLabel = t("newsletter.view.recipients");

  return (
    <Card className="db-card db-recent">
      <div className="db-heading db-head">
        <h3 className="db-title">
          <span className="db-icon bg-[var(--lilac)]">
            <Newspaper />
          </span>
          {t("dashboard.home.recent")}
          {!isLoading && <span className="db-count">{total}</span>}
        </h3>
        <Link className="db-link" href="/newsletter">
          {t("dashboard.home.viewAll")} <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="db-filters">
        {(Object.keys(FILTERS) as FilterKey[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            className="db-pill"
            onClick={() => setFilter(key)}
          >
            {t(FILTERS[key])}
          </button>
        ))}
      </div>
      {isLoading ? (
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
              <Link key={item._id} href={`/newsletters/${item.newsletterId}`} className="db-row">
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
