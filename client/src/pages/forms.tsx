import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileQuestion,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Store,
  Trash2,
  ChartNoAxesColumn,
} from "lucide-react";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useAppSelector } from "@/store";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/usePermissions";
import { AudienceHeader, AudienceSummary, AudienceToolbar } from "@/components/Audience";
import { useShops } from "@/components/ShopSelector";
import { SelectItem } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { FormPreviewModal } from "@/components/form-preview-modal";
import { FormQRCode } from "@/components/form-builder/form-qr-code";
import { FormResponses } from "@/components/form-builder/form-responses";
import type { FormCategory } from "@/types/form-builder";
import "./forms.css";

interface Form {
  id: string;
  title: string;
  description?: string;
  category?: FormCategory;
  formData: string;
  theme: string;
  tags?: string[];
  shopId?: string | null;
  isActive: boolean;
  responseCount: number;
  createdAt: string;
  updatedAt: string;
}

const categories = { intake: ClipboardList, survey: FileQuestion, "email-signup": Mail };
type FormAction = { kind: "preview" | "qr" | "responses" | "delete"; form: Form };

function FormsIllustration() {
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
      <g transform="rotate(-9 40 36)">
        <rect x="18" y="9" width="45" height="56" rx="6" fill="#ae99ff" />
        <rect x="23" y="15" width="35" height="44" rx="3" fill="#fff9ea" />
        <path d="M31 16v-6q0-3 3-3h3a4 4 0 0 1 8 0h3q3 0 3 3v6z" fill="#ff9bb0" />
        <path d="m28 27 2 2 4-5m-6 13 2 2 4-5m-6 13 2 2 4-5" />
        <path d="M39 27h12M39 37h10M39 47h6" />
      </g>
      <path d="m50 55 3-11 22-26q3-3 7 1t1 7L61 52z" fill="#ffda68" />
      <path d="m50 55 3-11 8 8z" fill="#fff9ea" />
      <path d="m71 23 4-5q3-3 7 1t1 7l-4 5z" fill="#ff92b0" />
      <path stroke="currentColor" d="M6 17h9M10.5 12.5v9M73 52v11M68 57.5h10M9 48l-5 2m10 4-3 5" />
    </svg>
  );
}

const themeSwatches: Record<string, string> = {
  minimal: "linear-gradient(135deg, #64748b 0%, #334155 100%)",
  modern: "linear-gradient(135deg, #2563eb 0%, #a855f7 60%, #ec4899 100%)",
  professional: "linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 100%)",
  playful: "linear-gradient(135deg, #ec4899 0%, #a855f7 100%)",
  elegant: "linear-gradient(135deg, #fbbf24 0%, #b45309 100%)",
  "modern-bold": "linear-gradient(135deg, #f97316 0%, #ef4444 60%, #7c3aed 100%)",
  neon: "linear-gradient(135deg, #22d3ee 0%, #34d399 100%)",
  nature: "linear-gradient(135deg, #10b981 0%, #047857 100%)",
  luxury: "linear-gradient(135deg, #fbbf24 0%, #92400e 100%)",
  retro: "linear-gradient(135deg, #f97316 0%, #ec4899 60%, #a855f7 100%)",
  "neo-modern": "linear-gradient(135deg, #34d399 0%, #0d9488 100%)",
  aurora: "linear-gradient(135deg, #0ea5e9 0%, #d946ef 60%, #f43f5e 100%)",
  cosmic: "linear-gradient(135deg, #a855f7 0%, #ec4899 60%, #22d3ee 100%)",
  brutalist: "linear-gradient(135deg, #1f2937 0%, #111827 100%)",
  "pastel-dream": "linear-gradient(135deg, #c4b5fd 0%, #fbcfe8 100%)",
  promotional: "linear-gradient(135deg, #ef4444 0%, #f97316 50%, #fbbf24 100%)",
  "brutalist-pop": "linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)",
  "brutalist-noir": "linear-gradient(135deg, #1e40af 0%, #0f172a 100%)",
  "ocean-breeze": "linear-gradient(135deg, #06b6d4 0%, #0ea5e9 100%)",
  "sunset-warmth": "linear-gradient(135deg, #f59e0b 0%, #ef6f6f 50%, #ec4899 100%)",
  "monospace-terminal": "linear-gradient(135deg, #16a34a 0%, #064e3b 100%)",
  silk: "linear-gradient(135deg, #fda4af 0%, #fde68a 50%, #fb7185 100%)",
  "art-deco": "linear-gradient(135deg, #c9a84c 0%, #8a6f24 100%)",
  vapor: "linear-gradient(135deg, #ff2d95 0%, #b967ff 50%, #01cdfe 100%)",
  custom: "linear-gradient(135deg, #7c5cff 0%, #5b3df5 60%, #2dd4bf 100%)",
};

function formDetails(form: Form) {
  let themeId = form.theme || "minimal";
  let themeName: string | undefined;
  try {
    const theme = JSON.parse(form.theme);
    if (typeof theme?.id === "string") themeId = theme.id;
    if (typeof theme?.name === "string") themeName = theme.name;
  } catch {
    // Older forms store just the theme id.
  }
  let fieldCount = 0;
  try {
    const { elements } = JSON.parse(form.formData);
    if (Array.isArray(elements)) fieldCount = elements.length;
  } catch {
    // A malformed form should not prevent the rest of the library from loading.
  }
  return {
    themeName: themeName || themeId.replace(/-/g, " "),
    swatch: themeSwatches[themeId] || themeSwatches.minimal,
    fieldCount,
  };
}

// The server paginates forms. Search and overview totals cover the entire selected shop.
async function loadForms({ signal }: { signal: AbortSignal }) {
  const forms: Form[] = [];
  let page = 1;
  let pages = 1;
  do {
    signal.throwIfAborted();
    const response = await apiRequest("GET", `/api/forms?limit=100&page=${page}`);
    const data = await response.json();
    forms.push(...data.forms);
    pages = data.pagination?.pages ?? 1;
    page++;
  } while (page <= pages);
  return forms;
}

export default function FormsPage() {
  const { t, i18n } = useTranslation();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading, isInitialized } = useReduxAuth();
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  const canView = hasPermission("forms.view");
  const canCreate = hasPermission("forms.create");
  const canEdit = hasPermission("forms.edit");
  const canDelete = hasPermission("forms.delete");
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const { shops, isLoading: shopsLoading } = useShops();
  const [action, setAction] = useState<FormAction | null>(null);
  const [shopPickerOpen, setShopPickerOpen] = useState(false);
  const [shopChoice, setShopChoice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["/api/forms", selectedShopId],
    queryFn: loadForms,
    enabled: isAuthenticated && isInitialized && !permissionsLoading && canView,
    staleTime: 30000,
  });

  useEffect(() => {
    if (
      isInitialized &&
      error &&
      (error.message.startsWith("401") || error.message.includes("Authentication failed"))
    ) {
      navigate("/auth");
    }
  }, [isInitialized, error, navigate]);

  const remove = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/forms/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      toast({ title: t("formsPage.deleted") });
    },
    onError: (error) =>
      toast({
        title: t("formsPage.deleteError"),
        description: error.message,
        variant: "destructive",
      }),
  });

  if (!isInitialized || authLoading || permissionsLoading) {
    return (
      <div className="ct-empty nl-width" role="status">
        <Loader2 className="animate-spin" />
        {t("common.loading")}
      </div>
    );
  }
  if (!canView) {
    return (
      <div className="ct-empty nl-width" role="alert">
        <h2>{t("common.permissionDenied")}</h2>
        <p>{t("common.permissionDeniedDescription")}</p>
      </div>
    );
  }

  const forms = data ?? [];
  const active = forms.filter((form) => form.isActive).length;
  const responses = forms.reduce((sum, form) => sum + (form.responseCount ?? 0), 0);
  const stats = [
    { icon: FileText, label: t("formsPage.total"), value: forms.length },
    {
      icon: CheckCircle2,
      label: t("formsPage.activeForms"),
      value: active,
      share: forms.length ? Math.round((active / forms.length) * 100) : undefined,
    },
    { icon: MessageSquare, label: t("formsPage.responses"), value: responses },
    {
      icon: ChartNoAxesColumn,
      label: t("formsPage.average"),
      value: forms.length ? Math.round((responses / forms.length) * 10) / 10 : 0,
    },
  ];
  const shopNames = new Map(shops.map((shop) => [shop.id, shop.name]));
  const activeShops = shops.filter((shop) => shop.status === "active");
  const term = search.trim().toLocaleLowerCase(i18n.language);
  const filtered = forms.filter((form) => {
    if (category !== "all" && category !== (form.category || "intake")) return false;
    const shop = form.shopId && shopNames.get(form.shopId);
    return (
      !term ||
      [form.title, form.description, shop].some((value) =>
        value?.toLocaleLowerCase(i18n.language).includes(term),
      )
    );
  });
  const dateFormat = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" });
  const createButton = canCreate && (
    <button
      className="nl-btn nl-primary"
      disabled={shopsLoading}
      onClick={() => {
        if (!selectedShopId && shops.length > 1) {
          setShopChoice(null);
          setShopPickerOpen(true);
        } else {
          navigate("/forms/add");
        }
      }}
    >
      <Plus size={18} />
      {t("formsPage.new")}
    </button>
  );

  return (
    <div className="nl-width nl-page forms-page">
      <AudienceHeader
        title={t("navigation.forms")}
        titleTestId="text-forms-title"
        illustration={<FormsIllustration />}
      >
        <div className="nl-actions">
          <button
            className="nl-btn"
            disabled={isFetching}
            onClick={async () => {
              const result = await refetch();
              if (result.isSuccess) {
                toast({
                  title: t("formsPage.refreshed", {
                    time: new Date(result.dataUpdatedAt).toLocaleTimeString(i18n.language),
                  }),
                });
              }
            }}
          >
            <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
            {t("formsPage.refresh")}
          </button>
          {createButton}
        </div>
      </AudienceHeader>
      <AudienceSummary
        items={stats.map((stat, index) => ({
          ...stat,
          value: data ? stat.value : undefined,
          testId: `forms-stat-${index}`,
        }))}
      />
      <AudienceToolbar
        title={t("formsPage.library")}
        count={data && filtered.length}
        search={search}
        onSearch={setSearch}
        placeholder={t("formsPage.search")}
        filterLabel={t("formsPage.filter")}
        filter={category}
        onFilter={setCategory}
      >
        <SelectItem value="all">{t("formsPage.all")}</SelectItem>
        {Object.keys(categories).map((type) => (
          <SelectItem key={type} value={type}>
            {t(`formsPage.${type}`)}
          </SelectItem>
        ))}
      </AudienceToolbar>

      {isLoading ? (
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          {t("common.loading")}
        </div>
      ) : error ? (
        <div className="ct-empty" role="alert">
          <AlertTriangle />
          <h2>{t("formsPage.error")}</h2>
          <button className="nl-btn" onClick={() => refetch()}>
            {t("emailContacts.retry")}
          </button>
        </div>
      ) : !forms.length ? (
        <div className="ct-empty">
          <ClipboardList size={34} />
          <h2>{t("formsPage.noForms")}</h2>
          {canCreate && <p>{t("formsPage.emptyHint")}</p>}
          {createButton}
        </div>
      ) : !filtered.length ? (
        <div className="ct-empty" role="status">
          <Search size={30} />
          <h2>{t("formsPage.noResults")}</h2>
          <button
            className="nl-btn"
            onClick={() => {
              setSearch("");
              setCategory("all");
            }}
          >
            {t("emailContacts.filters.reset")}
          </button>
        </div>
      ) : (
        <div className="ct-grid">
          {filtered.map((form) => {
            const type = form.category || "intake";
            const Icon = categories[type] || ClipboardList;
            const updated = form.updatedAt || form.createdAt;
            const shop = form.shopId && shopNames.get(form.shopId);
            const count = form.responseCount ?? 0;
            const { themeName, swatch, fieldCount } = formDetails(form);
            return (
              <article key={form.id} className="ct-entry" data-kind={type} aria-label={form.title}>
                <div className="ct-entry-top">
                  <span className="ct-entry-badge">
                    <Icon size={15} />
                    {t(`formsPage.${type}`)}
                  </span>
                  {updated && (
                    <time dateTime={updated}>
                      {t("formsPage.updated", { date: dateFormat.format(new Date(updated)) })}
                    </time>
                  )}
                </div>
                <div className="forms-heading">
                  <h3 title={form.title}>{form.title}</h3>
                  <span className="forms-status" data-active={form.isActive}>
                    {form.isActive ? t("formsPage.active") : t("formsPage.draft")}
                  </span>
                </div>
                <div className="forms-meta">
                  {shop && (
                    <span title={shop}>
                      <Store size={14} />
                      {shop}
                    </span>
                  )}
                  <span>{t("formsPage.fields", { count: fieldCount })}</span>
                  <span className="forms-theme">
                    <i style={{ background: swatch }} />
                    {themeName}
                  </span>
                  {form.tags?.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
                <div className="ct-entry-footer">
                  <button
                    className="ct-entry-count"
                    aria-label={t("formsPage.viewResponses", { title: form.title })}
                    onClick={() => setAction({ kind: "responses", form })}
                  >
                    <strong>{count.toLocaleString(i18n.language)}</strong>
                    {t("formsPage.response", { count })}
                  </button>
                  <div className="ct-entry-tools">
                    <button
                      title={t("formsPage.preview")}
                      aria-label={t("formsPage.preview")}
                      onClick={() => setAction({ kind: "preview", form })}
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      title={t("formsPage.qr")}
                      aria-label={t("formsPage.qr")}
                      onClick={() => setAction({ kind: "qr", form })}
                    >
                      <QrCode size={16} />
                    </button>
                    {canDelete && (
                      <button
                        className="ct-remove"
                        disabled={remove.isPending}
                        title={t("formsPage.delete")}
                        aria-label={t("formsPage.delete")}
                        onClick={() => setAction({ kind: "delete", form })}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                    {canEdit && (
                      <button
                        className="nl-round"
                        title={t("formsPage.edit")}
                        aria-label={t("formsPage.edit")}
                        onClick={() => navigate(`/forms/${form.id}/edit`)}
                      >
                        <Pencil size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {action?.kind === "preview" && (
        <FormPreviewModal
          isOpen
          onClose={() => setAction(null)}
          form={action.form}
          formSettings={{ showProgressBar: true, showFormTitle: true, allowSaveProgress: false }}
        />
      )}
      {action?.kind === "responses" && (
        <FormResponses
          isOpen
          onClose={() => setAction(null)}
          formId={action.form.id}
          formTitle={action.form.title}
        />
      )}
      {action?.kind === "qr" && (
        <Dialog open onOpenChange={(open) => !open && setAction(null)}>
          <DialogContent className="forms-dialog forms-qr sm:max-w-md" aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{t("formsPage.qrTitle", { title: action.form.title })}</DialogTitle>
            </DialogHeader>
            <FormQRCode formId={action.form.id} formTitle={action.form.title} />
          </DialogContent>
        </Dialog>
      )}
      {canDelete && action?.kind === "delete" && (
        <AlertDialog open onOpenChange={(open) => !open && setAction(null)}>
          <AlertDialogContent className="forms-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("formsPage.confirmDelete", { title: action.form.title })}
              </AlertDialogTitle>
              <AlertDialogDescription>{t("formsPage.warning")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                className="bg-red-600 hover:bg-red-700"
                disabled={remove.isPending}
                onClick={() => remove.mutate(action.form.id)}
              >
                {t("formsPage.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <Dialog open={shopPickerOpen} onOpenChange={setShopPickerOpen}>
        <DialogContent className="forms-dialog">
          <DialogHeader>
            <DialogTitle>{t("formsPage.chooseShop")}</DialogTitle>
            <DialogDescription>
              {t(activeShops.length ? "formsPage.chooseShopHint" : "formsPage.noShops")}
            </DialogDescription>
          </DialogHeader>
          <div className="forms-shops">
            {activeShops.map((shop) => (
              <button
                key={shop.id}
                aria-pressed={shopChoice === shop.id}
                onClick={() => setShopChoice(shop.id)}
              >
                <Store size={18} />
                {shop.name}
                {shopChoice === shop.id && <Check size={18} className="ml-auto" />}
              </button>
            ))}
          </div>
          <div className="forms-buttons">
            <button onClick={() => setShopPickerOpen(false)}>{t("common.cancel")}</button>
            <button
              disabled={!shopChoice}
              onClick={() => shopChoice && navigate(`/forms/add?shopId=${encodeURIComponent(shopChoice)}`)}
            >
              {t("common.next")}
              <ArrowRight size={16} />
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
