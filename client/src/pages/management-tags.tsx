import { useMemo, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiRequest } from "@/lib/queryClient";
import { useAppSelector } from "@/store";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Store,
  Tag,
  Tags,
  Trash2,
  TrendingUp,
  Users,
} from "lucide-react";
import { DialogHead, HelpAside, HelpSection, ListSkeleton, PanelState, PanelSummary } from "./management-panel-parts";
import "./shops.css";

interface TagItem {
  id: string;
  name: string;
  color: string;
  description?: string | null;
  contactCount?: number;
  shopId?: string | null;
  shopName?: string | null;
  createdAt?: string;
}

type Usage = "all" | "used" | "unused";
type Sort = "name" | "contacts" | "newest";

const contactsOf = (tag: TagItem) => tag.contactCount ?? 0;
const inUsage = (tag: TagItem, usage: Usage) => usage === "all" || contactsOf(tag) > 0 === (usage === "used");

const PRESET_COLORS = [
  "#EF4444", "#EC4899", "#A855F7", "#6366F1", "#3B82F6",
  "#0EA5E9", "#06B6D4", "#14B8A6", "#22C55E", "#84CC16",
  "#FACC15", "#F59E0B", "#F97316", "#EA580C", "#8B5E3C",
  "#64748B", "#111827", "#10B981", "#9333EA", "#2563EB",
];
const DEFAULT_COLOR = "#3B82F6";

const tagStyle = (color: string) => ({ "--tag": color }) as CSSProperties;

function ColorPicker({ selected, onSelect }: { selected: string; onSelect: (color: string) => void }) {
  return (
    <div className="mp-colors">
      {PRESET_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onSelect(c)}
          aria-pressed={selected.toLowerCase() === c.toLowerCase()}
          style={{ backgroundColor: c }}
          aria-label={`Choose color ${c}`}
        />
      ))}
    </div>
  );
}

interface TagDraft {
  name: string;
  color: string;
  description: string;
}

/** Create and edit share one form; `tag` set means editing. */
function TagFormDialog({
  open,
  tag,
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean;
  tag: TagItem | null;
  pending: boolean;
  onClose: () => void;
  onSubmit: (draft: TagDraft) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<TagDraft>({ name: "", color: DEFAULT_COLOR, description: "" });
  const [seed, setSeed] = useState<{ open: boolean; tag: TagItem | null }>({ open: false, tag: null });

  // Reset the form whenever the dialog opens, from the tag being edited if any.
  // Closing clears `tag`, so keep the last one until the dialog has faded out.
  const shownTag = open ? tag : seed.tag;
  const editing = shownTag !== null;
  if (seed.open !== open || seed.tag !== shownTag) {
    setSeed({ open, tag: shownTag });
    if (open) {
      setDraft({
        name: tag?.name ?? "",
        color: tag?.color ?? DEFAULT_COLOR,
        description: tag?.description ?? "",
      });
    }
  }

  const ready = draft.name.trim().length > 0 && !pending;
  const set = (patch: Partial<TagDraft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="mp-dialog">
        <DialogHead
          icon={editing ? Pencil : Plus}
          tone={editing ? "edit" : undefined}
          title={
            editing
              ? t("management.tags.editDialog.title", "Edit Tag")
              : t("management.tags.createDialog.title", "Create New Tag")
          }
          description={
            editing
              ? t("management.tags.editDialog.description", "Update this tag's name, color, or description.")
              : t("management.tags.createDialog.description", "Add a new tag to organize and segment your contacts.")
          }
        />
        <form
          className="mp-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) onSubmit(draft);
          }}
        >
          <div className="mp-field">
            <label htmlFor="tag-name">{t("management.tags.name")}</label>
            <input
              id="tag-name"
              className="mp-input"
              value={draft.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder={t("management.tags.namePlaceholder")}
              maxLength={60}
              autoFocus
            />
          </div>
          <div className="mp-field">
            <span id="tag-color">{t("management.tags.color")}</span>
            <div role="group" aria-labelledby="tag-color">
              <ColorPicker selected={draft.color} onSelect={(color) => set({ color })} />
            </div>
          </div>
          <div className="mp-field">
            <span>{t("management.tags.preview")}</span>
            <div className="mp-preview">
              <span className="mt-pill" style={tagStyle(draft.color)}>
                {draft.name.trim() || t("management.tags.example")}
              </span>
              {editing && (
                <small>
                  {(shownTag?.contactCount ?? 0).toLocaleString()}{" "}
                  {shownTag?.contactCount === 1
                    ? t("management.tags.contact", "contact")
                    : t("management.tags.contacts", "contacts")}
                </small>
              )}
            </div>
          </div>
          <div className="mp-field">
            <label htmlFor="tag-desc">{t("management.tags.description")}</label>
            <textarea
              id="tag-desc"
              className="mp-input"
              value={draft.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder={t("management.tags.descriptionPlaceholder")}
              rows={2}
            />
          </div>
          <div className="mp-dialog-foot">
            <button type="button" className="mp-btn" onClick={onClose}>
              {t("management.tags.cancel")}
            </button>
            <button type="submit" className="mp-btn mp-primary" disabled={!ready}>
              {editing
                ? pending
                  ? t("management.tags.saving")
                  : t("management.tags.save")
                : pending
                  ? t("management.tags.creating")
                  : t("management.tags.create")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function ManagementTags() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);

  // Fetch shops to resolve selected shop name
  const { data: shopsData } = useQuery({
    queryKey: ["/api/shops", { limit: 100 }],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/shops?limit=100");
      return res.json();
    },
    staleTime: Infinity,
  });
  const allShops: { id: string; name: string; status: string }[] = shopsData?.shops || [];
  const needsShopSelection = selectedShopId === null && allShops.length > 1;
  const shopLabel = useMemo(() => {
    if (!selectedShopId) return t("management.tags.allShops", "All Shops");
    return allShops.find((s) => s.id === selectedShopId)?.name ?? t("management.tags.allShops", "All Shops");
  }, [selectedShopId, allShops, t]);

  const [shopPickerOpen, setShopPickerOpen] = useState(false);
  const [shopPickerSelection, setShopPickerSelection] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [usageFilter, setUsageFilter] = useState<Usage>("all");
  const [sort, setSort] = useState<Sort>("name");
  const [createOpen, setCreateOpen] = useState(false);
  const [createShopId, setCreateShopId] = useState<string | null>(null);
  const [editingTag, setEditingTag] = useState<TagItem | null>(null);
  const [deletingTag, setDeletingTag] = useState<TagItem | null>(null);
  // Closing clears deletingTag, so keep the last one until the dialog has faded out.
  const [lastDeletingTag, setLastDeletingTag] = useState<TagItem | null>(null);
  if (deletingTag && deletingTag !== lastDeletingTag) setLastDeletingTag(deletingTag);
  const shownDeletingTag = deletingTag ?? lastDeletingTag;

  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/contact-tags", selectedShopId],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/contact-tags");
      return res.json();
    },
  });

  const tags: TagItem[] = useMemo(() => {
    if (Array.isArray(data?.tags)) return data.tags;
    if (Array.isArray(data)) return data as TagItem[];
    return [];
  }, [data]);

  const matching = useMemo(() => {
    const lower = searchTerm.trim().toLowerCase();
    if (!lower) return tags;
    return tags.filter(
      (tag) => tag.name.toLowerCase().includes(lower) || tag.description?.toLowerCase().includes(lower),
    );
  }, [tags, searchTerm]);

  const stats = useMemo(() => {
    const top = tags.reduce<TagItem | null>(
      (best, tag) => (contactsOf(tag) > (best ? contactsOf(best) : 0) ? tag : best),
      null,
    );
    return {
      assignments: tags.reduce((sum, tag) => sum + contactsOf(tag), 0),
      unused: tags.filter((tag) => contactsOf(tag) === 0).length,
      top,
    };
  }, [tags]);

  // The filter only shows while there is something to tell apart
  const canFilter = stats.unused > 0 && stats.unused < tags.length;
  const usage = canFilter ? usageFilter : "all";

  const visibleTags = useMemo(() => {
    const byName = (a: TagItem, b: TagItem) => a.name.localeCompare(b.name, i18n.language);
    return matching
      .filter((tag) => inUsage(tag, usage))
      .sort((a, b) => {
        if (sort === "contacts") return contactsOf(b) - contactsOf(a) || byName(a, b);
        if (sort === "newest") return (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || byName(a, b);
        return byName(a, b);
      });
  }, [matching, usage, sort, i18n.language]);

  const failure = (fallback: string) => (e: unknown) =>
    toast({
      title: t("management.tags.toasts.error"),
      description: (e instanceof Error && e.message) || fallback,
      variant: "destructive",
    });

  const send = async (method: string, url: string, body: unknown, fallback: string) => {
    const res = await apiRequest(method, url, body);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: fallback }));
      throw new Error(err.message || fallback);
    }
    return method === "DELETE" ? null : res.json();
  };

  const createMutation = useMutation({
    mutationFn: (draft: TagDraft) =>
      send(
        "POST",
        "/api/contact-tags",
        {
          name: draft.name.trim(),
          color: draft.color,
          description: draft.description.trim() || undefined,
          ...(createShopId ? { shopId: createShopId } : {}),
        },
        "Failed to create tag",
      ),
    onSuccess: async () => {
      setCreateOpen(false);
      setCreateShopId(null);
      await qc.invalidateQueries({ queryKey: ["/api/contact-tags"] });
      toast({ title: t("management.tags.toasts.created") });
    },
    onError: failure(t("management.tags.toasts.createError")),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: TagDraft }) =>
      send(
        "PUT",
        `/api/contact-tags/${id}`,
        { name: draft.name.trim(), color: draft.color, description: draft.description.trim() || null },
        "Failed to update tag",
      ),
    onSuccess: async () => {
      setEditingTag(null);
      await qc.invalidateQueries({ queryKey: ["/api/contact-tags"] });
      toast({ title: t("management.tags.toasts.updated") });
    },
    onError: failure(t("management.tags.toasts.updateError")),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => send("DELETE", `/api/contact-tags/${id}`, undefined, "Failed to delete tag"),
    onSuccess: async () => {
      setDeletingTag(null);
      await qc.invalidateQueries({ queryKey: ["/api/contact-tags"] });
      toast({ title: t("management.tags.toasts.deleted") });
    },
    onError: failure(t("management.tags.toasts.deleteError")),
  });

  const handleNewTagClick = () => {
    if (needsShopSelection) {
      setShopPickerSelection(null);
      setShopPickerOpen(true);
    } else {
      setCreateOpen(true);
    }
  };

  const handleShopPickerConfirm = () => {
    if (!shopPickerSelection) return;
    setCreateShopId(shopPickerSelection);
    setShopPickerOpen(false);
    setCreateOpen(true);
  };

  const contactsLabel = (count: number) =>
    `${count.toLocaleString(i18n.language)} ${count === 1 ? t("management.tags.contact", "contact") : t("management.tags.contacts", "contacts")}`;

  const is403 = error instanceof Error && error.message?.startsWith("403:");
  if (is403) {
    return (
      <div className="mp-tab">
        <PanelState
          icon={ShieldAlert}
          tone="warn"
          title={t("common.permissionDenied", "Permission Denied")}
          description={t(
            "common.permissionDeniedDescription",
            "You do not have permission to view this section. Contact your administrator to request access.",
          )}
        />
      </div>
    );
  }

  if (isLoading) return <ListSkeleton />;

  const summary = [
    {
      icon: Tag,
      title: t("management.tags.stats.totalTags", "Total Tags"),
      value: tags.length.toLocaleString(i18n.language),
      detail: t("management.tags.stats.totalTagsDetail", "For {{shop}}", { shop: shopLabel }),
    },
    {
      icon: Users,
      title: t("management.tags.stats.assignments", "Tag assignments"),
      value: stats.assignments.toLocaleString(i18n.language),
      detail: t("management.tags.stats.assignmentsDetail", "Contacts tagged, counted per tag"),
    },
    {
      icon: TrendingUp,
      title: t("management.tags.stats.mostUsed", "Most used tag"),
      value: stats.top ? (
        <span className="mt-top" title={stats.top.name}>
          {stats.top.name}
        </span>
      ) : (
        "—"
      ),
      detail: stats.top ? contactsLabel(contactsOf(stats.top)) : t("management.tags.stats.unusedDetail"),
    },
    {
      icon: Lightbulb,
      title: t("management.tags.stats.unused", "Unused tags"),
      value: stats.unused.toLocaleString(i18n.language),
      detail: t("management.tags.stats.unusedDetail", "Not on any contact yet"),
    },
  ];

  const usageLabels: Record<Usage, string> = {
    all: t("management.tags.filters.all", "All"),
    used: t("management.tags.filters.used", "In use"),
    unused: t("management.tags.filters.unused", "Unused"),
  };
  const showShops = !selectedShopId && tags.some((tag) => tag.shopName);
  const newTagButton = (label: string) => (
    <button type="button" className="nl-btn nl-primary" onClick={handleNewTagClick}>
      <Plus size={16} />
      {label}
    </button>
  );

  return (
    <div className="mp-tab">
      {tags.length > 0 && <PanelSummary items={summary} />}

      <div className="mp-layout mt-layout">
        <section className="mt-section" aria-labelledby="mt-title">
          <h2 id="mt-title" className="sr-only">
            {t("management.tags.listTitle", "Your Tags")}
          </h2>

          {tags.length === 0 ? (
            <PanelState
              icon={Tags}
              title={t("management.tags.empty.title", "No tags yet")}
              description={t(
                "management.tags.empty.description",
                "Tags help you organize contacts into groups for better management and targeted campaigns.",
              )}
            >
              {newTagButton(t("management.tags.empty.createFirst", "Create Your First Tag"))}
            </PanelState>
          ) : (
            <>
              <div className="mt-toolbar">
                {canFilter && (
                  <div
                    className="ms-filter"
                    role="group"
                    aria-label={t("management.tags.filters.label", "Filter by use")}
                  >
                    {(["all", "used", "unused"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={usage === value}
                        onClick={() => setUsageFilter(value)}
                      >
                        {usageLabels[value]}
                        <span>{matching.filter((tag) => inUsage(tag, value)).length.toLocaleString(i18n.language)}</span>
                      </button>
                    ))}
                  </div>
                )}
                <label className="mp-search">
                  <Search size={16} />
                  <input
                    type="search"
                    placeholder={t("management.tags.searchPlaceholder", "Search tags...")}
                    aria-label={t("management.tags.searchPlaceholder", "Search tags...")}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </label>
                <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
                  <SelectTrigger className="mt-sort" aria-label={t("management.tags.sort.label", "Sort tags")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="ct-pop">
                    <SelectItem value="name">{t("management.tags.sort.name", "Name A–Z")}</SelectItem>
                    <SelectItem value="contacts">{t("management.tags.sort.contacts", "Most contacts")}</SelectItem>
                    <SelectItem value="newest">{t("management.tags.sort.newest", "Newest first")}</SelectItem>
                  </SelectContent>
                </Select>
                {newTagButton(t("management.tags.newTag"))}
              </div>

              {visibleTags.length === 0 ? (
                <PanelState
                  icon={Search}
                  tone="plain"
                  title={t("management.tags.noResults", 'No tags found matching "{{query}}"', { query: searchTerm })}
                >
                  <button
                    type="button"
                    className="nl-btn"
                    onClick={() => {
                      setSearchTerm("");
                      setUsageFilter("all");
                    }}
                  >
                    {t("management.tags.filters.clear", "Show all tags")}
                  </button>
                </PanelState>
              ) : (
                <div className="mt-list" data-shops={showShops}>
                  <div className="mt-row mt-labels" aria-hidden>
                    <span>{t("management.tags.columns.tag", "Tag")}</span>
                    <span>{t("management.tags.description")}</span>
                    {showShops && <span>{t("management.tags.columns.shop", "Shop")}</span>}
                    <span>{t("management.tags.columns.contacts", "Contacts")}</span>
                  </div>
                  <ul aria-labelledby="mt-title">
                    {visibleTags.map((tag) => {
                      const count = contactsOf(tag);
                      const share = stats.top ? (count / contactsOf(stats.top)) * 100 : 0;
                      return (
                        <li key={tag.id} className="mt-row" style={tagStyle(tag.color)}>
                          <div className="mt-name">
                            <span className="mt-pill">{tag.name}</span>
                          </div>
                          <p className="mt-desc" title={tag.description ?? undefined}>
                            {tag.description}
                          </p>
                          {showShops && (
                            <p className="mt-shop">
                              {tag.shopName && (
                                <>
                                  <Store size={14} aria-hidden />
                                  <span>{tag.shopName}</span>
                                </>
                              )}
                            </p>
                          )}
                          <div className="mt-usage" data-empty={count === 0}>
                            <span>{contactsLabel(count)}</span>
                            <div className="mt-share" aria-hidden>
                              <span style={{ width: `${count ? Math.max(3, share) : 0}%` }} />
                            </div>
                          </div>
                          <div className="mt-actions">
                            <button
                              type="button"
                              className="mp-icon-btn"
                              onClick={() => setEditingTag(tag)}
                              title={t("management.tags.editTag", "Edit tag")}
                              aria-label={`${t("management.tags.editTag", "Edit tag")}: ${tag.name}`}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="mp-icon-btn"
                              data-tone="danger"
                              onClick={() => setDeletingTag(tag)}
                              title={t("management.tags.deleteTag", "Delete tag")}
                              aria-label={`${t("management.tags.deleteTag", "Delete tag")}: ${tag.name}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>

        <HelpAside
          id="mt-help"
          className="mt-help"
          icon={Lightbulb}
          title={t("management.tags.help.title", "How tags work")}
        >
          <ol className="mp-steps">
            <li>
              <strong>{t("management.tags.help.step1Title", "Create a tag")}</strong>
              <p>
                {t(
                  "management.tags.help.step1Desc",
                  "Give it a short name and a color, like VIP or Wholesale. Tags belong to one shop.",
                )}
              </p>
            </li>
            <li>
              <strong>{t("management.tags.help.step2Title", "Tag your contacts")}</strong>
              <p>
                {t(
                  "management.tags.help.step2Desc",
                  "Open a contact and choose Manage Tags to add or remove tags.",
                )}
              </p>
            </li>
            <li>
              <strong>{t("management.tags.help.step3Title", "Target by tag")}</strong>
              <p>
                {t(
                  "management.tags.help.step3Desc",
                  "Build tag-based segments and send newsletters to just the people who match.",
                )}
              </p>
            </li>
          </ol>
          <HelpSection title={t("management.tags.help.tipsTitle", "Good to know")}>
            <p>
              {t(
                "management.tags.help.tips",
                "Deleting a tag removes it from every contact but keeps the contacts. Renaming or recoloring updates it everywhere.",
              )}
            </p>
          </HelpSection>
        </HelpAside>
      </div>

      {/* Shop picker, shown when creating a tag while viewing all shops */}
      <Dialog open={shopPickerOpen} onOpenChange={setShopPickerOpen}>
        <DialogContent className="mp-dialog">
          <DialogHead
            icon={Store}
            tone="shop"
            title={t("management.tags.shopPicker.title", "Select a Shop")}
            description={t(
              "management.tags.shopPicker.description",
              "Choose which shop this tag belongs to before continuing.",
            )}
          />
          <div className="mp-shops" role="group">
            {allShops
              .filter((s) => s.status === "active")
              .map((shop) => {
                const picked = shopPickerSelection === shop.id;
                return (
                  <button
                    key={shop.id}
                    type="button"
                    aria-pressed={picked}
                    onClick={() => setShopPickerSelection(shop.id)}
                  >
                    <span>
                      <Store size={17} />
                    </span>
                    <span>{shop.name}</span>
                    {picked && <CheckCircle2 size={20} />}
                  </button>
                );
              })}
          </div>
          <div className="mp-dialog-foot">
            <button type="button" className="mp-btn" onClick={() => setShopPickerOpen(false)}>
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="button"
              className="mp-btn mp-primary"
              onClick={handleShopPickerConfirm}
              disabled={!shopPickerSelection}
            >
              {t("common.next", "Next")}
              <ArrowRight size={16} />
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <TagFormDialog
        open={createOpen || editingTag !== null}
        tag={editingTag}
        pending={createMutation.isPending || updateMutation.isPending}
        onClose={() => {
          setCreateOpen(false);
          setCreateShopId(null);
          setEditingTag(null);
        }}
        onSubmit={(draft) =>
          editingTag ? updateMutation.mutate({ id: editingTag.id, draft }) : createMutation.mutate(draft)
        }
      />

      <Dialog open={deletingTag !== null} onOpenChange={(open) => !open && setDeletingTag(null)}>
        <DialogContent className="mp-dialog">
          <DialogHead
            icon={AlertTriangle}
            tone="danger"
            title={t("management.tags.deleteDialog.title", "Delete Tag")}
            description={t(
              "management.tags.deleteDialog.description",
              'Are you sure you want to delete "{{name}}"? This will remove the tag from all contacts. This action cannot be undone.',
              { name: shownDeletingTag?.name },
            )}
          />
          {shownDeletingTag && (
            <div className="mp-preview">
              <span className="mt-pill" style={tagStyle(shownDeletingTag.color)}>
                {shownDeletingTag.name}
              </span>
              {contactsOf(shownDeletingTag) > 0 && <small>{contactsLabel(contactsOf(shownDeletingTag))}</small>}
            </div>
          )}
          <div className="mp-dialog-foot">
            <button type="button" className="mp-btn" onClick={() => setDeletingTag(null)}>
              {t("management.tags.cancel")}
            </button>
            <button
              type="button"
              className="mp-btn mp-danger"
              onClick={() => deletingTag && deleteMutation.mutate(deletingTag.id)}
              disabled={deleteMutation.isPending}
            >
              <Trash2 size={16} />
              {deleteMutation.isPending
                ? t("management.tags.deleteDialog.deleting", "Deleting...")
                : t("management.tags.deleteDialog.delete", "Delete")}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
