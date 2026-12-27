import { refreshNewsletters } from "@/hooks/useNewsletterReview";
import { useEffect, useState, useMemo } from "react";
import { useStarterDrafts } from "@/components/StarterDrafts";
import { fallbackNewsletterStyle } from "@shared/starters";
import { newsletterLayouts } from "@shared/newsletterLayouts";
import type { NewsletterTheme } from "@shared/newsletterV2";
import { useDefaultNewsletterTheme } from "@/hooks/useDefaultNewsletterTheme";
import { ThemeGallery } from "@/components/newsletter/editor-v2/ThemePicker";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useSearch } from "wouter";
import { useCampaign } from "@/hooks/useCampaign";
import { MegaphoneIllustration } from "@/components/promotions/PromotionsShell";
import { useLanguage } from "@/hooks/useLanguage";
import {
  Plus,
  Sparkles,
  TicketPercent,
  Mail,
  Eye,
  Clock,
  Search,
  Trash2,
  Send,
  FileText,
  Ellipsis,
  List,
  Columns3,
  LayoutGrid,
  Pencil,
  Copy,
  Loader2,
  UserCog,
  ShieldCheck,
  ClipboardCheck,
  CalendarClock,
  ExternalLink,
  Archive,
  ArchiveRestore,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Undo2,
  XCircle,
} from "lucide-react";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { libraryPages, libraryRefresh } from "@/hooks/useNewsletterLibrary";
import { useRealtimeNewsletters } from "@/hooks/useRealtimeNewsletters";
import { ShopSelector } from "@/components/ShopSelector";
import { NewsletterList, NewsletterRow, LibrarySortPicker, compareNewsletters, type LibrarySort } from "@/components/newsletter/NewsletterList";
import { LibraryDateFilter } from "@/components/newsletter/LibraryDateFilter";
import { NewsletterBoardCard, NewsletterTile } from "@/components/newsletter/NewsletterTile";
import { inDateRange, report, type DateRange, type LibraryItem } from "@/utils/newsletter-report";
import { NewsletterInsights, NewsletterSummary, ReportControls } from "@/components/newsletter/NewsletterInsights";
import { SendNewsletterWizardModal } from "@/components/SendNewsletterWizardModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAppSelector } from "@/store";
import { wrapInEmailPreview } from "@/utils/email-preview-wrapper";
import { EditorPickerModal } from "@/components/EditorPickerModal";
import { formatDistanceToNow } from "date-fns";
import { es as esLocale } from "date-fns/locale/es";
import "@/components/tasky-forms.css";
import "@/components/newsletter/library.css";

const STATUS_STYLES: Record<string, { bg: string; text: string; icon: typeof FileText; i18nKey: string; animateIcon?: boolean }> = {
  draft:          { bg: 'bg-amber-500/10',   text: 'text-amber-700 dark:text-amber-400',    icon: FileText,    i18nKey: 'draft' },
  ready_to_send:  { bg: 'bg-blue-500/10',    text: 'text-blue-700 dark:text-blue-400',      icon: Send,        i18nKey: 'readyToSend' },
  pending_review: { bg: 'bg-orange-500/10',  text: 'text-orange-700 dark:text-orange-400',  icon: ShieldCheck, i18nKey: 'pendingReview' },
  scheduled:      { bg: 'bg-violet-500/10',  text: 'text-violet-700 dark:text-violet-400',  icon: Clock,       i18nKey: 'scheduled' },
  sending:        { bg: 'bg-violet-500/10',  text: 'text-violet-700 dark:text-violet-400',  icon: Send,        i18nKey: 'sending', animateIcon: true },
  sent:           { bg: 'bg-emerald-500/10', text: 'text-emerald-700 dark:text-emerald-400',  icon: Send,      i18nKey: 'sent' },
};

const ANY_DATE: DateRange = { from: "", to: "" };

const ARCHIVE_PAGE_SIZES = [5, 10, 20, 40, 60];

const BADGE_BASE = "gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border-0";

const getStatusBadge = (status: string, t: any) => {
  const style = STATUS_STYLES[status];
  if (!style) return <Badge variant="secondary" className={BADGE_BASE}>{status}</Badge>;
  const Icon = style.icon;
  return (
    <Badge variant="secondary" className={`${BADGE_BASE} ${style.bg} ${style.text}`}>
      <Icon className={`h-3 w-3${style.animateIcon ? ' animate-pulse' : ''}`} />
      {t(`newsletter.status.${style.i18nKey}`)}
    </Badge>
  );
};

type LibraryView = "cards" | "list" | "board";

function PaperPlane() {
  return (
    <svg aria-hidden viewBox="0 0 104 60" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
      <path d="M3 43 C16 51 38 47 34 36 C30 25 15 42 32 49 Q46 55 62 35" strokeWidth="2" strokeDasharray="4 5"/>
      <g transform="rotate(8 74 24)" strokeWidth="2.7" stroke="#14151c">
        <path fill="#e2c7ff" d="M49 21 L94 4 L79 47 L69 30Z"/>
        <path d="M69 30 L94 4 L64 27 L64 40 L72 34" fill="#ae8be6"/>
        <path d="M69 30 L94 4 L79 47 Z" fill="#e2c7ff"/>
      </g>
    </svg>
  );
}

/** Stands in for the summary and library while they load. */
function LibrarySkeleton({ view }: { view: LibraryView }) {
  const { t } = useCampaign();
  return (
    <div className="nl-skeleton" role="status" aria-label={t("common.loading")}>
      <div className="nl-summary">{[0, 1, 2, 3].map((n) => <section key={n} />)}</div>
      <i />
      <div data-view={view}>{[0, 1, 2, 3].map((n) => <i key={n} />)}</div>
    </div>
  );
}

function NewsletterStarterPicker({ userId, onGenerate }: { userId?: string; onGenerate: (style: string) => void }) {
  const { t } = useCampaign();
  const { defaultTheme, saveDefaultTheme } = useDefaultNewsletterTheme(userId);
  // The dashboard links here with ?generate=1 to open the gallery right away.
  const [location, setLocation] = useLocation();
  const requested = new URLSearchParams(useSearch()).has("generate");
  const [open, setOpen] = useState(requested);
  const [selection, setSelection] = useState<NewsletterTheme>();
  useEffect(() => {
    if (requested) setLocation(location, { replace: true });
  }, [requested, location, setLocation]);
  const theme = selection ?? defaultTheme ?? fallbackNewsletterStyle;

  return <>
    <button className="nl-btn" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => { setSelection(defaultTheme ?? fallbackNewsletterStyle); setOpen(true); }}>
      <Sparkles size={18}/>{t("newsletter.starters.generate")}
    </button>
    {open && <ThemeGallery title={t("newsletter.starters.title")} theme={theme}
      defaultTheme={defaultTheme} onDefaultTheme={saveDefaultTheme}
      onSelect={setSelection} onClose={() => setOpen(false)}
      confirmation={<div className="nt-footer nt-starter-footer">
        <div aria-live="polite">
          <strong>{newsletterLayouts[theme].label}</strong>
          <span>{t("newsletter.starters.styleDescription")}</span>
        </div>
        <button type="button" onClick={() => setOpen(false)}>{t("common.cancel")}</button>
        <button type="button" className="nt-apply" onClick={() => { setOpen(false); onGenerate(theme); }}>
          <Sparkles size={17}/>{t("newsletter.starters.confirm")}
        </button>
      </div>}/>}
  </>;
}

export default function NewsletterPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [previewNewsletter, setPreviewNewsletter] = useState<LibraryItem | null>(null);
  const [editRecipientsNewsletter, setEditRecipientsNewsletter] = useState<LibraryItem | null>(null);
  const [showEditorPicker, setShowEditorPicker] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [archivedPage, setArchivedPage] = useState(1);
  const [archivedPageSize, setArchivedPageSize] = useState(20);
  const [archivedSearchQuery, setArchivedSearchQuery] = useState("");
  const [archivedSort, setArchivedSort] = useState<LibrarySort>();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { currentLanguage } = useLanguage();
  const { t, isPromotion, emailType, basePath, detailPath, itemLabel } = useCampaign();
  const viewKey = emailType + "-library-view";
  const queryClient = useQueryClient();
  const { user } = useReduxAuth();
  const currentUserId = (user as any)?.id;
  const tenantId = (user as any)?.tenantId as string | undefined;
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission('newsletters.create');
  const canSend = hasPermission('newsletters.send');
  const dateFnsLocale = currentLanguage === 'es' ? { locale: esLocale } : {};

  const [view, setView] = useState<LibraryView>(() => {
    const saved = localStorage.getItem(viewKey);
    return saved === "list" || saved === "board" ? saved : "cards";
  });
  const board = view === "board";
  const [days, setDays] = useState(0);
  const [sort, setSort] = useState<LibrarySort>({ column: "date", ascending: false });
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState(ANY_DATE);

  const libraryKey = ['/api/newsletters/page-data', { emailType, shopId: selectedShopId }];
  const { data: pageData, isLoading, error, refetch } = useQuery({
    queryKey: libraryKey,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ emailType });
      if (selectedShopId) params.set('shopId', selectedShopId);
      return libraryPages(`/api/newsletters/page-data?${params}`, 'newsletters', signal);
    },
    refetchInterval: query => query.state.data?.starters && !query.state.data.starters.failed ? 2000 : libraryRefresh(query.state.data?.newsletters),
    staleTime: 5000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    retry: 2,
  });

  const starters = isPromotion ? null : pageData?.starters;
  const { working, button, status } = useStarterDrafts({
    kind: "newsletter", libraryKey, canCreate, starters: error ? null : starters,
    hasDrafts: !error && !!pageData?.newsletters?.length,
    picker: onGenerate => <NewsletterStarterPicker userId={currentUserId} onGenerate={onGenerate}/>,
  });

  const newslettersData = pageData?.newsletters;
  const reviewerSettings = pageData?.reviewerSettings as { enabled: boolean; reviewerId: string | null; reviewer: any } | undefined;
  const emailDesign = pageData?.emailDesign;


  const reviewerEnabled = reviewerSettings?.enabled ?? false;
  const isCurrentUserDesignatedReviewer = reviewerSettings?.reviewerId === currentUserId;

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/newsletters/${id}`);
    },
    onSuccess: (_data, id) => {
      queryClient.setQueryData(
        ['/api/newsletters/page-data', { emailType, shopId: selectedShopId }],
        (old: any) => old ? {
          ...old,
          newsletters: old.newsletters?.filter((n: any) => n.id !== id) || [],
        } : old
      );
      queryClient.setQueryData(
        ['/api/newsletters/page-data/archived', { emailType, shopId: selectedShopId }],
        (old: any) => old ? {
          ...old,
          archivedNewsletters: old.archivedNewsletters?.filter((n: any) => n.id !== id) || [],
        } : old
      );
      refreshNewsletters();
      toast({ title: t("newsletter.toast.deleted"), description: t("newsletter.toast.deletedDesc") });
      setDeleteId(null);
    },
    onError: (error: any) => {
      toast({ title: t("newsletter.toast.error"), description: error.message || t("newsletter.toast.deleteError"), variant: "destructive" });
    },
  });

  const cloneMutation = useMutation({
    mutationFn: async (id: string): Promise<{ id: string }> => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/clone`);
      return response.json();
    },
    onSuccess: (draft) => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters/page-data'] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletter-stats'] });
      toast({ title: t("newsletter.toast.cloned") });
      setLocation(`${basePath}/create/${draft.id}`);
    },
    onError: () => {
      toast({ title: t("newsletter.toast.cloneError"), variant: "destructive" });
    },
  });

  const [sending, setSending] = useState<LibraryItem | null>(null);

  const cancelScheduleMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/cancel-schedule`);
      return response.json();
    },
    onSuccess: () => {
      refreshNewsletters();
      toast({ title: t("newsletter.toast.scheduleCancelled"), description: t("newsletter.toast.scheduleCancelledDesc") });
    },
    onError: (error: any) => {
      toast({ title: t("newsletter.toast.cancelFailed"), description: error.message || t("newsletter.toast.cancelFailedDesc"), variant: "destructive" });
    },
  });

  const submitForReviewMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/submit-for-review`);
      return response.json();
    },
    onSuccess: (data: any) => {
      refreshNewsletters();
      toast({ title: t("newsletter.toast.submittedForReview"), description: (!isPromotion && data.message) || t("newsletter.toast.submittedForReviewDesc") });
    },
    onError: (error: any) => {
      toast({ title: t("newsletter.toast.submissionFailed"), description: error.message || t("newsletter.toast.submissionFailedDesc"), variant: "destructive" });
    },
  });

  const recallToDraftMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/recall-review`);
      return response.json();
    },
    onSuccess: () => {
      refreshNewsletters();
      toast({ title: t("newsletter.toast.recalledToDraft", "Recalled to Draft"), description: t("newsletter.toast.recalledToDraftDesc", "Newsletter has been recalled from review and returned to draft.") });
    },
    onError: (error: any) => {
      toast({ title: t("newsletter.toast.recallFailed", "Recall Failed"), description: error.message || t("newsletter.toast.recallFailedDesc", "Failed to recall newsletter from review."), variant: "destructive" });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('POST', `/api/newsletters/${id}/archive`);
    },
    onSuccess: (_data, id) => {
      const now = new Date().toISOString();
      let moved: any = null;
      queryClient.setQueryData(
        ['/api/newsletters/page-data', { emailType, shopId: selectedShopId }],
        (old: any) => {
          if (!old) return old;
          moved = (old.newsletters ?? []).find((n: any) => n.id === id);
          return {
            ...old,
            newsletters: (old.newsletters ?? []).filter((n: any) => n.id !== id),
            activeCount: Math.max(0, (old.activeCount ?? 0) - 1),
            archivedCount: (old.archivedCount ?? 0) + (moved ? 1 : 0),
          };
        }
      );
      // Only patch the archived cache if it's already loaded — otherwise the next
      // open of Show Archived will fetch it fresh.
      queryClient.setQueryData(
        ['/api/newsletters/page-data/archived', { emailType, shopId: selectedShopId }],
        (old: any) => old && moved ? {
          ...old,
          archivedNewsletters: [{ ...moved, archivedAt: now }, ...(old.archivedNewsletters ?? [])],
        } : old
      );
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters/page-data'] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters/page-data/archived'] });
      toast({ title: t("newsletter.toast.archived", "Archived"), description: t("newsletter.toast.archivedDesc", "Newsletter has been archived.") });
    },
    onError: (error: any) => {
      toast({ title: t("newsletter.toast.error"), description: error.message || t("newsletter.toast.archiveError", "Failed to archive newsletter"), variant: "destructive" });
    },
  });

  const unarchiveMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('POST', `/api/newsletters/${id}/unarchive`);
    },
    onSuccess: (_data, id) => {
      let moved: any = null;
      queryClient.setQueryData(
        ['/api/newsletters/page-data/archived', { emailType, shopId: selectedShopId }],
        (old: any) => {
          if (!old) return old;
          moved = (old.archivedNewsletters ?? []).find((n: any) => n.id === id);
          return {
            ...old,
            archivedNewsletters: (old.archivedNewsletters ?? []).filter((n: any) => n.id !== id),
          };
        }
      );
      queryClient.setQueryData(
        ['/api/newsletters/page-data', { emailType, shopId: selectedShopId }],
        (old: any) => {
          if (!old) return old;
          return {
            ...old,
            newsletters: moved
              ? [{ ...moved, archivedAt: null }, ...(old.newsletters ?? [])]
              : (old.newsletters ?? []),
            activeCount: (old.activeCount ?? 0) + (moved ? 1 : 0),
            archivedCount: Math.max(0, (old.archivedCount ?? 0) - 1),
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters/page-data'] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters/page-data/archived'] });
      toast({ title: t("newsletter.toast.unarchived", "Unarchived"), description: t("newsletter.toast.unarchivedDesc", "Newsletter has been restored from the archive.") });
    },
    onError: (error: any) => {
      toast({ title: t("newsletter.toast.error"), description: error.message || t("newsletter.toast.unarchiveError", "Failed to unarchive newsletter"), variant: "destructive" });
    },
  });

  // Lazy-load archived newsletters only after the user expands the section.
  // The badge count comes from /page-data so it stays accurate without fetching rows.
  const archivedCount = Number(pageData?.archivedCount ?? 0);
  const { data: archivedData, isLoading: isArchivedLoading, isError: archiveError, refetch: retryArchive } = useQuery({
    queryKey: ['/api/newsletters/page-data/archived', { emailType, shopId: selectedShopId }],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ emailType });
      if (selectedShopId) params.set('shopId', selectedShopId);
      return libraryPages(`/api/newsletters/page-data/archived?${params}`, 'archivedNewsletters', signal);
    },
    enabled: showArchived,
    staleTime: 5000,
  });
  const archivedNewslettersData = archivedData?.archivedNewsletters;
  const { newsletters: archivedNewsletters } = useRealtimeNewsletters(
    archivedNewslettersData as LibraryItem[] | undefined, showArchived ? tenantId : undefined,
  );

  const filteredArchivedNewsletters = useMemo(() => {
    const q = archivedSearchQuery.trim().toLowerCase();
    const matches = archivedNewsletters.filter((n) => {
      if (!q) return true;
      const title = (n.title || "").toLowerCase();
      const subject = (n.subject || "").toLowerCase();
      const firstName = (n.user?.firstName || "").toLowerCase();
      const lastName = (n.user?.lastName || "").toLowerCase();
      return (
        title.includes(q) ||
        subject.includes(q) ||
        firstName.includes(q) ||
        lastName.includes(q) ||
        `${firstName} ${lastName}`.includes(q)
      );
    });
    return archivedSort ? matches.sort((a, b) => compareNewsletters(a, b, archivedSort)) : matches;
  }, [archivedNewsletters, archivedSearchQuery, archivedSort]);

  const archivedTotalPages = Math.max(1, Math.ceil(filteredArchivedNewsletters.length / archivedPageSize));
  const archivedCurrentPage = Math.min(archivedPage, archivedTotalPages);
  const archivedStartIndex = (archivedCurrentPage - 1) * archivedPageSize;
  const archivedEndIndex = archivedStartIndex + archivedPageSize;
  const paginatedArchivedNewsletters = filteredArchivedNewsletters.slice(archivedStartIndex, archivedEndIndex);

  const handleEditRecipientsSegmentSelected = async (segmentData: {
    segmentListId: string | null;
    recipientType: "all" | "selected" | "tags";
    selectedContactIds: string[];
    selectedTagIds: string[];
  }) => {
    if (!editRecipientsNewsletter) return;
    try {
      await apiRequest('PUT', `/api/newsletters/${editRecipientsNewsletter.id}`, {
        recipientType: segmentData.recipientType,
        selectedContactIds: segmentData.selectedContactIds,
        selectedTagIds: segmentData.selectedTagIds,
      });
      refreshNewsletters();
      toast({ title: t("newsletter.toast.recipientsUpdated"), description: t("newsletter.toast.recipientsUpdatedDesc") });
      setEditRecipientsNewsletter(null);
    } catch (error: any) {
      toast({ title: t("newsletter.toast.error"), description: error.message || t("newsletter.toast.recipientsError"), variant: "destructive" });
    }
  };

  const { newsletters } = useRealtimeNewsletters(newslettersData as LibraryItem[] | undefined, tenantId);
  const firstRun = canCreate && !newsletters.length && !showArchived;
  const analytics = useMemo(() => report(newsletters, days), [newsletters, days]);

  const filteredNewsletters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return newsletters.filter((n) => inDateRange(n, dateRange) && (!q ||
      [n.title, n.subject, n.shop?.name, [n.user?.firstName, n.user?.lastName].join(" ")]
        .some(value => value?.toLowerCase().includes(q)))
    ).sort((a,b) => compareNewsletters(a, b, sort));
  }, [newsletters, searchQuery, dateRange, sort]);

  const kanbanColumns = useMemo(() => {
    const groups: Record<string, LibraryItem[]> = { drafts: [], ready: [], scheduled: [], sent: [] };
    for (const n of filteredNewsletters) {
      if (n.status === 'draft') groups.drafts.push(n);
      else if (n.status === 'ready_to_send' || n.status === 'pending_review') groups.ready.push(n);
      else if (n.status === 'scheduled' || n.status === 'sending') groups.scheduled.push(n);
      else if (n.status === 'sent') groups.sent.push(n);
    }
    return [
      { key: 'drafts', title: t('newsletter.kanban.drafts', 'Drafts'), icon: FileText, items: groups.drafts },
      { key: 'ready_to_send', title: t('newsletter.kanban.readyToSend', 'Ready to Send'), icon: Send, items: groups.ready },
      { key: 'scheduled', title: t('newsletter.kanban.scheduled', 'Scheduled'), icon: Clock, items: groups.scheduled },
      { key: 'sent', title: t('newsletter.kanban.sent', 'Sent'), icon: Mail, items: groups.sent },
    ];
  }, [filteredNewsletters, t]);

  const filters = [{key:"all",title:t("newsletter.ui.all"),items:filteredNewsletters}, ...kanbanColumns];
  const visible = board || statusFilter === "all"
    ? filteredNewsletters
    : kanbanColumns.find(column => column.key === statusFilter)?.items ?? [];

  const parsedSocialLinks = useMemo(() => {
    const raw = emailDesign?.socialLinks;
    if (!raw) return undefined;
    if (typeof raw === "string") {
      try { return JSON.parse(raw); } catch { return undefined; }
    }
    return raw;
  }, [emailDesign]);

  const wrappedPreviewHtml = useMemo(() => {
    if (!previewNewsletter) return "";
    return wrapInEmailPreview(previewNewsletter.content || "", {
      companyName: emailDesign?.companyName || "",
      headerMode: emailDesign?.headerMode,
      primaryColor: emailDesign?.primaryColor,
      logoUrl: emailDesign?.logoUrl,
      logoSize: emailDesign?.logoSize,
      logoAlignment: emailDesign?.logoAlignment,
      bannerUrl: emailDesign?.bannerUrl,
      showCompanyName: emailDesign?.showCompanyName,
      headerText: emailDesign?.headerText,
      footerText: emailDesign?.footerText,
      fontFamily: emailDesign?.fontFamily,
      socialLinks: parsedSocialLinks,
    });
  }, [previewNewsletter, emailDesign, parsedSocialLinks]);

  const heading = (
    <div>
      <div className="nl-subtitle">
        {new Intl.DateTimeFormat(currentLanguage, { dateStyle: "full" }).format(new Date())}
        <ShopSelector />
      </div>
      <h1>{t("newsletter.title")}
        {isPromotion ? <MegaphoneIllustration /> : <PaperPlane />}
      </h1>
    </div>
  );

  if (error || isLoading) {
    return (
      <div className="nl-width nl-page">
        <div className="nl-title">{heading}</div>
        {error ? (
          <div className="nl-empty nl-notice" role="alert">
            <XCircle size={30} />
            <h2>{t("newsletter.error.loadFailed")}</h2>
            {error instanceof Error && <p>{error.message}</p>}
            <button className="nl-btn" onClick={() => refetch()}>{t("newsletter.error.tryAgain")}</button>
          </div>
        ) : (
          <LibrarySkeleton view={view} />
        )}
      </div>
    );
  }

  const renderNewsletter = (newsletter: LibraryItem) => {
    const isDraft = newsletter.status === 'draft';
    const isSent = newsletter.status === 'sent';
    const isReadyToSend = newsletter.status === 'ready_to_send';
    const isPendingReview = newsletter.status === 'pending_review';
    const isScheduled = newsletter.status === 'scheduled';
    const isCurrentUserReviewer = newsletter.reviewerId === currentUserId;
    const tenantSlug = (newsletter as any)?.tenant?.slug;
    const publishToBlog = (newsletter as any)?.publishToBlog !== false;
    const articlePreviewUrl = tenantSlug && publishToBlog ? `/n/preview/${tenantSlug}/${newsletter.id}` : null;
    const isDeleting = deleteMutation.isPending && deleteMutation.variables === newsletter.id;
    const isSubmittingForReview = submitForReviewMutation.isPending && submitForReviewMutation.variables === newsletter.id;
    const isCancellingSchedule = cancelScheduleMutation.isPending && cancelScheduleMutation.variables === newsletter.id;

    if (isDeleting && view === "list") {
      return (
        <tr key={newsletter.id}>
          <td colSpan={7} className="text-center" role="status">{t("newsletter.card.deleting")}</td>
        </tr>
      );
    }
    if (isDeleting) {
      return (
        <div key={newsletter.id} className="nl-deleting" role="status">
          <Loader2 size={18} className="animate-spin" />
          {t("newsletter.card.deleting")}
        </div>
      );
    }

    // modal={false}: a modal menu that closes while a dialog opens (or while its row
    // re-renders/moves after a mutation) can leave `pointer-events: none` stuck on <body>,
    // freezing the whole page.
    const actions = (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" aria-label={t("newsletter.ui.actions", { title: newsletter.title || t("newsletter.ui.untitled") })} className="relative z-10 h-8 w-8 rounded-full text-muted-foreground hover:text-foreground">
            {cloneMutation.isPending && cloneMutation.variables === newsletter.id
              ? <Loader2 className="animate-spin" /> : <Ellipsis />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 rounded-xl p-1.5" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setPreviewNewsletter(newsletter); }} className="gap-2.5 rounded-lg cursor-pointer">
            <Eye className="h-3.5 w-3.5" /><span className="text-sm">{t("newsletter.actions.preview")}</span>
          </DropdownMenuItem>
          {articlePreviewUrl && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); window.open(articlePreviewUrl, '_blank', 'noopener,noreferrer'); }} className="gap-2.5 rounded-lg cursor-pointer">
              <ExternalLink className="h-3.5 w-3.5" /><span className="text-sm">{t("newsletter.ui.blog")}</span>
            </DropdownMenuItem>
          )}
          {canCreate && (isDraft || isReadyToSend) && newsletter.reviewStatus !== 'approved' && (
            <>
              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setLocation(`${basePath}/create/${newsletter.id}`); }} className="gap-2.5 rounded-lg cursor-pointer">
                <Pencil className="h-3.5 w-3.5" /><span className="text-sm">{t("newsletter.actions.edit")}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setEditRecipientsNewsletter(newsletter); }} data-testid={`button-edit-recipients-${newsletter.id}`} className="gap-2.5 rounded-lg cursor-pointer">
                <UserCog className="h-3.5 w-3.5" /><span className="text-sm">{t("newsletter.actions.editRecipients")}</span>
              </DropdownMenuItem>
            </>
          )}
          {canCreate && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); cloneMutation.mutate(newsletter.id); }} disabled={cloneMutation.isPending} className="gap-2.5 rounded-lg cursor-pointer">
              <Copy className="h-3.5 w-3.5" /><span className="text-sm">{t("newsletter.actions.clone")}</span>
            </DropdownMenuItem>
          )}
          {canSend && isReadyToSend && (!reviewerEnabled || newsletter.reviewStatus === "approved") && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setSending(newsletter); }} className="gap-2.5 rounded-lg cursor-pointer">
              <Send className="h-3.5 w-3.5" /><span className="text-sm">{t("newsletter.actions.sendNow")}</span>
            </DropdownMenuItem>
          )}
          {canSend && isScheduled && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); cancelScheduleMutation.mutate(newsletter.id); }} disabled={isCancellingSchedule} className="gap-2.5 rounded-lg cursor-pointer text-orange-600 focus:text-orange-600">
              <CalendarClock className="h-3.5 w-3.5" /><span className="text-sm">{isCancellingSchedule ? t("newsletter.actions.cancelling") : t("newsletter.actions.cancelSchedule")}</span>
            </DropdownMenuItem>
          )}
          {(canCreate || canSend) && reviewerEnabled && isReadyToSend && !isPendingReview && !isCurrentUserDesignatedReviewer && newsletter.reviewStatus !== 'approved' && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); submitForReviewMutation.mutate(newsletter.id); }} disabled={isSubmittingForReview} className="gap-2.5 rounded-lg cursor-pointer">
              <ClipboardCheck className="h-3.5 w-3.5" /><span className="text-sm">{isSubmittingForReview ? t("newsletter.actions.submitting") : t("newsletter.actions.submitForReview")}</span>
            </DropdownMenuItem>
          )}
          {isPendingReview && isCurrentUserReviewer && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setLocation(`${detailPath}/${newsletter.id}`); }} className="gap-2.5 rounded-lg cursor-pointer">
              <ShieldCheck className="h-3.5 w-3.5" /><span className="text-sm">{t("newsletter.actions.reviewNewsletter")}</span>
            </DropdownMenuItem>
          )}
          {(canCreate || canSend) && isPendingReview && !isCurrentUserReviewer && (newsletter.userId === currentUserId || ['Owner', 'Administrator'].includes((user as any)?.role)) && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); recallToDraftMutation.mutate(newsletter.id); }} disabled={recallToDraftMutation.isPending && recallToDraftMutation.variables === newsletter.id} className="gap-2.5 rounded-lg cursor-pointer text-orange-600 focus:text-orange-600">
              <Undo2 className="h-3.5 w-3.5" /><span className="text-sm">{recallToDraftMutation.isPending && recallToDraftMutation.variables === newsletter.id ? t("newsletter.actions.recalling", "Recalling...") : t("newsletter.actions.recallToDraft", "Recall to Draft")}</span>
            </DropdownMenuItem>
          )}
          {canCreate && isSent && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); archiveMutation.mutate(newsletter.id); }} disabled={archiveMutation.isPending && archiveMutation.variables === newsletter.id} className="gap-2.5 rounded-lg cursor-pointer">
              <Archive className="h-3.5 w-3.5" /><span className="text-sm">{archiveMutation.isPending && archiveMutation.variables === newsletter.id ? t("newsletter.actions.archiving", "Archiving...") : t("newsletter.actions.archive", "Archive")}</span>
            </DropdownMenuItem>
          )}
          {canCreate && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2.5 rounded-lg cursor-pointer text-destructive focus:text-destructive" onClick={(e) => { e.stopPropagation(); setDeleteId(newsletter.id); }}>
                <Trash2 className="h-3.5 w-3.5" /><span className="text-sm">{t("newsletter.actions.delete")}</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );

    const url = (isDraft || isReadyToSend) ? `${basePath}/create/${newsletter.id}` : `${detailPath}/${newsletter.id}`;
    if (view === "cards") {
      const editable = canCreate && (isDraft || isReadyToSend) && newsletter.reviewStatus !== "approved";
      return <NewsletterTile key={newsletter.id} item={newsletter} href={url} editable={editable} actions={actions}
        badge={getStatusBadge(newsletter.status, t)} preview={() => setPreviewNewsletter(newsletter)} />;
    }
    if (view === "list") {
      return <NewsletterRow key={newsletter.id} item={newsletter} href={url} actions={actions}
        badge={getStatusBadge(newsletter.status, t)} preview={() => setPreviewNewsletter(newsletter)} />;
    }

    return (
      <NewsletterBoardCard key={newsletter.id} item={newsletter} href={url} actions={actions}
        badge={(isPendingReview || newsletter.status === "sending") && getStatusBadge(newsletter.status, t)} />
    );
  };

  return (
    <>
      <div className="nl-width nl-page">
        <div className="nl-title">
          {heading}
          <div className="nl-actions">
            {isPromotion && canCreate && <Link className="nl-btn" href="/promotions/generate"><Sparkles size={17}/>{t("navigation.promoStudio")}</Link>}
            {isPromotion && <Link className="nl-btn" href="/promotions">{t("navigation.offers")}</Link>}
            {!showArchived && !firstRun && <ReportControls days={days} onChange={setDays}/>}
            <button className="nl-btn" aria-pressed={showArchived} title={showArchived ? t("newsletter.archived.hideArchived") : t("newsletter.archived.showArchived")} onClick={() => setShowArchived(!showArchived)}>
              <Archive size={17}/>{t("newsletter.ui.archive")}<span>{archivedCount}</span>
            </button>
            {canCreate && !firstRun && (
              <button onClick={() => setShowEditorPicker(true)} className="nl-btn nl-primary">
                <Plus size={19}/>{t("newsletter.createNew")}
              </button>
            )}
          </div>
        </div>
        {!showArchived && !firstRun && status}
        {firstRun && (
          <section className="nl-panel nl-empty nl-offer-start">
            {isPromotion ? <TicketPercent aria-hidden size={40} /> : <PaperPlane />}
            {working ? (
              <div role="status">
                <h2>{t("newsletter.starters.working")}</h2>
                <p>{t("newsletter.starters.planning")}</p>
              </div>
            ) : starters?.failed ? (
              <h2 role="alert">{t("newsletter.starters.failed")}</h2>
            ) : <>
              <h2>{t(isPromotion ? "promotionCampaign.start" : "newsletter.noNewslettersYet")}</h2>
              <p>{t(isPromotion || archivedCount ? "newsletter.noNewslettersDesc" : "newsletter.starters.description")}</p>
            </>}
            <div className="nl-starter-actions">
              <button className="nl-btn nl-primary" onClick={() => setShowEditorPicker(true)}>
                <Plus size={18}/>{t("newsletter.createFirst")}
              </button>
              {!isPromotion && (!archivedCount || starters) && button}
            </div>
          </section>
        )}
        {!showArchived && !firstRun && <NewsletterSummary data={analytics}/>}
        {!showArchived && Number(pageData?.activeCount) > newsletters.length &&
          <p className="nl-caption mb-4">{t("newsletter.ui.limited",{count:newsletters.length})}</p>}
        {!showArchived && !firstRun && (
          <div className={board ? "nl-board" : view === "list" ? "nl-list-layout" : "nl-layout"}>
            <section className="nl-panel nl-library">
              <div className="nl-toolbar">
                <h2>{t("newsletter.ui.library")}</h2>
                <div className="nl-search">
                  <Search size={17}/>
                  <input aria-label={t("newsletter.searchPlaceholder")} type="search" placeholder={t("newsletter.searchPlaceholder")} value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
                </div>
                <LibrarySortPicker sort={sort} onSort={setSort} />
                {board && <LibraryDateFilter range={dateRange} onChange={setDateRange} />}
                <div className="nl-switch">
                  {([{key:"list",Icon:List},{key:"cards",Icon:LayoutGrid},{key:"board",Icon:Columns3}] as const).map(({key,Icon})=>
                    <button key={key} aria-label={t("newsletter.ui."+key)} title={t("newsletter.ui."+key)}
                      aria-pressed={view === key} onClick={() => { setView(key); localStorage.setItem(viewKey, key); }}><Icon size={18}/></button>)}
                </div>
              </div>
              {!board && <>
                <div className="nl-filters" role="group" aria-label={t("newsletter.ui.status")}>
                {filters.map(column => (
                  <button key={column.key} data-status={column.key} aria-pressed={statusFilter === column.key} onClick={() => setStatusFilter(column.key)}>
                    {column.title} <span>{column.items.length}</span>
                  </button>
                ))}
                <LibraryDateFilter range={dateRange} onChange={setDateRange} />
                </div>
              </>}
              {newsletters.length === 0 ? (
                <div className="nl-empty">
                  <Mail size={32}/>
                  <h2>{t("newsletter.noNewslettersYet")}</h2>
                  {canCreate && <>
                    <p>{t("newsletter.noNewslettersDesc")}</p>
                    <button className="nl-btn nl-primary" onClick={() => setShowEditorPicker(true)}>
                      <Plus size={17}/>{t("newsletter.createFirst")}
                    </button>
                  </>}
                </div>
              ) : visible.length === 0 ? (
                <div className="nl-empty">
                  <Search />
                  <h2>{t("newsletter.noNewslettersFound")}</h2>
                  <button className="nl-btn" onClick={() => {setSearchQuery("");setStatusFilter("all");setDateRange(ANY_DATE)}}>{t("newsletter.clearFilters")}</button>
                </div>
              ) : view === "cards" ? (
                <div className="nl-tiles">{visible.map(renderNewsletter)}</div>
              ) : !board ? (
                <NewsletterList sort={sort} onSort={setSort}>
                  {visible.map(renderNewsletter)}
                </NewsletterList>
              ) : (
                <div className="nl-lanes">
                  {kanbanColumns.map((column) => (
                    <section key={column.key} className="nl-lane" data-status={column.key}>
                      <h3>{column.title}<span>{column.items.length}</span></h3>
                      {column.items.length ? column.items.map(renderNewsletter) : (
                        <p><column.icon size={18} aria-hidden />{t("newsletter.kanban.empty", "No newsletters here")}</p>
                      )}
                    </section>
                  ))}
                </div>
              )}
            </section>
            {!board && <NewsletterInsights newsletters={newsletters} data={analytics} tenantId={tenantId}
              create={canCreate ? () => setShowEditorPicker(true) : undefined}/>}
          </div>
        )}

        {showArchived && (
          <section className="nl-archived">
            <div className="nl-toolbar">
              <h2>{t("newsletter.archived.title", "Archived Newsletters")}</h2>
              {archivedNewsletters.length > 0 && (
                <div className="nl-search">
                  <Search size={17}/>
                  <input
                    type="search"
                    aria-label={t("newsletter.archived.searchPlaceholder", "Search archived…")}
                    placeholder={t("newsletter.archived.searchPlaceholder", "Search archived…")}
                    value={archivedSearchQuery}
                    onChange={(e) => { setArchivedSearchQuery(e.target.value); setArchivedPage(1); }}
                  />
                </div>
              )}
            </div>
            {isArchivedLoading && archivedNewsletters.length === 0 ? (
              <div className="nl-empty nl-notice" role="status" aria-label={t("common.loading")}>
                <Loader2 className="animate-spin" />
              </div>
            ) : archiveError ? (
              <div className="nl-empty nl-notice" role="alert">
                <h2>{t("newsletter.error.loadFailed")}</h2>
                <button className="nl-btn" onClick={() => retryArchive()}>{t("newsletter.error.tryAgain")}</button>
              </div>
            ) : archivedNewsletters.length === 0 ? (
              <div className="nl-empty nl-notice">
                <Archive size={30}/>
                <h2>{t("newsletter.archived.empty", "No archived newsletters")}</h2>
                <p>{t("newsletter.archived.emptyDesc", "Newsletters you archive from the Sent column will appear here.")}</p>
              </div>
            ) : filteredArchivedNewsletters.length === 0 ? (
              <div className="nl-empty nl-notice" role="status">
                <Search size={30}/>
                <h2>{t("newsletter.archived.noMatches", "No archived newsletters match your search.")}</h2>
                <button className="nl-btn" onClick={() => setArchivedSearchQuery("")}>{t("newsletter.archived.clearSearch", "Clear search")}</button>
              </div>
            ) : (
              <>
                <NewsletterList
                  label={t("newsletter.archived.title", "Archived Newsletters")}
                  statusLabel={t("newsletter.archived.archivedDate", "Archived Date")}
                  sort={archivedSort}
                  onSort={(next) => { setArchivedSort(next); setArchivedPage(1); }}
                >
                  {paginatedArchivedNewsletters.map((newsletter) => (
                    <NewsletterRow
                      key={newsletter.id}
                      item={newsletter}
                      href={`${detailPath}/${newsletter.id}`}
                      preview={() => setPreviewNewsletter(newsletter)}
                      badge={newsletter.archivedAt && (
                        <span className="nl-archived-at">
                          <Archive size={14} aria-hidden />
                          {formatDistanceToNow(new Date(newsletter.archivedAt), { addSuffix: true, ...dateFnsLocale })}
                        </span>
                      )}
                      actions={canCreate && <>
                        <button title={t("newsletter.actions.clone")} aria-label={t("newsletter.actions.clone")}
                          disabled={cloneMutation.isPending} onClick={() => cloneMutation.mutate(newsletter.id)}>
                          {cloneMutation.isPending && cloneMutation.variables === newsletter.id
                            ? <Loader2 size={17} className="animate-spin" /> : <Copy size={17} />}
                        </button>
                        <button title={t("newsletter.actions.unarchive")} aria-label={t("newsletter.actions.unarchive")}
                          disabled={unarchiveMutation.isPending && unarchiveMutation.variables === newsletter.id}
                          onClick={() => unarchiveMutation.mutate(newsletter.id)}>
                          <ArchiveRestore size={17} />
                        </button>
                      </>}
                    />
                  ))}
                </NewsletterList>
                {/* Nothing to page through while everything fits the smallest page. */}
                {filteredArchivedNewsletters.length > ARCHIVE_PAGE_SIZES[0] && (
                  <div className="nl-pager">
                    <label className="nl-btn nl-select">
                      {t("newsletter.archived.rowsPerPage", "Rows per page")}
                      <select
                        value={archivedPageSize}
                        onChange={(e) => { setArchivedPageSize(Number(e.target.value)); setArchivedPage(1); }}
                      >
                        {ARCHIVE_PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
                      </select>
                      <ChevronDown size={14} />
                    </label>
                    <p>
                      {t("newsletter.archived.pageRange", "{{start}}–{{end}} of {{total}}", {
                        start: archivedStartIndex + 1,
                        end: Math.min(archivedEndIndex, filteredArchivedNewsletters.length),
                        total: filteredArchivedNewsletters.length,
                      })}
                    </p>
                    <button disabled={archivedCurrentPage <= 1} onClick={() => setArchivedPage(archivedCurrentPage - 1)}
                      aria-label={t("newsletter.archived.prevPage", "Previous page")}><ChevronLeft size={17} /></button>
                    <button disabled={archivedCurrentPage >= archivedTotalPages} onClick={() => setArchivedPage(archivedCurrentPage + 1)}
                      aria-label={t("newsletter.archived.nextPage", "Next page")}><ChevronRight size={17} /></button>
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent className="tasky-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("newsletter.deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("newsletter.deleteDialog.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("newsletter.deleteDialog.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => { if (deleteId) { deleteMutation.mutate(deleteId); setDeleteId(null); } }}
            >
              {t("newsletter.deleteDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {sending && <SendNewsletterWizardModal
        savedAudience isOpen onClose={() => setSending(null)}
        newsletterId={sending.id} newsletterTitle={sending.title}
        newsletterReviewStatus={sending.reviewStatus} itemLabel={itemLabel} returnPath={basePath}
        initialRecipientType={sending.recipientType as "all" | "selected" | "tags"}
        initialSelectedContactIds={sending.selectedContactIds ?? []}
        initialSelectedTagIds={sending.selectedTagIds ?? []}
      />}

      <SendNewsletterWizardModal
        itemLabel={itemLabel}
        returnPath={basePath}
        isOpen={!!editRecipientsNewsletter}
        onClose={() => setEditRecipientsNewsletter(null)}
        newsletterId={editRecipientsNewsletter?.id || null}
        newsletterTitle={editRecipientsNewsletter?.title || ""}
        newsletterReviewStatus={(editRecipientsNewsletter as any)?.reviewStatus}
        shopId={(editRecipientsNewsletter as any)?.shopId || selectedShopId || null}
        onSegmentSelected={handleEditRecipientsSegmentSelected}
        initialRecipientType={editRecipientsNewsletter?.recipientType as "all" | "selected" | "tags" | undefined}
        initialSelectedContactIds={editRecipientsNewsletter?.selectedContactIds || []}
        initialSelectedTagIds={editRecipientsNewsletter?.selectedTagIds || []}
      />

      <Dialog open={!!previewNewsletter} onOpenChange={(open) => !open && setPreviewNewsletter(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                <Eye className="h-4 w-4 text-primary" />
              </div>
              {t("newsletter.previewDialog.title")}
            </DialogTitle>
            <DialogDescription>{t("newsletter.previewDialog.description")}</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto p-4 sm:p-6 bg-muted/30 rounded-xl">
              <div className="bg-white text-slate-900 shadow-2xl mx-auto rounded-xl overflow-hidden max-w-[600px] w-full">
                <div className="border-b border-border/20 bg-muted/20 p-4 text-xs text-muted-foreground">
                  <div className="flex gap-2 mb-1">
                    <span className="font-bold text-right w-16">{t("newsletter.previewDialog.subject")}</span>
                    <span className="text-foreground font-semibold truncate">{previewNewsletter?.subject || previewNewsletter?.title || t("newsletter.previewDialog.noSubject")}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="font-bold text-right w-16">{t("newsletter.previewDialog.status")}</span>
                    <span className="text-foreground capitalize">{(() => {
                      const s = previewNewsletter?.status || 'draft';
                      const keyMap: Record<string, string> = { ready_to_send: 'readyToSend', pending_review: 'pendingReview' };
                      return t(`newsletter.status.${keyMap[s] ?? s}`, s);
                    })()}</span>
                  </div>
                </div>
                <iframe
                  srcDoc={wrappedPreviewHtml}
                  title={t("newsletter.previewDialog.title")}
                  sandbox="allow-same-origin"
                  className="w-full border-0"
                  style={{ minHeight: "640px", background: "#fff" }}
                />
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <EditorPickerModal createBasePath={`${basePath}/create`} open={showEditorPicker} onOpenChange={setShowEditorPicker} />
    </>
  );
}
