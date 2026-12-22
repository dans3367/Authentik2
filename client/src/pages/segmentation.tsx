import { useState } from "react";
import { flushSync } from "react-dom";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  MoreHorizontal,
  Search,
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

interface TagOption {
  id: string;
  name: string;
  color: string | null;
}

const types = ["all", "tags", "universal", "selected"] as const;
type SegmentKind = (typeof types)[number];
const sorts = ["recent", "largest", "name"] as const;
type Sort = (typeof sorts)[number];
/** Tags or shops named on a row before the rest collapse into "+n". */
const MAX_CHIPS = 2;
const icons = { all: Users, selected: UserCheck, tags: Tag, universal: Store };
const segmentType = (list: SegmentList): SegmentKind => (list.isUniversal ? "universal" : list.type);
const updatedAt = (list: SegmentList) => list.updatedAt || list.createdAt;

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

/** The ways to define a segment, shown in the editor and when there are no segments yet. */
function CriteriaOptions({
  kinds,
  labels,
  current,
  summary,
  onChoose,
}: {
  kinds: readonly SegmentKind[];
  labels: Record<SegmentKind, string>;
  current?: SegmentKind;
  /** Replaces the hint on the current option. */
  summary?: string;
  onChoose: (kind: SegmentKind) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="sg-options" role="group" aria-label={t("segmentation.createModal.segmentCriteria")}>
      {kinds.map((kind) => {
        const Icon = icons[kind];
        const selected = kind === current;
        return (
          <button
            type="button"
            key={kind}
            data-kind={kind}
            aria-pressed={current && selected}
            onClick={() => onChoose(kind)}
          >
            <span className="sg-mark">
              <Icon size={18} />
            </span>
            <span>
              <strong>{labels[kind]}</strong>
              <small>{(selected && summary) || t(`segmentation.hints.${kind}`)}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function SegmentationPage() {
  const { t, i18n } = useTranslation();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<SegmentKind | "all_types">("all_types");
  const [sort, setSort] = useState<Sort>("recent");
  const [editor, setEditor] = useState<"create" | "edit" | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSegmentationModalOpen, setIsSegmentationModalOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<"shops" | "selected" | "tags">();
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
  const isEmpty = listsData?.lists.length === 0;
  const { data: tagsData } = useQuery<{ tags: TagOption[] }>({
    queryKey: ["/api/contact-tags", selectedShopId],
    queryFn: async () => (await apiRequest("GET", "/api/contact-tags")).json(),
    enabled: lists.some((list) => list.type === "tags"),
  });
  const query = searchQuery.trim().toLocaleLowerCase(i18n.language);
  const kinds = types.filter((type) => lists.some((list) => segmentType(list) === type));
  // Deleting the last segment of a type also removes its tab.
  const activeType = typeFilter !== "all_types" && kinds.includes(typeFilter) ? typeFilter : "all_types";
  const filteredLists = lists
    .filter(
      (list) =>
        (activeType === "all_types" || segmentType(list) === activeType) &&
        (!query ||
          [list.name, list.description].some((text) =>
            text?.toLocaleLowerCase(i18n.language).includes(query),
          )),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name, i18n.language)
        : sort === "largest"
          ? b.contactCount - a.contactCount
          : Date.parse(updatedAt(b)) - Date.parse(updatedAt(a)),
    );
  const typeLabels = {
    all: t("segmentation.filters.allCustomers"),
    selected: t("segmentation.filters.selectedCustomers"),
    tags: t("segmentation.filters.tagBased"),
    universal: t("segmentation.filters.crossStore"),
  };
  const totalMembers = lists.reduce((sum, list) => sum + list.contactCount, 0);
  const largest = lists.length
    ? lists.reduce((max, list) => (list.contactCount > max.contactCount ? list : max))
    : undefined;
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
      value: lists.length ? Math.round(totalMembers / lists.length) : undefined,
    },
    {
      icon: Target,
      label: t("segmentation.stats.largest"),
      value: largest?.contactCount,
      caption: largest?.name,
      hint: largest?.name,
    },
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

  const chooseCriteria = (kind: SegmentKind) => {
    if (kind === "all") {
      setFormData((current) => ({
        ...current,
        type: "all",
        selectedContactIds: [],
        selectedTagIds: [],
        selectedShopIds: [],
      }));
      return;
    }
    setPickerTab(kind === "universal" ? "shops" : kind);
    setIsSegmentationModalOpen(true);
  };

  const criteriaType: SegmentKind = formData.selectedShopIds.length ? "universal" : formData.type;
  const criteriaLabel =
    criteriaType === "universal"
      ? t("segmentation.segmentationModal.shopsSelected", { count: formData.selectedShopIds.length })
      : criteriaType === "tags"
        ? t("segmentation.createModal.selectedTags", { count: formData.selectedTagIds.length })
        : criteriaType === "selected"
          ? t("segmentation.createModal.selectedCustomers", { count: formData.selectedContactIds.length })
          : undefined;
  const editing = editor === "edit";
  const saving = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;
  const createButton = (
    <button className="nl-btn nl-primary" onClick={handleCreate} disabled={saving}>
      <Plus size={18} />
      {t("segmentation.createSegment")}
    </button>
  );
  // Offer shops only when there are some, but keep the option on segments that already use it.
  const criteriaKinds = types.filter(
    (kind) => kind !== "universal" || allShops.length > 0 || criteriaType === "universal",
  );
  const percentFormat = new Intl.NumberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 0,
  });
  /** The share of active contacts in a segment, when the two counts cover the same shops. */
  const shareOf = (list: SegmentList) =>
    activeContacts && !(selectedShopId && list.isUniversal)
      ? Math.min(list.contactCount / activeContacts, 1)
      : undefined;
  const formatShare = (share: number) =>
    share > 0 && share < 0.01 ? `<${percentFormat.format(0.01)}` : percentFormat.format(share);
  /** Names the tags or shops behind a segment, or counts them while any name is unknown. */
  const ruleOf = (list: SegmentList) => {
    const kind = segmentType(list);
    const ids = (kind === "tags" ? list.selectedTagIds : list.selectedShopIds) ?? [];
    const options: { id: string; name: string; color?: string | null }[] =
      kind === "tags" ? (tagsData?.tags ?? []) : kind === "universal" ? allShops : [];
    const chips = ids.flatMap((id) => options.find((option) => option.id === id) ?? []);
    const text =
      kind === "universal"
        ? t("segmentation.segmentationModal.shopsSelected", { count: ids.length })
        : kind === "tags"
          ? t("segmentation.createModal.selectedTags", { count: ids.length })
          : kind === "selected"
            ? t("segmentation.createModal.selectedCustomers", {
                count: list.selectedContactIds?.length ?? 0,
              })
            : t("segmentation.list.activeAudience");
    return { text, chips: chips.length === ids.length ? chips : [] };
  };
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
      {!isEmpty && (
        <>
          <AudienceSummary items={summaries} />
          <AudienceToolbar
            title={t("segmentation.list.title")}
            count={listsData ? filteredLists.length : undefined}
            search={searchQuery}
            onSearch={setSearchQuery}
            placeholder={t("segmentation.filters.searchPlaceholder")}
            filterLabel={t("segmentation.sort.label")}
            filter={sort}
            onFilter={(value) => setSort(value as Sort)}
          >
            {sorts.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`segmentation.sort.${value}`)}
              </SelectItem>
            ))}
          </AudienceToolbar>
        </>
      )}
      {kinds.length > 1 && (
        <div className="sg-tabs" role="group" aria-label={t("segmentation.filters.filterByType")}>
          {(["all_types", ...kinds] as const).map((kind) => (
            <button key={kind} aria-pressed={activeType === kind} onClick={() => setTypeFilter(kind)}>
              {kind === "all_types" ? t("segmentation.filters.allTypes") : typeLabels[kind]}
              <span>
                {kind === "all_types"
                  ? lists.length
                  : lists.filter((list) => segmentType(list) === kind).length}
              </span>
            </button>
          ))}
        </div>
      )}
      {listsLoading ? (
        <div className="sg-list sg-skeleton" role="status">
          <span className="sr-only">{t("common.loading")}</span>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} aria-hidden>
              <i />
              <i />
              <i />
              <i />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="ct-empty" role="alert">
          <AlertTriangle />
          <h2>{t("segmentation.list.error")}</h2>
          <button className="nl-btn" onClick={() => refetch()}>
            {t("emailContacts.retry")}
          </button>
        </div>
      ) : isEmpty ? (
        <div className="ct-empty sg-first">
          <Bullseye />
          <h2>{t("segmentation.empty.title")}</h2>
          <p>{t("segmentation.empty.description")}</p>
          <CriteriaOptions
            kinds={criteriaKinds}
            labels={typeLabels}
            onChoose={(kind) => {
              // The editor has to mount before the picker opens over it. Opened together,
              // each dialog hides the other from assistive technology.
              flushSync(handleCreate);
              chooseCriteria(kind);
            }}
          />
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
        <ul className="sg-list" aria-label={t("segmentation.list.title")}>
          {filteredLists.map((list) => {
            const kind = segmentType(list);
            const Icon = icons[kind];
            const updated = updatedAt(list);
            const share = shareOf(list);
            const { text, chips } = ruleOf(list);
            return (
              <li data-kind={kind} key={list.id}>
                <span className="sg-mark" title={typeLabels[kind]}>
                  <Icon size={19} />
                  <span className="sr-only">{typeLabels[kind]}</span>
                </span>
                <div className="sg-who">
                  <button title={list.name} disabled={saving} onClick={() => handleEdit(list)}>
                    <span>{list.name}</span>
                  </button>
                  {list.description && <p title={list.description}>{list.description}</p>}
                </div>
                <div className="sg-rule" title={chips.map((chip) => chip.name).join(", ") || undefined}>
                  {chips.length
                    ? chips.slice(0, MAX_CHIPS).map((chip) => (
                        <span className="sg-chip" key={chip.id}>
                          {kind === "tags" ? (
                            <i style={{ background: chip.color || undefined }} />
                          ) : (
                            <Store size={13} />
                          )}
                          <span>{chip.name}</span>
                        </span>
                      ))
                    : text}
                  {chips.length > MAX_CHIPS && (
                    <span className="sg-chip">+{chips.length - MAX_CHIPS}</span>
                  )}
                </div>
                <div className="sg-reach">
                  <div>
                    <strong>{list.contactCount.toLocaleString(i18n.language)}</strong>{" "}
                    {t("segmentation.list.member", { count: list.contactCount })}
                  </div>
                  {share !== undefined && (
                    <>
                      <span className="sg-bar" aria-hidden>
                        <i style={{ width: `${share * 100}%` }} />
                      </span>
                      <small>{t("segmentation.list.share", { percent: formatShare(share) })}</small>
                    </>
                  )}
                </div>
                <time dateTime={updated}>
                  {t("segmentation.list.updated", { date: dateFormat.format(new Date(updated)) })}
                </time>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger
                    className="sg-more"
                    disabled={saving}
                    aria-label={t("segmentation.actions.more", { name: list.name })}
                  >
                    <MoreHorizontal size={18} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="ct-pop" align="end">
                    <DropdownMenuItem onSelect={() => handleEdit(list)}>
                      <Pencil />
                      {t("segmentation.actions.edit")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => handleDuplicate(list)}>
                      <Copy />
                      {t("segmentation.actions.duplicate")}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="sg-remove" onSelect={() => handleDelete(list)}>
                      <Trash2 />
                      {t("segmentation.actions.delete")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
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
            <Label asChild>
              <span>{t("segmentation.createModal.segmentCriteria")}</span>
            </Label>
            <CriteriaOptions
              kinds={criteriaKinds}
              labels={typeLabels}
              current={criteriaType}
              summary={criteriaLabel}
              onChoose={chooseCriteria}
            />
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
        initialTab={pickerTab}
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
