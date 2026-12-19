import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import {
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesColumn,
  Clock,
  Eye,
  Mail,
  MailCheck,
  MailOpen,
  MousePointerClick,
  Store,
  UserRound,
} from "lucide-react";
import { totals, type LibraryItem } from "@/utils/newsletter-report";

// An inert template keeps the rest of the email (including tracking pixels) off the page.
function leadImage(content: string) {
  if (!content) return;
  const template = document.createElement("template");
  template.innerHTML = content;
  for (const image of Array.from(template.content.querySelectorAll<HTMLImageElement>("img[src]"))) {
    const src = image.getAttribute("src")?.trim();
    if (!src || !/^(https?:\/\/|\/(?!\/))/i.test(src)) continue;
    if ([image.width, image.height].some((size) => size > 0 && size < 8)) continue;
    if (/\/track(ing)?\/|\/pixel[./?]/i.test(src)) continue;
    return src;
  }
}

type TileProps = {
  item: LibraryItem;
  actions: ReactNode;
  badge: ReactNode;
  preview: () => void;
};

export function NewsletterTile({ item, actions, badge, preview }: TileProps) {
  const { t, i18n } = useTranslation();
  const image = useMemo(() => leadImage(item.content), [item.content]);
  const [failed, setFailed] = useState<string>();
  const sent = item.status === "sent";
  const when =
    item.scheduledAt && item.status === "scheduled"
      ? item.scheduledAt
      : item.sentAt || item.updatedAt || item.createdAt;
  const author = [item.user?.firstName, item.user?.lastName].filter(Boolean).join(" ");
  const title = item.title || t("newsletter.ui.untitled");
  const link = "/newsletters/" + item.id;
  const data = totals([item]);
  const stats = [
    {
      label: t("newsletter.view.delivered"),
      Icon: MailCheck,
      count: data.delivered,
      value: data.deliveryRate,
    },
    { label: t("newsletter.ui.opens"), Icon: MailOpen, count: data.opens, value: data.openRate },
    {
      label: t("newsletter.metrics.clicks"),
      Icon: MousePointerClick,
      count: data.clicks,
      value: data.clickRate,
    },
  ];
  return (
    <article className="nl-tile">
      <div className="nl-cover">
        {image && image !== failed ? (
          <img
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            src={image}
            onError={() => setFailed(image)}
          />
        ) : (
          <Mail size={54} strokeWidth={1.45} />
        )}
        <div className="nl-tile-top">
          {badge}
          {actions}
          <Link href={link} aria-label={title} className="nl-round">
            <ArrowUpRight size={20} />
          </Link>
        </div>
      </div>
      {when && (
        <time className="nl-info" dateTime={new Date(when).toISOString()}>
          <CalendarDays size={15} />
          {new Date(when).toLocaleDateString(i18n.language, {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
          <Clock size={15} />
          {new Date(when).toLocaleTimeString(i18n.language, { hour: "numeric", minute: "2-digit" })}
        </time>
      )}
      <h3>
        <Link href={link}>{title}</Link>
      </h3>
      <p className="nl-subject">{item.subject}</p>
      {item.reviewStatus === "rejected" && item.reviewNotes && (
        <p className="text-red-700 dark:text-red-300">
          {t("newsletter.ui.rejected")} {item.reviewNotes}
        </p>
      )}
      <div className="nl-info nl-author">
        {item.shop && (
          <span>
            <Store size={15} />
            {item.shop.name}
          </span>
        )}
        {author && (
          <span>
            <UserRound size={15} />
            {author}
          </span>
        )}
      </div>
      {sent && (
        <div className="nl-breakdown">
          {stats.map(({ label, Icon, count, value }) => (
            <div key={label}>
              <span>
                <Icon size={15} />
                {label}
              </span>
              <div>
                <strong>{count?.toLocaleString(i18n.language) ?? "—"}</strong>
                {value != null &&
                  value.toLocaleString(i18n.language, { style: "percent", maximumFractionDigits: 1 })}
              </div>
              <div className="nl-track">
                <i style={{ width: Math.min(100, (value ?? 0) * 100) + "%" }} />
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="nl-tile-buttons">
        <button className="nl-btn" onClick={preview}>
          <Eye size={17} />
          {t("newsletter.actions.preview")}
        </button>
        <Link className="nl-btn nl-primary" href={link + (sent ? "?tab=detailed-stats" : "")}>
          {sent ? <ChartNoAxesColumn size={17} /> : <ArrowUpRight size={17} />}
          {t(sent ? "newsletter.detail.statistics" : "newsletter.view.details")}
        </Link>
      </div>
    </article>
  );
}
