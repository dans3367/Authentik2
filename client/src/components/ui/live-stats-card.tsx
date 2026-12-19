import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useRef, useState } from "react";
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
  Pause,
  Play,
  Smile,
} from "lucide-react";

const PAUSED_STORAGE_KEY = "liveStatsCard.paused";

function readPausedPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(PAUSED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

type EventConfig = {
  icon: React.ElementType;
  bubbleBg: string;
  verb: string;
};

const EVENT_CONFIG: Record<string, EventConfig> = {
  unsubscribed: {
    icon: X,
    bubbleBg: "bg-[var(--nl-panel)]",
    verb: "unsubscribed from",
  },
  bounced: {
    icon: AlertTriangle,
    bubbleBg: "bg-[var(--pink)]",
    verb: "bounced from",
  },
  opened: {
    icon: Mail,
    bubbleBg: "bg-[var(--lilac)]",
    verb: "opened",
  },
  clicked: {
    icon: MousePointer,
    bubbleBg: "bg-[var(--peach)]",
    verb: "clicked in",
  },
  delivered: {
    icon: CheckCircle2,
    bubbleBg: "bg-[var(--green)]",
    verb: "delivered to",
  },
  sent: {
    icon: Send,
    bubbleBg: "bg-[var(--blue)]",
    verb: "sent to",
  },
  complained: {
    icon: Ban,
    bubbleBg: "bg-[var(--pink)]",
    verb: "complained about",
  },
  failed: {
    icon: XCircle,
    bubbleBg: "bg-[var(--pink)]",
    verb: "failed for",
  },
  suppressed: {
    icon: Ban,
    bubbleBg: "bg-[var(--peach)]",
    verb: "suppressed for",
  },
  queued: {
    icon: Inbox,
    bubbleBg: "bg-[var(--nl-panel)]",
    verb: "queued for",
  },
  reacted: {
    icon: Smile,
    bubbleBg: "bg-[var(--yellow)]",
    verb: "reacted to",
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

function parseReactionEmojiFromLink(link: string | undefined | null): string | null {
  if (!link) return null;
  try {
    const url = new URL(String(link), window.location.origin);
    if (url.pathname !== REACTION_ENDPOINT_PATH) return null;
    const type = url.searchParams.get("type");
    return (type && REACTION_EMOJI_BY_TYPE[type]) || null;
  } catch {
    return null;
  }
}

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const sec = Math.floor(diff / 1000);
  if (sec < 5) return "just now";
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

interface LiveStatsCardProps {
  tenantId: string;
  shopId?: string | null;
}

export function LiveStatsCard({ tenantId, shopId }: LiveStatsCardProps) {
  const { t } = useTranslation();
  const liveActiveItems = useConvexQuery(
    api.newsletterListItems.listByTenant,
    { tenantId, shopId: shopId ?? undefined, archived: false, emailType: "newsletter" },
  );
  const liveRecentEvents = useTenantRecentEvents(tenantId, 30);

  const [paused, setPaused] = useState<boolean>(readPausedPreference);

  useEffect(() => {
    try {
      window.localStorage.setItem(PAUSED_STORAGE_KEY, String(paused));
    } catch {
      /* ignore storage errors (private mode, quota) */
    }
  }, [paused]);

  // Frozen snapshot captured only while paused. When running, we read the
  // live values directly. On mount with pause active, we capture the first
  // ready snapshot so a refresh still shows data (then holds).
  type Frozen = {
    activeItems: typeof liveActiveItems;
    recentEvents: typeof liveRecentEvents;
  };
  const [frozen, setFrozen] = useState<Frozen | null>(null);

  useEffect(() => {
    if (!paused) {
      if (frozen !== null) setFrozen(null);
      return;
    }
    if (frozen !== null) return;
    if (liveActiveItems === undefined || liveRecentEvents === undefined) return;
    setFrozen({ activeItems: liveActiveItems, recentEvents: liveRecentEvents });
  }, [paused, frozen, liveActiveItems, liveRecentEvents]);

  const activeItems = paused ? (frozen?.activeItems ?? liveActiveItems) : liveActiveItems;
  const recentEvents = paused ? (frozen?.recentEvents ?? liveRecentEvents) : liveRecentEvents;

  const titleByCampaign = useMemo(() => {
    const map = new Map<string, string>();
    (activeItems ?? []).forEach((i) =>
      map.set(i.newsletterId, i.title || i.subject || "Untitled"),
    );
    return map;
  }, [activeItems]);

  const activeIds = useMemo(() => {
    if (!activeItems) return null;
    return new Set(activeItems.map((i) => i.newsletterId));
  }, [activeItems]);

  const events = useMemo(() => {
    if (!recentEvents || !activeIds) return null;
    // Newsletter events: only show those tied to an active list item.
    // Individual events: always show — they don't have a listItem row.
    return recentEvents.filter(
      (e: any) => e.sendType === "individual" || activeIds.has(e.campaignId),
    );
  }, [recentEvents, activeIds]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const lastTopIdRef = useRef<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);

  useEffect(() => {
    if (paused) return; // no flash animation while frozen
    if (!events || events.length === 0) return;
    const topId = events[0]._id;
    if (lastTopIdRef.current !== null && lastTopIdRef.current !== topId) {
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      setFlashId(topId);
      const timeout = setTimeout(() => setFlashId(null), 1500);
      lastTopIdRef.current = topId;
      return () => clearTimeout(timeout);
    }
    lastTopIdRef.current = topId;
  }, [events, paused]);

  const isLoading = !activeItems || !recentEvents;

  return (
    <Card className="db-card db-feed">
      <div className="db-head db-heading">
        <h3 className="db-title">
          <span className="relative flex w-2.5 h-2.5">
            {!paused && <span className="motion-safe:animate-ping absolute w-full h-full rounded-full bg-emerald-500 opacity-60" />}
            <span className={`relative w-full h-full rounded-full ${paused ? "bg-gray-400" : "bg-emerald-500"}`} />
          </span>
          {t("dashboard.home.live")}
        </h3>
        <div className="flex items-center gap-2">
          {paused && <span className="text-xs">{t("dashboard.home.paused")}</span>}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume live updates" : "Pause live updates"}
            aria-pressed={paused}
            title={paused ? "Resume live updates" : "Pause live updates"}
            className="db-pill"
            data-testid="live-stats-pause-toggle"
          >
            {paused ? (
              <Play className="w-3.5 h-3.5" strokeWidth={2} />
            ) : (
              <Pause className="w-3.5 h-3.5" strokeWidth={2} />
            )}
          </button>
        </div>
      </div>

      {/* Event list */}
      <div
        ref={scrollRef}
        className="db-events"
        data-testid="live-stats-feed"
      >
        {isLoading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-start gap-3">
                <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : events && events.length > 0 ? (
          events.map((event) => {
            const linkFromMetadata =
              event.metadata && typeof event.metadata.link === "string"
                ? event.metadata.link
                : null;
            const reactionEmojiFromMetadata =
              event.eventType === "reacted" && event.metadata?.emoji
                ? String(event.metadata.emoji)
                : null;
            const reactionEmojiFromClick =
              event.eventType === "clicked"
                ? parseReactionEmojiFromLink(linkFromMetadata)
                : null;
            const reactionEmoji = reactionEmojiFromMetadata ?? reactionEmojiFromClick;
            const effectiveType = reactionEmoji ? "reacted" : event.eventType;
            const cfg = EVENT_CONFIG[effectiveType] ?? EVENT_CONFIG.queued;
            const Icon = cfg.icon;
            const isIndividual = (event as any).sendType === "individual";
            const title = isIndividual
              ? "Direct email"
              : titleByCampaign.get((event as any).campaignId) ?? "Newsletter";
            const clickedPath =
              event.eventType === "clicked" && linkFromMetadata && !reactionEmojiFromClick
                ? (() => {
                    try {
                      return new URL(linkFromMetadata, window.location.origin).pathname;
                    } catch {
                      return linkFromMetadata;
                    }
                  })()
                : null;
            return (
              <div
                key={event._id}
                className={`db-event ${
                  flashId === event._id ? "bg-rose-50/60 dark:bg-rose-950/20" : ""
                }`}
                data-testid={`live-event-${event.eventType}`}
              >
                <div
                  className={`db-icon ${cfg.bubbleBg}`}
                >
                  {reactionEmoji ? (
                    <span className="text-base leading-none" aria-hidden>
                      {reactionEmoji}
                    </span>
                  ) : (
                    <Icon strokeWidth={2} />
                  )}
                </div>
                <p>
                  <span className="font-bold">{event.recipientEmail}</span>
                  {reactionEmoji ? (
                    <>
                      <span className="text-muted-foreground"> reacted </span>
                      <span aria-hidden>{reactionEmoji}</span>
                      <span className="text-muted-foreground"> in </span>
                      <span className="font-bold">{title}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-muted-foreground"> {cfg.verb} </span>
                      <span className="font-bold">{title}</span>
                    </>
                  )}
                  {clickedPath && (
                    <span className="text-muted-foreground">
                      {" "}
                      {clickedPath}
                    </span>
                  )}
                </p>
                <time dateTime={new Date(event.occurredAt).toISOString()}>
                  {formatRelativeTime(event.occurredAt)}
                </time>
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-5 py-12">
            <div className="db-icon bg-[var(--green)] mb-3">
              <Inbox className="w-4 h-4 text-muted-foreground/60" />
            </div>
            <p className="text-sm font-bold">
              No activity yet
            </p>
            <p className="text-xs text-[var(--nl-muted)] mt-1">
              Events will appear here
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}
