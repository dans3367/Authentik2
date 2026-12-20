import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Eye,
  Globe,
  ImageIcon,
  Layout,
  Loader2,
  Monitor,
  Palette,
  PenTool,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Type,
  type LucideIcon,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { LiveIndicator } from "@/components/ui/live-indicator";
import { useToast } from "@/hooks/use-toast";
import { PanelSkeleton, PanelState } from "./management-panel-parts";
import phoneMockup from "@assets/phone_14.svg";
import { NEWSLETTER_EDITORS, resolveNewsletterEditor } from "@shared/newsletterEditors";
import "./management-email-design.css";
import "./management-blog-design.css";

interface BlogDesignData {
  id: string;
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
  pageBackgroundColor?: string;
  fontFamily: string;
  headerText?: string;
  footerText?: string;
  socialLinks?: {
    facebook?: string;
    twitter?: string;
    instagram?: string;
    linkedin?: string;
  };
  newsletterEditorType?: string;
  updatedAt: string;
}

const PRESET_COLORS = [
  "#FFFFFF",
  "#EF4444",
  "#EC4899",
  "#A855F7",
  "#6366F1",
  "#3B82F6",
  "#0EA5E9",
  "#06B6D4",
  "#14B8A6",
  "#22C55E",
  "#84CC16",
  "#FACC15",
  "#F59E0B",
  "#F97316",
  "#EA580C",
  "#8B5E3C",
  "#64748B",
  "#111827",
  "#10B981",
  "#9333EA",
  "#2563EB",
];

const FONT_OPTIONS = [
  { value: "Arial, sans-serif", label: "Arial", style: { fontFamily: "Arial, sans-serif" } },
  { value: "Helvetica, sans-serif", label: "Helvetica", style: { fontFamily: "Helvetica, sans-serif" } },
  { value: "Georgia, serif", label: "Georgia", style: { fontFamily: "Georgia, serif" } },
  {
    value: "'Times New Roman', serif",
    label: "Times New Roman",
    style: { fontFamily: "'Times New Roman', serif" },
  },
  {
    value: "'Courier New', monospace",
    label: "Courier New",
    style: { fontFamily: "'Courier New', monospace" },
  },
  { value: "Verdana, sans-serif", label: "Verdana", style: { fontFamily: "Verdana, sans-serif" } },
  {
    value: "'Trebuchet MS', sans-serif",
    label: "Trebuchet MS",
    style: { fontFamily: "'Trebuchet MS', sans-serif" },
  },
  { value: "'Inter', sans-serif", label: "Inter (System)", style: { fontFamily: "'Inter', sans-serif" } },
];

/**
 * Validates that a URL uses a safe scheme (http or https only).
 */
function isSafeUrl(url: string | undefined): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmedUrl = url.trim();
  if (!trimmedUrl) return false;
  try {
    const parsed = new URL(trimmedUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    const lowerUrl = trimmedUrl.toLowerCase();
    return lowerUrl.startsWith("http://") || lowerUrl.startsWith("https://");
  }
}

// The API stores links as JSON text. Normalize both fresh and cached designs.
type BlogDesignResponse = Omit<BlogDesignData, "socialLinks"> & {
  socialLinks?: BlogDesignData["socialLinks"] | string | null;
};

function readDesign({ socialLinks, ...design }: BlogDesignResponse): BlogDesignData {
  if (typeof socialLinks !== "string") return { ...design, socialLinks: socialLinks ?? undefined };
  try {
    return { ...design, socialLinks: JSON.parse(socialLinks) };
  } catch {
    return design;
  }
}

const logoSizes = { small: 40, medium: 56, large: 72, xlarge: 96 } as const;
const socials = { facebook: "Facebook", twitter: "Twitter", instagram: "Instagram", linkedin: "LinkedIn" };
const colorFields = [
  ["primaryColor", "management.emailDesign.colorScheme.primaryColor", "#3B82F6"],
  ["secondaryColor", "management.emailDesign.colorScheme.secondaryColor", "#1E40AF"],
  ["accentColor", "management.emailDesign.colorScheme.accentColor", "#10B981"],
  ["pageBackgroundColor", "management.blogDesign.background", "#F3F4F6"],
] as const;

function DesignSection({
  value,
  title,
  icon: Icon,
  detail,
  children,
}: {
  value: string;
  title: string;
  icon: LucideIcon;
  detail?: ReactNode;
  children: ReactNode;
}) {
  return (
    <AccordionItem value={value} className="me-section">
      <AccordionTrigger className="me-trigger hover:no-underline">
        <span className="me-icon">
          <Icon size={19} aria-hidden />
        </span>
        <span className="me-label">
          {title}
          {detail && <small aria-hidden>{detail}</small>}
        </span>
      </AccordionTrigger>
      <AccordionContent className="mp-form me-fields">{children}</AccordionContent>
    </AccordionItem>
  );
}

function ColorPicker({
  id,
  label,
  color,
  onChange,
}: {
  id: string;
  label: string;
  color: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="mp-field">
      <label htmlFor={id}>{label}</label>
      <div className="me-color">
        <input
          id={id}
          className="mp-input mp-mono uppercase"
          value={color}
          maxLength={9}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
        />
        <input
          type="color"
          aria-label={label}
          value={/^#[0-9a-f]{6}$/i.test(color) ? color : "#000000"}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <div className="mp-colors" role="group" aria-label={label}>
        {PRESET_COLORS.map((c) => (
          <button
            type="button"
            key={c}
            aria-label={c}
            title={c}
            aria-pressed={color.toUpperCase() === c}
            style={{ backgroundColor: c }}
            onClick={() => onChange(c)}
          />
        ))}
      </div>
    </div>
  );
}

function DesignSettings({
  draft,
  change,
  disabled,
}: {
  draft: BlogDesignData;
  change: (values: Partial<BlogDesignData>) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const banner = draft.headerMode === "banner";
  const image = banner ? draft.bannerUrl : draft.logoUrl;
  return (
    <fieldset disabled={disabled} className="blog-settings">
      <Accordion type="single" collapsible defaultValue="brand" className="me-settings">
        <DesignSection
          value="brand"
          title={t("management.blogDesign.brand")}
          icon={Layout}
          detail={draft.companyName}
        >
          <div className="mp-field">
            <label htmlFor="companyName">{t("management.emailDesign.brandInfo.companyName")}</label>
            <input
              className="mp-input"
              id="companyName"
              value={draft.companyName || ""}
              onChange={(e) => change({ companyName: e.target.value })}
              placeholder={t("management.emailDesign.brandInfo.companyNamePlaceholder")}
            />
          </div>
          <div className="mr-toggle">
            <label className="flex-1 cursor-pointer text-[13px] font-bold" htmlFor="showCompanyName">
              {t("management.emailDesign.brandInfo.showName")}
            </label>
            <Switch
              id="showCompanyName"
              checked={(draft.showCompanyName ?? "true") === "true"}
              onCheckedChange={(checked) => change({ showCompanyName: String(checked) })}
            />
          </div>
          <div className="mp-field">
            <span id="blog-header-style">{t("management.emailDesign.brandInfo.headerStyle")}</span>
            <div className="me-choices" role="group" aria-labelledby="blog-header-style">
              <button type="button" aria-pressed={!banner} onClick={() => change({ headerMode: "logo" })}>
                <Layout size={16} />
                {t("management.emailDesign.brandInfo.logo")}
              </button>
              <button type="button" aria-pressed={banner} onClick={() => change({ headerMode: "banner" })}>
                <ImageIcon size={16} />
                {t("management.emailDesign.brandInfo.banner")}
              </button>
            </div>
          </div>
          <div className="mp-field">
            <label htmlFor={banner ? "bannerUrl" : "logoUrl"}>
              {t(
                banner
                  ? "management.emailDesign.brandInfo.bannerUrl"
                  : "management.emailDesign.brandInfo.logoUrl",
              )}
            </label>
            <div className="flex gap-2">
              <input
                className="mp-input"
                id={banner ? "bannerUrl" : "logoUrl"}
                value={image || ""}
                onChange={(e) => change(banner ? { bannerUrl: e.target.value } : { logoUrl: e.target.value })}
                placeholder="https://…"
                inputMode="url"
              />
              {image && isSafeUrl(image) && (
                <img
                  key={image}
                  src={image}
                  alt=""
                  className="blog-thumbnail"
                  onError={(e) => {
                    e.currentTarget.hidden = true;
                  }}
                />
              )}
            </div>
            <small>{t(banner ? "management.blogDesign.bannerHint" : "management.blogDesign.logoHint")}</small>
          </div>
          {!banner && (
            <>
              <div className="mp-field">
                <span id="blog-size">{t("management.emailDesign.brandInfo.logoSize")}</span>
                <div role="group" aria-labelledby="blog-size" className="me-choices blog-sizes">
                  {Object.entries(logoSizes).map(([size, height]) => (
                    <button
                      type="button"
                      key={size}
                      aria-pressed={(draft.logoSize || "medium") === size}
                      onClick={() => change({ logoSize: size })}
                    >
                      {t(`management.emailDesign.brandInfo.${size}`)}
                      <small>{height}px</small>
                    </button>
                  ))}
                </div>
              </div>
              <div className="mp-field">
                <span id="blog-alignment">{t("management.emailDesign.brandInfo.logoAlignment")}</span>
                <div role="group" aria-labelledby="blog-alignment" className="me-choices">
                  {(
                    [
                      ["left", AlignLeft],
                      ["center", AlignCenter],
                      ["right", AlignRight],
                    ] as const
                  ).map(([alignment, Icon]) => (
                    <button
                      type="button"
                      key={alignment}
                      aria-pressed={(draft.logoAlignment || "center") === alignment}
                      onClick={() => change({ logoAlignment: alignment })}
                    >
                      <Icon size={15} />
                      {t(`management.emailDesign.brandInfo.${alignment}`)}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </DesignSection>
        <DesignSection
          value="colors"
          title={t("management.emailDesign.colorScheme.title")}
          icon={Palette}
          detail={
            <span className="me-palette">
              {colorFields.map(([key, , fallback]) => (
                <span key={key} style={{ backgroundColor: draft[key] || fallback }} />
              ))}
            </span>
          }
        >
          {colorFields.map(([key, label, fallback]) => (
            <ColorPicker
              id={key}
              key={key}
              label={t(label)}
              color={draft[key] ?? fallback}
              onChange={(color) => change({ [key]: color })}
            />
          ))}
        </DesignSection>
        <DesignSection
          value="typography"
          title={t("management.blogDesign.typography")}
          icon={Type}
          detail={FONT_OPTIONS.find((font) => font.value === draft.fontFamily)?.label}
        >
          <div className="mp-field">
            <label htmlFor="blog-font">{t("management.emailDesign.brandInfo.fontFamily")}</label>
            <Select
              value={draft.fontFamily || FONT_OPTIONS[0].value}
              onValueChange={(fontFamily) => change({ fontFamily })}
            >
              <SelectTrigger id="blog-font" style={{ fontFamily: draft.fontFamily }}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="ct-pop">
                {FONT_OPTIONS.map((font) => (
                  <SelectItem key={font.value} value={font.value} style={font.style}>
                    {font.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </DesignSection>
        <DesignSection
          value="content"
          title={t("management.blogDesign.content")}
          icon={BookOpen}
          detail={draft.headerText}
        >
          <div className="mp-field">
            <label htmlFor="headerText">{t("management.blogDesign.tagline")}</label>
            <input
              id="headerText"
              className="mp-input"
              value={draft.headerText || ""}
              onChange={(e) => change({ headerText: e.target.value })}
              placeholder={t("management.blogDesign.taglineHint")}
            />
          </div>
          <div className="mp-field">
            <label htmlFor="footerText">{t("management.emailDesign.emailContent.footerText")}</label>
            <textarea
              className="mp-input"
              id="footerText"
              value={draft.footerText || ""}
              onChange={(e) => change({ footerText: e.target.value })}
              rows={4}
            />
          </div>
        </DesignSection>
        <DesignSection
          value="social"
          title={t("management.blogDesign.social")}
          icon={Globe}
          detail={Object.entries(socials)
            .filter(([key]) => isSafeUrl(draft.socialLinks?.[key as keyof typeof socials]))
            .map(([, name]) => name)
            .join(", ")}
        >
          {Object.entries(socials).map(([key, name]) => (
            <div key={key} className="mp-field">
              <label htmlFor={key}>{name}</label>
              <input
                className="mp-input"
                id={key}
                inputMode="url"
                value={draft.socialLinks?.[key as keyof typeof socials] || ""}
                onChange={(e) => change({ socialLinks: { ...draft.socialLinks, [key]: e.target.value } })}
                placeholder={`https://${key}.com/…`}
              />
            </div>
          ))}
        </DesignSection>
        <DesignSection
          value="editor"
          title={t("management.blogDesign.editor")}
          icon={PenTool}
          detail={t(`management.blogDesign.${resolveNewsletterEditor(draft.newsletterEditorType)}`)}
        >
          <p className="mp-sub">{t("management.blogDesign.editorHint")}</p>
          {NEWSLETTER_EDITORS.map((editor) => {
            const active = resolveNewsletterEditor(draft.newsletterEditorType) === editor;
            return (
              <button
                type="button"
                key={editor}
                aria-pressed={active}
                className="blog-editor"
                onClick={() => change({ newsletterEditorType: editor })}
              >
                <strong>
                  {t(`management.blogDesign.${editor}`)}
                  {active && <Check size={16} />}
                </strong>
                {t(`management.blogDesign.${editor}Hint`)}
              </button>
            );
          })}
        </DesignSection>
      </Accordion>
    </fieldset>
  );
}

export default function ManagementBlogDesign() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [changes, setChanges] = useState<Partial<BlogDesignData>>({});
  const [view, setView] = useState<"settings" | "preview">("settings");
  const hasChanges = Object.keys(changes).length > 0;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["/api/blog-design"],
    queryFn: async (): Promise<BlogDesignResponse> => {
      const response = await fetch("/api/blog-design", { credentials: "include" });
      if (!response.ok)
        throw Object.assign(new Error("Failed to fetch blog design"), { status: response.status });
      return response.json();
    },
    select: readDesign,
  });

  const updateMutation = useMutation({
    mutationFn: async (designData: Partial<BlogDesignData>): Promise<BlogDesignResponse> => {
      const response = await fetch("/api/blog-design", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(designData),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || t("management.blogDesign.saveError"));
      }
      return response.json();
    },
    onSuccess: (result) => {
      qc.setQueryData(["/api/blog-design"], result);
      setChanges({});
      toast({ title: t("management.blogDesign.saved") });
    },
    onError: (e) =>
      toast({
        title: t("management.blogDesign.saveError"),
        description: e.message,
        variant: "destructive",
      }),
  });

  if (isLoading) return <PanelSkeleton rows={6} />;
  if (error && "status" in error && error.status === 403) {
    return (
      <PanelState
        icon={ShieldAlert}
        tone="warn"
        title={t("common.permissionDenied")}
        description={t("common.permissionDeniedDescription")}
      />
    );
  }
  if (!data) {
    return (
      <PanelState icon={BookOpen} title={t("management.blogDesign.loadError")}>
        <button type="button" className="nl-btn" onClick={() => refetch()}>
          <RotateCcw size={16} />
          {t("management.accountUsage.refresh")}
        </button>
      </PanelState>
    );
  }

  const draft = { ...data, ...changes };
  const saving = updateMutation.isPending;
  return (
    <div className="mp-tab me-tab blog-tab" data-view={view}>
      <header className="mr-head">
        <div>
          <h2 className="mp-title">{t("management.tabs.blogDesign")}</h2>
          <p className="mp-sub">{t("management.blogDesign.description")}</p>
        </div>
        <div className="mr-actions">
          {hasChanges && (
            <span className="mr-unsaved" role="status">
              {t("reviewAndSend.unsaved")}
            </span>
          )}
          <button
            className="nl-btn"
            type="button"
            disabled={!hasChanges || saving}
            onClick={() => {
              setChanges({});
              toast({ title: t("management.blogDesign.discarded") });
            }}
          >
            <RotateCcw size={16} />
            {t("common.reset")}
          </button>
          <button
            className="nl-btn nl-primary"
            type="button"
            disabled={!hasChanges || saving}
            onClick={() => {
              const { id, updatedAt, ...payload } = draft;
              updateMutation.mutate(payload);
            }}
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {t(saving ? "management.emailDesign.saving" : "management.emailDesign.saveChanges")}
          </button>
        </div>
      </header>
      <div className="me-views">
        <div className="me-choices" role="group" aria-label={t("management.tabs.blogDesign")}>
          <button type="button" aria-pressed={view === "settings"} onClick={() => setView("settings")}>
            <SlidersHorizontal size={16} />
            {t("common.settings")}
          </button>
          <button type="button" aria-pressed={view === "preview"} onClick={() => setView("preview")}>
            <Eye size={16} />
            {t("management.emailDesign.preview.view")}
          </button>
        </div>
      </div>
      <div className="me-layout">
        <DesignSettings
          draft={draft}
          disabled={saving}
          change={(values) => setChanges((prev) => ({ ...prev, ...values }))}
        />
        <BlogPreview draft={draft} />
      </div>
    </div>
  );
}

// Sample newsletter cards for the preview
const SAMPLE_NEWSLETTERS = [
  { title: "Our Latest Product Launch", subject: "Exciting new features you'll love", date: "March 5, 2026" },
  {
    title: "Monthly Industry Roundup",
    subject: "Key trends and insights from the past month",
    date: "February 28, 2026",
  },
  {
    title: "Behind the Scenes",
    subject: "A look at how our team builds amazing products",
    date: "February 15, 2026",
  },
];

function PreviewFooter({ draft, hub }: { draft: BlogDesignData; hub: boolean }) {
  return (
    <div className={`px-6 py-6 text-center ${hub ? "border-t border-gray-200 bg-white" : "mt-4"}`}>
      <div className="flex flex-wrap items-center justify-center gap-4 mb-3 text-xs text-gray-500">
        {Object.entries(socials).map(
          ([key, name]) =>
            isSafeUrl(draft.socialLinks?.[key as keyof typeof socials]) && <span key={key}>{name}</span>,
        )}
      </div>
      <p className="text-[10px] text-gray-500">
        {draft.footerText ||
          `© ${new Date().getFullYear()} ${draft.companyName || "Your Company"}. All rights reserved.`}
      </p>
    </div>
  );
}

function BlogPreview({ draft }: { draft: BlogDesignData }) {
  const { t } = useTranslation();
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">(() =>
    window.matchMedia("(max-width: 640px)").matches ? "mobile" : "desktop",
  );
  const [previewPage, setPreviewPage] = useState<"hub" | "article">("hub");
  const logoHeight = logoSizes[draft.logoSize as keyof typeof logoSizes] ?? logoSizes.medium;
  const screenRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ active: false, startY: 0, startScrollTop: 0, moved: false });

  const handleDragStart = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!screenRef.current) return;
    dragState.current = {
      active: true,
      startY: e.clientY,
      startScrollTop: screenRef.current.scrollTop,
      moved: false,
    };
    screenRef.current.style.cursor = "grabbing";
  };

  const handleDragMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragState.current.active || !screenRef.current) return;
    const dy = e.clientY - dragState.current.startY;
    if (Math.abs(dy) > 3) dragState.current.moved = true;
    screenRef.current.scrollTop = dragState.current.startScrollTop - dy;
  };

  const handleDragEnd = () => {
    if (!screenRef.current) return;
    dragState.current.active = false;
    screenRef.current.style.cursor = "grab";
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <section className="me-preview blog-preview" aria-labelledby="blog-preview-title">
      <header className="me-preview-head blog-preview-tools">
        <h3 id="blog-preview-title">
          <LiveIndicator paused={false} size={9} />
          {t("management.emailDesign.preview.title")}
        </h3>
        <div className="me-choices" role="group" aria-label={t("management.blogDesign.page")}>
          {(["hub", "article"] as const).map((page) => (
            <button
              key={page}
              type="button"
              aria-pressed={previewPage === page}
              onClick={() => setPreviewPage(page)}
            >
              {t(`management.blogDesign.${page}`)}
            </button>
          ))}
        </div>
        <div className="me-choices" role="group" aria-label={t("management.emailDesign.preview.device")}>
          {(
            [
              ["desktop", Monitor],
              ["mobile", Smartphone],
            ] as const
          ).map(([device, Icon]) => (
            <button
              key={device}
              type="button"
              aria-pressed={previewDevice === device}
              title={t(`newsletter.detail.${device}`)}
              aria-label={t(`newsletter.detail.${device}`)}
              onClick={() => setPreviewDevice(device)}
            >
              <Icon size={17} />
              <span>{t(`management.emailDesign.preview.${device}`)}</span>
            </button>
          ))}
        </div>
      </header>
      <div className="me-canvas" key={previewDevice + previewPage}>
        <div
          className="me-device blog-device"
          data-device={previewDevice}
          style={{ fontFamily: draft.fontFamily }}
        >
          {/* Phone SVG mockup overlay — mobile only */}
          {previewDevice === "mobile" && (
            <img
              src={phoneMockup}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute inset-0 w-full h-full pointer-events-none select-none z-20"
            />
          )}

          {previewDevice === "desktop" && (
            <div className="blog-browser" aria-hidden>
              <i />
              <i />
              <i />
            </div>
          )}
          <div
            ref={previewDevice === "mobile" ? screenRef : undefined}
            onMouseDown={previewDevice === "mobile" ? handleDragStart : undefined}
            onMouseMove={previewDevice === "mobile" ? handleDragMove : undefined}
            onMouseUp={previewDevice === "mobile" ? handleDragEnd : undefined}
            onMouseLeave={previewDevice === "mobile" ? handleDragEnd : undefined}
            onClickCapture={previewDevice === "mobile" ? handleClickCapture : undefined}
            className={
              previewDevice === "mobile"
                ? "absolute overflow-y-auto overflow-x-hidden bg-gray-50 z-10 select-none scrollbar-hide"
                : "relative bg-gray-50"
            }
            style={
              previewDevice === "mobile"
                ? ({
                    top: "4.04%",
                    left: "6.84%",
                    right: "6.46%",
                    bottom: "2.71%",
                    borderRadius: "12.7% / 5.86%",
                    cursor: "grab",
                    scrollbarWidth: "none",
                    msOverflowStyle: "none",
                    WebkitOverflowScrolling: "touch",
                  } as React.CSSProperties)
                : undefined
            }
          >
            {previewPage === "hub" ? (
              /* ─── Newsletter Hub Preview ─── */
              <div
                className="min-h-[500px]"
                style={{ backgroundColor: draft.pageBackgroundColor || "#F3F4F6" }}
              >
                {/* Header */}
                {(draft.headerMode || "logo") === "banner" &&
                draft.bannerUrl &&
                isSafeUrl(draft.bannerUrl) ? (
                  <div>
                    <img
                      key={draft.bannerUrl}
                      src={draft.bannerUrl}
                      alt="Banner"
                      className="w-full h-auto object-cover"
                      style={{ maxHeight: "160px" }}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                    <div
                      className="px-6 py-6 text-center"
                      style={{ backgroundColor: draft.primaryColor, color: "#fff" }}
                    >
                      {(draft.showCompanyName ?? "true") === "true" && (
                        <h1 className="text-2xl font-bold mb-1">{draft.companyName || "Your Company"}</h1>
                      )}
                      {draft.headerText && <p className="text-sm opacity-90">{draft.headerText}</p>}
                      <div className="mt-2 text-white/70 text-xs font-medium uppercase tracking-wider">
                        Newsletter Archive
                      </div>
                    </div>
                  </div>
                ) : (
                  <header
                    className="px-6 py-8"
                    style={{ backgroundColor: draft.primaryColor, color: "#fff" }}
                  >
                    <div
                      className={`${draft.logoAlignment === "left" ? "text-left" : draft.logoAlignment === "right" ? "text-right" : "text-center"}`}
                    >
                      {draft.logoUrl && isSafeUrl(draft.logoUrl) ? (
                        <img
                          key={draft.logoUrl}
                          src={draft.logoUrl}
                          alt="Logo"
                          className={`mb-3 object-contain ${draft.logoAlignment === "left" ? "" : draft.logoAlignment === "right" ? "ml-auto" : "mx-auto"}`}
                          style={{ height: logoHeight, width: "auto" }}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        (draft.showCompanyName ?? "true") !== "true" && (
                          <div
                            className={`mb-3 w-12 h-12 bg-white/20 rounded-full flex items-center justify-center text-xl font-bold ${draft.logoAlignment === "left" ? "" : draft.logoAlignment === "right" ? "ml-auto" : "mx-auto"}`}
                          >
                            {draft.companyName?.charAt(0) || "C"}
                          </div>
                        )
                      )}
                      {(draft.showCompanyName ?? "true") === "true" && (
                        <h1 className="text-2xl font-bold mb-1">{draft.companyName || "Your Company"}</h1>
                      )}
                      {draft.headerText && (
                        <p className="text-sm opacity-90 max-w-md mx-auto">{draft.headerText}</p>
                      )}
                      <div className="mt-3 text-white/70 text-xs font-medium uppercase tracking-wider">
                        Newsletter Archive
                      </div>
                    </div>
                  </header>
                )}

                {/* Newsletter Cards Grid */}
                <div
                  className={`p-6 grid gap-4 ${previewDevice === "mobile" ? "grid-cols-1" : "grid-cols-3"}`}
                >
                  {SAMPLE_NEWSLETTERS.map((nl, i) => (
                    <article
                      key={i}
                      className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                    >
                      <div className="h-1.5" style={{ backgroundColor: draft.primaryColor }} />
                      <div className="p-4">
                        <div className="flex items-center text-[10px] text-gray-400 mb-2">
                          <Calendar className="h-3 w-3 mr-1" />
                          {nl.date}
                        </div>
                        <h3 className="text-sm font-semibold text-gray-900 line-clamp-2 mb-1">{nl.title}</h3>
                        <p className="text-xs text-gray-500 line-clamp-2 mb-3">{nl.subject}</p>
                        <div
                          className="flex items-center text-xs font-medium"
                          style={{ color: draft.primaryColor }}
                        >
                          Read more
                          <ArrowRight className="h-3 w-3 ml-1" />
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {/* Footer */}
                <PreviewFooter draft={draft} hub />
              </div>
            ) : (
              /* ─── Article View Preview ─── */
              <div
                className="min-h-[500px] bg-gray-50"
                style={{ backgroundColor: draft.pageBackgroundColor || "#F3F4F6" }}
              >
                {/* Header: banner spread or compact nav bar */}
                {(draft.headerMode || "logo") === "banner" &&
                draft.bannerUrl &&
                isSafeUrl(draft.bannerUrl) ? (
                  <div>
                    <img
                      key={draft.bannerUrl}
                      src={draft.bannerUrl}
                      alt="Banner"
                      className="w-full h-auto object-cover"
                      style={{ maxHeight: "160px" }}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                    <div
                      className="px-6 py-3 flex items-center justify-between gap-2"
                      style={{ backgroundColor: draft.primaryColor, color: "#fff" }}
                    >
                      <span className="text-xs font-medium opacity-80 flex items-center gap-1">
                        ← All Newsletters
                      </span>
                      <div className="flex items-center gap-2">
                        {(draft.showCompanyName ?? "true") === "true" && (
                          <span className="text-sm font-semibold">{draft.companyName || "Your Company"}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <header
                    className="blog-article-nav px-6 py-3 flex items-center justify-between gap-2"
                    style={{ backgroundColor: draft.primaryColor, color: "#fff" }}
                  >
                    <span className="text-xs font-medium opacity-80 flex items-center gap-1">
                      ← All Newsletters
                    </span>
                    <div className="flex items-center gap-2">
                      {draft.logoUrl && isSafeUrl(draft.logoUrl) ? (
                        <img
                          key={draft.logoUrl}
                          src={draft.logoUrl}
                          alt="Logo"
                          className="object-contain"
                          style={{ height: "28px", width: "auto" }}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <span className="text-sm font-semibold">{draft.companyName || "Your Company"}</span>
                      )}
                    </div>
                  </header>
                )}

                {/* Article body */}
                <div
                  className={`${previewDevice === "mobile" ? "px-4 py-6" : "px-10 py-8"} max-w-3xl mx-auto`}
                >
                  <div className="mb-6">
                    <div className="flex items-center text-xs text-gray-400 mb-3">
                      <Calendar className="h-3.5 w-3.5 mr-1.5" />
                      March 5, 2026
                    </div>
                    <h1
                      className={`font-bold text-gray-900 tracking-tight leading-tight mb-2 ${previewDevice === "mobile" ? "text-xl" : "text-2xl"}`}
                    >
                      Our Latest Product Launch
                    </h1>
                    <p className="text-sm text-gray-500">Exciting new features you'll love</p>
                    <div
                      className="mt-4 h-1 w-12 rounded-full"
                      style={{ backgroundColor: draft.primaryColor }}
                    />
                  </div>

                  <article className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    <div
                      className="p-6 prose prose-sm max-w-none"
                      style={{ fontFamily: draft.fontFamily, color: "#334155" }}
                    >
                      <h2 className="text-base font-bold text-gray-900 mt-0">Hello there,</h2>
                      <p className="text-sm leading-relaxed text-gray-600">
                        We're thrilled to announce our latest product update! This release includes several
                        features that our community has been requesting.
                      </p>
                      <div
                        className="p-4 rounded-lg my-4 border-l-4"
                        style={{
                          backgroundColor: `${draft.secondaryColor}15`,
                          borderLeftColor: draft.secondaryColor,
                        }}
                      >
                        <h3 className="font-bold text-sm mb-1" style={{ color: draft.secondaryColor }}>
                          What's New
                        </h3>
                        <p className="text-xs text-gray-600">
                          Enhanced dashboard, new integrations, and improved performance across the board.
                        </p>
                      </div>
                      <p className="text-sm leading-relaxed text-gray-600">
                        Click the button below to explore all the new features and improvements.
                      </p>
                      <div className="text-center py-4">
                        <span
                          className="inline-block px-5 py-2.5 rounded text-white text-sm font-bold"
                          style={{ backgroundColor: draft.accentColor }}
                        >
                          Explore Features
                        </span>
                      </div>
                    </div>
                  </article>

                  <div className="mt-6 text-center">
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-gray-300 bg-white text-gray-700">
                      ← Back to all newsletters
                    </span>
                  </div>
                </div>

                {/* Footer */}
                <PreviewFooter draft={draft} hub={false} />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
