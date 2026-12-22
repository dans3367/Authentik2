import { refreshNewsletters, useNewsletterReview } from "@/hooks/useNewsletterReview";
import { usePermissions } from "@/hooks/usePermissions";
import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Users, Check, ChevronLeft, Send, Clock, ArrowRight, ShieldCheck, CalendarClock, X, Smile, Globe, AlertTriangle, Loader2, KeyRound, Fingerprint } from "lucide-react";
import { useAppSelector } from "@/store";
import { RecipientPicker, type AudienceList, type AudienceTag } from "./newsletter/RecipientPicker";
import "./tasky-forms.css";
import "./newsletter/send-wizard.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useCampaign } from "@/hooks/useCampaign";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import type { ModerationViolation } from "@shared/contentModeration";

interface SendNewsletterWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  newsletterId: string | null;
  newsletterTitle: string;
  newsletterReviewStatus?: string | null;
  shopId?: string | null;
  savedAudience?: boolean;
  onSegmentSelected?: (data: {
    segmentListId: string | null;
    recipientType: "all" | "selected" | "tags";
    selectedContactIds: string[];
    selectedTagIds: string[];
  }) => void;
  initialRecipientType?: "all" | "selected" | "tags";
  initialSelectedContactIds?: string[];
  initialSelectedTagIds?: string[];
  reactionsEnabled?: boolean;
  onReactionsEnabledChange?: (enabled: boolean) => void;
  publishToBlog?: boolean;
  onPublishToBlogChange?: (enabled: boolean) => void;
  itemLabel?: string;
  returnPath?: string;
}

export function SendNewsletterWizardModal({
  isOpen,
  onClose,
  onSuccess,
  newsletterId,
  newsletterTitle,
  newsletterReviewStatus,
  savedAudience = false,
  shopId,
  initialRecipientType,
  initialSelectedContactIds,
  initialSelectedTagIds,
  reactionsEnabled = true,
  onReactionsEnabledChange,
  publishToBlog = true,
  onPublishToBlogChange,
  itemLabel = "Newsletter",
  returnPath = '/newsletter',
}: SendNewsletterWizardModalProps) {
  const { toast } = useToast();
  const { t, detailPath, isPromotion } = useCampaign();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<1 | 2>(1);
  const [selectionMode, setSelectionMode] = useState<"segment_list" | "custom">("segment_list");
  const [selectedSegmentListId, setSelectedSegmentListId] = useState<string | null>(null);
  const [customRecipientType, setCustomRecipientType] = useState<"all" | "selected" | "tags">("selected");
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [isSavingLater, setIsSavingLater] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [isCheckingModeration, setIsCheckingModeration] = useState(false);
  const [moderationViolations, setModerationViolations] = useState<ModerationViolation[]>([]);
  const [showModerationDialog, setShowModerationDialog] = useState(false);
  // Send confirmation state (password/2FA verification before send)
  const [showSendConfirmation, setShowSendConfirmation] = useState(false);
  const [confirmationCredential, setConfirmationCredential] = useState("");
  const [isVerifyingCredential, setIsVerifyingCredential] = useState(false);
  const [sendAuthToken, setSendAuthToken] = useState<string | null>(null);
  const [pendingSendAction, setPendingSendAction] = useState<"send" | "schedule" | null>(null);
  const prevIsOpen = useRef(false);

  const { hasPermission } = usePermissions();
  const canSend = hasPermission('newsletters.send');
  const locked = savedAudience || newsletterReviewStatus === 'approved';
  const currentShopId = useAppSelector(state => state.shop.selectedShopId);
  const audienceShopId = currentShopId || shopId;
  const shopParam = audienceShopId ? `?shopId=${encodeURIComponent(audienceShopId)}` : "";
  const listQuery = useQuery<{ lists: AudienceList[] } | AudienceList[]>({
    queryKey: ["/api/segment-lists", { shopId: audienceShopId }],
    queryFn: async () => (await apiRequest("GET", `/api/segment-lists${shopParam}`)).json(),
    enabled: isOpen && !locked,
    staleTime: 0,
  });
  const tagQuery = useQuery<{ tags: AudienceTag[] }>({
    queryKey: ["/api/contact-tags", { shopId: audienceShopId }],
    queryFn: async () => (await apiRequest("GET", `/api/contact-tags${shopParam}`)).json(),
    enabled: isOpen && !locked && selectionMode === "custom" && customRecipientType === "tags",
    staleTime: 0,
  });
  const statsQuery = useQuery<{ stats: { activeContacts: number } }>({
    queryKey: ["/api/email-contacts", { shopId: audienceShopId, statsOnly: true }],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/email-contacts${shopParam ? shopParam + "&" : "?"}statsOnly=true`);
      return response.json();
    },
    enabled: isOpen && !locked && selectionMode === "custom" && customRecipientType === "all",
    staleTime: 0,
  });
  const activeContactCount = statsQuery.data?.stats.activeContacts ?? null;

  const review = useNewsletterReview(isOpen);
  const confirmation = useQuery<{ required: boolean; method?: 'password' | '2fa' }>({
    queryKey: ['/api/newsletters/send-confirmation-status'],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/newsletters/send-confirmation-status");
      return response.json();
    },
    enabled: isOpen && canSend,
    staleTime: 0,
    retry: 1,
  });
  const sendConfirmationStatus = confirmation.data;
  const requiresReview = review.data?.enabled === true && newsletterReviewStatus !== 'approved';
  const reviewError = review.isError || (canSend && !requiresReview && confirmation.isError);
  const verified = review.isSuccess && !review.isFetching &&
    (requiresReview || (canSend && confirmation.isSuccess && !confirmation.isFetching));
  const selfReview = requiresReview && review.data?.isReviewer;
  const canProceed = verified && !selfReview;

  const segmentLists = Array.isArray(listQuery.data) ? listQuery.data : listQuery.data?.lists ?? [];
  const selectedList = segmentLists.find(list => list.id === selectedSegmentListId);
  const tags = tagQuery.data?.tags ?? [];

  useEffect(() => {
    if (isOpen && !prevIsOpen.current) {
      const hasInitialRecipients = initialRecipientType && initialRecipientType !== "all";
      const hasInitialContacts = initialSelectedContactIds && initialSelectedContactIds.length > 0;
      const hasInitialTags = initialSelectedTagIds && initialSelectedTagIds.length > 0;
      const shouldPreselect = hasInitialRecipients || hasInitialContacts || hasInitialTags;

      setStep(locked ? 2 : 1);
      setSelectionMode(locked || shouldPreselect ? "custom" : "segment_list");
      setSelectedSegmentListId(null);
      setCustomRecipientType(locked && initialRecipientType === "all" ? "all" : initialRecipientType === "tags" || (!hasInitialContacts && hasInitialTags) ? "tags" : "selected");
      setSelectedContactIds(initialSelectedContactIds || []);
      setSelectedTagIds(initialSelectedTagIds || []);
      setIsSending(false);
      setIsSavingLater(false);
      setIsScheduling(false);
      setShowSchedulePicker(false);
      setScheduleDate("");
      setScheduleTime("");
      setIsCheckingModeration(false);
      setModerationViolations([]);
      setShowModerationDialog(false);
      setShowSendConfirmation(false);
      setConfirmationCredential("");
      setIsVerifyingCredential(false);
      setSendAuthToken(null);
      setPendingSendAction(null);
    }
    prevIsOpen.current = isOpen;
  }, [isOpen, locked, initialRecipientType, initialSelectedContactIds, initialSelectedTagIds]);

  const reviewSettings = {
    ...(onReactionsEnabledChange && { reactionsEnabled }),
    ...(onPublishToBlogChange && { publishToBlog }),
  };

  const getSegmentData = () => {
    if (selectionMode === "segment_list") {
      if (!selectedList?.contactCount) return null;
      return {
        segmentListId: selectedList.id,
        recipientType: selectedList.type as "all" | "selected" | "tags",
        selectedContactIds: selectedList.selectedContactIds || [],
        selectedTagIds: selectedList.selectedTagIds || [],
      };
    }
    return {
      segmentListId: null,
      recipientType: customRecipientType,
      selectedContactIds: customRecipientType === "selected" ? selectedContactIds : [],
      selectedTagIds: customRecipientType === "tags" ? selectedTagIds : [],
    };
  };

  const handleGoToReview = async () => {
    if (!newsletterId) {
      setStep(2);
      return;
    }

    setIsCheckingModeration(true);
    try {
      const response = await apiRequest("GET", `/api/newsletters/${newsletterId}/moderation-check`);
      const result = await response.json();

      if (!result.passed && result.violations?.length > 0) {
        setModerationViolations(result.violations);
        setShowModerationDialog(true);
        return;
      }

      setStep(2);
    } catch (error) {
      // If moderation check fails, still allow proceeding — server will catch at send time
      setStep(2);
    } finally {
      setIsCheckingModeration(false);
    }
  };

  const handleSendNow = async (tokenOverride?: string) => {
    if (!newsletterId || !canProceed) return;

    // Check if send confirmation is required and we don't have a token yet
    const token = tokenOverride || sendAuthToken;
    if (sendConfirmationStatus?.required && !requiresReview && !token) {
      setPendingSendAction("send");
      setShowSendConfirmation(true);
      return;
    }

    setIsSending(true);
    try {
      const segmentData = getSegmentData();
      if (!segmentData) return;
      if (requiresReview) {
        // Save recipients and set status to ready_to_send, then submit for review
        if (!locked) await apiRequest('PUT', `/api/newsletters/${newsletterId}`, {
          recipientType: segmentData.recipientType,
          selectedContactIds: segmentData.selectedContactIds,
          selectedTagIds: segmentData.selectedTagIds,
          status: 'ready_to_send',
          ...reviewSettings,
        });
        await apiRequest('POST', `/api/newsletters/${newsletterId}/submit-for-review`, {});
        refreshNewsletters();
        queryClient.invalidateQueries({ queryKey: ['/api/newsletter-stats'] });
        toast({
          title: `${itemLabel} Submitted for Review`,
          description: `Your ${itemLabel.toLowerCase()} is awaiting approval. The reviewer email has been queued.`,
        });
        onClose();
        onSuccess?.();
        setLocation(returnPath);
      } else {
        if (!locked) await apiRequest('PUT', `/api/newsletters/${newsletterId}`, {
          recipientType: segmentData.recipientType,
          selectedContactIds: segmentData.selectedContactIds,
          selectedTagIds: segmentData.selectedTagIds,
          ...reviewSettings,
        });
        await apiRequest('POST', `/api/newsletters/${newsletterId}/send`, {
          ...(token ? { sendAuthToken: token } : {}),
        });
        refreshNewsletters();
        queryClient.invalidateQueries({ queryKey: ['/api/newsletter-stats'] });
        toast({
          title: `${itemLabel} Sending`,
          description: `Your ${itemLabel.toLowerCase()} is being sent to all selected recipients.`,
        });
        onClose();
        onSuccess?.();
        setLocation(`${detailPath}/${newsletterId}`);
      }
    } catch (error: any) {
      toast({
        title: requiresReview
          ? t("newsletter.sendWizard.toastReviewFailed", "Review Submission Failed")
          : t("newsletter.sendWizard.toastSendFailed", "Send Failed"),
        description: error.message || `Failed to ${requiresReview ? 'submit for review' : 'send'} ${itemLabel.toLowerCase()}`,
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
      setSendAuthToken(null);
    }
  };

  const handleScheduleSend = async (tokenOverride?: string) => {
    if (!newsletterId || !scheduleDate || !scheduleTime || !canProceed || requiresReview) return;

    // Check if send confirmation is required and we don't have a token yet
    const token = tokenOverride || sendAuthToken;
    if (sendConfirmationStatus?.required && !token) {
      setPendingSendAction("schedule");
      setShowSendConfirmation(true);
      return;
    }

    setIsScheduling(true);
    try {
      const segmentData = getSegmentData();
      if (!segmentData) return;
      // First save recipients
      if (!locked) await apiRequest('PUT', `/api/newsletters/${newsletterId}`, {
        recipientType: segmentData.recipientType,
        selectedContactIds: segmentData.selectedContactIds,
        selectedTagIds: segmentData.selectedTagIds,
        ...reviewSettings,
      });

      // Then schedule the send
      const scheduledAt = new Date(`${scheduleDate}T${scheduleTime}`).toISOString();
      const response = await apiRequest('POST', `/api/newsletters/${newsletterId}/schedule`, {
        scheduledAt,
        ...(token ? { sendAuthToken: token } : {}),
      });
      const result = await response.json();

      refreshNewsletters();
      queryClient.invalidateQueries({ queryKey: ['/api/newsletter-stats'] });
      toast({
        title: `${itemLabel} Scheduled`,
        description: `Your ${itemLabel.toLowerCase()} will be sent on ${new Date(scheduledAt).toLocaleString()}.`,
      });
      onClose();
      onSuccess?.();
    } catch (error: any) {
      toast({
        title: t("newsletter.sendWizard.toastScheduleFailed", "Scheduling Failed"),
        description: error.message || `Failed to schedule ${itemLabel.toLowerCase()}`,
        variant: "destructive",
      });
    } finally {
      setIsScheduling(false);
      setSendAuthToken(null);
    }
  };

  // Handle send confirmation verification (password or 2FA)
  const handleConfirmationVerify = async () => {
    if (!confirmationCredential.trim()) return;
    setIsVerifyingCredential(true);
    try {
      const body: Record<string, string> = {};
      if (sendConfirmationStatus?.method === '2fa') {
        body.totpCode = confirmationCredential;
      } else {
        body.password = confirmationCredential;
      }

      const response = await apiRequest('POST', '/api/newsletters/verify-send-auth', body);
      const result = await response.json();

      if (result.sendAuthToken) {
        setSendAuthToken(result.sendAuthToken);
        setShowSendConfirmation(false);
        setConfirmationCredential("");

        // Retry the pending action with the token
        if (pendingSendAction === "send") {
          handleSendNow(result.sendAuthToken);
        } else if (pendingSendAction === "schedule") {
          handleScheduleSend(result.sendAuthToken);
        }
        setPendingSendAction(null);
      }
    } catch (error: any) {
      toast({
        title: t("newsletter.sendWizard.verificationFailed", "Verification Failed"),
        description: error.message || t("newsletter.sendWizard.verificationFailedDesc", "Incorrect password or 2FA code. Please try again."),
        variant: "destructive",
      });
    } finally {
      setIsVerifyingCredential(false);
    }
  };

  const getMinDate = () => {
    const now = new Date();
    return now.toISOString().split('T')[0];
  };

  const getMinTime = () => {
    if (!scheduleDate) return "";
    const now = new Date();
    const selectedDate = new Date(scheduleDate);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (selectedDate.getTime() === today.getTime()) {
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes() + 5).padStart(2, '0');
      return `${hours}:${minutes}`;
    }
    return "00:00";
  };

  const isScheduleValid = () => {
    if (!scheduleDate || !scheduleTime) return false;
    const scheduled = new Date(`${scheduleDate}T${scheduleTime}`);
    return scheduled > new Date();
  };

  const handleSendLater = async () => {
    if (!newsletterId) return;
    setIsSavingLater(true);
    try {
      const segmentData = getSegmentData();
      if (!segmentData) return;
      if (!locked) await apiRequest('PUT', `/api/newsletters/${newsletterId}`, {
        recipientType: segmentData.recipientType,
        selectedContactIds: segmentData.selectedContactIds,
        selectedTagIds: segmentData.selectedTagIds,
        status: 'ready_to_send',
        ...reviewSettings,
      });
      refreshNewsletters();
      queryClient.invalidateQueries({ queryKey: ['/api/newsletter-stats'] });
      toast({
        title: t("newsletter.sendWizard.toastSavedForLater", "Saved for Later"),
        description: `Your ${itemLabel.toLowerCase()} is ready to send. You can send it anytime from the list.`,
      });
      onClose();
      onSuccess?.();
      setLocation(returnPath);
    } catch (error: any) {
      toast({
        title: t("newsletter.sendWizard.toastSaveError", "Error"),
        description: error.message || `Failed to save ${itemLabel.toLowerCase()}`,
        variant: "destructive",
      });
    } finally {
      setIsSavingLater(false);
    }
  };

  const isSegment = selectionMode === "segment_list";
  const targetsEveryone = (isSegment ? selectedList?.type : customRecipientType) === "all";
  const recipientCount = isSegment ? selectedList?.contactCount ?? 0
    : customRecipientType === "all" ? activeContactCount ?? 0
    : customRecipientType === "tags" ? selectedTagIds.length : selectedContactIds.length;
  const canContinue = locked || recipientCount > 0 && (isSegment ? !listQuery.isError
    : customRecipientType === "tags" ? !tagQuery.isError && tags.some(tag => tag.contactCount > 0 && selectedTagIds.includes(tag.id))
    : customRecipientType !== "all" || !statsQuery.isError);
  const audienceLabel = isSegment ? selectedList?.name
    : customRecipientType === "all" ? t("newsletter.sendWizard.allActive")
    : customRecipientType === "tags" ? t("newsletter.sendWizard.byTags") : t("newsletter.sendWizard.handpicked");
  // The all-recipient send applies across shops. A scoped count only describes this view.
  const summary = locked && targetsEveryone ? t("newsletter.sendWizard.acrossShops") : targetsEveryone && (audienceShopId || (isSegment && selectedList?.isUniversal))
    ? t("newsletter.sendWizard.acrossShops")
    : !isSegment && customRecipientType === "tags"
      ? t("newsletter.sendWizard.tagCount", { count: recipientCount })
      : t("newsletter.sendWizard.recipientCount", { count: recipientCount });
  const title = newsletterTitle || t("newsletter.sendWizard.untitledNewsletter");
  const sendTitle = t("newsletter.sendWizard.title");

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="tasky-dialog send-wizard flex max-w-none flex-col gap-4 sm:gap-5">
        <DialogHeader className="shrink-0 text-left">
          <div className="flex items-center gap-3 pr-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--lilac)]">
              <Send size={21} />
            </span>
            <div className="min-w-0">
              <DialogTitle>{sendTitle}</DialogTitle>
              <DialogDescription className={`mt-1 text-[13px] ${step === 1 ? "truncate" : "line-clamp-3"}`}
                data-testid="text-review-title" title={title}>{title}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        {!locked && <ol className="send-steps">
          <li aria-current={step === 1 ? "step" : undefined}>
            <span>{step === 1 ? 1 : <Check size={14} strokeWidth={3} />}</span>
            {t("newsletter.sendWizard.stepSelectRecipients")}
          </li>
          <li aria-current={step === 2 ? "step" : undefined}>
            <span>2</span>{t("newsletter.sendWizard.stepReviewSend")}
          </li>
        </ol>}

        {step === 1 && (
          <>
            <RecipientPicker
              mode={selectionMode} onModeChange={setSelectionMode}
              lists={segmentLists} listQuery={listQuery}
              listId={selectedSegmentListId} onListChange={setSelectedSegmentListId}
              recipientType={customRecipientType} onTypeChange={setCustomRecipientType}
              tags={tags} tagQuery={tagQuery}
              selectedTags={selectedTagIds} onTagsChange={setSelectedTagIds}
              selectedContacts={selectedContactIds} onContactsChange={setSelectedContactIds}
              activeCount={activeContactCount} statsQuery={statsQuery} shopId={audienceShopId}
            />
            <DialogFooter className="shrink-0 flex-col items-center gap-3 border-t pt-4 sm:justify-between">
              <div role="status" className="flex min-w-0 max-w-full items-center gap-2 text-[13px] text-muted-foreground">
                <Users size={16} className="shrink-0" />
                {canContinue ? (
                  <>
                    {isSegment && <span className="truncate" title={audienceLabel}>{audienceLabel} ·</span>}
                    <strong className="shrink-0 text-foreground">{summary}</strong>
                  </>
                ) : isSegment ? t("newsletter.sendWizard.pickSegment")
                  : customRecipientType === "tags" ? t("newsletter.sendWizard.pickTags")
                  : t("newsletter.sendWizard.noneSelected")}
              </div>
              <div className="flex w-full shrink-0 gap-2 sm:w-auto">
                <Button variant="outline" className="flex-1" onClick={onClose} data-testid="button-cancel-wizard">
                  {t("newsletter.sendWizard.cancel")}
                </Button>
                <Button className="send-primary flex-1" onClick={handleGoToReview}
                  disabled={!canContinue || isCheckingModeration} data-testid="button-continue-wizard">
                  {isCheckingModeration ? <><Loader2 className="animate-spin" />{t("newsletter.sendWizard.checking")}</>
                    : <>{t("newsletter.sendWizard.continue")}<ArrowRight /></>}
                </Button>
              </div>
            </DialogFooter>
          </>
        )}

        {step === 2 && (
          <>
            <div className="flex min-h-0 flex-col gap-4 overflow-y-auto [&>*]:shrink-0">
              <div className="rounded-2xl border p-4 sm:p-5">
                <div className="space-y-3 sm:space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="recipient-icon bg-[var(--blue)]"><Users size={19} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground" data-testid="badge-recipient-type">
                        {isSegment ? t("newsletter.sendWizard.segmentList") : t("newsletter.sendWizard.customSelection")}
                      </p>
                      <strong>{audienceLabel}</strong>
                    </div>
                    <strong className="text-right text-[13px]" data-testid="text-recipient-count">{summary}</strong>
                  </div>
                  {isPromotion && <p className="text-[13px] text-muted-foreground">{t("newsletter.sendWizard.marketingNotice")}</p>}
                  {targetsEveryone && <p className="text-[13px] text-muted-foreground">{t("newsletter.sendWizard.allShopsNotice")}</p>}
                  {!isSegment && customRecipientType === "tags" && (
                    <div className="flex flex-wrap gap-1.5">
                      {tags.filter(tag => selectedTagIds.includes(tag.id)).map(tag => (
                        <Badge key={tag.id} variant="secondary">{tag.name}</Badge>
                      ))}
                    </div>
                  )}
                  {!locked && !showSchedulePicker && onReactionsEnabledChange && (
                    <>
                      <Separator />
                      <label className="flex cursor-pointer items-center gap-2">
                        <Smile size={17} />
                        <span className="flex-1">{t("newsletter.sendWizard.enableReactions")}</span>
                        <Switch checked={reactionsEnabled} onCheckedChange={onReactionsEnabledChange}
                          className="data-[state=checked]:bg-foreground dark:[&>span]:bg-background dark:data-[state=unchecked]:bg-muted-foreground" data-testid="toggle-reactions-enabled" />
                      </label>
                    </>
                  )}
                  {!locked && !showSchedulePicker && onPublishToBlogChange && (
                    <>
                      <Separator />
                      <label className="flex cursor-pointer items-center gap-2">
                        <Globe size={17} className="shrink-0" />
                        <span className="flex-1">
                          {t("newsletter.sendWizard.publishToBlog")}
                          <span className="mt-0.5 block text-xs text-muted-foreground">{t("newsletter.sendWizard.publishToBlogDesc")}</span>
                        </span>
                        <Switch checked={publishToBlog} onCheckedChange={onPublishToBlogChange}
                          className="data-[state=checked]:bg-foreground dark:[&>span]:bg-background dark:data-[state=unchecked]:bg-muted-foreground" data-testid="toggle-publish-to-blog" />
                      </label>
                    </>
                  )}
                </div>
              </div>

              {/* Schedule picker */}
              {showSchedulePicker && canProceed && !requiresReview && (
                <div className="rounded-2xl border bg-muted p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="h-4 w-4" />
                      <p className="text-sm font-medium text-foreground">{t("newsletter.sendWizard.scheduleSend", "Schedule Send")}</p>
                    </div>
                    <button
                      aria-label={t("common.close")}
                      onClick={() => setShowSchedulePicker(false)}
                      className="p-1 rounded hover:bg-blue-100 dark:hover:bg-blue-800/40 transition-colors"
                    >
                      <X className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground mb-3">
                    {t("newsletter.sendWizard.localTime")}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="min-w-0">
                      <label htmlFor="newsletter-schedule-date" className="text-xs font-medium text-muted-foreground mb-1 block">{t("newsletter.sendWizard.dateLabel", "Date")}</label>
                      <Input
                        type="date"
                        autoFocus
                        id="newsletter-schedule-date"
                        value={scheduleDate}
                        onChange={(e) => setScheduleDate(e.target.value)}
                        min={getMinDate()}
                        className="text-sm"
                      />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="newsletter-schedule-time" className="text-xs font-medium text-muted-foreground mb-1 block">{t("newsletter.sendWizard.timeLabel", "Time")}</label>
                      <Input
                        type="time"
                        id="newsletter-schedule-time"
                        value={scheduleTime}
                        onChange={(e) => setScheduleTime(e.target.value)}
                        min={getMinTime()}
                        className="text-sm"
                      />
                    </div>
                  </div>
                  {scheduleDate && scheduleTime && (
                    <p className="text-xs text-blue-600 dark:text-blue-400 mt-2">
                      {t("newsletter.sendWizard.willBeSentOn", "Will be sent on {{date}}", { date: new Date(`${scheduleDate}T${scheduleTime}`).toLocaleString(undefined, {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })})}
                    </p>
                  )}
                </div>
              )}

              {!showSchedulePicker && (
                <div className="flex items-center gap-2.5 rounded-xl bg-[var(--yellow)] px-4 py-3 text-[13px] font-semibold">
                  {requiresReview ? <ShieldCheck className="shrink-0" size={17} /> : <AlertTriangle className="shrink-0" size={17} />}
                  {reviewError ? "Could not verify sending requirements. Reopen this window to retry."
                    : selfReview ? "You cannot review your own newsletter. Ask an administrator to choose another reviewer."
                    : !canSend && review.data?.enabled === false ? "You can save this newsletter for someone with sending permission."
                    : !verified ? "Checking review requirements…"
                    : requiresReview ? t("newsletter.sendWizard.reviewerApprovalRequired") : t("newsletter.sendWizard.sendWarning")}
                </div>
              )}
            </div>

            <Separator className="flex-shrink-0" />

            <DialogFooter className="send-actions shrink-0 gap-2 sm:justify-between">
              <Button
                variant="outline"
                onClick={() => { if (locked && !showSchedulePicker) onClose(); else { setShowSchedulePicker(false); if (!locked) setStep(1); } }}
                data-testid="button-back-to-step1"
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                {t("newsletter.sendWizard.back", "Back")}
              </Button>
              <div className="flex gap-2 flex-shrink-0">
                {canProceed && !requiresReview && (
                  showSchedulePicker ? (
                    <Button
                      onClick={() => handleScheduleSend()}
                      disabled={!canContinue || isScheduling || !isScheduleValid()}
                      className="send-primary"
                      data-testid="button-confirm-schedule"
                    >
                      {isScheduling ? (
                        <span className="flex items-center gap-1.5">
                          <span className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          {t("newsletter.sendWizard.scheduling", "Scheduling...")}
                        </span>
                      ) : (
                        <>
                          <CalendarClock className="h-4 w-4 mr-1.5" />
                          {t("newsletter.sendWizard.confirmSchedule", "Confirm Schedule")}
                        </>
                      )}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => setShowSchedulePicker(true)}
                      disabled={isSavingLater || isSending}
                      data-testid="button-schedule-send"
                    >
                      <CalendarClock className="h-4 w-4 mr-1.5" />
                      {t("newsletter.sendWizard.schedule")}
                    </Button>
                  )
                )}
                {!locked && !showSchedulePicker && (
                  <Button
                    variant="outline"
                    onClick={handleSendLater}
                    disabled={!canContinue || isSavingLater || isSending || isScheduling}
                    data-testid="button-send-later"
                  >
                    {isSavingLater ? (
                      <span className="flex items-center gap-1.5">
                        <span className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        {t("newsletter.sendWizard.saving", "Saving...")}
                      </span>
                    ) : (
                      <>
                        <Clock className="h-4 w-4 mr-1.5" />
                        {t("newsletter.sendWizard.saveForLater")}
                      </>
                    )}
                  </Button>
                )}
                {canProceed && !showSchedulePicker && (
                  <Button
                    onClick={() => handleSendNow()}
                    disabled={!canContinue || isSending || isSavingLater || isScheduling}
                    className="send-primary"
                    data-testid="button-send-now"
                  >
                    {isSending ? (
                      <span className="flex items-center gap-1.5">
                        <span className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        {requiresReview ? t("newsletter.sendWizard.submitting", "Submitting...") : t("newsletter.sendWizard.sending", "Sending...")}
                      </span>
                    ) : requiresReview ? (
                      <>
                        <ShieldCheck className="h-4 w-4 mr-1.5" />
                        {t("newsletter.sendWizard.submitForReview", "Submit for Review")}
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-1.5" />
                        {t("newsletter.sendWizard.sendNow", "Send Now")}
                      </>
                    )}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>

      {/* Content moderation violations dialog */}
      <AlertDialog open={showModerationDialog} onOpenChange={setShowModerationDialog}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              {t("newsletter.moderation.title", "Content Issue Detected")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-left">
              {t("newsletter.moderation.description", "Your newsletter contains content that violates our content policy. Please go back to the editor and remove the following issues before sending.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="max-h-[300px] overflow-y-auto space-y-3 py-2">
            {(() => {
              const grouped = moderationViolations.reduce<Record<string, ModerationViolation[]>>((acc, v) => {
                (acc[v.categoryLabel] ||= []).push(v);
                return acc;
              }, {});
              return Object.entries(grouped).map(([category, violations]) => (
                <div key={category} className="rounded-lg border border-destructive/20 bg-destructive/5 p-3">
                  <p className="text-sm font-semibold text-destructive mb-1.5">{category}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {violations.map((v, i) => (
                      <Badge key={i} variant="outline" className="text-xs border-destructive/30 text-destructive">
                        {v.matchedTerm}
                      </Badge>
                    ))}
                  </div>
                </div>
              ));
            })()}
          </div>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => {
              setShowModerationDialog(false);
              setModerationViolations([]);
            }}>
              {t("newsletter.moderation.goBack", "Go Back and Fix Content")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Send confirmation dialog (password / 2FA) */}
      <AlertDialog open={showSendConfirmation} onOpenChange={(open) => {
        if (!open) {
          setShowSendConfirmation(false);
          setConfirmationCredential("");
          setPendingSendAction(null);
        }
      }}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              {sendConfirmationStatus?.method === '2fa' ? (
                <Fingerprint className="h-5 w-5 text-violet-600" />
              ) : (
                <KeyRound className="h-5 w-5 text-blue-600" />
              )}
              {sendConfirmationStatus?.method === '2fa'
                ? t("newsletter.sendConfirm.title2fa", "Enter 2FA Code")
                : t("newsletter.sendConfirm.titlePassword", "Confirm Password")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-left">
              {sendConfirmationStatus?.method === '2fa'
                ? t("newsletter.sendConfirm.desc2fa", "Your organization requires 2FA verification before sending newsletters. Enter your authenticator code to continue.")
                : t("newsletter.sendConfirm.descPassword", "Your organization requires identity verification before sending newsletters. Enter your account password to continue.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <Label htmlFor="send-confirm-input" className="text-sm font-medium mb-2 block">
              {sendConfirmationStatus?.method === '2fa'
                ? t("newsletter.sendConfirm.label2fa", "6-digit code")
                : t("newsletter.sendConfirm.labelPassword", "Account password")}
            </Label>
            <Input
              id="send-confirm-input"
              type={sendConfirmationStatus?.method === '2fa' ? 'text' : 'password'}
              inputMode={sendConfirmationStatus?.method === '2fa' ? 'numeric' : undefined}
              maxLength={sendConfirmationStatus?.method === '2fa' ? 6 : undefined}
              pattern={sendConfirmationStatus?.method === '2fa' ? '[0-9]*' : undefined}
              placeholder={sendConfirmationStatus?.method === '2fa' ? '000000' : ''}
              value={confirmationCredential}
              onChange={(e) => setConfirmationCredential(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && confirmationCredential.trim()) {
                  handleConfirmationVerify();
                }
              }}
              autoFocus
              disabled={isVerifyingCredential}
            />
          </div>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setShowSendConfirmation(false);
                setConfirmationCredential("");
                setPendingSendAction(null);
              }}
              disabled={isVerifyingCredential}
            >
              {t("common.cancel", "Cancel")}
            </Button>
            <Button
              onClick={handleConfirmationVerify}
              disabled={!confirmationCredential.trim() || isVerifyingCredential}
            >
              {isVerifyingCredential ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("newsletter.sendConfirm.verifying", "Verifying...")}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  {t("newsletter.sendConfirm.verify", "Verify & Continue")}
                </span>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
