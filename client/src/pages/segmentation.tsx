import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAppSelector } from "@/store";
import { AudienceHeader, AudienceSummary, AudienceToolbar } from "@/components/Audience";
import { CustomerSegmentationModal } from "@/components/CustomerSegmentationModal";
import { SelectItem } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Target,
  Users,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Tag,
  Store,
  UserCheck,
  ChartNoAxesColumn,
  AlertTriangle,
  ChevronRight,
  Search,
  Loader2,
  Layers,
} from "lucide-react";
import "./segmentation.css";

interface SegmentList {
  id: string;
  name: string;
  description: string | null;
  type: "all" | "selected" | "tags";
  contactCount: number;
  selectedContactIds: string[];
  selectedTagIds: string[];
  isUniversal: boolean;
  selectedShopIds: string[];
  createdAt: string;
  updatedAt: string;
}

interface ShopOption {
  id: string;
  name: string;
  status: string;
}

const types = ["all", "selected", "tags", "universal"] as const;
const icons = { all: Users, selected: UserCheck, tags: Tag, universal: Store };
const segmentType = (list: SegmentList) => (list.isUniversal ? "universal" : list.type);

function Bullseye() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 92 72"
      stroke="#14151c"
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g transform="rotate(-9 43 37)">
        <ellipse cx="43" cy="39" rx="28" ry="27" fill="#ae99ff" />
        <circle cx="39" cy="37" r="27" fill="#ff99ad" />
        <circle cx="39" cy="37" r="18" fill="#fff8ec" />
        <circle cx="39" cy="37" r="9" fill="#ff94ac" />
        <path d="M39 37 76 9" strokeWidth="3.6" />
        <path d="m61 20 1-10 13-8-1 10 10 2-13 8z" fill="#b7a5ff" />
      </g>
      <path d="m75 40 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffde6b" />
      <path stroke="currentColor" d="M8 9v11M2 14h12M7 56l-4 3m13 3-3 6m65-41h9" />
    </svg>
  );
}

export default function SegmentationPage() {
  const { t, i18n } = useTranslation();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all_types");
  const [editor, setEditor] = useState<"create" | "edit" | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSegmentationModalOpen, setIsSegmentationModalOpen] = useState(false);
  const [selectedList, setSelectedList] = useState<SegmentList | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    type: "all" as "all" | "selected" | "tags",
    selectedContactIds: [] as string[],
    selectedTagIds: [] as string[],
    selectedShopIds: [] as string[],
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const shopParam = selectedShopId ? `?shopId=${selectedShopId}` : "";

  // Fetch segment lists (scoped to selected shop)
  const {
    data: listsData,
    isLoading: listsLoading,
    isError,
    refetch,
  } = useQuery<{ lists: SegmentList[] }>({
    queryKey: ["/api/segment-lists", { shopId: selectedShopId }],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/segment-lists${shopParam}`);
      return response.json();
    },
  });

  // The stats endpoint counts active contacts across the account, regardless of shop.
  const { data: statsData } = useQuery<{ stats: { totalContacts: number } }>({
    queryKey: ["/api/segment-lists-stats", { shopId: null }],
    queryFn: async () => (await apiRequest("GET", "/api/segment-lists/stats")).json(),
    enabled: !selectedShopId,
  });
  const { data: shopCounts } = useQuery<{ counts: Record<string, number> }>({
    queryKey: ["/api/segment-lists/shop-contact-counts"],
    queryFn: async () => (await apiRequest("GET", "/api/segment-lists/shop-contact-counts")).json(),
    enabled: !!selectedShopId || isSegmentationModalOpen,
  });
  const activeContacts = selectedShopId
    ? shopCounts
      ? (shopCounts.counts[selectedShopId] ?? 0)
      : undefined
    : statsData?.stats.totalContacts;

  // Fetch tenant shops for universal segment creation
  const { data: shopsData } = useQuery({
    queryKey: ["/api/shops", { limit: 100 }],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/shops?limit=100");
      return res.json();
    },
    staleTime: Infinity,
  });
  const allShops: ShopOption[] = (shopsData?.shops || []).filter(
    (s: ShopOption) => s.status === "active",
  );

  const lists = listsData?.lists ?? [];
  const query = searchQuery.trim().toLocaleLowerCase(i18n.language);
  const filteredLists = lists.filter(
    (list) =>
      (typeFilter === "all_types" || segmentType(list) === typeFilter) &&
      (!query ||
        [list.name, list.description].some((text) =>
          text?.toLocaleLowerCase(i18n.language).includes(query),
        )),
  );
  const typeLabels = {
    all: t("segmentation.filters.allCustomers"),
    selected: t("segmentation.filters.selectedCustomers"),
    tags: t("segmentation.filters.tagBased"),
    universal: t("segmentation.filters.crossStore"),
  };
  const totalMembers = lists.reduce((sum, list) => sum + list.contactCount, 0);
  const largest = lists.reduce((max, list) => Math.max(max, list.contactCount), 0);
  const summaries = [
    { icon: Layers, label: t("segmentation.stats.totalSegments"), value: listsData?.lists.length },
    {
      icon: Users,
      label: t(selectedShopId ? "segmentation.stats.shopContacts" : "segmentation.stats.activeContacts"),
      value: activeContacts,
    },
    {
      icon: ChartNoAxesColumn,
      label: t("segmentation.stats.avgSegmentSize"),
      value: lists.length ? Math.round((totalMembers / lists.length) * 10) / 10 : undefined,
    },
    { icon: Target, label: t("segmentation.stats.largest"), value: lists.length ? largest : undefined },
  ];

  // --- Mutations ---

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData & { isUniversal: boolean }) => {
      const response = await apiRequest("POST", "/api/segment-lists", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/segment-lists"] });
      queryClient.invalidateQueries({ queryKey: ["/api/segment-lists-stats"] });
      toast({
        title: t("segmentation.toasts.success"),
        description: t("segmentation.toasts.createSuccess"),
      });
      setEditor(null);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: t("segmentation.toasts.error"),
        description: error.message || t("segmentation.toasts.createError"),
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: { id: string } & typeof formData & { isUniversal: boolean }) => {
      const response = await apiRequest("PATCH", `/api/segment-lists/${data.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/segment-lists"] });
      queryClient.invalidateQueries({ queryKey: ["/api/segment-lists-stats"] });
      toast({
        title: t("segmentation.toasts.success"),
        description: t("segmentation.toasts.updateSuccess"),
      });
      setEditor(null);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: t("segmentation.toasts.error"),
        description: error.message || t("segmentation.toasts.updateError"),
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/segment-lists/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/segment-lists"] });
      queryClient.invalidateQueries({ queryKey: ["/api/segment-lists-stats"] });
      toast({
        title: t("segmentation.toasts.success"),
        description: t("segmentation.toasts.deleteSuccess"),
      });
      setIsDeleteModalOpen(false);
      setSelectedList(null);
    },
    onError: (error: any) => {
      toast({
        title: t("segmentation.toasts.error"),
        description: error.message || t("segmentation.toasts.deleteError"),
        variant: "destructive",
      });
    },
  });

  // --- Handlers ---

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      type: "all",
      selectedContactIds: [],
      selectedTagIds: [],
      selectedShopIds: [],
    });
    setSelectedList(null);
  };

  const handleCreate = () => {
    resetForm();
    setEditor("create");
  };

  const handleEdit = (list: SegmentList) => {
    setSelectedList(list);
    setFormData({
      name: list.name,
      description: list.description || "",
      type: list.type,
      selectedContactIds: list.selectedContactIds ?? [],
      selectedTagIds: list.selectedTagIds ?? [],
      selectedShopIds: list.selectedShopIds || [],
    });
    setEditor("edit");
  };

  const handleDelete = (list: SegmentList) => {
    setSelectedList(list);
    setIsDeleteModalOpen(true);
  };

  const handleDuplicate = (list: SegmentList) => {
    createMutation.mutate({
      name: t("segmentation.actions.copyName", { name: list.name }),
      description: list.description || "",
      type: list.type,
      selectedContactIds: list.selectedContactIds ?? [],
      selectedTagIds: list.selectedTagIds ?? [],
      selectedShopIds: list.selectedShopIds || [],
      isUniversal: list.selectedShopIds != null && list.selectedShopIds.length > 0,
    });
  };

  const saveSegment = () => {
    if (!formData.name.trim()) {
      toast({
        title: t("segmentation.toasts.error"),
        description: t("segmentation.toasts.nameRequired"),
        variant: "destructive",
      });
      return;
    }
    const data = { ...formData, isUniversal: formData.selectedShopIds.length > 0 };
    if (editor === "edit" && selectedList) updateMutation.mutate({ ...data, id: selectedList.id });
    else if (editor === "create") createMutation.mutate(data);
  };
  const handleSegmentationSave = (data: {
    recipientType: "all" | "selected" | "tags" | "shops";
    selectedContactIds: string[];
    selectedTagIds: string[];
    selectedShopIds: string[];
  }) => {
    // 'shops' is a UI-only value meaning "filter by store(s)".
    // Store it as type 'all' in formData so it passes backend validation,
    // but selectedShopIds carries the actual filter intent.
    setFormData({
      ...formData,
      type: data.recipientType === "shops" ? "all" : data.recipientType,
      selectedContactIds: data.selectedContactIds,
      selectedTagIds: data.selectedTagIds,
      selectedShopIds: data.selectedShopIds,
    });
  };

  const criteriaType = formData.selectedShopIds.length ? "universal" : formData.type;
  const CriteriaIcon = icons[criteriaType];
  const criteriaLabel =
    criteriaType === "universal"
      ? t("segmentation.segmentationModal.shopsSelected", { count: formData.selectedShopIds.length })
      : criteriaType === "tags"
        ? t("segmentation.createModal.selectedTags", { count: formData.selectedTagIds.length })
        : criteriaType === "selected"
          ? t("segmentation.createModal.selectedCustomers", { count: formData.selectedContactIds.length })
          : typeLabels.all;
  const editing = editor === "edit";
  const saving = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;
  const createButton = (
    <button className="nl-btn nl-primary" onClick={handleCreate} disabled={saving}>
      <Plus size={18} />
      {t("segmentation.createSegment")}
    </button>
  );
  const dateFormat = new Intl.DateTimeFormat(i18n.language, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return (
    <div className="nl-width nl-page sg-page">
      <AudienceHeader title={t("navigation.segmentation")} illustration={<Bullseye />}>
        {createButton}
      </AudienceHeader>
      <AudienceSummary items={summaries} />
      <AudienceToolbar
        title={t("segmentation.list.title")}
        count={listsData ? filteredLists.length : undefined}
        search={searchQuery}
        onSearch={setSearchQuery}
        placeholder={t("segmentation.filters.searchPlaceholder")}
        filterLabel={t("segmentation.filters.filterByType")}
        filter={typeFilter}
        onFilter={setTypeFilter}
      >
        <SelectItem value="all_types">{t("segmentation.filters.allTypes")}</SelectItem>
        {types.map((type) => (
          <SelectItem key={type} value={type}>
            {typeLabels[type]}
          </SelectItem>
        ))}
      </AudienceToolbar>
      {listsLoading ? (
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          {t("common.loading")}
        </div>
      ) : isError ? (
        <div className="ct-empty" role="alert">
          <AlertTriangle />
          <h2>{t("segmentation.list.error")}</h2>
          <button className="nl-btn" onClick={() => refetch()}>
            {t("emailContacts.retry")}
          </button>
        </div>
      ) : !lists.length ? (
        <div className="ct-empty">
          <Target size={34} />
          <h2>{t("segmentation.list.noSegmentsFound")}</h2>
          <p>{t("segmentation.list.createFirstSegment")}</p>
          {createButton}
        </div>
      ) : !filteredLists.length ? (
        <div className="ct-empty" role="status">
          <Search size={30} />
          <h2>{t("segmentation.list.noSegmentsFound")}</h2>
          <button
            className="nl-btn"
            onClick={() => {
              setSearchQuery("");
              setTypeFilter("all_types");
            }}
          >
            {t("emailContacts.filters.reset")}
          </button>
        </div>
      ) : (
        <div className="ct-grid">
          {filteredLists.map((list) => {
            const kind = segmentType(list);
            const Icon = icons[kind];
            const updated = list.updatedAt || list.createdAt;
            const shops = (list.selectedShopIds ?? [])
              .map((id) => allShops.find((s) => s.id === id)?.name)
              .filter(Boolean);
            const qualifier =
              kind === "universal"
                ? shops.join(", ") ||
                  t("segmentation.segmentationModal.shopsSelected", {
                    count: list.selectedShopIds?.length ?? 0,
                  })
                : kind === "tags"
                  ? t("segmentation.createModal.selectedTags", {
                      count: list.selectedTagIds?.length ?? 0,
                    })
                  : kind === "selected"
                    ? t("segmentation.createModal.selectedCustomers", {
                        count: list.selectedContactIds?.length ?? 0,
                      })
                    : t("segmentation.list.activeAudience");
            return (
              <article className="ct-entry" data-kind={kind} key={list.id} aria-label={list.name}>
                <div className="ct-entry-top">
                  <span className="ct-entry-badge">
                    <Icon size={15} />
                    {typeLabels[kind]}
                  </span>
                  <time dateTime={updated}>
                    {t("segmentation.list.updated", { date: dateFormat.format(new Date(updated)) })}
                  </time>
                </div>
                <h3 title={list.name}>{list.name}</h3>
                <p title={list.description || qualifier}>{list.description || qualifier}</p>
                {list.description && kind !== "all" && <small title={qualifier}>{qualifier}</small>}
                <div className="ct-entry-footer">
                  <div className="ct-entry-count">
                    <strong>{list.contactCount.toLocaleString(i18n.language)}</strong>
                    {t("segmentation.list.member", { count: list.contactCount })}
                  </div>
                  <div className="ct-entry-tools">
                    <button
                      title={t("segmentation.actions.duplicate")}
                      aria-label={t("segmentation.actions.duplicate")}
                      disabled={saving}
                      onClick={() => handleDuplicate(list)}
                    >
                      <Copy size={16} />
                    </button>
                    <button
                      title={t("segmentation.actions.delete")}
                      aria-label={t("segmentation.actions.delete")}
                      className="ct-remove"
                      disabled={saving}
                      onClick={() => handleDelete(list)}
                    >
                      <Trash2 size={16} />
                    </button>
                    <button
                      title={t("segmentation.actions.edit")}
                      aria-label={t("segmentation.actions.edit")}
                      className="nl-round"
                      disabled={saving}
                      onClick={() => handleEdit(list)}
                    >
                      <Pencil size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
      >
        <DialogContent className="sg-dialog sg-editor">
          <DialogHeader>
            <DialogTitle>
              <span>{editing ? <Pencil /> : <Plus />}</span>
              {t(editing ? "segmentation.editModal.title" : "segmentation.createModal.title")}
            </DialogTitle>
            <DialogDescription>
              {t(editing ? "segmentation.editModal.description" : "segmentation.createModal.description")}
            </DialogDescription>
          </DialogHeader>
          <div className="sg-fields">
            <Label htmlFor="sg-name">{t("segmentation.createModal.nameLabel")}</Label>
            <Input
              id="sg-name"
              autoFocus
              required
              placeholder={t("segmentation.createModal.namePlaceholder")}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
            <Label htmlFor="sg-description">{t("segmentation.createModal.descriptionLabel")}</Label>
            <Textarea
              id="sg-description"
              placeholder={t("segmentation.createModal.descriptionPlaceholder")}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
            />
            <Label htmlFor="sg-criteria">{t("segmentation.createModal.segmentCriteria")}</Label>
            <button id="sg-criteria" onClick={() => setIsSegmentationModalOpen(true)}>
              <CriteriaIcon size={18} />
              {criteriaLabel}
              <ChevronRight size={18} />
            </button>
          </div>
          <DialogFooter className="sg-footer">
            <button onClick={() => setEditor(null)}>{t("common.cancel")}</button>
            <button className="sg-primary" disabled={saving} onClick={saveSegment}>
              {editing
                ? t(saving ? "segmentation.editModal.saving" : "segmentation.editModal.save")
                : t(saving ? "segmentation.createModal.creating" : "segmentation.createModal.create")}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="sg-dialog sg-delete">
          <DialogHeader>
            <DialogTitle>
              <span>
                <AlertTriangle />
              </span>
              {t("segmentation.deleteModal.title")}
            </DialogTitle>
            <DialogDescription>
              {t("segmentation.deleteModal.description", { name: selectedList?.name })}
            </DialogDescription>
          </DialogHeader>
          {selectedList && (
            <div className="sg-preview">
              <Users size={19} />
              {selectedList.contactCount.toLocaleString(i18n.language)}{" "}
              {t("segmentation.list.member", { count: selectedList.contactCount })}
            </div>
          )}
          <DialogFooter className="sg-footer">
            <button onClick={() => setIsDeleteModalOpen(false)}>
              {t("segmentation.deleteModal.cancel")}
            </button>
            <button
              className="sg-danger"
              disabled={deleteMutation.isPending}
              onClick={() => selectedList && deleteMutation.mutate(selectedList.id)}
            >
              {t(
                deleteMutation.isPending
                  ? "segmentation.deleteModal.deleting"
                  : "segmentation.deleteModal.delete",
              )}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Customer Segmentation Modal */}
      <CustomerSegmentationModal
        isOpen={isSegmentationModalOpen}
        onClose={() => setIsSegmentationModalOpen(false)}
        recipientType={formData.type}
        selectedContactIds={formData.selectedContactIds}
        selectedTagIds={formData.selectedTagIds}
        selectedShopIds={formData.selectedShopIds}
        allShops={allShops}
        shopContactCounts={shopCounts?.counts}
        selectedShopId={selectedShopId}
        activeContactCount={activeContacts}
        onSave={handleSegmentationSave}
      />
    </div>
  );
}
