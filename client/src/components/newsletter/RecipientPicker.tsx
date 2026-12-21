import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, ListChecks, Search, Tag, User, Users, X } from "lucide-react";
import type { ContactTag, EmailContact, SegmentList } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

export type AudienceList = SegmentList & { contactCount?: number };
export type AudienceTag = Pick<ContactTag, "id" | "name" | "color"> & { contactCount: number };
type Contact = Pick<EmailContact, "id" | "firstName" | "lastName" | "email">;
type RecipientType = "selected" | "tags" | "all";
type QueryState = { isLoading: boolean; isError: boolean; refetch: () => unknown };

interface PickerProps {
  mode: "segment_list" | "custom";
  onModeChange: (mode: PickerProps["mode"]) => void;
  lists: AudienceList[];
  listQuery: QueryState;
  listId: string | null;
  onListChange: (id: string) => void;
  recipientType: RecipientType;
  onTypeChange: (type: RecipientType) => void;
  tags: AudienceTag[];
  tagQuery: QueryState;
  selectedTags: string[];
  onTagsChange: (ids: string[]) => void;
  selectedContacts: string[];
  onContactsChange: (ids: string[]) => void;
  activeCount: number | null;
  statsQuery: QueryState;
  shopId?: string | null;
}

export function RecipientPicker({
  mode, onModeChange, lists, listQuery, listId, onListChange, recipientType, onTypeChange,
  tags, tagQuery, selectedTags, onTagsChange, selectedContacts, onContactsChange,
  activeCount, statsQuery, shopId,
}: PickerProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const view = mode === "segment_list" ? "segments" : recipientType;
  const term = search.trim().toLowerCase();
  const [contactSearch, setContactSearch] = useState("");
  useEffect(() => {
    const timeout = setTimeout(() => setContactSearch(term), 220);
    return () => clearTimeout(timeout);
  }, [term]);

  const contactQuery = useQuery<{ contacts: Contact[]; pagination: { pages: number } }>({
    queryKey: ["/api/email-contacts", "recipient-picker", shopId, contactSearch, page],
    enabled: view === "selected" && contactSearch === term,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ status: "active", search: contactSearch, page: String(page), limit: "25" });
      if (shopId) params.set("shopId", shopId);
      return (await apiRequest("GET", `/api/email-contacts?${params}`, undefined, { signal })).json();
    },
  });
  const contacts = contactQuery.data?.contacts ?? [];
  const pages = contactQuery.data?.pagination?.pages ?? 1;
  // Keep the search field in place when results shrink or the next page loads.
  const resultsHeight = view === "selected" ? 340 : view === "segments" ? Math.max(180, lists.length * 68 + 2)
    : view === "tags" ? Math.max(145, tags.length * 50 + 2) : undefined;
  const visibleLists = lists.filter(list =>
    list.name.toLowerCase().includes(term) || list.description?.toLowerCase().includes(term)
  );
  const visibleTags = tags.filter(tag => tag.name.toLowerCase().includes(term));
  const selected = new Set(view === "tags" ? selectedTags : selectedContacts);
  const onChange = view === "tags" ? onTagsChange : onContactsChange;
  const query = view === "segments" ? listQuery : view === "tags" ? tagQuery : view === "all" ? statsQuery : contactQuery;
  const loading = query.isLoading || (view === "selected" && term !== contactSearch);
  const placeholder = view === "segments" ? t("newsletter.sendWizard.searchSegmentLists")
    : view === "tags" ? t("newsletter.sendWizard.searchTags") : t("newsletter.sendWizard.searchCustomers");
  const empty = view === "segments" ? !visibleLists.length : view === "tags" ? !visibleTags.length
    : view === "all" ? activeCount === 0 : !contacts.length;
  const emptyLabel = {
    segments: t("newsletter.sendWizard.noSegmentListsFound"),
    tags: t("newsletter.sendWizard.noTagsFound"),
    selected: t("newsletter.sendWizard.noCustomersFound"),
    all: t("newsletter.sendWizard.noActiveContactsTitle"),
  };
  const modes = [
    { value: "segment_list", label: t("newsletter.sendWizard.savedSegments"), icon: ListChecks },
    { value: "custom", label: t("newsletter.sendWizard.customSelection"), icon: Users },
  ] as const;
  const types = [
    { value: "selected", label: t("newsletter.sendWizard.contacts"), icon: User },
    { value: "tags", label: t("newsletter.sendWizard.tagsLabel"), icon: Tag },
    { value: "all", label: t("newsletter.sendWizard.everyone"), icon: Users },
  ] as const;

  function updateSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  function toggle(id: string) {
    const ids = view === "tags" ? selectedTags : selectedContacts;
    onChange(selected.has(id) ? ids.filter(value => value !== id) : [...ids, id]);
  }

  return (
    <div className="recipient-picker flex min-h-0 flex-col gap-3 sm:gap-4">
      <div className="recipient-modes" role="radiogroup" aria-label={t("newsletter.sendWizard.selectionMethod")}>
        {modes.map(({ value, label, icon: Icon }) => (
          <label key={value}>
            <input type="radio" name="recipient-mode" className="sr-only" checked={mode === value}
              onChange={() => { onModeChange(value); updateSearch(""); }} />
            <Icon size={18} /> {label}
          </label>
        ))}
      </div>
      {mode === "custom" && (
        <div className="recipient-types" role="radiogroup" aria-label={t("newsletter.sendWizard.recipientType")}>
          {types.map(({ value, label, icon: Icon }) => (
            <label key={value}>
              <input type="radio" name="recipient-type" className="sr-only" checked={recipientType === value}
                onChange={() => { onTypeChange(value); updateSearch(""); }} />
              <Icon size={16} /> {label}
            </label>
          ))}
        </div>
      )}

      {view !== "all" && (
        <div className="relative shrink-0">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={placeholder}
            placeholder={placeholder}
            data-testid={`input-search-${view === "selected" ? "customers" : view}`}
            className="h-11 rounded-xl border-border placeholder:text-sm pl-10 pr-11 focus-visible:ring-offset-0"
            value={search}
            onChange={e => updateSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full hover:bg-muted"
              aria-label={t("newsletter.sendWizard.clearSearch")} onClick={() => updateSearch("")}>
              <X size={16} />
            </button>
          )}
        </div>
      )}

      {(view === "selected" || view === "tags") && (
        <div className="flex min-h-8 shrink-0 flex-wrap items-center justify-between gap-2 text-xs font-bold">
          {view === "selected" && (
            <button type="button" className="hover:underline disabled:text-muted-foreground disabled:opacity-60"
              disabled={loading || !contacts.length || contacts.every(contact => selected.has(contact.id))}
              onClick={() => onContactsChange([...new Set([...selectedContacts, ...contacts.map(contact => contact.id)])])}>
              {pages > 1 ? t("newsletter.sendWizard.selectPage") : t("newsletter.sendWizard.selectAll")}
            </button>
          )}
          {view === "tags" && <span className="flex-1 font-medium text-muted-foreground">{t("newsletter.sendWizard.matchAny")}</span>}
          {view === "selected" && pages > 1 && !loading && (
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold">
              <Button variant="outline" size="icon" className="h-8 w-8" aria-label={t("common.previous")} disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft /></Button>
              {page} / {pages}
              <Button variant="outline" size="icon" className="h-8 w-8" aria-label={t("common.next")} disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight /></Button>
            </div>
          )}
          {selected.size > 0 && (
            <button type="button" className="hover:underline" onClick={() => onChange([])}>
              <span className="sm:hidden">{t("newsletter.sendWizard.clear")}</span>
              <span className="hidden sm:inline">{t("newsletter.sendWizard.clearAll")}</span>
            </button>
          )}
        </div>
      )}

      <div key={`${view}-${page}-${term}`} className="recipient-results" style={{ height: resultsHeight }} aria-busy={loading}>
        {loading ? (
          <div className="space-y-3 p-3">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 rounded-xl" />)}
          </div>
        ) : query.isError ? (
          <div className="recipient-message" role="alert">
            <AlertTriangle size={22} />
            {t("newsletter.sendWizard.loadError")}
            <Button variant="outline" size="sm" onClick={() => query.refetch()}>{t("newsletter.sendWizard.retry")}</Button>
          </div>
        ) : empty ? (
          <div className="recipient-message" role="status">
            {term ? <Search size={23} /> : <Users size={23} />}
            <strong>{emptyLabel[view]}</strong>
            {term ? (
              <Button variant="outline" size="sm" onClick={() => updateSearch("")}>{t("newsletter.sendWizard.clearSearch")}</Button>
            ) : view === "segments" ? (
              <Button variant="outline" size="sm" onClick={() => onModeChange("custom")}>{t("newsletter.sendWizard.useCustom")}</Button>
            ) : view === "all" && <span>{t("newsletter.sendWizard.noActiveContactsDesc")}</span>}
          </div>
        ) : view === "all" ? (
          <div className="recipient-message">
            <span className="recipient-icon bg-[var(--green)]"><Users size={21} /></span>
            <strong className="text-base">{t("newsletter.sendWizard.allActive")}</strong>
            <span>{t("newsletter.sendWizard.allShopsNotice")}</span>
          </div>
        ) : view === "segments" ? (
          <div role="radiogroup" aria-label={t("newsletter.sendWizard.savedSegments")}>
            {visibleLists.map(list => {
              const type = types.find(item => item.value === list.type);
              const Icon = type?.icon ?? ListChecks;
              const count = list.contactCount ?? 0;
              return (
                <label className="recipient-row" key={list.id} data-testid={`segment-list-${list.id}`}>
                  <input className="sr-only" type="radio" name="segment-list" disabled={!count}
                    checked={listId === list.id} onChange={() => onListChange(list.id)} />
                  <span className={`recipient-icon ${list.type === "all" ? "bg-[var(--green)]" : list.type === "tags" ? "bg-[var(--peach)]" : "bg-[var(--blue)]"}`}>
                    <Icon size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate" title={list.name}>{list.name}</strong>
                    <span className="block truncate text-xs text-muted-foreground" title={list.description ?? undefined}>
                      {list.type === "selected" ? t("newsletter.sendWizard.handpicked") : list.type === "tags" ? t("newsletter.sendWizard.byTags") : t("newsletter.sendWizard.allActive")}
                      {list.description && list.description !== list.name && ` · ${list.description}`}
                    </span>
                  </span>
                  <span className="recipient-count">
                    {count && list.type === "all" && (shopId || list.isUniversal)
                      ? t("newsletter.sendWizard.acrossShops") : t("newsletter.sendWizard.recipientCount", { count })}
                  </span>
                  <span className="recipient-mark" />
                </label>
              );
            })}
          </div>
        ) : view === "tags" ? visibleTags.map(tag => (
          <label className="recipient-row" key={tag.id}>
            <input type="checkbox" className="sr-only" disabled={!tag.contactCount && !selected.has(tag.id)} checked={selected.has(tag.id)} onChange={() => toggle(tag.id)} />
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: tag.color || "var(--muted-foreground)" }} />
            <strong className="min-w-0 flex-1 truncate" title={tag.name}>{tag.name}</strong>
            <span className="recipient-count">{t("newsletter.sendWizard.contactCount", { count: tag.contactCount })}</span>
            <span className="recipient-mark"><Check size={13} strokeWidth={3} /></span>
          </label>
        )) : contacts.map(contact => {
          const name = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
          return (
            <label className="recipient-row" key={contact.id}>
              <input type="checkbox" className="sr-only" checked={selected.has(contact.id)} onChange={() => toggle(contact.id)} />
              <span aria-hidden className="recipient-icon bg-[var(--lilac)] text-xs font-bold uppercase">
                {name ? (contact.firstName?.[0] ?? "") + (contact.lastName?.[0] ?? "") : <User size={17} />}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate">{name || contact.email}</strong>
                {name && <span className="block truncate text-xs text-muted-foreground" title={contact.email}>{contact.email}</span>}
              </span>
              <span className="recipient-mark"><Check size={13} strokeWidth={3} /></span>
            </label>
          );
        })}
      </div>

    </div>
  );
}
