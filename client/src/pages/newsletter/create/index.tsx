import { useCampaignSender } from "@/hooks/useCampaignSender";
import { NotificationBell } from "@/components/ui/notification-bell";
import { specificBusinessType } from "@shared/businessTypes";
import { refreshNewsletters } from "@/hooks/useNewsletterReview";
import { useCompanyProfile } from "@/hooks/useCompanyProfile";
import { usePermissions } from "@/hooks/usePermissions";
import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, lazy, Suspense } from "react";
// Lazy load editor implementations to avoid loading both bundles
import { documentSchema, missingContent, missingDestination, missingPreviewContent, template, type NewsletterV1 } from "@shared/newsletterV1";
import { v2DocumentSchema, type NewsletterV2 } from "@shared/newsletterV2";
import { v3DocumentSchema, type NewsletterV3 } from "@shared/newsletterV3";
const LazyNewsletterStudio = lazy(() => import("@/components/newsletter/editor-v2/NewsletterEditor"));
const LazyNewsletterV1 = lazy(() => import("@/components/newsletter/editor-v1/NewsletterEditor"));
import { restoreStockPhotos } from "@/components/newsletter/restoreStockPhotos";
import { legacyToV1 } from "@/components/newsletter/editor-v1/legacyDraft";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_NEWSLETTER_EDITOR, NEWSLETTER_EDITORS, type NewsletterEditorType } from "@shared/newsletterEditors";
import { Monitor, Smartphone, Mail, Save, Loader2, X, Rocket, Eye } from "lucide-react";
import { PromotionPicker } from "@/components/promotions/PromotionPicker";
import type { AttachedPromotion } from "@shared/promotionTypeTheme";
import { SendPreviewDialog } from "@/components/SendPreviewDialog";
import { SendNewsletterWizardModal } from "@/components/SendNewsletterWizardModal";
import { wrapInEmailPreview } from "@/utils/email-preview-wrapper";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLocation, useParams } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAppSelector } from "@/store";
import { useAuth } from "@/hooks/useAuth";
import { useDefaultNewsletterTheme } from "@/hooks/useDefaultNewsletterTheme";
import { useCampaign } from "@/hooks/useCampaign";
import { useLanguage } from "@/hooks/useLanguage";
import phoneMockup from "@assets/phone_14.svg";
import { ZippSymbol } from "@/components/ZippLogo";
import "@/components/newsletter/newsletter.css";
import "@/components/tasky-forms.css";
import "./create.css";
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

const AUTOSAVE_INTERVAL = 20000;

function NewsletterEmailClientPreviewDialog({
  open,
  onOpenChange,
  previewMode,
  onPreviewModeChange,
  previewHtml,
  title,
  subject,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  previewMode: "desktop" | "mobile";
  onPreviewModeChange: (mode: "desktop" | "mobile") => void;
  previewHtml: string;
  title: string;
  subject: string;
}) {
  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const previewResizeObserverRef = useRef<ResizeObserver | null>(null);

  // Size the preview iframe to its content and hide its own scrollbar, so the
  // email scrolls only via the surrounding device frame. Re-measures as
  // late-loading images change the document height (otherwise content gets cut).
  const handlePreviewIframeLoad = useCallback((minHeight: number) => {
    const iframe = previewIframeRef.current;
    const doc = iframe?.contentDocument;
    if (!iframe || !doc?.body) return;

    if (!doc.getElementById("np-hide-scrollbar")) {
      const style = doc.createElement("style");
      style.id = "np-hide-scrollbar";
      style.textContent =
        "html,body{scrollbar-width:none;-ms-overflow-style:none;}" +
        "html::-webkit-scrollbar,body::-webkit-scrollbar{display:none;width:0;height:0;}";
      doc.head?.appendChild(style);
    }

    const resize = () => {
      if (previewIframeRef.current !== iframe || iframe.contentDocument !== doc) return;
      const body = doc.body;
      const height = Math.max(body.scrollHeight, body.offsetHeight);
      const nextHeight = `${Math.max(height, minHeight)}px`;
      if (iframe.style.height !== nextHeight) iframe.style.height = nextHeight;
    };
    resize();

    doc.querySelectorAll("img").forEach((img) => {
      if (!img.complete) img.addEventListener("load", resize, { once: true });
    });

    previewResizeObserverRef.current?.disconnect();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => {
        requestAnimationFrame(() => {
          if (iframe.contentDocument === doc) resize();
        });
      });
      observer.observe(doc.body);
      previewResizeObserverRef.current = observer;
    }
  }, []);

  // The dialog unmounts the iframe on close while the create page stays mounted.
  // Stop observing that detached document before it can trigger more layout work.
  useEffect(() => {
    if (!open) return;
    return () => {
      previewResizeObserverRef.current?.disconnect();
      previewResizeObserverRef.current = null;
    };
  }, [open]);

  const { itemLabel } = useCampaign();
  const displayTitle = title.trim() || itemLabel;
  const displaySubject = subject.trim() || displayTitle || itemLabel + " preview";
  const sender = useCampaignSender(open);
  const senderDetails = (
    <div className="break-words">
      <div><span className="font-medium text-gray-500">From:</span> {sender.from}</div>
      {sender.replyTo && <div><span className="font-medium text-gray-500">Reply to:</span> {sender.replyTo}</div>}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-[900px] max-h-[95vh] flex flex-col p-0">
        <DialogHeader className="px-4 pt-4 pb-2 sm:px-6 sm:pt-6 flex-shrink-0">
          <DialogTitle className="text-lg sm:text-xl">Email Client Preview</DialogTitle>
          <DialogDescription className="text-sm">
            This is how your {itemLabel.toLowerCase()} will appear in an email client.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-center gap-1 px-4 sm:px-6 pb-2 flex-shrink-0">
          <Button
            variant={previewMode === "desktop" ? "default" : "outline"}
            size="sm"
            onClick={() => onPreviewModeChange("desktop")}
            className="text-xs"
          >
            <Monitor className="w-3.5 h-3.5 mr-1" />
            Desktop
          </Button>
          <Button
            variant={previewMode === "mobile" ? "default" : "outline"}
            size="sm"
            onClick={() => onPreviewModeChange("mobile")}
            className="text-xs"
          >
            <Smartphone className="w-3.5 h-3.5 mr-1" />
            Mobile
          </Button>
        </div>
        <div className="px-4 pb-4 sm:px-6 sm:pb-6 flex justify-center items-start overflow-auto flex-1 min-h-0">
          {previewMode === "mobile" ? (
            <div
              className="relative mx-auto w-full max-w-[340px] transition-all duration-300"
              style={{ aspectRatio: "436 / 878" }}
            >
              <img
                src={phoneMockup}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute inset-0 w-full h-full pointer-events-none select-none z-20"
              />
              <div
                className="absolute overflow-y-auto overflow-x-hidden bg-white text-slate-900 z-10 select-none scrollbar-hide"
                style={{
                  top: "4.04%",
                  left: "6.84%",
                  right: "6.46%",
                  bottom: "2.71%",
                  borderRadius: "12.7% / 5.86%",
                  scrollbarWidth: "none",
                  msOverflowStyle: "none",
                  WebkitOverflowScrolling: "touch",
                } as React.CSSProperties}
              >
                <div className="h-10 shrink-0 bg-gray-50" />
                <div className="bg-white px-3 py-2 border-b text-xs text-gray-600 space-y-0.5">
                  {senderDetails}
                  <div><span className="font-medium text-gray-500">To:</span> Subscriber</div>
                  <div><span className="font-medium text-gray-500">Subject:</span> {displaySubject}</div>
                </div>
                <iframe
                  ref={previewIframeRef}
                  srcDoc={previewHtml}
                  title={itemLabel + " mobile email preview"}
                  className="w-full border-0"
                  style={{
                    minHeight: "600px",
                    pointerEvents: "none",
                  }}
                  sandbox="allow-same-origin"
                  onLoad={() => handlePreviewIframeLoad(600)}
                />
              </div>
            </div>
          ) : (
            <div
              className="border rounded-lg shadow-inner bg-gray-100 transition-all duration-300 dark:bg-gray-800 dark:border-gray-700"
              style={{ width: "100%", maxWidth: "800px" }}
            >
              <div className="bg-gray-200 px-3 py-2 flex items-center gap-2 text-xs text-gray-500 border-b dark:bg-gray-700 dark:text-gray-400 dark:border-gray-600">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                  <div className="w-2.5 h-2.5 rounded-full bg-green-400" />
                </div>
                <div className="flex-1 text-center truncate">
                  {itemLabel} - {displayTitle}
                </div>
              </div>
              <div className="bg-white px-3 py-2 border-b text-xs text-gray-600 space-y-0.5 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-600">
                {senderDetails}
                <div><span className="font-medium text-gray-500">To:</span> Subscriber</div>
                <div><span className="font-medium text-gray-500">Subject:</span> {displaySubject}</div>
              </div>
              <iframe
                ref={previewIframeRef}
                srcDoc={previewHtml}
                title={itemLabel + " email preview"}
                className="w-full border-0"
                style={{
                  minHeight: "700px",
                  pointerEvents: "none",
                }}
                sandbox="allow-same-origin"
                onLoad={() => handlePreviewIframeLoad(700)}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function NewsletterCreatePage() {
  const params = useParams<{ id?: string }>();
  const editId = params?.id;
  const isEditMode = !!editId;

  const { t, emailType, basePath, detailPath, itemLabel, isPromotion } = useCampaign();

  const [attachedPromotion, setAttachedPromotion] = useState<AttachedPromotion>();
  const [editorDoc, setEditorDoc] = useState<NewsletterV1 | NewsletterV2 | NewsletterV3>(() => template(isPromotion ? "Showcase" : "Letter"));
  const documentRef = useRef(editorDoc);
  const [v1Copy, setV1Copy] = useState<NewsletterV1>();
  const [copying, setCopying] = useState(false);
  const [documentError, setDocumentError] = useState(false);
  const [writing, setWriting] = useState(false);
  const [rendering, setRendering] = useState(false);
  const renderedHtml = useRef("");
  const loadedId = useRef<string | null>(null);
  const saving = useRef(false);
  const [isClient, setIsClient] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [emailClientPreviewOpen, setEmailClientPreviewOpen] = useState(false);
  const [emailClientPreviewMode, setEmailClientPreviewMode] = useState<"mobile" | "desktop">("desktop");
  const [emailClientPreviewHtml, setEmailClientPreviewHtml] = useState("");
  const [, setLocation] = useLocation();
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [hasPendingPrompt, setHasPendingPrompt] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newsletterId, setNewsletterId] = useState<string | null>(editId || null);
  const newsletterIdRef = useRef<string | null>(newsletterId);
  useEffect(() => { newsletterIdRef.current = newsletterId; }, [newsletterId]);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const titleRef = useRef(title);
  const subjectRef = useRef(subject);
  useEffect(() => {
    titleRef.current = title;
  }, [title]);
  useEffect(() => {
    subjectRef.current = subject;
  }, [subject]);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [showSendWizard, setShowSendWizard] = useState(false);
  const [dataReady, setDataReady] = useState(!isEditMode);
  const [initialRecipientType, setInitialRecipientType] = useState<"all" | "selected" | "tags">("all");
  const [initialSelectedContactIds, setInitialSelectedContactIds] = useState<string[]>([]);
  const [initialSelectedTagIds, setInitialSelectedTagIds] = useState<string[]>([]);
  const [reactionsEnabled, setReactionsEnabled] = useState(true);
  const [publishToBlog, setPublishToBlog] = useState(!isPromotion);
  const [titleError, _setTitleError] = useState(false);
  const setTitleError = _setTitleError;
  const titleInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  useLanguage();
  const queryClient = useQueryClient();

  // Read ?editor= query param (set by the editor picker modal when creating a new newsletter)
  const queryEditorType = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('editor');
    // "v2" already identifies legacy Studio drafts. Manual v2 shares the
    // manual document format and only changes the promotional AI workflow.
    if (isPromotion && val === "manual-v2") return val;
    // The experimental HTML editor is opt-in, never the default.
    if (val === 'v3') return val;
    return NEWSLETTER_EDITORS.includes(val as NewsletterEditorType) ? val as NewsletterEditorType : null;
  }, [isPromotion]);

  // When editing an existing newsletter, detect which editor it was originally created with
  // so we always reopen it in the correct editor.
  const [detectedEditorType, setDetectedEditorType] = useState<NewsletterEditorType | "v3" | "manual-v2" | null>(null);

  // Priority: existing newsletter detected type > query param from picker modal > default
  const requestedEditor = isEditMode ? detectedEditorType : queryEditorType;
  const editorType = requestedEditor === "manual-v2" ? "v1" : requestedEditor || DEFAULT_NEWSLETTER_EDITOR;
  const htmlManual = isPromotion && requestedEditor === "manual-v2";
  const studio = editorType === 'v2' || editorType === 'v3';

  const { user, isLoading: loadingUser } = useAuth();
  const { hasPermission } = usePermissions();
  const { defaultTheme, isLoading: loadingTheme, saveDefaultTheme } = useDefaultNewsletterTheme(user?.id);
  const selectedShop = useAppSelector(state => state.shop.selectedShopId);
  const { data: company, isLoading: loadingBusinessType } = useCompanyProfile(
    editorType === "v1" || (editorType === "v3" && !isEditMode && editorDoc.editor !== "v3"),
  );
  const businessType = specificBusinessType(company?.businessType);

  // Load existing newsletter when editing
  const { data: existingNewsletter, isLoading: isLoadingNewsletter } = useQuery({
    queryKey: ['/api/newsletters', editId],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/newsletters/${editId}`);
      return response.json();
    },
    enabled: isEditMode,
  });

  // A draft opened from All Shops still has a shop of its own.
  const editorShopId = selectedShop ?? existingNewsletter?.newsletter?.shopId;

  // Populate state from existing newsletter
  useEffect(() => {
    if (existingNewsletter?.newsletter) {
      const nl = existingNewsletter.newsletter;
      // A save invalidates this query. Never reset the live editor from a background refetch.
      if (loadedId.current === nl.id) return;
      loadedId.current = nl.id;
      setTitle(nl.title || "");
      setSubject(nl.subject || "");
      setNewsletterId(nl.id);
      setAttachedPromotion(undefined);
      const { parsed, legacyHtml, needsPhotos } = restoreStockPhotos(nl.puckData, nl.content ?? "");
      if (needsPhotos) {
        toast({ title: "This draft needs new photos", description: parsed?.editor === "v2"
          ? "Use Add photos or Swap photos to refresh the images from the previous library."
          : "Choose a replacement for each unavailable stock photo or remove it before sending." });
      }
      const offer = parsed?.attachedPromotion;
      if (typeof offer?.title === "string" && typeof offer?.html === "string") setAttachedPromotion(offer);
      try {
        // Reopen the draft in the editor that created it. Drafts from the retired
        // Notion-like and Classic (Puck) editors, or with no editor data, open in v1.
        const schema = parsed?.editor === 'v3' ? v3DocumentSchema
          : parsed?.editor === 'v2' ? v2DocumentSchema
          : parsed?.editor === 'v1' ? documentSchema : null;
        const restored = schema ? schema.parse(parsed) : legacyToV1(legacyHtml);
        setDetectedEditorType(restored.editor === "v1" && restored.manualVersion === "v2" ? "manual-v2" : restored.editor);
        documentRef.current = restored;
        setEditorDoc(restored);
      } catch {
        setDocumentError(true);
        return;
      }
      // Populate recipient data for the send wizard
      if (nl.recipientType) {
        setInitialRecipientType(nl.recipientType as "all" | "selected" | "tags");
      }
      if (nl.selectedContactIds) {
        setInitialSelectedContactIds(nl.selectedContactIds);
      }
      if (nl.selectedTagIds) {
        setInitialSelectedTagIds(nl.selectedTagIds);
      }
      // Load reactions preference
      if (nl.reactionsEnabled !== undefined && nl.reactionsEnabled !== null) {
        setReactionsEnabled(nl.reactionsEnabled);
      }
      // Load publish to blog preference
      if (nl.publishToBlog !== undefined && nl.publishToBlog !== null) {
        setPublishToBlog(nl.publishToBlog);
      }
      setDataReady(true);
    }
  }, [existingNewsletter]);

  // Block editing newsletters that are pending review, sending, or already sent
  useEffect(() => {
    if (existingNewsletter?.newsletter) {
      const status = existingNewsletter.newsletter.status;
      if (['pending_review', 'sending', 'sent'].includes(status)) {
        toast({
          title: "Cannot edit",
          description: status === 'pending_review'
            ? "This email is pending review and cannot be edited. Recall it from review first."
            : "This email has already been sent and cannot be edited.",
          variant: "destructive",
        });
        setLocation(`${detailPath}/${existingNewsletter.newsletter.id}`);
      }
    }
  }, [existingNewsletter]);

  // Fetch the tenant's master email design (same as Management > Email Design)
  const { data: emailDesign, isLoading: loadingDesign } = useQuery<{
    companyName: string;
    headerMode?: string;
    logoUrl?: string;
    logoSize?: string;
    logoAlignment?: string;
    bannerUrl?: string;
    showCompanyName?: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    fontFamily: string;
    headerText?: string;
    footerText?: string;
    socialLinks?: { facebook?: string; twitter?: string; instagram?: string; linkedin?: string } | string;
  }>({
    queryKey: ["/api/master-email-design"],
    queryFn: async () => {
      const response = await fetch('/api/master-email-design', { credentials: 'include' });
      if (!response.ok) throw new Error('Failed to fetch email design');
      return response.json();
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const publisher = String(emailDesign?.showCompanyName ?? true) === 'true' ? emailDesign?.companyName : undefined;

  // A new newsletter opens on the user's default theme. Wait for it so the
  // editor never appears with one design and then swaps it for another.
  const [started, setStarted] = useState(isEditMode);
  useEffect(() => {
    if (started || loadingUser || loadingTheme) return;
    // The studio reads the default itself. Only v1 starts from a finished document.
    const initialTheme = defaultTheme ?? (isPromotion ? "market" : undefined);
    if (editorType !== "v1" || !initialTheme) {
      setStarted(true);
      return;
    }
    if (loadingDesign) return;
    let active = true;
    import("@/components/newsletter/editor-v1/Templates").then(({ themedTemplate }) => {
      if (!active) return;
      const starter = themedTemplate(initialTheme, publisher, isPromotion);
      documentRef.current = starter;
      setEditorDoc(starter);
    }).catch(error => console.error("Couldn't apply the default theme:", error))
      .finally(() => { if (active) setStarted(true); });
    return () => { active = false; };
  }, [started, loadingUser, loadingTheme, loadingDesign, editorType, defaultTheme, publisher, isPromotion]);
  const editorReady = dataReady && started;

  const getHtmlContent = useCallback(() => renderedHtml.current, []);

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
  }, [emailDesign?.socialLinks]);

  const buildEmailClientPreviewHtml = useCallback(() => {
    const bodyHtml = getHtmlContent() + (attachedPromotion?.html ?? "");

    return wrapInEmailPreview(bodyHtml, {
      companyName: emailDesign?.companyName || '',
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
  }, [emailDesign, getHtmlContent, parsedSocialLinks, attachedPromotion]);

  const previewDocument = async (send: boolean) => {
    const snapshot = documentRef.current;
    try {
      if (send && snapshot.editor === "v1") {
        const issue = missingPreviewContent(snapshot);
        if (issue) throw new Error(issue);
      }
      setRendering(true);
      const response = await apiRequest("POST", `/api/newsletters/editor-${snapshot.editor}/render`, snapshot);
      const { html } = await response.json();
      if (snapshot !== documentRef.current) throw new Error("The draft changed. Open the preview again.");
      renderedHtml.current = html;
      if (send) setPreviewOpen(true);
      else openEmailClientPreview();
    } catch (error) {
      toast({ title: "Preview failed", description: (error as Error).message, variant: "destructive" });
    } finally {
      setRendering(false);
    }
  };

  const openEmailClientPreview = useCallback(() => {
    setEmailClientPreviewHtml(buildEmailClientPreviewHtml());
    setEmailClientPreviewMode("desktop");
    setEmailClientPreviewOpen(true);
  }, [buildEmailClientPreviewHtml]);

  useEffect(() => {
    if (emailClientPreviewOpen) {
      setEmailClientPreviewHtml(buildEmailClientPreviewHtml());
    }
  }, [buildEmailClientPreviewHtml, emailClientPreviewOpen]);

  const serializeDraft = useCallback((snapshot: typeof editorDoc) => JSON.stringify({
    ...snapshot, ...(htmlManual ? { manualVersion: "v2" } : {}), attachedPromotion,
  }), [htmlManual, attachedPromotion]);

  // Save newsletter to database (create or update)
  // Returns true on success, false on validation failure. Throws on API error.
  const saveToDatabase = useCallback(async (status: 'draft' | 'ready_to_send' | 'scheduled' = 'draft', { silent = false }: { silent?: boolean } = {}) => {
    if (saving.current) return false;
    const snapshot = documentRef.current;
    if (snapshot.editor !== editorType) return false;
    if (snapshot.editor === "v1") {
      const issue = !documentSchema.safeParse(snapshot).success
        ? "Check image, button and social URLs. Use complete http or https links."
        : status !== "draft" && missingContent(snapshot);
      if (issue) {
        toast({ title: "Check the " + itemLabel.toLowerCase(), description: issue, variant: "destructive" });
        return false;
      }
    }
    // The server renders the email from this exact snapshot before persisting.
    const puckDataJson = serializeDraft(snapshot);
    const currentTitle = titleRef.current.trim();
    if (!currentTitle) {
      if (!silent) {
        setTitleError(true);
        toast({
          title: t("newsletter.create.validationError", "Validation Error"),
          description: t("newsletter.create.titleRequired", "Newsletter Name is required"),
          variant: "destructive",
        });
      }
      return false;
    }
    setTitleError(false);
    const currentSubject = subjectRef.current.trim() || currentTitle;

    saving.current = true;
    setIsSaving(true);
    const originalSubject = subjectRef.current;
    try {
      const currentId = newsletterIdRef.current;
      const response = await apiRequest(currentId ? 'PUT' : 'POST', currentId ? `/api/newsletters/${currentId}` : '/api/newsletters', {
        title: currentTitle,
        subject: currentSubject,
        puckData: puckDataJson,
        status,
        ...(currentId ? { reactionsEnabled, publishToBlog } : { emailType }),
      });
      const result = await response.json();
      if (!currentId) {
        newsletterIdRef.current = result.id;
        setNewsletterId(result.id);
      }
      refreshNewsletters();
      queryClient.invalidateQueries({ queryKey: ['/api/newsletter-stats'] });
      if (snapshot !== documentRef.current || titleRef.current.trim() !== currentTitle || originalSubject !== subjectRef.current) {
        toast({ title: "Earlier changes saved", description: "Save your latest edits before continuing." });
        return false;
      }
      setHasUnsavedChanges(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 4000);
      return result;
    } catch (error: any) {
      toast({
        title: t("newsletter.create.saveFailed", "Save Failed"),
        description: error.message || t("newsletter.create.saveFailedDesc", "Failed to save newsletter"),
        variant: "destructive",
      });
      throw error;
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }, [reactionsEnabled, publishToBlog, toast, queryClient, editorType, emailType, serializeDraft]);

  async function openV1Copy() {
    if (!v1Copy || saving.current || copying || writing || rendering) return;
    setCopying(true);
    try {
      // Keep the original v3 draft separate from the editable copy.
      if (hasUnsavedChanges || !newsletterIdRef.current) {
        if (!await saveToDatabase("draft")) return;
      }
      const response = await apiRequest("POST", "/api/newsletters", {
        title: titleRef.current.trim(), subject: subjectRef.current.trim(), emailType,
        status: "draft", puckData: JSON.stringify({ ...v1Copy, attachedPromotion }),
      }, { shopId: editorShopId });
      const copy = await response.json();
      refreshNewsletters();
      queryClient.invalidateQueries({ queryKey: ["/api/newsletter-stats"] });
      setV1Copy(undefined);
      setLocation(`${basePath}/create/${copy.id}`);
    } catch (error) {
      toast({ title: "Couldn’t open the v1 copy", description: (error as Error).message, variant: "destructive" });
    } finally {
      setCopying(false);
    }
  }

  const handleSaveDraft = useCallback(async () => {
    try {
      const result = await saveToDatabase('draft');
      // The studio shows the save state inline. A toast covers its mobile preview controls.
      if (result && !studio) {
        toast({ title: t("newsletter.create.draftSaved", "Draft Saved"), description: t("newsletter.create.draftSavedDesc", "Newsletter draft saved successfully.") });
      }
    } catch {
      // Error already handled in saveToDatabase
    }
  }, [saveToDatabase, toast, studio]);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Auto-save to database periodically — only for existing newsletters.
  // New newsletters must be explicitly saved first (via "Save Draft") to avoid
  // creating orphan "Untitled Newsletter" records on every editor open.
  useEffect(() => {
    if (!hasUnsavedChanges || !newsletterId) return;
    const interval = setInterval(async () => {
      try {
        await saveToDatabase('draft', { silent: true });
      } catch {
        // Silent fail on auto-save
      }
    }, AUTOSAVE_INTERVAL);
    return () => clearInterval(interval);
  }, [hasUnsavedChanges, newsletterId, saveToDatabase]);

  // Prompt text isn't part of the saved draft. Protect it without triggering autosave.
  const warnBeforeUnload = hasUnsavedChanges || hasPendingPrompt || (editorType === "v3" && writing);
  useLayoutEffect(() => {
    if (!warnBeforeUnload) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [warnBeforeUnload]);

  // Intercept in-app link clicks
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handler = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement).closest("a");
      if (!anchor || !anchor.href) return;
      try {
        const url = new URL(anchor.href, window.location.origin);
        if (url.origin === window.location.origin && url.pathname !== window.location.pathname) {
          e.preventDefault();
          e.stopPropagation();
          setPendingNavigation(url.pathname);
          setShowExitDialog(true);
        }
      } catch { /* ignore invalid URLs */ }
    };
    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  }, [hasUnsavedChanges]);

  // Browser back button guard
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    window.history.pushState(null, "", window.location.href);
    const handlePopState = () => {
      window.history.pushState(null, "", window.location.href);
      setPendingNavigation("__back__");
      setShowExitDialog(true);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [hasUnsavedChanges]);

  const handlePublish = useCallback(async () => {
    // Validate required fields
    const currentTitle = titleRef.current.trim();
    const currentSubject = subjectRef.current.trim();
    
    if (!currentTitle) {
      setTitleError(true);
      toast({
        title: t("newsletter.create.validationError", "Validation Error"),
        description: t("newsletter.create.titleRequired", "Newsletter Name is required"),
        variant: "destructive",
      });
      return;
    }
    setTitleError(false);

    if (!currentSubject) {
      toast({
        title: t("newsletter.create.validationError", "Validation Error"),
        description: t("newsletter.create.subjectRequired", "Email Subject Line is required"),
        variant: "destructive",
      });
      return;
    }

    try {
      if (!await saveToDatabase('ready_to_send')) return;
      setHasUnsavedChanges(false);
      setShowSendWizard(true);
    } catch {
      // Error handled in saveToDatabase
    }
  }, [saveToDatabase]);

  const handleSegmentSelected = async (segmentData: {
    segmentListId: string | null;
    recipientType: "all" | "selected" | "tags";
    selectedContactIds: string[];
    selectedTagIds: string[];
  }) => {
    if (!newsletterId) return;
    try {
      await apiRequest('PUT', `/api/newsletters/${newsletterId}`, {
        recipientType: segmentData.recipientType,
        selectedContactIds: segmentData.selectedContactIds,
        selectedTagIds: segmentData.selectedTagIds,
      });
      refreshNewsletters();
      queryClient.invalidateQueries({ queryKey: ['/api/newsletter-stats'] });
      toast({ title: t("newsletter.create.recipientsSelected", "Recipients Selected"), description: t("newsletter.create.recipientsSaved", "Your newsletter recipients have been saved.") });
      setShowSendWizard(false);
      setLocation(basePath);
    } catch (error: any) {
      toast({
        title: t("newsletter.create.error", "Error"),
        description: error.message || t("newsletter.create.errorSaveRecipients", "Failed to save recipients"),
        variant: "destructive",
      });
    }
  };

  const handleConfirmExit = useCallback(() => {
    setHasUnsavedChanges(false);
    setShowExitDialog(false);
    _setTitleError(false);
    const nav = pendingNavigation;
    setPendingNavigation(null);
    if (nav === "__back__") {
      window.history.go(-2);
    } else if (nav) {
      setLocation(nav);
    }
  }, [pendingNavigation, setLocation]);

  const [savingAndExiting, setSavingAndExiting] = useState(false);
  const handleSaveAndExit = useCallback(async () => {
    setSavingAndExiting(true);
    try {
      if (await saveToDatabase("draft")) {
        handleConfirmExit();
        return;
      }
    } catch {
      // Error already handled in saveToDatabase
    } finally {
      setSavingAndExiting(false);
    }
    // The save didn't go through (e.g. missing name): stay so the user can fix it.
    setShowExitDialog(false);
    setPendingNavigation(null);
  }, [saveToDatabase, handleConfirmExit]);

  const handleCancelExit = useCallback(() => {
    setShowExitDialog(false);
    setPendingNavigation(null);
  }, []);

  if (documentError) return (
    <main className="newsletter-shell nc-editor">
      <div className="nc-loading flex-col gap-3" role="alert">
        This {itemLabel.toLowerCase()} draft could not be opened safely. Your saved {itemLabel.toLowerCase()} is unchanged.
        <button className="nc-btn" onClick={() => setLocation(basePath)}>{t("newsletter.view.backToNewsletters")}</button>
      </div>
    </main>
  );

  if (!isClient || (isEditMode && isLoadingNewsletter)) {
    return (
      <main className="newsletter-shell nc-editor">
        <div className="nc-loading">
          <Loader2 size={32} className="animate-spin" />
        </div>
      </main>
    );
  }

  const closeEditor = () => {
    if (hasUnsavedChanges) {
      setPendingNavigation(basePath);
      setShowExitDialog(true);
    } else {
      setLocation(basePath);
    }
    _setTitleError(false);
  };

  const saveState = isSaving ? "saving" : justSaved ? "saved" : hasUnsavedChanges ? "unsaved" : undefined;

  /** The Tasky bar across the top of every editor state: where you are, the actions, and close. */
  const topBar = (actions?: React.ReactNode) => (
    <header className="nc-top">
      <div className="nc-crumb">
        <ZippSymbol className="nc-symbol" />
        <span className="nc-section">{t("newsletter.create.newsletterSection", "Newsletters")}</span>
        <span className="nc-sep" aria-hidden>/</span>
        <strong data-testid="text-editor-title" title={title}>
          {title.trim() || (isEditMode
            ? t("newsletter.create.editNewsletter", "Edit newsletter")
            : t("newsletter.create.newNewsletter", "New newsletter"))}
        </strong>
      </div>
      {actions && <div className="nc-actions">{actions}</div>}
      <NotificationBell />
      <button type="button" className="nc-close" onClick={closeEditor} title="Close editor" aria-label="Close editor" data-testid="button-close">
        <X size={18} />
      </button>
    </header>
  );

  const changePromotion = (offer?: AttachedPromotion) => {
    setAttachedPromotion(offer);
    setJustSaved(false);
    setHasUnsavedChanges(true);
  };

  const exitDialog = (
    <AlertDialog open={showExitDialog} onOpenChange={open => { if (!savingAndExiting) setShowExitDialog(open); }}>
      <AlertDialogContent className="tasky-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("newsletter.create.leavePage", "Leave Page?")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("newsletter.create.leaveDesc", "You have unsaved changes. If you leave now, your draft will be permanently deleted. Are you sure you want to continue?")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={handleCancelExit} disabled={savingAndExiting}>{t("newsletter.create.stay", "Stay on Page")}</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirmExit} disabled={savingAndExiting} className="bg-red-600 hover:bg-red-700 text-white">{t("newsletter.create.leaveDiscard", "Leave & Discard")}</AlertDialogAction>
          <AlertDialogAction
            onClick={e => { e.preventDefault(); void handleSaveAndExit(); }}
            disabled={savingAndExiting || isSaving}
            data-testid="button-save-draft-exit"
          >
            {savingAndExiting && <Loader2 size={15} className="mr-2 animate-spin" />}
            {t("newsletter.create.saveDraftExit", "Save Draft & Exit")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return (
    <>
      <main className="newsletter-shell nc-editor" data-editor={editorType} data-promotion={isPromotion || undefined}>
        {topBar(editorReady && (!studio || editorDoc.editor === editorType) ? (
          <>
            <span className="nc-status" role="status" data-state={saveState}>
              {isSaving ? t("newsletter.create.saving", "Saving...") : justSaved ? t("newsletter.create.saved", "Saved") : hasUnsavedChanges ? t("newsletter.create.unsavedChanges", "Unsaved changes") : ""}
            </span>
            <PromotionPicker
              addLabel={isPromotion ? t("promotionCampaign.addTemplate") : undefined}
              className={attachedPromotion ? "nc-btn nc-peach" : "nc-btn"}
              current={attachedPromotion}
              onSelect={changePromotion}
              onRemove={() => changePromotion()}
              disabled={isSaving || rendering || writing}
            />
            <button type="button" className="nc-btn nc-blue" disabled={rendering || writing} onClick={() => previewDocument(false)} title={t("newsletter.create.preview", "Preview")} data-testid="button-preview">
              <Eye size={15} />
              <span className="nc-label">{t("newsletter.create.preview", "Preview")}</span>
            </button>
            {hasPermission("newsletters.send") && <button type="button" className="nc-btn nc-lilac" disabled={rendering || writing} onClick={() => previewDocument(true)} title={t("newsletter.create.sendPreview", "Send Preview")} data-testid="button-send-preview">
              <Mail size={15} />
              <span className="nc-label">{t("newsletter.create.sendPreview", "Send Preview")}</span>
            </button>}
            <button type="button" className="nc-btn nc-green" onClick={handleSaveDraft} disabled={isSaving || writing} title={t("newsletter.create.saveDraft", "Save Draft")} data-testid="button-save-draft">
              {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              <span className="nc-label">{t("newsletter.create.saveDraft", "Save Draft")}</span>
            </button>
            <button type="button" className="nc-btn nc-primary" disabled={isSaving || writing} onClick={handlePublish} data-testid="button-ready">
              <Rocket size={15} />
              {t("newsletter.create.ready", "Ready")}
            </button>
          </>
        ) : undefined)}

        <div className="nc-body">
          <Suspense fallback={
            <div className="nc-loading">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          }>
            {!editorReady ? (
              <div className="nc-loading">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : studio ? (
              <LazyNewsletterStudio
                promotion={isPromotion || undefined}
                shopId={editorShopId}
                version={editorType}
                businessType={businessType}
                loadingBusinessType={loadingBusinessType}
                suggestionScope={JSON.stringify([user?.id, user?.tenantId, editorShopId, businessType])}
                onCopyToV1={setV1Copy}
                draft={editorDoc.editor === "v3" ? { title, subject, html: editorDoc.html, manualEdits: editorDoc.manualEdits }
                  : editorDoc.editor === "v2" ? { title, subject, letter: editorDoc } : undefined}
                publisher={publisher}
                defaultTheme={defaultTheme}
                onDefaultTheme={saveDefaultTheme}
                writing={writing}
                onWriting={setWriting}
                onPromptPending={editorType === "v3" ? setHasPendingPrompt : undefined}
                disabled={isSaving || rendering}
                onChange={draft => {
                  const next = "html" in draft
                    ? { editor: "v3" as const, html: draft.html, manualEdits: draft.manualEdits }
                    : { ...draft.letter, editor: "v2" as const };
                  documentRef.current = next;
                  setEditorDoc(next);
                  titleRef.current = draft.title;
                  subjectRef.current = draft.subject;
                  setTitle(draft.title);
                  setSubject(draft.subject);
                  setJustSaved(false);
                  setHasUnsavedChanges(true);
                }}
              />
            ) : editorType === 'v1' && editorDoc.editor === 'v1' ? (
              <LazyNewsletterV1
                htmlManual={htmlManual}
                socialProfile={company?.socialLinks}
                promotion={isPromotion || undefined}
                shopId={editorShopId}
                publisher={publisher}
                defaultTheme={defaultTheme}
                onDefaultTheme={saveDefaultTheme}
                document={editorDoc}
                onChange={next => {
                  documentRef.current = next;
                  setEditorDoc(next);
                  setJustSaved(false);
                  setHasUnsavedChanges(true);
                }}
                title={title}
                subject={subject}
                titleError={titleError}
                onTitle={value => {
                  setTitle(value);
                  if (value.trim()) setTitleError(false);
                  setJustSaved(false);
                  setHasUnsavedChanges(true);
                }}
                onSubject={value => {
                  setSubject(value);
                  setJustSaved(false);
                  setHasUnsavedChanges(true);
                }}
              />
            ) : null}
          </Suspense>
        </div>
      </main>
      <NewsletterEmailClientPreviewDialog
        open={emailClientPreviewOpen}
        onOpenChange={setEmailClientPreviewOpen}
        previewMode={emailClientPreviewMode}
        onPreviewModeChange={setEmailClientPreviewMode}
        previewHtml={emailClientPreviewHtml}
        title={title}
        subject={subject}
      />
      <SendPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        linkWarning={previewOpen && editorDoc.editor === "v1" ? missingDestination(editorDoc) : undefined}
        getHtmlContent={getHtmlContent}
        subject={subject || title || itemLabel + " preview"}
        getPuckData={() => serializeDraft(documentRef.current)}
      />
      <SendNewsletterWizardModal
        isOpen={showSendWizard}
        onClose={() => setShowSendWizard(false)}
        onSuccess={() => { setHasUnsavedChanges(false); setLocation(basePath); }}
        newsletterId={newsletterId}
        newsletterTitle={titleRef.current || `Untitled ${itemLabel.toLowerCase()}`}
        newsletterReviewStatus={existingNewsletter?.newsletter?.reviewStatus}
        shopId={existingNewsletter?.newsletter?.shopId || null}
        onSegmentSelected={handleSegmentSelected}
        initialRecipientType={initialRecipientType}
        initialSelectedContactIds={initialSelectedContactIds}
        initialSelectedTagIds={initialSelectedTagIds}
        reactionsEnabled={reactionsEnabled}
        onReactionsEnabledChange={setReactionsEnabled}
        publishToBlog={publishToBlog}
        onPublishToBlogChange={setPublishToBlog}
        itemLabel={itemLabel}
        returnPath={basePath}
      />
      <AlertDialog open={!!v1Copy} onOpenChange={open => { if (!open && !copying) setV1Copy(undefined); }}>
        <AlertDialogContent className="tasky-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Edit a copy in Editor v1?</AlertDialogTitle>
            <AlertDialogDescription>
              We’ll save your v3 draft and open a separate copy with the same layout.
              Edit text, images and sections, or drop new blocks directly into the design.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={copying}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={copying || isSaving} onClick={event => {
              event.preventDefault();
              void openV1Copy();
            }}>
              {copying ? "Creating copy…" : "Open v1 copy"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {exitDialog}
    </>
  );
}
