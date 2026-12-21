import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, lazy, Suspense } from "react";
// Lazy load editor implementations to avoid loading both bundles
import { documentSchema, missingContent, template, type NewsletterV1 } from "@shared/newsletterV1";
import { v2DocumentSchema, type NewsletterV2 } from "@shared/newsletterV2";
import { v3DocumentSchema, type NewsletterV3 } from "@shared/newsletterV3";
const LazyNewsletterStudio = lazy(() => import("@/components/newsletter/editor-v2/NewsletterEditor"));
const LazyNewsletterV1 = lazy(() => import("@/components/newsletter/editor-v1/NewsletterEditor"));
const LazyNotionEditor = lazy(() => import("@/components/NotionLikeEditor"));
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_NEWSLETTER_EDITOR, NEWSLETTER_EDITORS, type NewsletterEditorType } from "@shared/newsletterEditors";
import { Monitor, Smartphone, Mail, Save, Loader2, X, Rocket, Eye, Sparkles, ChevronDown, RefreshCw, Type, ArrowLeftToLine, Check } from "lucide-react";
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
import { transformTitleAndSubject, type NewsletterMetaTransformAction } from "@/lib/aiApi";
import { normalizeAiHtml } from "@/lib/aiHtmlNormalization";
import { useAppSelector } from "@/store";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import phoneMockup from "@assets/phone_14.svg";
import logo from "@assets/logo.png";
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

/**
 * Remove "Photo by … (on Unsplash|Pexels)" attribution from notion-editor HTML.
 * Defensive: covers newsletters created before the server stopped emitting credits.
 */
function stripNotionPhotoCredits(html: string): string {
  if (!html) return html;
  let out = html;
  out = out.replace(/<figcaption[^>]*>[^<]*photo\s+by[^<]*<\/figcaption>/gi, '');
  out = out.replace(/<figure[^>]*>\s*(<img[^>]*>)\s*<\/figure>/gi, '<p>$1</p>');
  out = out.replace(/<p[^>]*>\s*Photo\s+by\s+[^<]*?<\/p>/gi, '');
  out = out.replace(/\s*(?:—|–|-|·|\|)?\s*Photo\s+by\s+[^<.]*?(?:\s+on\s+(?:Unsplash|Pexels))?\s*(?=<\/p>|<br\s*\/?>)/gi, '');
  return out;
}

function TitleSubjectAiMenu({
  processingAction,
  onTransform,
  t,
  surface,
}: {
  processingAction: NewsletterMetaTransformAction | null;
  onTransform: (action: NewsletterMetaTransformAction, instruction?: string) => void;
  t: (key: string, fallback: string) => string;
  surface: {
    controlBg: string;
    controlBorder: string;
    chromeHover: string;
    text: string;
    textSoft: string;
    textMuted: string;
    cardBg: string;
    border: string;
  };
}) {
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const isProcessing = Boolean(processingAction);
  const canApplyDirection = direction.trim().length >= 3 && !isProcessing;
  const actions: Array<{ action: NewsletterMetaTransformAction; label: string; icon: React.ReactNode }> = [
    { action: "regenerate", label: t("newsletter.create.aiMeta.regenerate", "Regenerate"), icon: <RefreshCw size={14} /> },
    { action: "formal", label: t("newsletter.create.aiMeta.formal", "More formal"), icon: <Type size={14} /> },
    { action: "casual", label: t("newsletter.create.aiMeta.casual", "Less formal"), icon: <Sparkles size={14} /> },
    { action: "shorten", label: t("newsletter.create.aiMeta.shorten", "Shorter"), icon: <ArrowLeftToLine size={14} /> },
  ];

  useEffect(() => {
    if (isProcessing) setOpen(true);
  }, [isProcessing]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={menuRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => {
          if (!isProcessing) setOpen((value) => !value);
        }}
        disabled={isProcessing}
        title={t("newsletter.create.aiMeta.button", "Generate title & subject with AI")}
        aria-label={t("newsletter.create.aiMeta.button", "Generate title & subject with AI")}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '5px',
          height: '30px',
          padding: '0 9px',
          border: `1px solid ${open ? surface.controlBorder : 'transparent'}`,
          borderRadius: '999px',
          background: open ? surface.controlBg : 'transparent',
          color: open ? surface.text : surface.textMuted,
          cursor: isProcessing ? 'default' : 'pointer',
          opacity: isProcessing ? 0.7 : 1,
          fontSize: '12px',
          fontWeight: 600,
          lineHeight: 1,
          whiteSpace: 'nowrap',
        }}
      >
        {isProcessing ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
        <span>{t("newsletter.create.aiMeta.ai", "AI")}</span>
        <ChevronDown size={12} />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: '300px',
            maxWidth: 'calc(100vw - 32px)',
            padding: '8px',
            border: `1px solid ${surface.border}`,
            borderRadius: '10px',
            background: surface.cardBg,
            boxShadow: '0 18px 48px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(15, 23, 42, 0.02)',
            zIndex: 60,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '6px 8px 8px', color: surface.text, fontSize: '12px', fontWeight: 700 }}>
            <Sparkles size={14} />
            <span>{t("newsletter.create.aiMeta.menuTitle", "Title & subject")}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '4px' }}>
            {actions.map((item) => (
              <button
                key={item.action}
                type="button"
                disabled={isProcessing}
                onClick={() => onTransform(item.action)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  height: '34px',
                  padding: '0 9px',
                  border: '1px solid transparent',
                  borderRadius: '7px',
                  background: 'transparent',
                  color: surface.textSoft,
                  cursor: isProcessing ? 'default' : 'pointer',
                  opacity: isProcessing ? 0.55 : 1,
                  fontSize: '12px',
                  fontWeight: 600,
                  textAlign: 'left',
                }}
                onMouseEnter={(event) => { if (!isProcessing) event.currentTarget.style.background = surface.chromeHover; }}
                onMouseLeave={(event) => { event.currentTarget.style.background = 'transparent'; }}
              >
                {processingAction === item.action ? <Loader2 size={14} className="animate-spin" /> : item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const nextDirection = direction.trim();
              if (!nextDirection || isProcessing) return;
              onTransform("custom", nextDirection);
              setDirection("");
            }}
            style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: '6px', marginTop: '8px', paddingTop: '8px', borderTop: `1px solid ${surface.border}` }}
          >
            <input
              value={direction}
              onChange={(event) => setDirection(event.target.value)}
              disabled={isProcessing}
              placeholder={t("newsletter.create.aiMeta.directionPlaceholder", "Tell AI how to rewrite...")}
              style={{
                width: '100%',
                minWidth: 0,
                height: '34px',
                padding: '0 10px',
                border: `1px solid ${surface.controlBorder}`,
                borderRadius: '7px',
                background: surface.controlBg,
                color: surface.text,
                fontSize: '13px',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={!canApplyDirection}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                height: '34px',
                padding: '0 9px',
                border: `1px solid ${surface.controlBorder}`,
                borderRadius: '7px',
                background: surface.controlBg,
                color: surface.text,
                cursor: canApplyDirection ? 'pointer' : 'default',
                opacity: canApplyDirection ? 1 : 0.5,
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              {processingAction === "custom" ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              {t("newsletter.create.aiMeta.apply", "Apply")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function NewsletterEmailClientPreviewDialog({
  open,
  onOpenChange,
  previewMode,
  onPreviewModeChange,
  previewHtml,
  title,
  subject,
  senderName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  previewMode: "desktop" | "mobile";
  onPreviewModeChange: (mode: "desktop" | "mobile") => void;
  previewHtml: string;
  title: string;
  subject: string;
  senderName: string;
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

  const displayTitle = title.trim() || "Newsletter";
  const displaySubject = subject.trim() || displayTitle || "Newsletter Preview";
  const displaySender = senderName.trim() || "Your Business";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-[900px] max-h-[95vh] flex flex-col p-0">
        <DialogHeader className="px-4 pt-4 pb-2 sm:px-6 sm:pt-6 flex-shrink-0">
          <DialogTitle className="text-lg sm:text-xl">Email Client Preview</DialogTitle>
          <DialogDescription className="text-sm">
            This is how your newsletter will appear in an email client.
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
                  <div><span className="font-medium text-gray-500">From:</span> {displaySender}</div>
                  <div><span className="font-medium text-gray-500">To:</span> Subscriber</div>
                  <div><span className="font-medium text-gray-500">Subject:</span> {displaySubject}</div>
                </div>
                <iframe
                  ref={previewIframeRef}
                  srcDoc={previewHtml}
                  title="Newsletter mobile email preview"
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
                  Newsletter - {displayTitle}
                </div>
              </div>
              <div className="bg-white px-3 py-2 border-b text-xs text-gray-600 space-y-0.5 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-600">
                <div><span className="font-medium text-gray-500">From:</span> {displaySender}</div>
                <div><span className="font-medium text-gray-500">To:</span> Subscriber</div>
                <div><span className="font-medium text-gray-500">Subject:</span> {displaySubject}</div>
              </div>
              <iframe
                ref={previewIframeRef}
                srcDoc={previewHtml}
                title="Newsletter email preview"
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

  // Detect email type from URL path: /advertise/create → 'advertise', else 'newsletter'
  const emailType = window.location.pathname.startsWith('/advertise') ? 'advertise' : 'newsletter';
  const basePath = emailType === 'advertise' ? '/advertise' : '/newsletter';

  const [attachedPromotion, setAttachedPromotion] = useState<AttachedPromotion>();
  const [editorDoc, setEditorDoc] = useState<NewsletterV1 | NewsletterV2 | NewsletterV3>(() => template());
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
  const [publishToBlog, setPublishToBlog] = useState(true);
  const [titleError, _setTitleError] = useState(false);
  const setTitleError = _setTitleError;
  const titleInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  // Editor chrome colours: the Tasky palette from newsletter.css, which follows the theme.
  const editorSurface = {
    appBg: "var(--nl-surface)",
    chromeBg: "var(--nl-panel)",
    chromeHover: "var(--nl-surface)",
    border: "var(--nl-line)",
    text: "var(--nl-ink)",
    textSoft: "var(--nl-ink)",
    textMuted: "var(--nl-muted)",
    cardBg: "var(--nl-panel)",
    controlBg: "var(--nl-panel)",
    controlBorder: "var(--nl-line)",
  };

  // Stable key for the Notion editor — locked at mount time so auto-save
  // (which sets newsletterId from null → real id) never remounts the editor.
  const editorKeyRef = useRef<string>(`${editId || 'new'}-loaded`);

  // Read ?editor= query param (set by the editor picker modal when creating a new newsletter)
  const queryEditorType = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('editor');
    // The experimental HTML editor is opt-in, never the default.
    if (val === 'v3') return val;
    return NEWSLETTER_EDITORS.includes(val as NewsletterEditorType) ? val as NewsletterEditorType : null;
  }, []);

  // When editing an existing newsletter, detect which editor it was originally created with
  // so we always reopen it in the correct editor.
  const [detectedEditorType, setDetectedEditorType] = useState<NewsletterEditorType | "v3" | null>(null);

  // Priority: existing newsletter detected type > query param from picker modal > default
  const editorType = isEditMode && detectedEditorType
    ? detectedEditorType
    : isEditMode ? 'notion' : queryEditorType || DEFAULT_NEWSLETTER_EDITOR;

  const studio = editorType === 'v2' || editorType === 'v3';
  const usesRenderer = editorType === 'v1' || studio;

  const { user } = useAuth();
  const selectedShop = useAppSelector(state => state.shop.selectedShopId);
  const { data: businessType, isLoading: loadingBusinessType } = useQuery({
    queryKey: ["/api/company", "business-type", user?.tenantId ?? user?.id],
    enabled: !!user && editorType === "v3" && !isEditMode && editorDoc.editor !== "v3",
    queryFn: async ({ signal }): Promise<string | null> => {
      const response = await apiRequest("GET", "/api/company", undefined, { signal });
      const company = await response.json();
      return company.businessType?.trim() || null;
    },
    retry: false,
  });

  // State for notion editor HTML content
  const [notionHtmlContent, setNotionHtmlContent] = useState<string>("");
  // Whether the AI is rewriting the title + subject from the editor content
  const [metaAiAction, setMetaAiAction] = useState<NewsletterMetaTransformAction | null>(null);
  const generatingMeta = Boolean(metaAiAction);

  // Load existing newsletter when editing
  const { data: existingNewsletter, isLoading: isLoadingNewsletter } = useQuery({
    queryKey: ['/api/newsletters', editId],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/newsletters/${editId}`);
      return response.json();
    },
    enabled: isEditMode,
  });

  // Drafts from the retired Classic (Puck) editor, and older drafts with no editor
  // data, open in the Notion-like editor from their last saved email HTML.
  const openLegacyDraft = (html: unknown) => {
    setDetectedEditorType('notion');
    setNotionHtmlContent(typeof html === "string" ? normalizeAiHtml(stripNotionPhotoCredits(html)) : "");
  };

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
      if (nl.puckData) {
        try {
          const parsed = JSON.parse(nl.puckData);
          const offer = parsed?.attachedPromotion;
          if (typeof offer?.title === "string" && typeof offer?.html === "string") setAttachedPromotion(offer);
          // Detect which editor created this newsletter and always reopen with that editor
          if (parsed?.editor === 'v1' || parsed?.editor === 'v2' || parsed?.editor === 'v3') {
            const schema = parsed.editor === 'v3' ? v3DocumentSchema
              : parsed.editor === 'v2' ? v2DocumentSchema : documentSchema;
            const restored = schema.safeParse(parsed);
            if (!restored.success) {
              setDocumentError(true);
              return;
            }
            setDetectedEditorType(restored.data.editor);
            documentRef.current = restored.data;
            setEditorDoc(restored.data);
          } else if (typeof parsed?.notionHtml === "string") {
            setDetectedEditorType('notion');
            setNotionHtmlContent(normalizeAiHtml(stripNotionPhotoCredits(parsed.notionHtml)));
          } else {
            openLegacyDraft(nl.content);
          }
        } catch {
          // puckData was invalid JSON
          openLegacyDraft(nl.content);
        }
      } else {
        // Historical drafts without an editor marker predate Editor v1.
        openLegacyDraft(nl.content);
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
            ? "This newsletter is pending review and cannot be edited. Recall it from review first."
            : "This newsletter has already been sent and cannot be edited.",
          variant: "destructive",
        });
        setLocation(`/newsletters/${existingNewsletter.newsletter.id}`);
      }
    }
  }, [existingNewsletter]);

  // Fetch the tenant's master email design (same as Management > Email Design)
  const { data: emailDesign } = useQuery<{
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

  const getHtmlContent = useCallback(() => {
    if (usesRenderer) return renderedHtml.current;
    return normalizeAiHtml(notionHtmlContent);
  }, [notionHtmlContent, usesRenderer]);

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
        const issue = missingContent(snapshot);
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

  // Rewrite BOTH the newsletter title and the subject line from the main editor content
  // and the current field values. The subject prompt stays optimized to read like editorial
  // newsletter content (not marketing) so it avoids spam / Promotions-folder cues.
  const handleTransformMeta = useCallback(async (action: NewsletterMetaTransformAction = "regenerate", instruction?: string) => {
    if (generatingMeta) return;

    const html = getHtmlContent();
    const plainText = (html || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (plainText.length < 20 && !title.trim() && !subject.trim()) {
      toast({
        title: t("newsletter.create.aiMeta.notEnoughTitle", "Not enough content"),
        description: t("newsletter.create.aiMeta.notEnoughDesc", "Add some content to the editor before generating with AI."),
        variant: "destructive",
      });
      return;
    }

    const nextInstruction = instruction?.trim();
    if (action === "custom" && !nextInstruction) {
      toast({
        title: t("newsletter.create.aiMeta.directionRequiredTitle", "Add a direction"),
        description: t("newsletter.create.aiMeta.directionRequiredDesc", "Tell AI how to rewrite the title and subject first."),
        variant: "destructive",
      });
      return;
    }

    setMetaAiAction(action);
    try {
      const res = await transformTitleAndSubject({
        content: html,
        title,
        subject,
        action,
        instruction: nextInstruction,
      });
      if (res.success && (res.title || res.subject)) {
        if (res.title) {
          setTitle(res.title);
          setTitleError(false);
        }
        if (res.subject) {
          setSubject(res.subject);
        }
        setHasUnsavedChanges(true);
      } else {
        toast({
          title: t("newsletter.create.aiMeta.failedTitle", "Generation failed"),
          description: res.error || t("newsletter.create.aiMeta.failedDesc", "Could not generate. Please try again."),
          variant: "destructive",
        });
      }
    } finally {
      setMetaAiAction(null);
    }
  }, [generatingMeta, getHtmlContent, subject, title, toast, t]);

  // Save newsletter to database (create or update)
  // Returns true on success, false on validation failure. Throws on API error.
  const saveToDatabase = useCallback(async (status: 'draft' | 'ready_to_send' | 'scheduled' = 'draft', { silent = false }: { silent?: boolean } = {}) => {
    const normalizedNotionHtml = editorType === 'notion' ? normalizeAiHtml(notionHtmlContent) : "";
    if (saving.current) return false;
    const snapshot = documentRef.current;
    if (usesRenderer && snapshot.editor !== editorType) return false;
    if (usesRenderer && snapshot.editor === "v1") {
      const issue = !documentSchema.safeParse(snapshot).success
        ? "Check image and button URLs. Use complete http or https links."
        : status !== "draft" && missingContent(snapshot);
      if (issue) {
        toast({ title: "Check the newsletter", description: issue, variant: "destructive" });
        return false;
      }
    }
    // The server renders the email from this exact snapshot before persisting.
    const htmlContent = usesRenderer ? undefined : normalizedNotionHtml;
    const puckDataJson = JSON.stringify({ ...(usesRenderer ? snapshot : { notionHtml: normalizedNotionHtml }), attachedPromotion });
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
        content: htmlContent,
        puckData: puckDataJson,
        status,
        ...(currentId ? { reactionsEnabled, publishToBlog } : { emailType }),
      });
      const result = await response.json();
      if (!currentId) {
        newsletterIdRef.current = result.id;
        setNewsletterId(result.id);
      }
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
      queryClient.invalidateQueries({ queryKey: ['/api/newsletter-stats'] });
      if (usesRenderer && (snapshot !== documentRef.current || titleRef.current.trim() !== currentTitle || originalSubject !== subjectRef.current)) {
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
  }, [reactionsEnabled, publishToBlog, toast, queryClient, editorType, notionHtmlContent, emailType, usesRenderer, attachedPromotion]);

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
      });
      const copy = await response.json();
      queryClient.invalidateQueries({ queryKey: ["/api/newsletters"] });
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
      queryClient.invalidateQueries({ queryKey: ['/api/newsletters'] });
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
        This newsletter draft could not be opened safely. Your saved newsletter is unchanged.
        <button className="nc-btn" onClick={() => setLocation(basePath)}>Back to newsletters</button>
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

  const isAdvertise = emailType === 'advertise';
  const saveState = isSaving ? "saving" : justSaved ? "saved" : hasUnsavedChanges ? "unsaved" : undefined;

  /** The Tasky bar across the top of every editor state: where you are, the actions, and close. */
  const topBar = (actions?: React.ReactNode) => (
    <header className="nc-top">
      <div className="nc-crumb">
        <span className="nc-mark" aria-hidden style={{ maskImage: `url(${logo})`, WebkitMaskImage: `url(${logo})` }} />
        <span className="nc-section">{isAdvertise ? t("newsletter.create.advertiseSection", "Advertise") : t("newsletter.create.newsletterSection", "Newsletters")}</span>
        <span className="nc-sep" aria-hidden>/</span>
        <strong data-testid="text-editor-title" title={title}>
          {title.trim() || (isEditMode
            ? (isAdvertise ? t("newsletter.create.editAdvertisement", "Edit advertisement") : t("newsletter.create.editNewsletter", "Edit newsletter"))
            : (isAdvertise ? t("newsletter.create.newAdvertisement", "New advertisement") : t("newsletter.create.newNewsletter", "New newsletter")))}
        </strong>
      </div>
      {actions && <div className="nc-actions">{actions}</div>}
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
      <main className="newsletter-shell nc-editor" data-editor={editorType}>
        {topBar(!studio || editorDoc.editor === editorType ? (
          <>
            <span className="nc-status" role="status" data-state={saveState}>
              {isSaving ? t("newsletter.create.saving", "Saving...") : justSaved ? t("newsletter.create.saved", "Saved") : hasUnsavedChanges ? t("newsletter.create.unsavedChanges", "Unsaved changes") : ""}
            </span>
            <PromotionPicker
              className={attachedPromotion ? "nc-btn nc-green" : "nc-btn"}
              current={attachedPromotion}
              onSelect={changePromotion}
              onRemove={() => changePromotion()}
              disabled={isSaving || rendering || writing}
            />
            <button type="button" className="nc-btn" disabled={rendering || writing} onClick={() => usesRenderer ? previewDocument(false) : openEmailClientPreview()} title={t("newsletter.create.preview", "Preview")} data-testid="button-preview">
              <Eye size={15} />
              <span className="nc-label">{t("newsletter.create.preview", "Preview")}</span>
            </button>
            <button type="button" className="nc-btn nc-lilac" disabled={rendering || writing} onClick={() => usesRenderer ? previewDocument(true) : setPreviewOpen(true)} title={t("newsletter.create.sendPreview", "Send Preview")} data-testid="button-send-preview">
              <Mail size={15} />
              <span className="nc-label">{t("newsletter.create.sendPreview", "Send Preview")}</span>
            </button>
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
            {studio ? (
              <LazyNewsletterStudio
                version={editorType}
                businessType={businessType}
                loadingBusinessType={loadingBusinessType}
                suggestionScope={JSON.stringify([user?.id, user?.tenantId, selectedShop, businessType])}
                onCopyToV1={setV1Copy}
                draft={editorDoc.editor === "v3" ? { title, subject, html: editorDoc.html }
                  : editorDoc.editor === "v2" ? { title, subject, letter: editorDoc } : undefined}
                publisher={String(emailDesign?.showCompanyName ?? true) === 'true' ? emailDesign?.companyName : undefined}
                writing={writing}
                onWriting={setWriting}
                onPromptPending={editorType === "v3" ? setHasPendingPrompt : undefined}
                disabled={isSaving || rendering}
                onChange={draft => {
                  const next = "html" in draft
                    ? { editor: "v3" as const, html: draft.html }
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
            ) : editorType === 'notion' ? (
              /* ─── Notion-like TipTap Editor ─── */
              <div className="nc-notion">
                <div className="nc-canvas">
                  {/* Email design chrome wrapper — mirrors the sent email's header and footer */}
                  {(() => {
                    const primaryColor = emailDesign?.primaryColor || '#3B82F6';
                    const companyName = emailDesign?.companyName || '';
                    const logoUrl = emailDesign?.logoUrl;
                    const headerText = emailDesign?.headerText;
                    const footerText = emailDesign?.footerText || '';
                    const socialLinks = parsedSocialLinks;
                    const fontFamily = emailDesign?.fontFamily || 'Arial, Helvetica, sans-serif';
                    const logoSizeMap: Record<string, string> = { small: '64px', medium: '96px', large: '128px', xlarge: '160px' };
                    const logoHeight = logoSizeMap[emailDesign?.logoSize || 'medium'] || '48px';
                    const showName = (emailDesign?.showCompanyName ?? 'true') === 'true';
                    const headerMode = emailDesign?.headerMode || 'logo';
                    const bannerUrl = emailDesign?.bannerUrl;
                    const useBanner = headerMode === 'banner' && !!bannerUrl;
                    const logoAlign = (emailDesign?.logoAlignment || 'center') as 'left' | 'center' | 'right';
                    const logoML = logoAlign === 'center' ? 'auto' : logoAlign === 'right' ? 'auto' : '0';
                    const logoMR = logoAlign === 'center' ? 'auto' : logoAlign === 'right' ? '0' : 'auto';

                    // The email card mirrors the real sent email, so its surface
                    // stays light regardless of the app's light/dark theme.
                    const emailInk = {
                      surface: '#ffffff',
                      titleText: '#111827',
                      metaText: '#6b7280',
                      bodyText: '#334155',
                      border: '#e2e8f0',
                      footerText: '#64748b',
                      footerSubtle: '#94a3b8',
                      shadow: '0 0 0 1px rgba(0,0,0,0.06), 0 4px 12px rgba(0,0,0,0.08)',
                    };

                    return (
                      <div className="nc-stage">
                        {/* Newsletter subject & internal title — separate from the email card */}
                        <div className="nc-meta">
                          <div className="nc-meta-row">
                            <input
                              className="newsletter-create-title-input"
                              type="text"
                              value={title}
                              onChange={(e) => { setTitle(e.target.value); setHasUnsavedChanges(true); if (titleError && e.target.value.trim()) setTitleError(false); }}
                              placeholder="Newsletter Name *"
                              aria-label="Newsletter name"
                              aria-invalid={titleError || undefined}
                              data-testid="input-newsletter-title"
                            />
                            <TitleSubjectAiMenu
                              processingAction={metaAiAction}
                              onTransform={handleTransformMeta}
                              t={t}
                              surface={editorSurface}
                            />
                          </div>
                          <input
                            className="newsletter-create-subject-input"
                            type="text"
                            value={subject}
                            onChange={(e) => { setSubject(e.target.value); setHasUnsavedChanges(true); }}
                            placeholder="Email subject line..."
                            aria-label="Email subject line"
                            data-testid="input-newsletter-subject"
                          />
                        </div>

                        <div className="newsletter-email-canvas" style={{
                          width: '100%',
                          maxWidth: '620px',
                          boxShadow: emailInk.shadow,
                          background: emailInk.surface,
                          margin: '0 auto',
                          fontFamily,
                          borderRadius: '2px',
                        }}>
                          {/* Branded email header */}
                          {useBanner ? (
                            <>
                              <img
                                src={bannerUrl}
                                alt={companyName}
                                style={{ display: 'block', width: '100%', height: 'auto', border: 0 }}
                              />
                              {(showName && companyName || headerText) && (
                                <div style={{
                                  padding: '16px 24px',
                                  textAlign: 'center',
                                  backgroundColor: primaryColor,
                                  color: '#ffffff',
                                }}>
                                  {companyName && showName && (
                                    <h1 style={{
                                      margin: '0 0 4px 0',
                                      fontSize: '24px',
                                      fontWeight: 'bold',
                                      letterSpacing: '-0.025em',
                                      color: '#ffffff',
                                      fontFamily,
                                    }}>
                                      {companyName}
                                    </h1>
                                  )}
                                  {headerText && (
                                    <p style={{
                                      margin: '0 auto',
                                      fontSize: '16px',
                                      opacity: 0.95,
                                      maxWidth: '400px',
                                      lineHeight: '1.5',
                                      color: '#ffffff',
                                    }}>
                                      {headerText}
                                    </p>
                                  )}
                                </div>
                              )}
                            </>
                          ) : (
                            <div style={{
                              padding: '40px 24px',
                              textAlign: logoAlign,
                              backgroundColor: primaryColor,
                              color: '#ffffff',
                            }}>
                              {logoUrl ? (
                                <img
                                  src={logoUrl}
                                  alt={companyName}
                                  style={{ height: logoHeight, width: 'auto', objectFit: 'contain', display: 'block', margin: `0 ${logoMR} 20px ${logoML}` }}
                                />
                              ) : (companyName && showName) ? (
                                <div style={{
                                  height: '48px',
                                  width: '48px',
                                  backgroundColor: 'rgba(255,255,255,0.2)',
                                  borderRadius: '50%',
                                  margin: `0 ${logoMR} 16px ${logoML}`,
                                  lineHeight: '48px',
                                  fontSize: '20px',
                                  fontWeight: 'bold',
                                  color: '#ffffff',
                                  textAlign: 'center',
                                }}>
                                  {companyName.charAt(0)}
                                </div>
                              ) : null}
                              {companyName && showName && (
                                <h1 style={{
                                  margin: '0 0 10px 0',
                                  fontSize: '24px',
                                  fontWeight: 'bold',
                                  letterSpacing: '-0.025em',
                                  color: '#ffffff',
                                  fontFamily,
                                }}>
                                  {companyName}
                                </h1>
                              )}
                              {headerText && (
                                <p style={{
                                  margin: `0 ${logoMR} 0 ${logoML}`,
                                  fontSize: '16px',
                                  opacity: 0.95,
                                  maxWidth: '400px',
                                  lineHeight: '1.5',
                                  color: '#ffffff',
                                }}>
                                  {headerText}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Body content zone — editor lives here */}
                          <div className="notion-editor-embedded" style={{ padding: '20px 24px 32px 24px', fontSize: '16px', lineHeight: '1.625', color: emailInk.bodyText }}>
                            {dataReady ? (
                              <LazyNotionEditor
                                key={editorKeyRef.current}
                                content={notionHtmlContent}
                                onChange={(html) => {
                                  setNotionHtmlContent(normalizeAiHtml(html));
                                  setHasUnsavedChanges(true);
                                }}
                                placeholder={undefined}
                                className="notion-editor-embedded"
                              />
                            ) : (
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}>
                                <Loader2 className="h-8 w-8 animate-spin" style={{ color: editorSurface.textMuted }} />
                              </div>
                            )}
                          </div>

                          {/* Branded email footer */}
                          <div style={{
                            backgroundColor: emailInk.surface,
                            padding: '32px',
                            textAlign: 'center',
                            borderTop: `1px solid ${emailInk.border}`,
                            color: emailInk.footerText,
                          }}>
                            {socialLinks && (socialLinks.facebook || socialLinks.twitter || socialLinks.instagram || socialLinks.linkedin) && (
                              <div style={{ marginBottom: '24px' }}>
                                {[
                                  socialLinks.facebook && 'Facebook',
                                  socialLinks.twitter && 'Twitter',
                                  socialLinks.instagram && 'Instagram',
                                  socialLinks.linkedin && 'LinkedIn',
                                ].filter(Boolean).map((name, i, arr) => (
                                  <span key={name} style={{ color: emailInk.footerText, fontSize: '13px', fontWeight: 500 }}>
                                    {name}{i < arr.length - 1 ? ' | ' : ''}
                                  </span>
                                ))}
                              </div>
                            )}
                            {footerText && (
                              <p style={{ margin: '0 0 16px 0', fontSize: '12px', lineHeight: '1.5', color: emailInk.footerText }}>
                                {footerText}
                              </p>
                            )}
                            {companyName && showName && (
                              <div style={{ fontSize: '12px', lineHeight: '1.5', color: emailInk.footerSubtle }}>
                                <p style={{ margin: 0 }}>Sent via {companyName}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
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
        senderName={emailDesign?.companyName || ""}
      />
      <SendPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        getHtmlContent={getHtmlContent}
        subject={subject || title || "Newsletter Preview"}
        getPuckData={() => JSON.stringify({ ...(usesRenderer ? documentRef.current : { notionHtml: normalizeAiHtml(notionHtmlContent) }), attachedPromotion })}
      />
      <SendNewsletterWizardModal
        isOpen={showSendWizard}
        onClose={() => setShowSendWizard(false)}
        onSuccess={() => { setHasUnsavedChanges(false); setLocation(basePath); }}
        newsletterId={newsletterId}
        newsletterTitle={titleRef.current || `Untitled ${emailType === 'advertise' ? 'Advertisement' : 'Newsletter'}`}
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
        itemLabel={emailType === 'advertise' ? 'Advertisement' : 'Newsletter'}
        returnPath={basePath}
      />
      <AlertDialog open={!!v1Copy} onOpenChange={open => { if (!open && !copying) setV1Copy(undefined); }}>
        <AlertDialogContent className="tasky-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Edit a copy in Editor v1?</AlertDialogTitle>
            <AlertDialogDescription>
              We’ll save your v3 draft and open a separate copy with the same layout.
              Click text or images to edit them, or add blocks above and below the design.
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
