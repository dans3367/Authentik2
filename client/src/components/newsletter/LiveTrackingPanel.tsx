import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Activity,
  CircleCheck,
  CircleX,
  Clock,
  Info,
  ListFilter,
  Mail,
  MailOpen,
  MousePointerClick,
  Send,
  ShieldOff,
  TriangleAlert,
  UserMinus,
} from "lucide-react";
import { useNewsletterStats, useNewsletterEvents } from "@/hooks/useNewsletterTracking";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import "./live-tracking.css";

const icons = {
  queued: { icon: Clock, tone: "muted" },
  sent: { icon: Send, tone: "coral" },
  delivered: { icon: CircleCheck, tone: "green" },
  opened: { icon: MailOpen, tone: "lilac" },
  clicked: { icon: MousePointerClick, tone: "blue" },
  bounced: { icon: TriangleAlert, tone: "coral" },
  suppressed: { icon: ShieldOff, tone: "muted" },
  failed: { icon: CircleX, tone: "coral" },
  complained: { icon: TriangleAlert, tone: "coral" },
  unsubscribed: { icon: UserMinus, tone: "muted" },
};

const rates = [
  ["deliveryRate", "delivered"],
  ["openRate", "opened"],
  ["clickRate", "clicked"],
  ["bounceRate", "bounced"],
  ["suppressionRate", "suppressed"],
] as const;

function EventIcon({ type }: { type: string }) {
  const { icon: Icon, tone } = Object.hasOwn(icons, type)
    ? icons[type as keyof typeof icons]
    : { icon: Activity, tone: "muted" };
  return (
    <span className={`nd-icon nd-${tone}`}>
      <Icon size={18} aria-hidden />
    </span>
  );
}

function EventFeed({ newsletterId }: { newsletterId: string }) {
  const { t, i18n } = useTranslation("translation", { keyPrefix: "newsletter.view.liveTracking" });
  const [filter, setFilter] = useState("all");
  const events = useNewsletterEvents(newsletterId, {
    eventType: filter === "all" ? undefined : filter,
    limit: 50, live: true,
  });
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" });
  const time = new Intl.DateTimeFormat(i18n.language, { timeStyle: "short" });
  const precise = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "medium" });

  return (
    <section className="nd-card lt-feed">
      <div className="lt-head">
        <h2>{t("recentEvents")}</h2>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger aria-label={t("filter")}>
            <ListFilter size={16} aria-hidden />
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="all">{t("all")}</SelectItem>
            {Object.keys(icons).map((key) => (
              <SelectItem key={key} value={key}>
                {t(key)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {events?.length ? (
        <ol key={filter} className="lt-events" aria-label={t("recentEvents")} tabIndex={0}>
          {[...events]
            .sort((a, b) => b.occurredAt - a.occurredAt)
            .map((event) => (
              <li key={event._id}>
                <EventIcon type={event.eventType} />
                <div>
                  <strong>{t("event." + event.eventType, { defaultValue: event.eventType })}</strong>
                  <p title={event.recipientEmail}>{event.recipientEmail}</p>
                </div>
                <time
                  dateTime={new Date(event.occurredAt).toISOString()}
                  title={precise.format(event.occurredAt)}
                >
                  {date.format(event.occurredAt)}
                  <span>{time.format(event.occurredAt)}</span>
                </time>
              </li>
            ))}
        </ol>
      ) : (
        <div className="lt-empty" role="status">
          <EventIcon type={filter} />
          {events ? t("noEvents") : t("loadingEvents")}
        </div>
      )}
    </section>
  );
}

export function LiveTrackingPanel({ newsletterId }: { newsletterId: string }) {
  const { t, i18n } = useTranslation("translation", { keyPrefix: "newsletter.view.liveTracking" });
  const stats = useNewsletterStats(newsletterId, true);

  if (!stats) {
    return (
      <div className="nd-card lt-empty" role="status">
        {stats === undefined ? (
          <>
            <Activity className="animate-pulse" />
            {t("loading")}
          </>
        ) : (
          <>
            <Mail />
            <h2>{t("noDataTitle")}</h2>
            <p>{t("noDataDesc")}</p>
          </>
        )}
      </div>
    );
  }

  const number = new Intl.NumberFormat(i18n.language);
  const percent = new Intl.NumberFormat(i18n.language, { style: "percent", maximumFractionDigits: 1 });
  const pct = (value: number, total: number) => total ? 100 * value / total : 0;
  const percentages = {
    deliveryRate: pct(stats.delivered, stats.sent), openRate: pct(stats.uniqueOpens, stats.delivered),
    clickRate: pct(stats.uniqueClicks, stats.delivered), bounceRate: pct(stats.bounced, stats.sent),
    suppressionRate: pct(stats.suppressed ?? 0, stats.totalRecipients),
  };
  const processed = stats.totalRecipients - stats.queued;
  const progress = stats.totalRecipients
    ? Math.min(Math.floor((processed * 100) / stats.totalRecipients), 100)
    : 0;
  const stages = [
    ["sent", "sent"],
    ["delivered", "delivered"],
    ["opened", "uniqueOpens"],
    ["clicked", "uniqueClicks"],
  ] as const;

  return (
    <div className="lt-panel">
      <section className="nd-card lt-summary">
        <div className="lt-status">
          <div className="lt-ring" role="progressbar" aria-label={t("title")} aria-valuenow={progress}>
            <svg viewBox="0 0 80 80" aria-hidden>
              <circle cx="40" cy="40" r="36" />
              <circle cx="40" cy="40" r="36" pathLength="100" strokeDasharray={`${progress} 100`} />
            </svg>
            {percent.format(progress / 100)}
          </div>
          <div>
            <div className="lt-title">
              <h2>{t("title")}</h2>
              <span className="nd-badge" data-status={stats.status}>
                {stats.status === "completed" && <CircleCheck size={14} />}
                {stats.status === "sending" && <span className="nd-dot" />}
                {t("status." + stats.status, { defaultValue: stats.status })}
              </span>
            </div>
            <p>
              {t("processed", {
                sent: number.format(processed),
                total: number.format(stats.totalRecipients),
              })}
            </p>
            {stats.lastEventAt != null && (
              <p>
                {t("lastEvent", {
                  time: new Date(stats.lastEventAt).toLocaleString(i18n.language, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }),
                })}
              </p>
            )}
          </div>
        </div>
        <dl className="lt-stages">
          {stages.map(([type, field]) => (
            <div key={field}>
              <dt>
                <EventIcon type={type} />
                {t(field)}
              </dt>
              <dd>{number.format(stats[field])}</dd>
            </div>
          ))}
        </dl>
      </section>

      <EventFeed newsletterId={newsletterId} />

      <section className="nd-card lt-performance">
        <h2>{t("performanceRates")}</h2>
        <dl className="lt-rates">
          {rates.map(([key, type]) => {
            const rate = percentages[key];
            return (
              <div key={key} className={`lt-${icons[type].tone}`}>
                <dt>{t(key)}</dt>
                <dd>
                  <span aria-hidden>
                    <i style={{ width: Math.min(rate ?? 0, 100) + "%" }} />
                  </span>
                  {rate === null ? "—" : percent.format(rate / 100)}
                </dd>
              </div>
            );
          })}
        </dl>
        <h2>{t("issues")}</h2>
        <dl className="lt-issues">
          {(["bounced", "suppressed", "failed", "complained"] as const).map((key) => {
            const count = stats[key] ?? 0;
            return (
              <div key={key} data-alert={count > 0}>
                <dt>
                  {t(key)}
                  <Tooltip>
                    <TooltipTrigger aria-label={t(key)}>
                      <Info size={14} />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-[240px] text-xs">{t(key + "Tooltip")}</TooltipContent>
                  </Tooltip>
                </dt>
                <dd>{number.format(count)}</dd>
              </div>
            );
          })}
        </dl>
      </section>
    </div>
  );
}
