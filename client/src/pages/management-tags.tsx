import { useMemo, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiRequest } from "@/lib/queryClient";
import { useAppSelector } from "@/store";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Palette,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Store,
  Tag,
  Tags,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";
import {
  DialogHead,
  HelpAside,
  HelpSection,
  PanelSkeleton,
  PanelState,
  PanelSummary,
} from "./management-panel-parts";

interface TagItem {
  id: string;
  name: string;
  color: string;
  description?: string | null;
  contactCount?: number;
  shopId?: string | null;
  shopName?: string | null;
}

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
  const editing = tag !== null;
  const [draft, setDraft] = useState<TagDraft>({ name: "", color: DEFAULT_COLOR, description: "" });
  const [seed, setSeed] = useState<{ open: boolean; tag: TagItem | null }>({ open: false, tag: null });

  // Reset the form whenever the dialog opens, from the tag being edited if any.
  if (seed.open !== open || seed.tag !== tag) {
    setSeed({ open, tag });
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
                  {(tag?.contactCount ?? 0).toLocaleString()}{" "}
                  {tag?.contactCount === 1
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
  const { t } = useTranslation();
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
  const [createOpen, setCreateOpen] = useState(false);
  const [createShopId, setCreateShopId] = useState<string | null>(null);
  const [editingTag, setEditingTag] = useState<TagItem | null>(null);
  const [deletingTag, setDeletingTag] = useState<TagItem | null>(null);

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

  const filteredTags = useMemo(() => {
    const lower = searchTerm.trim().toLowerCase();
    if (!lower) return tags;
    return tags.filter(
      (tag) => tag.name.toLowerCase().includes(lower) || tag.description?.toLowerCase().includes(lower),
    );
  }, [tags, searchTerm]);

  const stats = useMemo(() => {
    const counts = tags.map((tag) => tag.contactCount ?? 0);
    return {
      assignments: counts.reduce((sum, n) => sum + n, 0),
      unused: counts.filter((n) => n === 0).length,
      busiest: Math.max(0, ...counts),
      colors: Array.from(new Set(tags.map((tag) => tag.color.toLowerCase()))),
    };
  }, [tags]);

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
    `${count.toLocaleString()} ${count === 1 ? t("management.tags.contact", "contact") : t("management.tags.contacts", "contacts")}`;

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

  if (isLoading) return <PanelSkeleton rows={3} />;

  const summary = [
    {
      icon: Tag,
      title: t("management.tags.stats.totalTags", "Total Tags"),
      value: tags.length.toLocaleString(),
      detail: t("management.tags.stats.totalTagsDetail", "For {{shop}}", { shop: shopLabel }),
    },
    {
      icon: Users,
      title: t("management.tags.stats.assignments", "Tag assignments"),
      value: stats.assignments.toLocaleString(),
      detail: t("management.tags.stats.assignmentsDetail", "Contacts tagged, counted per tag"),
    },
    {
      icon: Lightbulb,
      title: t("management.tags.stats.unused", "Unused tags"),
      value: stats.unused.toLocaleString(),
      detail: t("management.tags.stats.unusedDetail", "Not on any contact yet"),
    },
    {
      icon: Palette,
      title: t("management.tags.stats.colors", "Colors Used"),
      value: stats.colors.length.toLocaleString(),
      detail: stats.colors.length ? (
        <span className="mt-swatches" aria-hidden>
          {stats.colors.slice(0, 8).map((c) => (
            <i key={c} style={{ backgroundColor: c }} />
          ))}
          {stats.colors.length > 8 && <small>+{stats.colors.length - 8}</small>}
        </span>
      ) : (
        "—"
      ),
    },
  ];

  return (
    <div className="mp-tab">
      <PanelSummary items={summary} />

      <div className="mp-layout">
        <section className="mp-main" aria-labelledby="mt-title">
          <header className="mp-toolbar">
            <div>
              <h2 id="mt-title" className="mp-title">
                <Tags size={19} />
                {t("management.tags.listTitle", "Your Tags")}
                <span className="mp-count">{tags.length.toLocaleString()}</span>
              </h2>
              <p className="mp-sub">
                <Store size={14} />
                {t("management.tags.showingFor", "Showing tags for")} <strong>{shopLabel}</strong>
              </p>
            </div>
            {tags.length > 0 && (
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
            )}
            <button type="button" className="nl-btn nl-primary" onClick={handleNewTagClick}>
              <Plus size={16} />
              {t("management.tags.newTag")}
            </button>
          </header>

          {tags.length === 0 ? (
            <PanelState
              icon={Tags}
              title={t("management.tags.empty.title", "No tags yet")}
              description={t(
                "management.tags.empty.description",
                "Tags help you organize contacts into groups for better management and targeted campaigns.",
              )}
            >
              <button type="button" className="nl-btn nl-primary" onClick={handleNewTagClick}>
                <Plus size={16} />
                {t("management.tags.empty.createFirst", "Create Your First Tag")}
              </button>
            </PanelState>
          ) : filteredTags.length === 0 ? (
            <PanelState
              icon={Search}
              tone="plain"
              title={t("management.tags.noResults", 'No tags found matching "{{query}}"', { query: searchTerm })}
            />
          ) : (
            <ul className="mt-grid">
              {filteredTags.map((tag) => {
                const count = tag.contactCount ?? 0;
                return (
                  <li key={tag.id} className="mt-card" style={tagStyle(tag.color)}>
                    <div className="mt-card-head">
                      <span className="mt-pill">{tag.name}</span>
                      <div className="mt-actions">
                        <button
                          type="button"
                          className="mp-icon-btn"
                          onClick={() => setEditingTag(tag)}
                          aria-label={`${t("management.tags.editTag", "Edit tag")}: ${tag.name}`}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="mp-icon-btn"
                          data-tone="danger"
                          onClick={() => setDeletingTag(tag)}
                          aria-label={`${t("management.tags.deleteTag", "Delete tag")}: ${tag.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {tag.description && <p>{tag.description}</p>}
                    <div className="mt-meta">
                      <span>
                        <UserRound size={13} />
                        <strong>{contactsLabel(count)}</strong>
                      </span>
                      {!selectedShopId && tag.shopName && (
                        <span>
                          <Store size={13} />
                          {tag.shopName}
                        </span>
                      )}
                    </div>
                    <div className="mt-share" aria-hidden>
                      <span style={{ width: `${stats.busiest ? Math.max(count ? 4 : 0, (count / stats.busiest) * 100) : 0}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <HelpAside id="mt-help" icon={Lightbulb} title={t("management.tags.help.title", "How tags work")}>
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
                  "Add tags from a contact's profile, or select several contacts and tag them together.",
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
              { name: deletingTag?.name },
            )}
          />
          {deletingTag && (
            <div className="mp-preview">
              <span className="mt-pill" style={tagStyle(deletingTag.color)}>
                {deletingTag.name}
              </span>
              {(deletingTag.contactCount ?? 0) > 0 && <small>{contactsLabel(deletingTag.contactCount ?? 0)}</small>}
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
