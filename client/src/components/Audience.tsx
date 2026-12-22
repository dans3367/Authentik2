import type { ReactNode } from "react";
import { Loader2, SlidersHorizontal, X, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ShopSelector } from "@/components/ShopSelector";
import { ContactSearch } from "@/components/ContactSearch";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import "./audience.css";

export function AudienceHeader({
  title,
  illustration,
  titleTestId,
  children,
}: {
  title: string;
  illustration: ReactNode;
  titleTestId?: string;
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  return (
    <div className="ct-hero">
      <div>
        <div className="nl-subtitle">
          {new Intl.DateTimeFormat(i18n.language, { dateStyle: "full" }).format(new Date())}
          <ShopSelector />
        </div>
        <h1 data-testid={titleTestId}>
          {title}
          {illustration}
        </h1>
      </div>
      {children}
    </div>
  );
}

interface SummaryItem {
  icon: LucideIcon;
  label: string;
  value?: number;
  share?: number;
  caption?: string;
  hint?: string;
  testId?: string;
}
export function AudienceSummary({ items }: { items: SummaryItem[] }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="nl-summary ct-overview">
      {items.map(({ icon: Icon, label, value, share, caption, hint, testId }) => (
        <section key={label} title={hint} data-testid={testId}>
          <span className="ct-icon">
            <Icon size={21} />
          </span>
          <div>
            <h3>{label}</h3>
            <strong>{value?.toLocaleString(i18n.language) ?? "—"}</strong>
            {caption && <span>{caption}</span>}
            {share !== undefined && (
              <b>
                {share}%<span className="sr-only"> {t("emailContacts.stats.ofTotal")}</span>
              </b>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

interface ToolbarProps {
  title: string;
  count?: number;
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  busy?: boolean;
  /** Leave the filter props and children out on pages that filter with tabs. */
  filterLabel?: string;
  filter?: string;
  onFilter?: (value: string) => void;
  /** Extra controls after the filter, such as a toggle. */
  extra?: ReactNode;
  children?: ReactNode;
}
export function AudienceToolbar({
  title,
  count,
  search,
  onSearch,
  placeholder,
  busy,
  filterLabel,
  filter,
  onFilter,
  extra,
  children,
}: ToolbarProps) {
  const { t, i18n } = useTranslation();
  return (
    <div className="ct-toolbar">
      <h2>
        {title}
        {count !== undefined && <span>{count.toLocaleString(i18n.language)}</span>}
      </h2>
      <div className="ct-controls">
        <div className="ct-search">
          <ContactSearch value={search} onSearchChange={onSearch} placeholder={placeholder} />
          {busy ? (
            <Loader2 aria-label={t("emailContacts.empty.searching")} className="animate-spin" size={17} />
          ) : (
            search && (
              <button onClick={() => onSearch("")} aria-label={t("emailContacts.filters.clear")}>
                <X size={16} />
              </button>
            )
          )}
        </div>
        {onFilter && (
          <Select value={filter} onValueChange={onFilter}>
            <SelectTrigger className="ct-filter" aria-label={filterLabel}>
              <SlidersHorizontal size={16} />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="ct-pop">{children}</SelectContent>
          </Select>
        )}
        {extra}
      </div>
    </div>
  );
}
