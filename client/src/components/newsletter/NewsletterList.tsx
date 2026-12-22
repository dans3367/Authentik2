import type { ReactNode } from "react";
import { useCampaign } from "@/hooks/useCampaign";
import { Link } from "wouter";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Eye,
  Store,
} from "lucide-react";
import { rate, uniqueOpens, type LibraryItem } from "@/utils/newsletter-report";
import { NewsletterCover } from "./NewsletterCover";

const sortLabels = {
  date: "newsletter.ui.date",
  opens: "newsletter.ui.opens",
  recipients: "newsletter.archived.recipients",
  openRate: "newsletter.ui.rate",
  clickRate: "newsletter.view.clickRate",
};

type Column = keyof typeof sortLabels;
export type LibrarySort = { column: Column; ascending: boolean };

function libraryDate(item: LibraryItem) {
  return (item.status === "scheduled" && item.scheduledAt) || item.sentAt || item.updatedAt || item.createdAt;
}

function valueFor(item: LibraryItem, column: Column) {
  switch (column) {
    case "date": {
      const date = libraryDate(item);
      return date ? new Date(date).getTime() : undefined;
    }
    case "recipients":
      return item.recipientCount;
    case "opens":
      return uniqueOpens(item);
    case "openRate":
      return item.status === "sent" ? rate(uniqueOpens(item), item.delivered) : undefined;
    case "clickRate":
      return item.status === "sent" ? rate(item.clickCount ?? 0, item.delivered) : undefined;
  }
}

export function compareNewsletters(a: LibraryItem, b: LibraryItem, sort: LibrarySort) {
  const first = valueFor(a, sort.column);
  const second = valueFor(b, sort.column);
  // Keep unavailable metrics below actual results, including measured zeroes.
  if (first == null || second == null) return Number(first == null) - Number(second == null);
  return sort.ascending ? first - second : second - first;
}

type SortProps = {
  sort: LibrarySort;
  onSort: (sort: LibrarySort) => void;
};

const sortOptions = (Object.keys(sortLabels) as Column[]).flatMap((column) =>
  [false, true].map((ascending) => ({ column, ascending })),
);

export function LibrarySortPicker({ sort, onSort }: SortProps) {
  const { t } = useCampaign();
  const Icon = sort.ascending ? ArrowUpNarrowWide : ArrowDownWideNarrow;
  const selected = sortOptions.findIndex(
    (option) => option.column === sort.column && option.ascending === sort.ascending,
  );
  return (
    <label className="nl-sort">
      <Icon size={18} aria-hidden />
      <select
        aria-label={t("newsletter.ui.sort")}
        value={selected}
        onChange={(e) => onSort(sortOptions[e.target.selectedIndex])}
      >
        {sortOptions.map(({ column, ascending }, index) => (
          <option key={index} value={index}>
            {column === "date"
              ? t(ascending ? "newsletter.ui.oldest" : "newsletter.ui.recentFirst")
              : `${t(sortLabels[column])} ${ascending ? "↑" : "↓"}`}
          </option>
        ))}
      </select>
    </label>
  );
}

export function NewsletterList({
  sort,
  onSort,
  label,
  statusLabel,
  children,
}: {
  /** Leave empty to show the rows in the order given. */
  sort?: LibrarySort;
  onSort: (sort: LibrarySort) => void;
  label?: string;
  statusLabel?: string;
  children: ReactNode;
}) {
  const { t } = useCampaign();
  function heading(column: Column) {
    const active = sort?.column === column;
    const Icon = !active ? ArrowUpDown : sort?.ascending ? ArrowUp : ArrowDown;
    return (
      <th
        scope="col"
        className={`nl-col-${column}`}
        aria-sort={active ? (sort?.ascending ? "ascending" : "descending") : undefined}
      >
        <button onClick={() => onSort({ column, ascending: active && !sort?.ascending })}>
          {t(sortLabels[column])} <Icon size={14} aria-hidden />
        </button>
      </th>
    );
  }
  return (
    <table className="nl-list" aria-label={label ?? t("newsletter.ui.library")}>
      <thead>
        <tr>
          <th scope="col">{t("newsletter.ui.name")}</th>
          <th scope="col" className="nl-col-status">
            {statusLabel ?? t("newsletter.ui.status")}
          </th>
          {heading("date")}
          {heading("recipients")}
          {heading("openRate")}
          {heading("clickRate")}
          <th scope="col" className="nl-col-actions">
            <span className="sr-only">{t("newsletter.archived.actions")}</span>
          </th>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

type RowProps = {
  item: LibraryItem;
  href: string;
  badge: ReactNode;
  actions: ReactNode;
  preview: () => void;
};

export function NewsletterRow({ item, href, badge, actions, preview }: RowProps) {
  const { t, i18n } = useCampaign();
  const title = item.title || t("newsletter.ui.untitled");
  const author = [item.user?.firstName, item.user?.lastName].filter(Boolean).join(" ");
  const when = libraryDate(item);
  const date = when && new Date(when);
  const scheduled = item.status === "scheduled" && item.scheduledAt;
  const time =
    date &&
    date.toLocaleTimeString(i18n.language, {
      hour: "numeric",
      minute: "2-digit",
    });

  function metric(column: "openRate" | "clickRate") {
    const value = valueFor(item, column);
    return (
      <td className={`nl-metric nl-${column}`}>
        <span className="nl-mobile-label">{t(sortLabels[column])}</span>
        {value == null ? (
          <span className="nl-unavailable">—</span>
        ) : (
          <>
            {value.toLocaleString(i18n.language, {
              style: "percent",
              maximumFractionDigits: 1,
            })}
            <span className="nl-meter" aria-hidden>
              <span style={{ width: Math.min(100, value * 100) + "%" }} />
            </span>
          </>
        )}
      </td>
    );
  }

  return (
    <tr data-status={item.status}>
      <th scope="row">
        <div className="nl-identity">
          <span className="nl-thumbnail" aria-hidden>
            <NewsletterCover content={item.content} size={25} />
          </span>
          <div className="min-w-0">
            <Link href={href} title={title}>
              {title}
            </Link>
            {item.subject && <small title={item.subject}>{item.subject}</small>}
            {item.shop?.name && (
              <small>
                <Store size={12} aria-hidden /> {item.shop.name}
              </small>
            )}
            {item.reviewStatus === "rejected" && item.reviewNotes && (
              <small className="text-red-700 dark:text-red-300" title={item.reviewNotes}>
                {t("newsletter.ui.rejected")} · {item.reviewNotes}
              </small>
            )}
          </div>
        </div>
      </th>
      <td className="nl-status">{badge}</td>
      <td className="nl-when">
        {date ? (
          <time dateTime={date.toISOString()} title={time || undefined}>
            {date.toLocaleDateString(i18n.language, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
            <small>{scheduled ? time : author}</small>
          </time>
        ) : (
          "—"
        )}
      </td>
      <td className="nl-metric nl-recipients">
        <span className="nl-mobile-label">{t(sortLabels.recipients)}</span>
        {item.recipientCount?.toLocaleString(i18n.language) ?? "—"}
      </td>
      {metric("openRate")}
      {metric("clickRate")}
      <td className="nl-row-actions">
        <div>
          <button
            onClick={preview}
            title={t("newsletter.actions.preview")}
            aria-label={`${t("newsletter.actions.preview")} ${title}`}
          >
            <Eye size={17} />
          </button>
          {actions}
        </div>
      </td>
    </tr>
  );
}
