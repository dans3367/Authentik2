import { useCampaign } from "@/hooks/useCampaign";
import {
  ArrowUpRight,
  CalendarClock,
  CalendarPlus,
  FilePlus2,
  History,
  MailOpen,
  MousePointerClick,
  Send,
  ShieldCheck,
  Store,
  TriangleAlert,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { NewsletterWithUser } from "@shared/schema";
import { rate } from "@/utils/newsletter-report";
import { useNewsletterEvents } from "@/hooks/useNewsletterTracking";

export interface DeliveryStats {
  delivered?: number;
  bounced: number;
  suppressed: number;
  complained: number;
}

interface MetricsProps {
  recipients: number;
  opens: number;
  clicks: number;
  delivery: DeliveryStats;
}

export function NewsletterMetrics({ recipients, opens, clicks, delivery }: MetricsProps) {
  const { t, i18n } = useCampaign();
  const number = new Intl.NumberFormat(i18n.language);
  const percent = new Intl.NumberFormat(i18n.language, { style: "percent", maximumFractionDigits: 1 });
  const issues = [
    { key: "bounces", label: t("newsletter.view.bounces"), value: delivery.bounced },
    { key: "suppressed", label: t("newsletter.view.suppressed"), value: delivery.suppressed },
    { key: "complaints", label: t("newsletter.view.complaints"), value: delivery.complained },
  ];
  const issueCount = issues.reduce((sum, issue) => sum + issue.value, 0);
  const items = [
    {
      key: "recipients",
      label: t("newsletter.view.recipients"),
      icon: UsersRound,
      value: recipients,
      fraction: rate(delivery.delivered, recipients),
      caption: t("newsletter.view.delivered"),
    },
    {
      key: "opens",
      label: t("newsletter.view.uniqueOpens"),
      icon: MailOpen,
      value: opens,
      fraction: rate(opens, delivery.delivered),
      caption: t("newsletter.ui.rate"),
    },
    {
      key: "clicks",
      label: t("newsletter.view.clicks"),
      icon: MousePointerClick,
      value: clicks,
      fraction: rate(clicks, delivery.delivered),
      caption: t("newsletter.view.clickRate"),
    },
  ];
  return (
    <div className="nl-summary nd-metrics">
      {items.map(({ key, label, icon: Icon, value, fraction, caption }) => (
        <section key={key}>
          <h3>
            <span>
              <Icon size={19} />
            </span>
            {label}
          </h3>
          <div className="nl-figure">
            <strong data-testid={`text-${key}-count`}>{number.format(value)}</strong>
            {fraction != null && (
              <svg aria-hidden viewBox="0 0 48 48" fill="none" strokeWidth="5">
                <circle cx="24" cy="24" r="20" stroke="var(--soft)" />
                <circle
                  cx="24"
                  cy="24"
                  r="20"
                  stroke="currentColor"
                  strokeLinecap={fraction > 0 ? "round" : "butt"}
                  transform="rotate(-90 24 24)"
                  pathLength="100"
                  strokeDasharray={`${Math.max(0, Math.min(100, fraction * 100))} 100`}
                />
              </svg>
            )}
          </div>
          <div>
            <b>{fraction == null ? "—" : percent.format(fraction)}</b>
            {caption}
          </div>
        </section>
      ))}
      <section data-issues={issueCount > 0}>
        <h3>
          <span>{issueCount ? <TriangleAlert size={19} /> : <ShieldCheck size={19} />}</span>
          {t("newsletter.view.deliveryIssues")}
        </h3>
        <div className="nl-figure">
          <strong>{number.format(issueCount)}</strong>
        </div>
        <div className="nd-issues">
          {issues.map(({ key, label, value }) => (
            <span key={key}>
              <b data-testid={`text-${key}-count`}>{number.format(value)}</b> {label}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

interface OverviewProps {
  newsletter: NewsletterWithUser;
  shop?: string;
  showRecipients: () => void;
  showLive: () => void;
  delivered?: number;
}

export function NewsletterOverview({
  newsletter: n,
  shop,
  showRecipients,
  showLive,
  delivered,
}: OverviewProps) {
  const { t, i18n } = useCampaign();
  const open = useNewsletterEvents(n.id, { eventType: "opened", limit: 1 })?.[0];
  const click = useNewsletterEvents(n.id, { eventType: "clicked", limit: 1 })?.[0];
  const calendar = new Intl.DateTimeFormat(i18n.language, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const clock = new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "2-digit", hour12: true });
  const stamp = (value: Date | number | null, time = true) => {
    if (value == null) return "—";
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "—";
    return (
      <time dateTime={date.toISOString()}>
        {calendar.format(date)}
        {time && (
          <>
            {" "}
            <span>·</span> {clock.format(date)}
          </>
        )}
      </time>
    );
  };
  const author =
    [n.user?.firstName, n.user?.lastName].filter(Boolean).join(" ") || n.user?.name || n.user?.email;
  const targeting =
    n.recipientType === "all"
      ? t("newsletter.view.allContacts")
      : n.recipientType === "selected"
        ? n.selectedContactIds?.length
          ? t("newsletter.detail.contacts", { count: n.selectedContactIds.length })
          : t("newsletter.view.selectedContacts")
        : n.selectedTagIds?.length
          ? t("newsletter.detail.tags", { count: n.selectedTagIds.length })
          : t("newsletter.view.taggedContacts");
  const fields = [
    { icon: UserRound, label: t("newsletter.view.author"), value: author || "—" },
    { icon: Store, label: t("newsletter.detail.shop"), value: shop || "—" },
    { icon: CalendarPlus, label: t("newsletter.view.created"), value: stamp(n.createdAt) },
    { icon: History, label: t("newsletter.detail.updated"), value: stamp(n.updatedAt, false) },
    n.sentAt
      ? { icon: Send, label: t("newsletter.view.sent"), value: stamp(n.sentAt) }
      : { icon: CalendarClock, label: t(n.status === "draft" && n.scheduledAt
          ? "newsletter.view.previousSchedule" : "newsletter.view.scheduled"), value: stamp(n.scheduledAt) },
    {
      icon: UsersRound,
      label: t("newsletter.view.targeting"),
      value: (
        <button onClick={showRecipients}>
          {targeting}
          <ArrowUpRight size={15} />
        </button>
      ),
    },
  ];
  const events = [
    {
      at: n.createdAt,
      icon: FilePlus2,
      color: "lilac",
      title: t("newsletter.detail.created"),
      description: author && t("newsletter.detail.by", { author }),
    },
    {
      at: !n.sentAt && n.status === "scheduled" ? n.scheduledAt : null,
      icon: CalendarClock,
      color: "blue",
      title: t("newsletter.detail.scheduled"),
      description: targeting,
    },
    {
      at: n.sentAt,
      icon: Send,
      color: "green",
      title: t("newsletter.detail.sent"),
      description:
        delivered != null
          ? t("newsletter.detail.delivered", { count: delivered })
          : t("newsletter.detail.sentTo", { count: n.recipientCount ?? 0 }),
    },
    { at: open?.occurredAt, icon: MailOpen, color: "lilac", title: t("newsletter.detail.lastOpen") },
    {
      at: click?.occurredAt,
      icon: MousePointerClick,
      color: "blue",
      title: t("newsletter.detail.lastClick"),
    },
  ]
    .filter((event) => event.at)
    .sort((a, b) => +new Date(b.at!) - +new Date(a.at!));
  return (
    <>
      <section className="nd-card nd-details">
        <h2>{t("newsletter.view.newsletterDetails")}</h2>
        <dl>
          {fields.map(({ icon: Icon, label, value }) => (
            <div className="nd-field" key={label}>
              <dt>
                <Icon size={19} />
                {label}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="nd-card nd-activity">
        <div className="nd-heading">
          <h2>{t("newsletter.detail.activity")}</h2>
          <button className="nd-live" onClick={showLive}>
            {t("newsletter.detail.viewLive")}
            <ArrowUpRight size={16} />
          </button>
        </div>
        <ol>
          {events.map(({ at, icon: Icon, color, title, description }) => (
            <li key={title}>
              <span className={`nd-icon nd-${color}`}>
                <Icon />
              </span>
              <div>
                <strong>{title}</strong>
                {description && <p>{description}</p>}
              </div>
              {stamp(at!)}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
