import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { useCampaign } from "@/hooks/useCampaign";
import { MegaphoneIllustration } from "@/components/promotions/PromotionsShell";
import { useLanguage } from "@/hooks/useLanguage";
import {
  Plus,
  TicketPercent,
  Mail,
  Calendar,
  Eye,
  Clock,
  Users,
  MousePointer,
  Search,
  Trash2,
  Send,
  FileText,
  Ellipsis, List, Columns3, LayoutGrid,
  Pencil,
  Copy,
  Loader2,
  UserCog,
  Store,
  ShieldCheck,
  ClipboardCheck,
  CalendarClock,
  ExternalLink,
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Undo2,
  XCircle,
} from "lucide-react";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { useRealtimeNewsletters } from "@/hooks/useRealtimeNewsletters";
import { ShopSelector } from "@/components/ShopSelector";
import { NewsletterList, NewsletterRow, LibrarySortPicker, compareNewsletters, type LibrarySort } from "@/components/newsletter/NewsletterList";
import { NewsletterTile } from "@/components/newsletter/NewsletterTile";
import { report, rate, uniqueOpens, type LibraryItem } from "@/utils/newsletter-report";
import { NewsletterInsights, NewsletterSummary, ReportControls } from "@/components/newsletter/NewsletterInsights";
import { SendNewsletterWizardModal } from "@/components/SendNewsletterWizardModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAppSelector } from "@/store";
import { wrapInEmailPreview } from "@/utils/email-preview-wrapper";
import { EditorPickerModal } from "@/components/EditorPickerModal";
import { format, formatDistanceToNow } from "date-fns";
import { es as esLocale } from "date-fns/locale/es";
import "@/components/newsletter/library.css";

const STATUS_STYLES: Record<string, { bg: string; text: string; accent: string; icon: typeof FileText; i18nKey: string; animateIcon?: boolean }> = {
  draft:          { bg: 'bg-amber-500/10',   text: 'text-amber-700 dark:text-amber-400',   accent: 'bg-amber-500',   icon: FileText,    i18nKey: 'draft' },
  ready_to_send:  { bg: 'bg-blue-500/10',    text: 'text-blue-700 dark:text-blue-400',     accent: 'bg-blue-500',    icon: Send,        i18nKey: 'readyToSend' },
  pending_review: { bg: 'bg-orange-500/10',  text: 'text-orange-700 dark:text-orange-400', accent: 'bg-orange-500',  icon: ShieldCheck, i18nKey: 'pendingReview' },
  scheduled:      { bg: 'bg-violet-500/10',  text: 'text-violet-700 dark:text-violet-400', accent: 'bg-violet-500',  icon: Clock,       i18nKey: 'scheduled' },
  sending:        { bg: 'bg-violet-500/10',  text: 'text-violet-700 dark:text-violet-400', accent: 'bg-violet-500',  icon: Send,        i18nKey: 'sending', animateIcon: true },
  sent:           { bg: 'bg-emerald-500/10', text: 'text-emerald-700 dark:text-emerald-400', accent: 'bg-emerald-500', icon: Send,      i18nKey: 'sent' },
};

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

const getStatusAccent = (status: string) =>
  STATUS_STYLES[status]?.accent ?? 'bg-muted-foreground';

type LibraryView = "cards" | "list" | "board";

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

  const { data: pageData, isLoading, error, refetch } = useQuery({
    queryKey: ['/api/newsletters/page-data', { emailType, shopId: selectedShopId }],
    queryFn: async () => {
      const params = new URLSearchParams({ emailType });
      if (selectedShopId) params.set('shopId', selectedShopId);
      const response = await apiRequest('GET', `/api/newsletters/page-data?${params}`);
      return response.json();
    },
    staleTime: 5000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    retry: 2,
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
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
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

  const deployMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/send`);
      return response.json();
    },
    onSuccess: (data: any, variables: string) => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
      toast({ title: t("newsletter.toast.deployed"), description: (!isPromotion && data.message) || t("newsletter.toast.deployedDesc") });
      setLocation(`${detailPath}/${data.newsletterId || data.id || variables}`);
    },
    onError: (error: any) => {
      toast({ title: t("newsletter.toast.deployFailed"), description: error.message || t("newsletter.toast.deployFailedDesc"), variant: "destructive" });
    },
  });

  const cancelScheduleMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('POST', `/api/newsletters/${id}/cancel-schedule`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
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
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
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
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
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
  const archivedCount: number = pageData?.archivedCount ?? 0;
  const { data: archivedData, isLoading: isArchivedLoading, isError: archiveError, refetch: retryArchive } = useQuery({
    queryKey: ['/api/newsletters/page-data/archived', { emailType, shopId: selectedShopId }],
    queryFn: async () => {
      const params = new URLSearchParams({ emailType });
      if (selectedShopId) params.set('shopId', selectedShopId);
      const response = await apiRequest('GET', `/api/newsletters/page-data/archived?${params}`);
      return response.json();
    },
    enabled: showArchived,
    staleTime: 5000,
  });
  const archivedNewslettersData = archivedData?.archivedNewsletters;
  const { newsletters: realtimeArchivedNewsletters } = useRealtimeNewsletters(archivedNewslettersData, tenantId, selectedShopId, true, emailType);
  const archivedNewsletters: LibraryItem[] = realtimeArchivedNewsletters || [];

  const filteredArchivedNewsletters = useMemo(() => {
    const q = archivedSearchQuery.trim().toLowerCase();
    if (!q) return archivedNewsletters;
    return archivedNewsletters.filter((n) => {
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
  }, [archivedNewsletters, archivedSearchQuery]);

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
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
      toast({ title: t("newsletter.toast.recipientsUpdated"), description: t("newsletter.toast.recipientsUpdatedDesc") });
      setEditRecipientsNewsletter(null);
    } catch (error: any) {
      toast({ title: t("newsletter.toast.error"), description: error.message || t("newsletter.toast.recipientsError"), variant: "destructive" });
    }
  };

  const { newsletters } = useRealtimeNewsletters(newslettersData, tenantId, selectedShopId, false, emailType);
  const firstPromotion = isPromotion && canCreate && !newsletters.length && !showArchived;
  const analytics = useMemo(() => report(newsletters, days), [newsletters, days]);

  const filteredNewsletters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return newsletters.filter((n) => !q ||
      [n.title, n.subject, n.shop?.name, [n.user?.firstName, n.user?.lastName].join(" ")]
        .some(value => value?.toLowerCase().includes(q))
    ).sort((a,b) => compareNewsletters(a, b, sort));
  }, [newsletters, searchQuery, sort]);

  const kanbanColumns = useMemo(() => {
    const groups: Record<string, LibraryItem[]> = { drafts: [], ready: [], scheduled: [], sent: [] };
    for (const n of filteredNewsletters) {
      if (n.status === 'draft') groups.drafts.push(n);
      else if (n.status === 'ready_to_send' || n.status === 'pending_review') groups.ready.push(n);
      else if (n.status === 'scheduled' || n.status === 'sending') groups.scheduled.push(n);
      else if (n.status === 'sent') groups.sent.push(n);
    }
    return [
      { key: 'drafts', title: t('newsletter.kanban.drafts', 'Drafts'), icon: FileText, dot: STATUS_STYLES.draft.accent, items: groups.drafts },
      { key: 'ready_to_send', title: t('newsletter.kanban.readyToSend', 'Ready to Send'), icon: Send, dot: STATUS_STYLES.ready_to_send.accent, items: groups.ready },
      { key: 'scheduled', title: t('newsletter.kanban.scheduled', 'Scheduled'), icon: Clock, dot: STATUS_STYLES.scheduled.accent, items: groups.scheduled },
      { key: 'sent', title: t('newsletter.kanban.sent', 'Sent'), icon: Mail, dot: STATUS_STYLES.sent.accent, items: groups.sent },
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

  if (error) {
    return (
      <div className="container mx-auto p-4 lg:p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto">
            <XCircle className="h-7 w-7 text-red-500/60" />
          </div>
          <div>
            <h3 className="text-lg font-bold mb-1">{t("newsletter.error.title")}</h3>
            <p className="text-sm text-muted-foreground/60 max-w-sm">
              {error instanceof Error ? error.message : t("newsletter.error.loadFailed")}
            </p>
          </div>
          <Button onClick={() => refetch()} className="rounded-xl">{t("newsletter.error.tryAgain")}</Button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="container mx-auto p-4 lg:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-52" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-10 w-40 rounded-xl" />
        </div>
        <Skeleton className="h-10 w-full max-w-md rounded-xl" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-8 rounded-md" />
              <Skeleton className="h-48 rounded-md" />
              <Skeleton className="h-48 rounded-md" />
            </div>
          ))}
        </div>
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
    const isDeploying = deployMutation.isPending && deployMutation.variables === newsletter.id;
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
        <div key={newsletter.id} className="flex flex-col items-center justify-center rounded-md border border-dashed border-border/40 bg-card/50 animate-pulse py-8">
          <Loader2 className="h-5 w-5 text-primary animate-spin mb-2" />
          <p className="text-[11px] text-muted-foreground font-medium">{t("newsletter.card.deleting")}</p>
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
          {canSend && isReadyToSend && (
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); deployMutation.mutate(newsletter.id); }} disabled={isDeploying} className="gap-2.5 rounded-lg cursor-pointer">
              <Send className="h-3.5 w-3.5" /><span className="text-sm">{isDeploying ? t("newsletter.actions.sending") : t("newsletter.actions.sendNow")}</span>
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
      return <NewsletterTile key={newsletter.id} item={newsletter} actions={actions}
        badge={getStatusBadge(newsletter.status, t)} preview={() => setPreviewNewsletter(newsletter)} />;
    }
    if (view === "list") {
      return <NewsletterRow key={newsletter.id} item={newsletter} href={url} actions={actions}
        badge={getStatusBadge(newsletter.status, t)} preview={() => setPreviewNewsletter(newsletter)} />;
    }

    const openRate = rate(uniqueOpens(newsletter), newsletter.delivered);
    return (
      <div
        key={newsletter.id}
        className="group relative overflow-hidden rounded-2xl border bg-card shadow-sm hover:shadow-md transition-shadow cursor-pointer"
      >
        <div className={`absolute top-0 left-0 right-0 h-0.5 ${getStatusAccent(newsletter.status)}`} />

        <div className="p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            {getStatusBadge(newsletter.status, t)}
            {actions}
          </div>

          {(newsletter as any).shop?.name && (
            <Badge variant="secondary" className="gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border-0 bg-violet-500/10 text-violet-600 dark:text-violet-400">
              <Store className="h-2.5 w-2.5" />
              {(newsletter as any).shop.name}
            </Badge>
          )}

          <div>
            <h3 className="font-bold text-[15px] text-foreground leading-tight group-hover:text-primary transition-colors truncate">
              <Link className="after:absolute after:inset-0" href={url}>{newsletter.title || t("newsletter.ui.untitled")}</Link>
            </h3>
            <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
              {newsletter.subject}
            </p>
          </div>

          {/* Rejection notice */}
          {newsletter.reviewStatus === 'rejected' && newsletter.reviewNotes && (
            <div className="flex items-start gap-2 rounded-md bg-red-500/[0.06] dark:bg-red-500/10 border border-red-500/10 px-3 py-2">
              <XCircle className="h-3.5 w-3.5 text-red-500/70 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-red-700 dark:text-red-400">{t("newsletter.card.rejected", "Rejected by reviewer")}</p>
                <p className="text-[11px] text-red-600/60 dark:text-red-400/50 line-clamp-2 mt-0.5">{newsletter.reviewNotes}</p>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-border/30">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-md bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                {(newsletter.user?.firstName?.[0] || '')}{(newsletter.user?.lastName?.[0] || '')}
              </div>
              <div className="flex flex-col overflow-hidden">
                <span className="text-xs font-semibold text-foreground/80 truncate">
                  {newsletter.user?.firstName || ''} {newsletter.user?.lastName || ''}
                </span>
                <span className="text-[10px] text-muted-foreground truncate">
                  {newsletter.sentAt
                    ? formatDistanceToNow(new Date(newsletter.sentAt), { addSuffix: true, ...dateFnsLocale })
                    : newsletter.createdAt
                      ? formatDistanceToNow(new Date(newsletter.createdAt), { addSuffix: true, ...dateFnsLocale })
                      : ''}
                </span>
              </div>
            </div>
          </div>

          {isSent ? (
            <div className="grid grid-cols-3 divide-x divide-border/30 pt-3 border-t border-border/30">
              <div className="text-center px-2 py-1">
                <div className="flex items-center justify-center gap-1">
                  <Users className="h-3 w-3 text-blue-500/70" />
                  <span className="text-xs font-bold">{(newsletter.recipientCount || 0).toLocaleString()}</span>
                </div>
                <p className="text-[9px] text-muted-foreground mt-0.5">{t("newsletter.metrics.sent")}</p>
              </div>
              <div className="text-center px-2 py-1">
                <div className="flex items-center justify-center gap-1">
                  <Eye className="h-3 w-3 text-emerald-500/70" />
                  <span className="text-xs font-bold">{uniqueOpens(newsletter)}</span>
                </div>
                <p className="text-[9px] text-muted-foreground mt-0.5">{openRate == null ? t("newsletter.ui.opens") : t("newsletter.metrics.opened", { rate: (openRate * 100).toFixed(1) })}</p>
              </div>
              <div className="text-center px-2 py-1">
                <div className="flex items-center justify-center gap-1">
                  <MousePointer className="h-3 w-3 text-violet-500/70" />
                  <span className="text-xs font-bold">{newsletter.clickCount || 0}</span>
                </div>
                <p className="text-[9px] text-muted-foreground mt-0.5">{t("newsletter.metrics.clicks")}</p>
              </div>
            </div>
          ) : (
            <div className="pt-3 border-t border-border/30">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Calendar className="h-3 w-3 shrink-0" />
                {newsletter.status === 'scheduled' && newsletter.scheduledAt ? (
                  <span className="truncate">{t("newsletter.card.scheduledFor", { date: t("newsletter.card.dateTimeAt", { date: format(new Date(newsletter.scheduledAt), 'MMM d, yyyy', { locale: currentLanguage === 'es' ? esLocale : undefined }), time: format(new Date(newsletter.scheduledAt), 'h:mm a', { locale: currentLanguage === 'es' ? esLocale : undefined }) }) })}</span>
                ) : (
                  <span className="truncate">{newsletter.updatedAt ? t("newsletter.card.lastEdited", { time: formatDistanceToNow(new Date(newsletter.updatedAt), { addSuffix: true, ...dateFnsLocale }) }) : t("newsletter.card.lastEditedRecently")}</span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="nl-width nl-page">
        <div className="nl-title">
          <div>
            <div className="nl-subtitle">
              {new Intl.DateTimeFormat(currentLanguage, { dateStyle: "full" }).format(new Date())}
              <ShopSelector />
            </div>
            <h1>{t("newsletter.title")}
              {isPromotion ? <MegaphoneIllustration /> : <svg aria-hidden viewBox="0 0 104 60" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
                <path d="M3 43 C16 51 38 47 34 36 C30 25 15 42 32 49 Q46 55 62 35" strokeWidth="2" strokeDasharray="4 5"/>
                <g transform="rotate(8 74 24)" strokeWidth="2.7" stroke="#14151c">
                  <path fill="#e2c7ff" d="M49 21 L94 4 L79 47 L69 30Z"/>
                  <path d="M69 30 L94 4 L64 27 L64 40 L72 34" fill="#ae8be6"/>
                  <path d="M69 30 L94 4 L79 47 Z" fill="#e2c7ff"/>
                </g>
              </svg>}
            </h1>
          </div>
          <div className="nl-actions">
            {isPromotion && <Link className="nl-btn" href="/promotions">{t("navigation.promotionTemplates")}</Link>}
            {!showArchived && !firstPromotion && <ReportControls days={days} onChange={setDays}/>}
            <button className="nl-btn" aria-pressed={showArchived} title={showArchived ? t("newsletter.archived.hideArchived") : t("newsletter.archived.showArchived")} onClick={() => setShowArchived(!showArchived)}>
              <Archive size={17}/>{t("newsletter.ui.archive")}<span>{archivedCount}</span>
            </button>
            {canCreate && !firstPromotion && (
              <button onClick={() => setShowEditorPicker(true)} className="nl-btn nl-primary">
                <Plus size={19}/>{t("newsletter.createNew")}
              </button>
            )}
          </div>
        </div>
        {firstPromotion && (
          <section className="nl-panel nl-empty nl-offer-start">
            <TicketPercent aria-hidden size={40} />
            <h2>{t("promotionCampaign.start")}</h2>
            <p>{t("newsletter.noNewslettersDesc")}</p>
            <button className="nl-btn nl-primary" onClick={() => setShowEditorPicker(true)}>
              <Plus size={18}/>{t("newsletter.createFirst")}
            </button>
          </section>
        )}
        {!showArchived && !firstPromotion && <NewsletterSummary data={analytics}/>}
        {!showArchived && Number(pageData?.activeCount) > newsletters.length &&
          <p className="nl-caption mb-4">{t("newsletter.ui.limited",{count:newsletters.length})}</p>}
        {!showArchived && !firstPromotion && (
          <div className={board ? "nl-board" : view === "list" ? "nl-list-layout" : "nl-layout"}>
            <section className="nl-panel nl-library">
              <div className="nl-toolbar">
                <h2>{t("newsletter.ui.library")}</h2>
                <div className="nl-search">
                  <Search size={17}/>
                  <input aria-label={t("newsletter.searchPlaceholder")} type="search" placeholder={t("newsletter.searchPlaceholder")} value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
                </div>
                <LibrarySortPicker sort={sort} onSort={setSort} />
                <div className="nl-switch">
                  {([{key:"list",Icon:List},{key:"cards",Icon:LayoutGrid},{key:"board",Icon:Columns3}] as const).map(({key,Icon})=>
                    <button key={key} aria-label={t("newsletter.ui."+key)} title={t("newsletter.ui."+key)}
                      aria-pressed={view === key} onClick={() => { setView(key); localStorage.setItem(viewKey, key); }}><Icon size={18}/></button>)}
                </div>
              </div>
              {!board && <>
                <div className="nl-filter-mobile">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger aria-label={t("newsletter.ui.status")} className="rounded-full h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {filters.map(column => <SelectItem key={column.key} value={column.key}>
                        {column.title} ({column.items.length})
                      </SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="nl-filters">
                {filters.map(column => (
                  <button key={column.key} data-status={column.key} aria-pressed={statusFilter === column.key} onClick={() => setStatusFilter(column.key)}>
                    {column.title} <span>{column.items.length}</span>
                  </button>
                ))}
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
                  <button className="nl-btn" onClick={() => {setSearchQuery("");setStatusFilter("all")}}>{t("newsletter.clearFilters")}</button>
                </div>
              ) : view === "cards" ? (
                <div className="nl-cards">{visible.map(renderNewsletter)}</div>
              ) : !board ? (
                <NewsletterList sort={sort} onSort={setSort}>
                  {visible.map(renderNewsletter)}
                </NewsletterList>
              ) : (

                <div className="grid grid-cols-1 gap-y-8 md:grid-cols-2 md:gap-x-8 xl:grid-cols-4 xl:gap-x-6">
                  {kanbanColumns.map((column) => (
                    <div
                      key={column.key}
                      className="flex min-w-0 flex-col"
                    >
                      <div className="mb-3 flex items-center gap-2.5 border-b border-border/40 pb-2">
                        <div className={`w-2 h-2 rounded-full ${column.dot}`} />
                        <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider">
                          {column.title}
                        </h3>
                        <span className="ml-auto text-[11px] font-semibold tabular-nums text-muted-foreground">
                          {column.items.length}
                        </span>
                      </div>

                      <div className="flex-1 space-y-3 min-h-[180px]">
                        {column.items.length === 0 ? (
                          <div className="flex flex-col items-center justify-center py-12 text-center">
                            <column.icon className="h-5 w-5 text-muted-foreground/20 mb-2" />
                            <p className="text-[10px] text-muted-foreground font-medium">
                              {t('newsletter.kanban.empty', 'No newsletters here')}
                            </p>
                          </div>
                        ) : (
                          column.items.map((newsletter) => renderNewsletter(newsletter))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            {!board && <NewsletterInsights newsletters={newsletters} data={analytics} tenantId={tenantId}
              create={canCreate ? () => setShowEditorPicker(true) : undefined}/>}
          </div>
        )}

        {showArchived && (
          <div className="nl-archive">
              <div>
                {isArchivedLoading && archivedNewsletters.length === 0 ? (
                  <div className="flex items-center justify-center py-10 border border-border/30 rounded-2xl bg-muted/5">
                    <Loader2 className="h-5 w-5 text-muted-foreground animate-spin" />
                  </div>
                ) : archiveError ? (
                  <div className="nl-empty">
                    <p>{t("newsletter.error.loadFailed")}</p>
                    <button className="nl-btn" onClick={() => retryArchive()}>{t("newsletter.error.tryAgain")}</button>
                  </div>
                ) : archivedNewsletters.length === 0 ? (
                  <div className="text-center py-10 border-2 border-dashed border-border/30 rounded-2xl bg-muted/5">
                    <Archive className="h-8 w-8 text-muted-foreground/20 mx-auto mb-3" />
                    <h4 className="text-sm font-semibold text-muted-foreground mb-0.5">
                      {t('newsletter.archived.empty', 'No archived newsletters')}
                    </h4>
                    <p className="text-[11px] text-muted-foreground max-w-xs mx-auto">
                      {t('newsletter.archived.emptyDesc', 'Newsletters you archive from the Sent column will appear here.')}
                    </p>
                  </div>
                ) : (
                  <div className="border border-border/40 rounded-2xl overflow-hidden bg-card">
                    <div className="px-5 py-3 border-b border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Archive className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <h3 className="text-xs font-bold text-foreground/70 uppercase tracking-wider whitespace-nowrap">
                          {t('newsletter.archived.title', 'Archived Newsletters')}
                        </h3>
                        <span className="text-[10px] text-muted-foreground ml-1 truncate hidden sm:inline">
                          — {t('newsletter.archived.subtitle', 'Sent newsletters that have been archived')}
                        </span>
                      </div>
                      <div className="relative w-full sm:w-64">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <Input
                          value={archivedSearchQuery}
                          onChange={(e) => {
                            setArchivedSearchQuery(e.target.value);
                            setArchivedPage(1);
                          }}
                          placeholder={t('newsletter.archived.searchPlaceholder', 'Search archived…')}
                          className="h-8 pl-8 pr-8 text-xs rounded-lg"
                        />
                        {archivedSearchQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setArchivedSearchQuery("");
                              setArchivedPage(1);
                            }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground/70"
                            aria-label={t('newsletter.archived.clearSearch', 'Clear search')}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border/20">
                            <th className="text-left px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-[0.1em]">{t('newsletter.archived.name', 'Name')}</th>
                            <th className="text-left px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-[0.1em]">{t('newsletter.archived.subject', 'Subject')}</th>
                            <th className="text-left px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-[0.1em]">{t('newsletter.archived.sentDate', 'Sent Date')}</th>
                            <th className="text-center px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-[0.1em]">{t('newsletter.archived.recipients', 'Recipients')}</th>
                            <th className="text-left px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-[0.1em]">{t('newsletter.archived.archivedDate', 'Archived Date')}</th>
                            <th className="text-right px-5 py-3 text-[10px] font-bold text-muted-foreground uppercase tracking-[0.1em]">{t('newsletter.archived.actions', 'Actions')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/20">
                          {paginatedArchivedNewsletters.length === 0 && (
                            <tr>
                              <td colSpan={6} className="px-5 py-8 text-center text-[11px] text-muted-foreground">
                                {t('newsletter.archived.noMatches', 'No archived newsletters match your search.')}
                              </td>
                            </tr>
                          )}
                          {paginatedArchivedNewsletters.map((newsletter) => (
                            <tr
                              key={newsletter.id}
                              className="hover:bg-muted/20 transition-colors cursor-pointer"
                              onClick={() => setLocation(`${detailPath}/${newsletter.id}`)}
                            >
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-gray-400 to-gray-500 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                                    {(newsletter.user?.firstName?.[0] || '')}{(newsletter.user?.lastName?.[0] || '')}
                                  </div>
                                  <span className="font-semibold text-foreground/80 truncate max-w-[200px] text-sm">{newsletter.title}</span>
                                </div>
                              </td>
                              <td className="px-5 py-3 text-muted-foreground truncate max-w-[200px] text-sm">{newsletter.subject}</td>
                              <td className="px-5 py-3 text-muted-foreground whitespace-nowrap text-sm">
                                {newsletter.sentAt ? format(new Date(newsletter.sentAt), 'MMM d, yyyy', { locale: currentLanguage === 'es' ? esLocale : undefined }) : '—'}
                              </td>
                              <td className="px-5 py-3 text-center">
                                <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                                  <Users className="h-3 w-3" />{(newsletter.recipientCount || 0).toLocaleString()}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-muted-foreground whitespace-nowrap text-sm">
                                {(newsletter as any).archivedAt ? formatDistanceToNow(new Date((newsletter as any).archivedAt), { addSuffix: true, ...dateFnsLocale }) : '—'}
                              </td>
                              <td className="px-5 py-3 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-lg text-muted-foreground hover:text-primary" onClick={(e) => { e.stopPropagation(); setPreviewNewsletter(newsletter); }}>
                                    <Eye className="h-3.5 w-3.5" />
                                  </Button>
                                  {canCreate && (
                                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-lg text-muted-foreground hover:text-primary"
                                      title={t("newsletter.actions.clone")} aria-label={t("newsletter.actions.clone")}
                                      disabled={cloneMutation.isPending} onClick={(e) => { e.stopPropagation(); cloneMutation.mutate(newsletter.id); }}>
                                      {cloneMutation.isPending && cloneMutation.variables === newsletter.id
                                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
                                    </Button>
                                  )}
                                  {canCreate && (
                                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 rounded-lg text-muted-foreground hover:text-emerald-600" disabled={unarchiveMutation.isPending && unarchiveMutation.variables === newsletter.id} onClick={(e) => { e.stopPropagation(); unarchiveMutation.mutate(newsletter.id); }}>
                                      <ArchiveRestore className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3 border-t border-border/30">
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground/60">
                        <span>{t('newsletter.archived.rowsPerPage', 'Rows per page')}</span>
                        <Select
                          value={String(archivedPageSize)}
                          onValueChange={(value) => {
                            setArchivedPageSize(Number(value));
                            setArchivedPage(1);
                          }}
                        >
                          <SelectTrigger className="h-7 w-[68px] text-[11px] rounded-lg">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[5, 10, 20, 40, 60].map((size) => (
                              <SelectItem key={size} value={String(size)} className="text-[11px]">
                                {size}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <span className="ml-2">
                          {t('newsletter.archived.pageRange', '{{start}}–{{end}} of {{total}}', {
                            start: filteredArchivedNewsletters.length === 0 ? 0 : archivedStartIndex + 1,
                            end: Math.min(archivedEndIndex, filteredArchivedNewsletters.length),
                            total: filteredArchivedNewsletters.length,
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 rounded-lg text-muted-foreground/60 hover:text-foreground disabled:opacity-30"
                          disabled={archivedCurrentPage <= 1}
                          onClick={() => setArchivedPage((p) => Math.max(1, p - 1))}
                          aria-label={t('newsletter.archived.prevPage', 'Previous page')}
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </Button>
                        <span className="text-[11px] text-muted-foreground/60 px-2 tabular-nums">
                          {t('newsletter.archived.pageOf', 'Page {{page}} of {{total}}', {
                            page: archivedCurrentPage,
                            total: archivedTotalPages,
                          })}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 rounded-lg text-muted-foreground/60 hover:text-foreground disabled:opacity-30"
                          disabled={archivedCurrentPage >= archivedTotalPages}
                          onClick={() => setArchivedPage((p) => Math.min(archivedTotalPages, p + 1))}
                          aria-label={t('newsletter.archived.nextPage', 'Next page')}
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
          </div>
        )}
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("newsletter.deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("newsletter.deleteDialog.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">{t("newsletter.deleteDialog.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 rounded-xl"
              onClick={() => { if (deleteId) { deleteMutation.mutate(deleteId); setDeleteId(null); } }}
            >
              {t("newsletter.deleteDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
