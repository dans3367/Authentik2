import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { useLanguage } from "@/hooks/useLanguage";
import {
  Plus,
  Mail,
  Columns3,
  List,
  MailCheck,
  Megaphone,
  ArrowUpRight,
  Eye,
  Clock,
  UserRound,
  Search,
  X,
  Trash2,
  Send,
  FileText,
  Ellipsis,
  Pencil,
  Loader2,
  UserCog,
  ShieldCheck,
  ClipboardCheck,
  CalendarClock,
  Store,
  Archive,
  ArchiveRestore,
  Undo2,
  XCircle,
} from "lucide-react";
import { useState, useMemo } from "react";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useRealtimeNewsletters } from "@/hooks/useRealtimeNewsletters";
import { SendNewsletterWizardModal } from "@/components/SendNewsletterWizardModal";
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { format } from "date-fns";
import { es as esLocale } from "date-fns/locale/es";
import type { NewsletterWithUser as AdvertiseItem } from "@shared/schema";
import { AudienceHeader } from "@/components/Audience";
import { ContactSearch } from "@/components/ContactSearch";
import "./advertise.css";

const COLUMNS = [
  { key: "drafts", icon: FileText, empty: "emptyDrafts" },
  { key: "readyToSend", icon: Send, empty: "emptyReady" },
  { key: "scheduled", icon: Clock, empty: "emptyScheduled" },
  { key: "sent", icon: MailCheck, empty: "emptySent" },
] as const;

const STATUS_STYLES: Record<
  string,
  { column: (typeof COLUMNS)[number]["key"]; icon: typeof Mail; key: string }
> = {
  draft: { column: "drafts", icon: FileText, key: "draft" },
  ready_to_send: { column: "readyToSend", icon: Send, key: "readyToSend" },
  pending_review: { column: "readyToSend", icon: ShieldCheck, key: "pendingReview" },
  scheduled: { column: "scheduled", icon: Clock, key: "scheduled" },
  sending: { column: "scheduled", icon: Send, key: "sending" },
  sent: { column: "sent", icon: MailCheck, key: "sent" },
};

function CampaignIllustration() {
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
      <g transform="rotate(-17 43 35)">
        <path d="M20 40h13l4 21q0 3-3 3h-7q-3 0-3-3z" fill="#aa93ff" />
        <path d="M15 27h-4a6 6 0 0 0 0 12h4" fill="#ffdd7f" />
        <rect x="13" y="22" width="19" height="22" rx="5" fill="#ff9ead" />
        <path d="M29 22Q41 21 59 9v48Q41 45 29 44Z" fill="#ffda68" />
        <path d="M36 27q8-2 14-5" stroke="#fff8d6" />
        <ellipse cx="59" cy="33" rx="9" ry="24" fill="#fff8eb" />
        <path d="M51 25a8 8 0 0 1 0 16q-2-8 0-16Z" fill="#ff9ead" />
      </g>
      <path stroke="currentColor" d="m72 14 5-6m-2 15 10-2m-9 11 7 3M13 14h10m-5-5v10m43 36h8m-4-4v8" />
    </svg>
  );
}

export default function AdvertisePage() {
  const [view, setView] = useState<"board" | "list">("board");
  const [archivedSearch, setArchivedSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<AdvertiseItem | null>(null);
  const [editRecipientsItem, setEditRecipientsItem] = useState<AdvertiseItem | null>(null);
  const [showEditorPicker, setShowEditorPicker] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { t, currentLanguage } = useLanguage();
  const queryClient = useQueryClient();
  const { user } = useReduxAuth();
  const currentUserId = (user as any)?.id;
  const tenantId = (user as any)?.tenantId as string | undefined;
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const dateFnsLocale = currentLanguage === "es" ? { locale: esLocale } : {};

  const itemsQuery = useQuery({
    queryKey: ["/api/newsletters", { emailType: "advertise", shopId: selectedShopId }],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/newsletters?emailType=advertise");
      const data = await response.json();
      return data.newsletters || [];
    },
    staleTime: 5000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: 2,
  });

  const { data: reviewerSettings } = useQuery<{ enabled: boolean; reviewerId: string | null; reviewer: any }>({
    queryKey: ["/api/newsletters/reviewer-settings"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/newsletters/reviewer-settings");
      return response.json();
    },
  });

  const reviewerEnabled = reviewerSettings?.enabled ?? false;
  const isCurrentUserDesignatedReviewer = reviewerSettings?.reviewerId === currentUserId;

  const { data: emailDesign } = useQuery<{
    companyName?: string;
    headerMode?: string;
    logoUrl?: string;
    logoSize?: string;
    logoAlignment?: string;
    bannerUrl?: string;
    showCompanyName?: string;
    primaryColor?: string;
    fontFamily?: string;
    headerText?: string;
    footerText?: string;
    socialLinks?: { facebook?: string; twitter?: string; instagram?: string; linkedin?: string } | string;
  }>({
    queryKey: ["/api/master-email-design"],
    queryFn: async () => {
      const response = await fetch("/api/master-email-design", { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch email design");
      return response.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/newsletters/${id}`);
    },
    onSuccess: (_data, id) => {
      queryClient.setQueryData<AdvertiseItem[]>(
        ["/api/newsletters", { emailType: "advertise" }],
        (old) => old ? old.filter((n) => n.id !== id) : []
      );
      queryClient.setQueryData<AdvertiseItem[]>(
        ["/api/newsletters", { emailType: "advertise", archived: true }],
        (old) => old ? old.filter((n) => n.id !== id) : []
      );
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters"] });
      toast({ title: t("advertise.toast.deleted"), description: t("advertise.toast.deletedDesc") });
      setDeleteId(null);
    },
    onError: (error: any) => {
      toast({ title: t("advertise.toast.error"), description: error.message || t("advertise.toast.deleteError"), variant: "destructive" });
    },
  });

  const deployMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("POST", `/api/newsletters/${id}/send`);
      return response.json();
    },
    onSuccess: (data: any, id: string) => {
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters"] });
      toast({ title: t("advertise.toast.deployed"), description: data.message || t("advertise.toast.deployedDesc") });
      setLocation(`/newsletters/${data.newsletterId || data.id || id}`);
    },
    onError: (error: any) => {
      toast({ title: t("advertise.toast.deployFailed"), description: error.message || t("advertise.toast.deployFailedDesc"), variant: "destructive" });
    },
  });

  const cancelScheduleMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("POST", `/api/newsletters/${id}/cancel-schedule`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters"] });
      toast({ title: t("advertise.toast.scheduleCancelled"), description: t("advertise.toast.scheduleCancelledDesc") });
    },
    onError: (error: any) => {
      toast({ title: t("advertise.toast.cancelFailed"), description: error.message || t("advertise.toast.cancelFailedDesc"), variant: "destructive" });
    },
  });

  const submitForReviewMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("POST", `/api/newsletters/${id}/submit-for-review`);
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters"] });
      toast({ title: t("advertise.toast.submittedForReview"), description: data.message || t("advertise.toast.submittedForReviewDesc") });
    },
    onError: (error: any) => {
      toast({ title: t("advertise.toast.submissionFailed"), description: error.message || t("advertise.toast.submissionFailedDesc"), variant: "destructive" });
    },
  });

  const recallToDraftMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("POST", `/api/newsletters/${id}/recall-review`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters"] });
      toast({ title: t("advertise.toast.recalledToDraft"), description: t("advertise.toast.recalledToDraftDesc") });
    },
    onError: (error: any) => {
      toast({ title: t("advertise.toast.recallFailed"), description: error.message || t("advertise.toast.recallFailedDesc"), variant: "destructive" });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("POST", `/api/newsletters/${id}/archive`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters"] });
      toast({ title: t("advertise.toast.archived"), description: t("advertise.toast.archivedDesc") });
    },
    onError: (error: any) => {
      toast({ title: t("advertise.toast.error"), description: error.message || t("advertise.toast.archiveError"), variant: "destructive" });
    },
  });

  const unarchiveMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("POST", `/api/newsletters/${id}/unarchive`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters"] });
      toast({ title: t("advertise.toast.unarchived"), description: t("advertise.toast.unarchivedDesc") });
    },
    onError: (error: any) => {
      toast({ title: t("advertise.toast.error"), description: error.message || t("advertise.toast.unarchiveError"), variant: "destructive" });
    },
  });

  const archivedQuery = useQuery({
    queryKey: ["/api/newsletters", { emailType: "advertise", archived: true, shopId: selectedShopId }],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/newsletters?emailType=advertise&archived=true");
      const data = await response.json();
      return data.newsletters || [];
    },
    staleTime: 5000,
    refetchOnMount: "always",
  });

  const { newsletters: archivedItems } = useRealtimeNewsletters(
    archivedQuery.data,
    tenantId,
    selectedShopId,
    true,
    "advertise",
  );

  const handleEditRecipientsSegmentSelected = async (segmentData: {
    segmentListId: string | null;
    recipientType: "all" | "selected" | "tags";
    selectedContactIds: string[];
    selectedTagIds: string[];
  }) => {
    if (!editRecipientsItem) return;
    try {
      await apiRequest("PUT", `/api/newsletters/${editRecipientsItem.id}`, {
        recipientType: segmentData.recipientType,
        selectedContactIds: segmentData.selectedContactIds,
        selectedTagIds: segmentData.selectedTagIds,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters"] });
      toast({ title: t("advertise.toast.recipientsUpdated"), description: t("advertise.toast.recipientsUpdatedDesc") });
      setEditRecipientsItem(null);
    } catch (error: any) {
      toast({ title: t("advertise.toast.error"), description: error.message || t("advertise.toast.recipientsError"), variant: "destructive" });
    }
  };

  const { newsletters: items } = useRealtimeNewsletters(
    itemsQuery.data,
    tenantId,
    selectedShopId,
    false,
    "advertise",
  );

  const parsedSocialLinks = useMemo(() => {
    const raw = emailDesign?.socialLinks;
    if (!raw) return undefined;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch {
        return undefined;
      }
    }
    return raw;
  }, [emailDesign]);

  const wrappedPreviewHtml = useMemo(() => {
    if (!previewItem) return "";
    return wrapInEmailPreview(previewItem.content || "", {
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
  }, [previewItem, emailDesign, parsedSocialLinks]);

  const activeQuery = showArchived ? archivedQuery : itemsQuery;
  const search = showArchived ? archivedSearch : searchQuery;
  const setSearch = showArchived ? setArchivedSearch : setSearchQuery;
  const campaignItems = showArchived ? archivedItems : items;
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? campaignItems.filter(
          (item) => item.title?.toLowerCase().includes(q) || item.subject?.toLowerCase().includes(q),
        )
      : campaignItems;
  }, [campaignItems, search]);

  const statusLabel = (status: string) =>
    t(`advertise.status.${STATUS_STYLES[status]?.key ?? status}`, status);

  const renderItemCard = (item: AdvertiseItem) => {
    const isDraft = item.status === "draft";
    const isSent = item.status === "sent";
    const isReadyToSend = item.status === "ready_to_send";
    const isPendingReview = item.status === "pending_review";
    const isScheduled = item.status === "scheduled";
    const isCurrentUserReviewer = item.reviewerId === currentUserId;
    const isDeleting = deleteMutation.isPending && deleteMutation.variables === item.id;
    const isDeploying = deployMutation.isPending && deployMutation.variables === item.id;
    const isSubmittingForReview =
      submitForReviewMutation.isPending && submitForReviewMutation.variables === item.id;
    const isCancellingSchedule =
      cancelScheduleMutation.isPending && cancelScheduleMutation.variables === item.id;

    const title = item.title || t("newsletter.ui.untitled");
    const opensEditor = !showArchived && (isDraft || isReadyToSend);
    const editable = opensEditor && item.reviewStatus !== "approved";
    const href = opensEditor ? `/advertise/create/${item.id}` : `/newsletters/${item.id}`;
    const author = [item.user?.firstName, item.user?.lastName].filter(Boolean).join(" ");
    const StatusIcon = STATUS_STYLES[item.status]?.icon ?? Mail;
    const when = (isScheduled && item.scheduledAt) || item.sentAt || item.updatedAt || item.createdAt;
    const isRestoring = unarchiveMutation.isPending && unarchiveMutation.variables === item.id;
    const opens = item.opens ?? item.uniqueOpenCount ?? 0;
    const openRate = item.recipientCount ? ((100 * opens) / item.recipientCount).toFixed(1) : "0";
    const primaryAction = t(editable ? "advertise.actions.edit" : "newsletter.view.details");
    const preview = t("advertise.actions.preview");
    const restore = t("newsletter.actions.unarchive");

    if (isDeleting) {
      return (
        <div className="ct-empty" role="status" key={item.id}>
          <Loader2 className="animate-spin" />
          {t("advertise.card.deleting")}
        </div>
      );
    }

    return (
      <article key={item.id} className="ct-entry campaign-item" data-status={item.status} aria-label={title}>
        <div className="ct-entry-top">
          <span className="ct-entry-badge">
            <StatusIcon size={15} className={item.status === "sending" ? "animate-pulse" : undefined} />
            {statusLabel(item.status)}
          </span>
          {when && (
            <time dateTime={new Date(when).toISOString()}>
              {isScheduled && item.scheduledAt ? (
                t("advertise.card.scheduledFor", { date: format(new Date(when), "PPp", dateFnsLocale) })
              ) : (
                <>
                  {isSent ? t("advertise.metrics.sent") : t("advertise.lastUpdated")}{" "}
                  {format(new Date(when), "PP", dateFnsLocale)}
                </>
              )}
            </time>
          )}
        </div>
        <div className="campaign-copy">
          <h3>
            <Link href={href}>{title}</Link>
          </h3>
          <p>{item.subject}</p>
          {item.reviewStatus === "rejected" && item.reviewNotes && (
            <p className="campaign-rejection">
              <b>{t("advertise.card.rejectedByReviewer")}</b> · {item.reviewNotes}
            </p>
          )}
        </div>
        <div className="campaign-meta">
          {item.shop?.name && (
            <span>
              <Store size={15} />
              {item.shop.name}
            </span>
          )}
          {author && (
            <span>
              <UserRound size={15} />
              {author}
            </span>
          )}
          {showArchived && item.archivedAt && (
            <span>
              <Archive size={15} />
              {t("advertise.archived.archivedDate")} ·{" "}
              {format(new Date(item.archivedAt), "PP", dateFnsLocale)}
            </span>
          )}
        </div>
        {isSent && (
          <dl className="campaign-metrics">
            <div>
              <dt>{t("advertise.archived.recipients")}</dt>
              <dd>{(item.recipientCount ?? 0).toLocaleString(currentLanguage)}</dd>
            </div>
            <div>
              <dt>{t("advertise.metrics.opened", { rate: openRate })}</dt>
              <dd>{opens.toLocaleString(currentLanguage)}</dd>
            </div>
            <div>
              <dt>{t("advertise.metrics.clicks")}</dt>
              <dd>{(item.clickCount ?? 0).toLocaleString(currentLanguage)}</dd>
            </div>
          </dl>
        )}
        <div className="ct-entry-footer">
          <div className="ct-entry-tools">
            <button title={preview} aria-label={preview} onClick={() => setPreviewItem(item)}>
              <Eye size={17} />
            </button>
            {showArchived ? (
              <button
                title={restore}
                aria-label={restore}
                disabled={isRestoring}
                onClick={() => unarchiveMutation.mutate(item.id)}
              >
                {isRestoring ? <Loader2 size={17} className="animate-spin" /> : <ArchiveRestore size={17} />}
              </button>
            ) : (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger aria-label={t("newsletter.ui.actions", { title })}>
                  <Ellipsis size={18} />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="ct-pop w-56">
                  <DropdownMenuItem onClick={() => setPreviewItem(item)}>
                    <Eye />
                    {t("advertise.actions.preview")}
                  </DropdownMenuItem>
                  {editable && (
                    <>
                      <DropdownMenuItem onClick={() => setLocation(href)}>
                        <Pencil />
                        {t("advertise.actions.edit")}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setEditRecipientsItem(item)}>
                        <UserCog />
                        {t("advertise.actions.editRecipients")}
                      </DropdownMenuItem>
                    </>
                  )}
                  {isReadyToSend && (
                    <DropdownMenuItem onClick={() => deployMutation.mutate(item.id)} disabled={isDeploying}>
                      <Send />
                      {isDeploying ? t("advertise.actions.sending") : t("advertise.actions.sendNow")}
                    </DropdownMenuItem>
                  )}
                  {isScheduled && (
                    <DropdownMenuItem
                      onClick={() => cancelScheduleMutation.mutate(item.id)}
                      disabled={isCancellingSchedule}
                      className="text-orange-600 focus:text-orange-600"
                    >
                      <CalendarClock />
                      {isCancellingSchedule
                        ? t("advertise.actions.cancelling")
                        : t("advertise.actions.cancelSchedule")}
                    </DropdownMenuItem>
                  )}
                  {reviewerEnabled &&
                    isReadyToSend &&
                    !isCurrentUserDesignatedReviewer &&
                    item.reviewStatus !== "approved" && (
                      <DropdownMenuItem
                        onClick={() => submitForReviewMutation.mutate(item.id)}
                        disabled={isSubmittingForReview}
                      >
                        <ClipboardCheck />
                        {isSubmittingForReview
                          ? t("advertise.actions.submitting")
                          : t("advertise.actions.submitForReview")}
                      </DropdownMenuItem>
                    )}
                  {isPendingReview && isCurrentUserReviewer && (
                    <DropdownMenuItem onClick={() => setLocation(href)}>
                      <ShieldCheck />
                      {t("advertise.actions.review")}
                    </DropdownMenuItem>
                  )}
                  {isPendingReview &&
                    !isCurrentUserReviewer &&
                    (item.userId === currentUserId ||
                      ["Owner", "Administrator"].includes((user as any)?.role)) && (
                      <DropdownMenuItem
                        onClick={() => recallToDraftMutation.mutate(item.id)}
                        disabled={
                          recallToDraftMutation.isPending && recallToDraftMutation.variables === item.id
                        }
                        className="text-orange-600 focus:text-orange-600"
                      >
                        <Undo2 />
                        {recallToDraftMutation.isPending && recallToDraftMutation.variables === item.id
                          ? t("advertise.actions.recalling")
                          : t("advertise.actions.recallToDraft")}
                      </DropdownMenuItem>
                    )}
                  {isSent && (
                    <DropdownMenuItem
                      onClick={() => archiveMutation.mutate(item.id)}
                      disabled={archiveMutation.isPending && archiveMutation.variables === item.id}
                    >
                      <Archive />
                      {archiveMutation.isPending && archiveMutation.variables === item.id
                        ? t("advertise.actions.archiving")
                        : t("advertise.actions.archive")}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setDeleteId(item.id)}
                  >
                    <Trash2 />
                    {t("advertise.actions.delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          <Link
            className="nl-round"
            href={href}
            title={primaryAction}
            aria-label={`${primaryAction} · ${title}`}
          >
            {editable ? <Pencil size={16} /> : <ArrowUpRight size={18} />}
          </Link>
        </div>
      </article>
    );
  };

  const create = () => setShowEditorPicker(true);
  return (
    <>
      <div className="nl-width nl-page campaign-page">
        <AudienceHeader title={t("advertise.title")} illustration={<CampaignIllustration />}>
          <div className="nl-actions">
            <button
              className="nl-btn"
              aria-pressed={showArchived}
              title={t(showArchived ? "advertise.archived.hideArchived" : "advertise.archived.showArchived")}
              onClick={() => setShowArchived(!showArchived)}
            >
              <Archive size={17} />
              {t("newsletter.ui.archive")}
              {archivedQuery.isSuccess && <span>{archivedItems.length.toLocaleString(currentLanguage)}</span>}
            </button>
            <button className="nl-btn nl-primary" onClick={create}>
              <Plus size={18} />
              {t("advertise.createNew")}
            </button>
          </div>
        </AudienceHeader>
        <div className="ct-toolbar">
          <h2>
            {t(showArchived ? "advertise.archived.title" : "advertise.library")}
            {activeQuery.isSuccess && <span>{filteredItems.length.toLocaleString(currentLanguage)}</span>}
          </h2>
          <div className="ct-controls">
            <div className="ct-search">
              <ContactSearch
                value={search}
                onSearchChange={setSearch}
                placeholder={t("advertise.searchPlaceholder")}
              />
              {search && (
                <button onClick={() => setSearch("")} aria-label={t("advertise.clearSearch")}>
                  <X size={16} />
                </button>
              )}
            </div>
            {!showArchived && (
              <div className="nl-switch">
                {(
                  [
                    { key: "board", icon: Columns3 },
                    { key: "list", icon: List },
                  ] as const
                ).map(({ key, icon: Icon }) => (
                  <button
                    key={key}
                    aria-pressed={view === key}
                    title={t(`newsletter.ui.${key}`)}
                    aria-label={t(`newsletter.ui.${key}`)}
                    onClick={() => setView(key)}
                  >
                    <Icon size={18} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {activeQuery.isLoading ? (
          <div className="ct-empty" role="status">
            <Loader2 className="animate-spin" />
            {t("common.loading")}
          </div>
        ) : activeQuery.error ? (
          <div className="ct-empty" role="alert">
            <XCircle size={32} />
            <h2>{t("advertise.error.title")}</h2>
            <p>{activeQuery.error.message || t("advertise.error.loadFailed")}</p>
            <button className="nl-btn" onClick={() => activeQuery.refetch()}>
              {t("advertise.error.tryAgain")}
            </button>
          </div>
        ) : !campaignItems.length ? (
          <div className="ct-empty">
            {showArchived ? <Archive size={32} /> : <Megaphone size={32} />}
            <h2>{t(showArchived ? "advertise.archived.empty" : "advertise.noItemsYet")}</h2>
            <p>{t(showArchived ? "advertise.archived.emptyDesc" : "advertise.noItemsDesc")}</p>
            {!showArchived && (
              <button className="nl-btn nl-primary" onClick={create}>
                <Plus size={17} />
                {t("advertise.createFirst")}
              </button>
            )}
          </div>
        ) : !filteredItems.length ? (
          <div className="ct-empty" role="status">
            <Search size={30} />
            <h2>{t("advertise.noResultsFound")}</h2>
            <p>{t("advertise.noResultsDesc")}</p>
            <button className="nl-btn" onClick={() => setSearch("")}>
              {t("advertise.clearSearch")}
            </button>
          </div>
        ) : showArchived || view === "list" ? (
          <div className="campaign-list">{filteredItems.map(renderItemCard)}</div>
        ) : (
          <div className="campaign-board">
            {COLUMNS.map(({ key, icon: Icon, empty }) => {
              const group = filteredItems.filter(
                (item) => (STATUS_STYLES[item.status]?.column ?? "drafts") === key,
              );
              return (
                <section key={key} data-column={key}>
                  <h3>
                    <span className="ct-icon">
                      <Icon size={21} />
                    </span>
                    {t(`advertise.kanban.${key}`)}
                    <strong>{group.length.toLocaleString(currentLanguage)}</strong>
                  </h3>
                  {group.length ? (
                    group.map(renderItemCard)
                  ) : (
                    <div className="campaign-placeholder">
                      <Icon size={30} strokeWidth={1.6} />
                      {t(`advertise.kanban.${empty}`)}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent className="ct-pop campaign-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("advertise.deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("advertise.deleteDialog.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">
              {t("advertise.deleteDialog.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700 rounded-full"
              onClick={() => {
                if (deleteId) {
                  deleteMutation.mutate(deleteId);
                  setDeleteId(null);
                }
              }}
            >
              {t("advertise.deleteDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SendNewsletterWizardModal
        isOpen={!!editRecipientsItem}
        onClose={() => setEditRecipientsItem(null)}
        newsletterId={editRecipientsItem?.id || null}
        newsletterTitle={editRecipientsItem?.title || ""}
        newsletterReviewStatus={(editRecipientsItem as any)?.reviewStatus}
        shopId={(editRecipientsItem as any)?.shopId || selectedShopId || null}
        onSegmentSelected={handleEditRecipientsSegmentSelected}
        initialRecipientType={editRecipientsItem?.recipientType as "all" | "selected" | "tags" | undefined}
        initialSelectedContactIds={editRecipientsItem?.selectedContactIds || []}
        initialSelectedTagIds={editRecipientsItem?.selectedTagIds || []}
        itemLabel="Advertisement"
        returnPath="/advertise"
      />

      <Dialog open={!!previewItem} onOpenChange={(open) => !open && setPreviewItem(null)}>
        <DialogContent className="ct-pop campaign-dialog max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5">
              <Eye size={21} />
              {t("advertise.previewDialog.title")}
            </DialogTitle>
            <DialogDescription>{t("advertise.previewDialog.description")}</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto p-2 sm:p-6 bg-muted rounded-xl">
              <div className="bg-background text-foreground shadow-sm mx-auto rounded-xl overflow-hidden max-w-[600px] w-full">
                <div className="border-b border-border/20 bg-muted/20 p-4 text-xs text-muted-foreground">
                  <div className="flex gap-2 mb-1">
                    <span className="font-bold text-right w-16">{t("advertise.previewDialog.subject")}</span>
                    <span className="text-foreground font-semibold truncate">
                      {previewItem?.subject || previewItem?.title || t("advertise.previewDialog.noSubject")}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <span className="font-bold text-right w-16">{t("advertise.previewDialog.status")}</span>
                    <span className="text-foreground capitalize">
                      {statusLabel(previewItem?.status ?? "draft")}
                    </span>
                  </div>
                </div>
                <iframe
                  srcDoc={wrappedPreviewHtml}
                  title={t("advertise.previewDialog.title")}
                  sandbox="allow-same-origin"
                  className="w-full border-0"
                  style={{ minHeight: "640px", background: "#fff" }}
                />
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <EditorPickerModal
        open={showEditorPicker}
        onOpenChange={setShowEditorPicker}
        createBasePath="/advertise/create"
      />
    </>
  );
}
