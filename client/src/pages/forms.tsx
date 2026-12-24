import { useStarterDrafts } from "@/components/StarterDrafts";
import { starterFormStyles, type StarterStatus } from "@shared/starters";
import { formStyles } from "@shared/form-themes";
import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "wouter";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  Sparkles,
  CheckCircle2,
  ClipboardList,
  CodeXml,
  Eye,
  FileQuestion,
  FileText,
  Link2,
  Loader2,
  Mail,
  MessageSquare,
  MoreHorizontal,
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
import { useRefreshCooldown } from "@/hooks/useRefreshCooldown";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { NewFormDialog } from "@/components/form-builder/new-form-dialog";
import { FormPreviewModal } from "@/components/form-preview-modal";
import { FormEmbedDialog } from "@/components/form-builder/form-embed-dialog";
import { FormQRCode } from "@/components/form-builder/form-qr-code";
import { FormResponses } from "@/components/form-builder/form-responses";
import type { FormCategory } from "@/types/form-builder";
import { FormCover, parseFields } from "@/components/form-builder/form-cover";
import { publicFormUrl } from "@/lib/formUrl";
import { FormsIllustration } from "@/components/form-builder/forms-illustration";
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
  isEmbeddable: boolean;
  embedOrigins: string[];
  responseCount: number;
  createdAt: string;
  updatedAt: string;
}

const categories = { intake: ClipboardList, survey: FileQuestion, "email-signup": Mail };
const sorts = {
  recent: (a: Form, b: Form) => updatedTime(b) - updatedTime(a),
  mostResponses: (a: Form, b: Form) => (b.responseCount ?? 0) - (a.responseCount ?? 0),
  name: (a: Form, b: Form) => a.title.localeCompare(b.title),
};
type Sort = keyof typeof sorts;
type FormAction = { kind: "preview" | "embed" | "qr" | "responses" | "delete"; form: Form };

const formType = (form: Form) => form.category || "intake";
const updatedTime = (form: Form) => new Date(form.updatedAt || form.createdAt).getTime() || 0;

// The server paginates forms. Search and overview totals cover the entire selected shop.
async function loadForms({ signal }: { signal: AbortSignal }) {
  const forms: Form[] = [];
  let starters: StarterStatus | null = null;
  let page = 1;
  let pages = 1;
  do {
    signal.throwIfAborted();
    const response = await apiRequest("GET", `/api/forms?limit=100&page=${page}`);
    const data = await response.json();
    if (page === 1) starters = data.starters ?? null;
    forms.push(...data.forms);
    pages = data.pagination?.pages ?? 1;
    page++;
  } while (page <= pages);
  return { forms, starters };
}

function FormStarterPicker({ onGenerate }: { onGenerate: (style: string) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<typeof starterFormStyles[number]>(starterFormStyles[0]);
  const prefix = "formsPage.starters";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="nl-btn"><Sparkles size={18}/>{t(`${prefix}.generate`)}</button>
      </DialogTrigger>
      <DialogContent className="starter-picker">
        <div className="starter-heading">
          <DialogTitle>{t(`${prefix}.title`)}</DialogTitle>
          <DialogDescription>{t(`${prefix}.styleDescription`)}</DialogDescription>
        </div>
        <div className="starter-gallery" role="radiogroup" aria-label={t(`${prefix}.title`)}>
          {starterFormStyles.map(style => (
            <label key={style} className="starter-style">
              <input type="radio" name="starter-style" className="sr-only" aria-label={formStyles[style].name}
                checked={selected === style} onChange={() => setSelected(style)}/>
              <FormCover theme={style} fields={[]}/>
              <span className="starter-label">{formStyles[style].name}<i>{selected === style && <Check size={14} strokeWidth={3}/>}</i></span>
            </label>
          ))}
        </div>
        <div className="starter-footer">
          <button onClick={() => setOpen(false)}>{t("common.cancel")}</button>
          <button onClick={() => { setOpen(false); onGenerate(selected); }}>
            <Sparkles size={17}/>{t(`${prefix}.confirm`)}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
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
  const [pickingEditor, setPickingEditor] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [params, setParams] = useSearchParams();
  const requested = params.get("category");
  const category = requested && Object.hasOwn(categories, requested) ? requested : "all";
  const setCategory = (value: string) => {
    const next = new URLSearchParams(params);
    if (value === "all") next.delete("category");
    else next.set("category", value);
    setParams(next);
  };

  const libraryKey = ["/api/forms", selectedShopId];
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: libraryKey,
    refetchInterval: query => query.state.data?.starters && !query.state.data.starters.failed ? 2000 : false,
    queryFn: loadForms,
    enabled: isAuthenticated && isInitialized && !permissionsLoading && canView,
    staleTime: 30000,
    // Pick up edits made in another tab when returning to a stale library.
    refetchOnWindowFocus: true,
  });

  const allForms = data?.forms ?? [];
  const canEmbed = (form: Form) => form.isActive && (canEdit || (form.isEmbeddable && form.embedOrigins?.length > 0));
  const embedForm = action?.kind === "embed" ? allForms.find(form => form.id === action.form.id && canEmbed(form)) : undefined;
  const { button, status, working } = useStarterDrafts({
    kind: "form", libraryKey, canCreate: canCreate && !shopsLoading,
    starters: error ? null : data?.starters, hasDrafts: !error && !!allForms.length,
    picker: onGenerate => <FormStarterPicker onGenerate={onGenerate}/>,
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

  const { refresh, coolingDown, cooldownTitle } = useRefreshCooldown("forms", async () => {
    const result = await refetch();
    if (result.isSuccess) {
      toast({
        title: t("formsPage.refreshed", {
          time: new Date(result.dataUpdatedAt).toLocaleTimeString(i18n.language),
        }),
      });
    }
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

  const forms =
    category === "all" ? allForms : allForms.filter((form) => formType(form) === category);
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
  const term = search.trim().toLocaleLowerCase(i18n.language);
  const filtered = forms.filter((form) => {
    const shop = form.shopId && shopNames.get(form.shopId);
    return (
      !term ||
      [form.title, form.description, shop].some((value) =>
        value?.toLocaleLowerCase(i18n.language).includes(term),
      )
    );
  });
  filtered.sort(sorts[sort]);
  const copyLink = async (form: Form) => {
    try {
      await navigator.clipboard.writeText(publicFormUrl(form.id));
      toast({ title: t("formsPage.linkCopied") });
    } catch {
      // The QR dialog shows the link so it can be copied by hand.
      setAction({ kind: "qr", form });
    }
  };
  const dateFormat = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" });
  const EmptyIcon = categories[category as FormCategory] ?? ClipboardList;
  const createButton = canCreate && (
    <button
      className="nl-btn nl-primary"
      disabled={shopsLoading}
      onClick={() => setPickingEditor(true)}
    >
      <Plus size={18} />
      {t("formsPage.new")}
    </button>
  );

  return (
    <div className="nl-width nl-page forms-page">
      <AudienceHeader
        title={t(`formsPage.heading.${category}`)}
        titleTestId="text-forms-title"
        illustration={<FormsIllustration />}
      >
        <div className="nl-actions">
          <button
            className="nl-btn"
            disabled={isFetching || coolingDown}
            title={cooldownTitle}
            onClick={refresh}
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
      <div className="forms-tabs" role="group" aria-label={t("formsPage.filter")}>
        {["all", ...Object.keys(categories)].map((type) => (
          <button key={type} aria-pressed={category === type} onClick={() => setCategory(type)}>
            {t(`formsPage.${type}`)}
            {data && (
              <span>
                {(type === "all"
                  ? allForms.length
                  : allForms.filter((form) => formType(form) === type).length
                ).toLocaleString(i18n.language)}
              </span>
            )}
          </button>
        ))}
      </div>
      <AudienceToolbar
        title={t("formsPage.library")}
        count={data && filtered.length}
        search={search}
        onSearch={setSearch}
        placeholder={t("formsPage.search")}
        filterLabel={t("formsPage.sort")}
        filter={sort}
        onFilter={(value) => setSort(value as Sort)}
      >
        {Object.keys(sorts).map((value) => (
          <SelectItem key={value} value={value}>
            {t(`formsPage.${value}`)}
          </SelectItem>
        ))}
      </AudienceToolbar>

      {!!allForms.length && status}
      {isLoading ? (
        <div className="ct-grid" role="status" aria-label={t("common.loading")}>
          {[0, 1, 2].map((index) => (
            <div key={index} className="ct-entry forms-tile forms-skeleton">
              <i />
              <i />
              <i />
            </div>
          ))}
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
          <span className="forms-empty-icon" data-kind={category}>
            <EmptyIcon size={26} />
          </span>
          {!allForms.length && (working || data?.starters?.failed) ? (
            <h2 role="status">{t(working ? "formsPage.starters.working" : "formsPage.starters.failed")}</h2>
          ) : <>
            <h2>{t(category === "all" ? "formsPage.noForms" : `formsPage.none.${category}`)}</h2>
            {canCreate && (
              <p>{t(category === "all" ? "formsPage.emptyHint" : `formsPage.noneHint.${category}`)}</p>
            )}
          </>}
          <div className="nl-starter-actions">
            {createButton}
            {!allForms.length && button}
          </div>
        </div>
      ) : !filtered.length ? (
        <div className="ct-empty" role="status">
          <Search size={30} />
          <h2>{t("formsPage.noResults")}</h2>
          <button
            className="nl-btn"
            onClick={() => setSearch("")}
          >
            {t("formsPage.clearSearch")}
          </button>
        </div>
      ) : (
        <div className="ct-grid">
          {filtered.map((form) => {
            const type = formType(form);
            const Icon = categories[type] || ClipboardList;
            const updated = form.updatedAt || form.createdAt;
            const shop = form.shopId && shopNames.get(form.shopId);
            const count = form.responseCount ?? 0;
            const fields = parseFields(form.formData);
            return (
              <article
                key={form.id}
                className="ct-entry forms-tile"
                data-kind={type}
                aria-label={form.title}
              >
                <div className="forms-cover">
                  <button
                    aria-label={t("formsPage.previewNamed", { title: form.title })}
                    onClick={() => setAction({ kind: "preview", form })}
                  >
                    <FormCover theme={form.theme} fields={fields} />
                    <span className="forms-peek" aria-hidden>
                      <Eye size={15} />
                      {t("formsPage.previewShort")}
                    </span>
                  </button>
                  <span className="forms-status" data-active={form.isActive}>
                    {form.isActive ? t("formsPage.active") : t("formsPage.draft")}
                  </span>
                  {/* Not modal: its items open dialogs, and two modal layers leave the page unclickable. */}
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger
                      className="forms-more"
                      aria-label={t("formsPage.more", { title: form.title })}
                    >
                      <MoreHorizontal size={18} />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="ct-pop" align="end">
                      <DropdownMenuItem onSelect={() => setAction({ kind: "preview", form })}>
                        <Eye />
                        {t("formsPage.preview")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAction({ kind: "responses", form })}>
                        <MessageSquare />
                        {t("formsPage.responsesAction")}
                      </DropdownMenuItem>
                      {canEmbed(form) && (
                        <DropdownMenuItem onSelect={() => setAction({ kind: "embed", form })}>
                          <CodeXml />
                          {t("formsPage.embed.title")}
                        </DropdownMenuItem>
                      )}
                      {canDelete && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="forms-delete"
                            disabled={remove.isPending}
                            onSelect={() => setAction({ kind: "delete", form })}
                          >
                            <Trash2 />
                            {t("formsPage.delete")}
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="forms-body">
                  {category === "all" && (
                    <span className="ct-entry-badge">
                      <Icon size={14} />
                      {t(`formsPage.${type}`)}
                    </span>
                  )}
                  <h3 title={form.title}>{form.title}</h3>
                  {form.description && <p>{form.description}</p>}
                  <div className="forms-meta">
                    {shop && (
                      <span title={shop}>
                        <Store size={14} />
                        {shop}
                      </span>
                    )}
                    <span>{t("formsPage.fields", { count: fields.length })}</span>
                    {updated && (
                      <time dateTime={updated}>
                        {t("formsPage.updated", { date: dateFormat.format(new Date(updated)) })}
                      </time>
                    )}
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
                      {count > 0 ? (
                        <>
                          <strong>{count.toLocaleString(i18n.language)}</strong>
                          {t("formsPage.response", { count })}
                        </>
                      ) : (
                        t("formsPage.noResponses")
                      )}
                    </button>
                    <div className="ct-entry-tools">
                      {/* The public page only serves active forms, so drafts have nothing to share. */}
                      {form.isActive && (
                        <>
                          <button
                            title={t("formsPage.copyLink")}
                            aria-label={t("formsPage.copyLink")}
                            onClick={() => copyLink(form)}
                          >
                            <Link2 size={16} />
                          </button>
                          {canEmbed(form) && (
                            <button
                              title={t("formsPage.embed.title")}
                              aria-label={t("formsPage.embed.named", { title: form.title })}
                              onClick={() => setAction({ kind: "embed", form })}
                            >
                              <CodeXml size={17} />
                            </button>
                          )}
                          <button
                            title={t("formsPage.qr")}
                            aria-label={t("formsPage.qr")}
                            onClick={() => setAction({ kind: "qr", form })}
                          >
                            <QrCode size={16} />
                          </button>
                        </>
                      )}
                      {canEdit && (
                        <button
                          className="nl-round forms-edit"
                          aria-label={t("formsPage.editNamed", { title: form.title })}
                          onClick={() => navigate(`/forms/${form.id}/edit`)}
                        >
                          <Pencil size={14} />
                          <span>{t("formsPage.editShort")}</span>
                        </button>
                      )}
                    </div>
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
          form={allForms.find(form => form.id === action.form.id) ?? action.form}
          formSettings={{ showProgressBar: true, showFormTitle: true, allowSaveProgress: false }}
        />
      )}
      {action?.kind === "responses" && (
        <FormResponses
          form={allForms.find(form => form.id === action.form.id) ?? action.form}
          canDelete={canDelete}
          onClose={() => setAction(null)}
        />
      )}
      {embedForm && (
        <FormEmbedDialog key={embedForm.id} form={embedForm} canEdit={canEdit} onClose={() => setAction(null)} />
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
      <NewFormDialog
        open={pickingEditor}
        onOpenChange={setPickingEditor}
        category={category === "all" ? undefined : category}
      />
    </div>
  );
}
