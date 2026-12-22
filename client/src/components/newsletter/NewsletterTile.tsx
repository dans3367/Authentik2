import type { ReactNode } from "react";
import { useCampaign } from "@/hooks/useCampaign";
import { Link } from "wouter";
import {
  ArrowUpRight,
  CalendarClock,
  ChartNoAxesColumn,
  Eye,
  Pencil,
  Send,
  Store,
  Users,
  UserRound,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale/es";
import { totals, type LibraryItem } from "@/utils/newsletter-report";
import { NewsletterCover } from "./NewsletterCover";

type CardProps = {
  item: LibraryItem;
  href: string;
  actions: ReactNode;
  badge: ReactNode;
};

/** Says what the date is: when it was sent, when it will be, or when it last changed. */
function Timing({ item }: { item: LibraryItem }) {
  const { t, i18n } = useCampaign();
  const spanish = i18n.language.startsWith("es");
  const show = (value: string | Date, label: (date: Date) => string, Icon = Pencil) => {
    const date = new Date(value);
    return (
      <time
        dateTime={date.toISOString()}
        title={date.toLocaleString(i18n.language, { dateStyle: "medium", timeStyle: "short" })}
      >
        <Icon size={14} aria-hidden />
        {label(date)}
      </time>
    );
  };
  const day = (date: Date) => date.toLocaleDateString(i18n.language, { dateStyle: "medium" });
  if (item.status === "scheduled" && item.scheduledAt) {
    return show(
      item.scheduledAt,
      (date) =>
        t("newsletter.card.scheduledFor", {
          date: t("newsletter.card.dateTimeAt", {
            date: day(date),
            time: date.toLocaleTimeString(i18n.language, { hour: "numeric", minute: "2-digit" }),
          }),
        }),
      CalendarClock,
    );
  }
  if (item.sentAt) {
    return show(item.sentAt, (date) => t("newsletter.card.sentOn", { date: day(date) }), Send);
  }
  const edited = item.updatedAt || item.createdAt;
  if (!edited) return null;
  return show(edited, (date) =>
    t("newsletter.card.lastEdited", {
      time: formatDistanceToNow(date, { addSuffix: true, locale: spanish ? es : undefined }),
    }),
  );
}

function Rejection({ item }: { item: LibraryItem }) {
  const { t } = useCampaign();
  if (item.reviewStatus !== "rejected" || !item.reviewNotes) return null;
  return (
    <p className="nl-rejected">
      <strong>{t("newsletter.view.rejectedByReviewer")}</strong>
      {item.reviewNotes}
    </p>
  );
}

/** Who it is going to, until the results of the send say more. */
function Reach({ item }: { item: LibraryItem }) {
  const { t } = useCampaign();
  if (item.status === "sent" || !item.recipientCount) return null;
  return (
    <span>
      <Users size={14} aria-hidden />
      {t("newsletter.card.recipients", { count: item.recipientCount })}
    </span>
  );
}

function Results({ item }: { item: LibraryItem }) {
  const { t, i18n } = useCampaign();
  if (item.status !== "sent") return null;
  const data = totals([item]);
  const stats = [
    { label: t("newsletter.view.delivered"), count: data.delivered, share: data.deliveryRate },
    { label: t("newsletter.ui.opens"), count: data.opens, share: data.openRate },
    { label: t("newsletter.metrics.clicks"), count: data.clicks, share: data.clickRate },
  ];
  return (
    <dl className="nl-results">
      {stats.map(({ label, count, share }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            <strong>{count?.toLocaleString(i18n.language) ?? "—"}</strong>
            {share != null && (
              <span>
                {share.toLocaleString(i18n.language, { style: "percent", maximumFractionDigits: 1 })}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function NewsletterTile({
  item,
  href,
  editable,
  actions,
  badge,
  preview,
}: CardProps & { editable: boolean; preview: () => void }) {
  const { t, detailPath } = useCampaign();
  const sent = item.status === "sent";
  const author = [item.user?.firstName, item.user?.lastName].filter(Boolean).join(" ");
  const title = item.title || t("newsletter.ui.untitled");
  const next = editable
    ? { to: href, Icon: Pencil, label: t("newsletter.actions.edit") }
    : sent
      ? {
          to: `${detailPath}/${item.id}?tab=detailed-stats`,
          Icon: ChartNoAxesColumn,
          label: t("newsletter.detail.statistics"),
        }
      : { to: `${detailPath}/${item.id}`, Icon: ArrowUpRight, label: t("newsletter.view.details") };
  return (
    <article className="nl-tile" data-status={item.status}>
      <div className="nl-cover">
        <NewsletterCover content={item.content} size={54}>
          <span className="nl-sheet" aria-hidden>
            <b>{title}</b>
            {item.subject && <span>{item.subject}</span>}
            <i />
            <i />
            <i />
          </span>
        </NewsletterCover>
        <div className="nl-tile-top">
          {badge}
          {actions}
        </div>
      </div>
      <div className="nl-tile-body">
        <h3>
          <Link href={href} title={title}>
            {title}
          </Link>
        </h3>
        {item.subject && <p className="nl-subject">{item.subject}</p>}
        <Rejection item={item} />
        <div className="nl-byline">
          <Timing item={item} />
          <Reach item={item} />
          {item.shop && (
            <span>
              <Store size={14} aria-hidden />
              {item.shop.name}
            </span>
          )}
          {author && (
            <span>
              <UserRound size={14} aria-hidden />
              {author}
            </span>
          )}
        </div>
        <Results item={item} />
        <div className="nl-tile-buttons">
          <button className="nl-btn" onClick={preview}>
            <Eye size={16} />
            {t("newsletter.actions.preview")}
          </button>
          <Link className="nl-btn nl-primary" href={next.to}>
            <next.Icon size={16} />
            {next.label}
          </Link>
        </div>
      </div>
    </article>
  );
}

/** A board card. Its column already names the status, so pass a badge only when that says more. */
export function NewsletterBoardCard({ item, href, actions, badge }: CardProps) {
  const { t } = useCampaign();
  const title = item.title || t("newsletter.ui.untitled");
  return (
    <article className="nl-lane-item">
      <header>
        <h4>
          <Link href={href} title={title}>
            {title}
          </Link>
        </h4>
        {actions}
      </header>
      {item.subject && <p className="nl-subject">{item.subject}</p>}
      {badge}
      <Rejection item={item} />
      <div className="nl-byline">
        <Timing item={item} />
        <Reach item={item} />
        {item.shop && (
          <span>
            <Store size={14} aria-hidden />
            {item.shop.name}
          </span>
        )}
      </div>
      <Results item={item} />
    </article>
  );
}
