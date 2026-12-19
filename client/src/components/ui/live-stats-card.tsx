import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useState } from "react";
import { useQuery as useConvexQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTenantRecentEvents } from "@/hooks/useNewsletterTracking";
import {
  X,
  AlertTriangle,
  Mail,
  MousePointer,
  Send,
  CheckCircle2,
  Ban,
  XCircle,
  Inbox,
  Smile,
} from "lucide-react";

type EventConfig = {
  icon: React.ElementType;
  bubbleBg: string;
};

const EVENT_CONFIG: Record<string, EventConfig> = {
  unsubscribed: {
    icon: X,
    bubbleBg: "bg-[var(--nl-surface)]",
  },
  bounced: {
    icon: AlertTriangle,
    bubbleBg: "bg-[var(--pink)]",
  },
  opened: {
    icon: Mail,
    bubbleBg: "bg-[var(--lilac)]",
  },
  clicked: {
    icon: MousePointer,
    bubbleBg: "bg-[var(--peach)]",
  },
  delivered: {
    icon: CheckCircle2,
    bubbleBg: "bg-[var(--green)]",
  },
  sent: {
    icon: Send,
    bubbleBg: "bg-[var(--blue)]",
  },
  complained: {
    icon: Ban,
    bubbleBg: "bg-[var(--pink)]",
  },
  failed: {
    icon: XCircle,
    bubbleBg: "bg-[var(--pink)]",
  },
  suppressed: {
    icon: Ban,
    bubbleBg: "bg-[var(--peach)]",
  },
  queued: {
    icon: Inbox,
    bubbleBg: "bg-[var(--nl-surface)]",
  },
  reacted: {
    icon: Smile,
    bubbleBg: "bg-[var(--yellow)]",
  },
};

const REACTION_EMOJI_BY_TYPE: Record<string, string> = {
  love_it: "❤️",
  liked_it: "👍",
  cool: "😎",
  dont_agree: "🤔",
  dislike: "👎",
};

const REACTION_ENDPOINT_PATH = "/api/newsletter-reactions/react";

function describeClick(link: unknown) {
  if (typeof link !== "string" || !link) return {};
  try {
    const url = new URL(link, window.location.origin);
    if (url.pathname === REACTION_ENDPOINT_PATH) {
      const emoji = REACTION_EMOJI_BY_TYPE[url.searchParams.get("type") ?? ""];
      if (emoji) return { emoji };
    }
    return { path: url.pathname };
  } catch {
    return { path: link };
  }
}

const PAGE_SIZE = 50;

interface LiveStatsCardProps {
  tenantId: string;
  shopId?: string | null;
  paused: boolean;
}

export function LiveStatsCard({ tenantId, shopId, paused }: LiveStatsCardProps) {
  const { t, i18n } = useTranslation();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const activeItems = useConvexQuery(api.newsletterListItems.listByTenant, {
    tenantId,
    shopId: shopId ?? undefined,
    archived: false,
    emailType: "newsletter",
  });
  const recentEvents = useTenantRecentEvents(tenantId, limit + 1);

  const titleByCampaign = useMemo(() => {
    if (!activeItems) return undefined;
    return new Map(
      activeItems.map((item) => [
        item.newsletterId,
        item.title || item.subject || t("newsletter.ui.name"),
      ]),
    );
  }, [activeItems, t]);

  // Keep the last complete result while loading older events or pausing.
  // A new shop or tenant remounts the feed with a fresh snapshot.
  const [snapshot, setSnapshot] = useState<{
    events: NonNullable<typeof recentEvents>;
    titles: Map<string, string>;
    hasMore: boolean;
  }>();
  useEffect(() => {
    if (!recentEvents || !titleByCampaign) return;
    setSnapshot((previous) => {
      if (paused && previous) return previous;
      return {
        events: recentEvents
          .slice(0, limit)
          .filter((event) => event.sendType === "individual" || titleByCampaign.has(event.campaignId)),
        titles: titleByCampaign,
        hasMore: recentEvents.length > limit,
      };
    });
  }, [recentEvents, titleByCampaign, paused, limit]);

  const time = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
      }),
    [i18n.language],
  );
  const fullTime = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        dateStyle: "long",
        timeStyle: "long",
      }),
    [i18n.language],
  );

  return (
    <Card className="db-card db-feed" data-testid="live-stats-feed">
      {!snapshot ? (
        <div className="p-5 space-y-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-10 rounded-xl" />
          ))}
        </div>
      ) : snapshot.events.length ? (
        <table className="db-events">
          <thead>
            <tr>
              <th scope="col">{t("dashboard.activity.event")}</th>
              <th scope="col">{t("newsletter.report.recipient")}</th>
              <th scope="col">{t("dashboard.activity.message")}</th>
              <th scope="col">{t("dashboard.activity.time")}</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.events.map((event) => {
              const click = event.eventType === "clicked" ? describeClick(event.metadata?.link) : null;
              const reaction = event.eventType === "reacted" ? event.metadata?.emoji : click?.emoji;
              const type = reaction ? "reacted" : event.eventType;
              const { icon: Icon, bubbleBg } = EVENT_CONFIG[type] ?? EVENT_CONFIG.queued;
              const title =
                event.sendType === "individual"
                  ? t("dashboard.activity.direct")
                  : snapshot.titles.get(event.campaignId);
              return (
                <tr key={event._id} className="db-event" data-testid={`live-event-${event.eventType}`}>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className={`db-icon ${bubbleBg}`} aria-hidden>
                        {reaction ? String(reaction) : <Icon />}
                      </span>
                      {type === "reacted"
                        ? t("dashboard.activity.reacted")
                        : t(`newsletter.report.states.${type}`, type)}
                    </div>
                  </td>
                  <td>{event.recipientEmail}</td>
                  <td>
                    {title}
                    {click?.path && <small className="block">{click.path}</small>}
                  </td>
                  <td>
                    <time
                      dateTime={new Date(event.occurredAt).toISOString()}
                      title={fullTime.format(event.occurredAt)}
                    >
                      {time.format(event.occurredAt)}
                    </time>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <div className="flex flex-col items-center text-center px-5 py-12">
          <span className="db-icon bg-[var(--green)] mb-3">
            <Inbox aria-hidden />
          </span>
          {snapshot.hasMore ? (
            t("dashboard.activity.noMatches")
          ) : (
            <>
              <p className="font-bold">{t("dashboard.activity.empty")}</p>
              <p className="text-sm text-[var(--nl-muted)] mt-1">
                {t("dashboard.activity.emptyDetails")}
              </p>
            </>
          )}
        </div>
      )}
      {snapshot?.hasMore && (
        <div className="flex justify-center py-4">
          <button
            type="button"
            className="db-pill"
            disabled={paused || !recentEvents}
            onClick={() => setLimit((value) => value + PAGE_SIZE)}
          >
            {t("dashboard.activity.more")}
          </button>
        </div>
      )}
    </Card>
  );
}
