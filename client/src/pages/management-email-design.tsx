import { useState, useRef, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { LiveIndicator } from "@/components/ui/live-indicator";
import { PanelSkeleton, PanelState } from "./management-panel-parts";
import "./management-email-design.css";
import { useToast } from "@/hooks/use-toast";
import {
  Save,
  Trash2,
  SlidersHorizontal,
  Eye,
  type LucideIcon,
  RotateCcw,
  Smartphone,
  Monitor,
  Palette,
  Type,
  Layout,
  Globe,
  Mail,
  ShieldAlert,
  ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Upload,
  Loader2,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import phoneMockup from "@assets/phone_14.svg";

interface MasterEmailDesign {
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
  fontFamily: string;
  headerText?: string;
  footerText?: string;
  socialLinks?: {
    facebook?: string;
    twitter?: string;
    instagram?: string;
    linkedin?: string;
  };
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
 * Rejects javascript:, data:, vbscript:, and other potentially dangerous schemes.
 */
function isSafeUrl(url: string | undefined): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }

  const trimmedUrl = url.trim();
  if (!trimmedUrl) {
    return false;
  }

  try {
    const parsed = new URL(trimmedUrl);
    // Only allow http and https protocols
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    // If URL parsing fails, check if it starts with a safe protocol
    // This handles cases like "https://example.com" that might fail in edge cases
    const lowerUrl = trimmedUrl.toLowerCase();
    return lowerUrl.startsWith("http://") || lowerUrl.startsWith("https://");
  }
}

function DesignSection({
  value,
  icon: Icon,
  title,
  detail,
  children,
}: {
  value: string;
  icon: LucideIcon;
  title: string;
  detail: ReactNode;
  children: ReactNode;
}) {
  return (
    <AccordionItem value={value} className="me-section">
      <AccordionTrigger className="me-trigger hover:no-underline">
        <span className="me-icon">
          <Icon size={19} />
        </span>
        <span className="me-label">
          {title}
          <small>{detail}</small>
        </span>
      </AccordionTrigger>
      <AccordionContent className="mp-form me-fields">{children}</AccordionContent>
    </AccordionItem>
  );
}

function Choices({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string; icon?: LucideIcon; detail?: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="mp-field">
      <span>{label}</span>
      <div className="me-choices" role="group" aria-label={label}>
        {options.map(({ value: option, label, icon: Icon, detail }) => (
          <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>
            {Icon && <Icon size={16} />}
            {label}
            {detail && <small>{detail}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}

const logoHeights: Record<string, number> = { small: 64, medium: 96, large: 128, xlarge: 160 };
const colorFields = ["primaryColor", "secondaryColor", "accentColor"] as const;
const platforms = ["facebook", "twitter", "instagram", "linkedin"] as const;

function ColorPicker({
  id,
  label,
  color,
  onChange,
}: {
  id: string;
  label: string;
  color: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="mp-field">
      <label htmlFor={id}>{label}</label>
      <div className="me-color">
        <input
          className="mp-input mp-mono uppercase"
          id={id}
          value={color}
          onChange={(e) => onChange(e.target.value)}
          maxLength={7}
        />
        <input
          type="color"
          aria-label={label}
          value={/^#[0-9a-f]{6}$/i.test(color) ? color : "#000000"}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <div className="mp-colors" role="group" aria-label={label}>
        {PRESET_COLORS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={color.toUpperCase() === preset}
            aria-label={preset}
            title={preset}
            onClick={() => onChange(preset)}
            style={{ backgroundColor: preset }}
          />
        ))}
      </div>
    </div>
  );
}

// The design endpoint stores and returns the social profiles as JSON text.
function readDesign(
  data: Omit<MasterEmailDesign, "socialLinks"> & {
    socialLinks?: MasterEmailDesign["socialLinks"] | string | null;
  },
): MasterEmailDesign {
  let links = data.socialLinks;
  if (typeof links === "string") {
    try {
      links = JSON.parse(links);
    } catch {
      links = null;
    }
  }
  return { ...data, socialLinks: links && typeof links === "object" ? links : {} };
}

export default function ManagementEmailDesign() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [view, setView] = useState("settings");
  const [changes, setChanges] = useState<MasterEmailDesign | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  const {
    data: masterDesign,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["/api/master-email-design"],
    select: readDesign,
    queryFn: async () => {
      const response = await fetch("/api/master-email-design", {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error(
          response.status === 403 ? "403: Insufficient permissions" : "Failed to fetch email design",
        );
      }
      return response.json();
    },
  });

  const updateField = <K extends keyof MasterEmailDesign>(field: K, value: MasterEmailDesign[K]) => {
    setChanges((prev) => {
      const current = prev ?? masterDesign;
      return current ? { ...current, [field]: value } : null;
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/newsletter-images/upload-logo", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await response.json();
      if (data.success && data.url) {
        updateField("logoUrl", data.url);
        toast({ title: t("management.emailDesign.toasts.uploaded") });
      } else {
        toast({
          title: t("management.emailDesign.toasts.uploadFailed"),
          description: data.message,
          variant: "destructive",
        });
      }
    } catch {
      toast({ title: t("management.emailDesign.toasts.uploadFailed"), variant: "destructive" });
    } finally {
      setIsUploadingLogo(false);
      if (logoFileInputRef.current) logoFileInputRef.current.value = "";
    }
  };

  const updateMutation = useMutation({
    mutationFn: async (designData: Partial<MasterEmailDesign>) => {
      const response = await fetch("/api/master-email-design", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(designData),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to update email design");
      }
      return response.json();
    },
    onSuccess: (data) => {
      qc.setQueryData(["/api/master-email-design"], data);
      setChanges(null);
      toast({
        title: t("management.emailDesign.toasts.updated"),
      });
    },
    onError: (e) =>
      toast({
        title: t("management.emailDesign.toasts.error"),
        description: e?.message || t("management.emailDesign.toasts.updateError"),
        variant: "destructive",
      }),
  });

  const handleSave = () => {
    if (!changes) return;
    const { updatedAt, id, ...payload } = changes;
    updateMutation.mutate(payload);
  };

  const handleReset = () => {
    setChanges(null);
    toast({ title: t("management.emailDesign.toasts.discarded") });
  };

  if (isLoading) return <PanelSkeleton rows={5} />;

  if (!masterDesign) {
    const forbidden = error?.message.startsWith("403:");
    return (
      <PanelState
        icon={forbidden ? ShieldAlert : Mail}
        tone="warn"
        title={forbidden ? t("common.permissionDenied") : t("management.emailDesign.loadError")}
        description={forbidden ? t("common.permissionDeniedDescription") : undefined}
      />
    );
  }

  const draft = changes ?? masterDesign;
  const busy = updateMutation.isPending || isUploadingLogo;
  const headerMode = draft.headerMode || "logo";
  const brand = (key: string) => t(`management.emailDesign.brandInfo.${key}`);

  return (
    <div className="mp-tab me-tab" data-view={view}>
      <header className="mr-head">
        <div>
          <h2 className="mp-title">{t("management.emailDesign.title")}</h2>
          <p className="mp-sub">{t("management.emailDesign.subtitle")}</p>
        </div>
        <div className="mr-actions">
          {changes && (
            <span className="mr-unsaved" role="status">
              {t("reviewAndSend.unsaved")}
            </span>
          )}
          <button type="button" className="nl-btn" disabled={!changes || busy} onClick={handleReset}>
            <RotateCcw size={16} />
            {t("common.reset")}
          </button>
          <button
            type="button"
            className="nl-btn nl-primary"
            disabled={!changes || busy}
            onClick={handleSave}
          >
            {updateMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {t(
              updateMutation.isPending
                ? "management.emailDesign.saving"
                : "management.emailDesign.saveChanges",
            )}
          </button>
        </div>
      </header>

      <div className="me-views">
        <Choices
          label={t("management.tabs.emailDesign")}
          options={[
            { value: "settings", label: t("common.settings"), icon: SlidersHorizontal },
            { value: "preview", label: t("management.emailDesign.preview.view"), icon: Eye },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      <div className="me-layout">
        <Accordion
          type="single"
          collapsible
          defaultValue="brand"
          className="me-settings"
          inert={updateMutation.isPending}
        >
          <DesignSection value="brand" icon={Layout} title={brand("title")} detail={brand("description")}>
            <div className="mp-field">
              <label htmlFor="companyName">{brand("companyName")}</label>
              <input
                className="mp-input"
                id="companyName"
                value={draft.companyName || ""}
                onChange={(e) => updateField("companyName", e.target.value)}
                placeholder={brand("companyNamePlaceholder")}
              />
            </div>
            <label className="mr-toggle" htmlFor="showCompanyName">
              <strong>{brand("showName")}</strong>
              <Switch
                id="showCompanyName"
                checked={(draft.showCompanyName ?? "true") === "true"}
                onCheckedChange={(checked) => updateField("showCompanyName", String(checked))}
              />
            </label>
            <Choices
              label={brand("headerStyle")}
              options={[
                { value: "logo", label: brand("logo"), icon: Layout },
                { value: "banner", label: brand("banner"), icon: ImageIcon },
              ]}
              value={headerMode}
              onChange={(value) => updateField("headerMode", value)}
            />
            {headerMode === "banner" ? (
              <div className="mp-field">
                <label htmlFor="bannerUrl">{brand("bannerUrl")}</label>
                <input
                  className="mp-input"
                  id="bannerUrl"
                  type="url"
                  value={draft.bannerUrl || ""}
                  onChange={(e) => updateField("bannerUrl", e.target.value)}
                  placeholder="https://..."
                />
                <small>{brand("bannerHint")}</small>
                {isSafeUrl(draft.bannerUrl) && (
                  <img
                    key={draft.bannerUrl}
                    src={draft.bannerUrl}
                    alt={brand("banner")}
                    className="w-full max-h-[120px] rounded-2xl object-cover"
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                )}
              </div>
            ) : (
              <>
                <div className="mp-field">
                  <input
                    ref={logoFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={handleLogoUpload}
                  />
                  <div className="me-upload">
                    {isSafeUrl(draft.logoUrl) && <img src={draft.logoUrl} alt={brand("logo")} />}
                    <button
                      type="button"
                      className="nl-btn"
                      disabled={busy}
                      onClick={() => logoFileInputRef.current?.click()}
                    >
                      {isUploadingLogo ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Upload size={16} />
                      )}
                      {brand(draft.logoUrl ? "replaceLogo" : "uploadLogo")}
                    </button>
                    {draft.logoUrl && (
                      <button
                        type="button"
                        className="mp-icon-btn"
                        data-tone="danger"
                        aria-label={brand("removeLogo")}
                        disabled={busy}
                        onClick={() => updateField("logoUrl", "")}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                  <small>{brand("logoHint")}</small>
                </div>
                <Choices
                  label={brand("logoSize")}
                  options={Object.entries(logoHeights).map(([value, height]) => ({
                    value,
                    label: brand(value),
                    detail: `${height} px`,
                  }))}
                  value={draft.logoSize || "medium"}
                  onChange={(value) => updateField("logoSize", value)}
                />
                <Choices
                  label={brand("logoAlignment")}
                  options={[
                    { value: "left", label: brand("left"), icon: AlignLeft },
                    { value: "center", label: brand("center"), icon: AlignCenter },
                    { value: "right", label: brand("right"), icon: AlignRight },
                  ]}
                  value={draft.logoAlignment || "center"}
                  onChange={(value) => updateField("logoAlignment", value)}
                />
              </>
            )}
          </DesignSection>
          <DesignSection
            value="colors"
            icon={Palette}
            title={t("management.emailDesign.colorScheme.title")}
            detail={
              <span className="me-palette">
                {colorFields.map((field) => (
                  <span key={field} style={{ backgroundColor: draft[field] }} />
                ))}
              </span>
            }
          >
            {colorFields.map((field) => (
              <ColorPicker
                key={field}
                id={field}
                label={t(`management.emailDesign.colorScheme.${field}`)}
                color={draft[field] ?? "#000000"}
                onChange={(color) => updateField(field, color)}
              />
            ))}
          </DesignSection>
          <DesignSection
            value="typography"
            icon={Type}
            title={brand("fontFamily")}
            detail={FONT_OPTIONS.find(({ value }) => value === draft.fontFamily)?.label || draft.fontFamily}
          >
            <div className="mp-field">
              <Select value={draft.fontFamily} onValueChange={(value) => updateField("fontFamily", value)}>
                <SelectTrigger aria-label={brand("fontFamily")} style={{ fontFamily: draft.fontFamily }}>
                  <SelectValue placeholder={brand("fontFamily")} />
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
            icon={Mail}
            title={t("management.emailDesign.emailContent.title")}
            detail={t("management.emailDesign.emailContent.description")}
          >
            <div className="mp-field">
              <label htmlFor="headerText">{t("management.emailDesign.emailContent.headerText")}</label>
              <input
                className="mp-input"
                id="headerText"
                value={draft.headerText || ""}
                onChange={(e) => updateField("headerText", e.target.value)}
                placeholder={t("management.emailDesign.emailContent.headerTextPlaceholder")}
              />
            </div>
            <div className="mp-field">
              <label htmlFor="footerText">{t("management.emailDesign.emailContent.footerText")}</label>
              <textarea
                className="mp-input"
                id="footerText"
                value={draft.footerText || ""}
                onChange={(e) => updateField("footerText", e.target.value)}
                placeholder={t("management.emailDesign.emailContent.footerTextPlaceholder")}
                rows={4}
              />
            </div>
          </DesignSection>
          <DesignSection
            value="social"
            icon={Globe}
            title={t("management.emailDesign.socialMedia.title")}
            detail={t("management.emailDesign.socialMedia.description")}
          >
            {platforms.map((platform) => (
              <div key={platform} className="mp-field">
                <label htmlFor={platform}>{t(`management.emailDesign.socialMedia.${platform}Url`)}</label>
                <input
                  className="mp-input"
                  type="url"
                  id={platform}
                  value={draft.socialLinks?.[platform] || ""}
                  onChange={(e) =>
                    updateField("socialLinks", { ...draft.socialLinks, [platform]: e.target.value })
                  }
                  placeholder={t(`management.emailDesign.socialMedia.${platform}Placeholder`)}
                />
              </div>
            ))}
          </DesignSection>
        </Accordion>
        <EmailPreview draft={draft} />
      </div>
    </div>
  );
}

function EmailPreview({ draft }: { draft: MasterEmailDesign }) {
  const { t } = useTranslation();
  const alignment =
    draft.logoAlignment === "left" || draft.logoAlignment === "right" ? draft.logoAlignment : "center";
  const margins = {
    marginLeft: alignment === "left" ? 0 : "auto",
    marginRight: alignment === "right" ? 0 : "auto",
  };
  const brandName = t("management.emailDesign.brandInfo.companyNamePlaceholder");
  const [previewDevice, setPreviewDevice] = useState(() =>
    window.matchMedia("(max-width: 640px)").matches ? "mobile" : "desktop",
  );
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
    <section className="me-preview" aria-labelledby="me-preview-title">
      <header className="me-preview-head">
        <h3 id="me-preview-title">
          <LiveIndicator paused={false} size={10} />
          {t("management.emailDesign.preview.title")}
        </h3>
        <Choices
          label={t("management.emailDesign.preview.device")}
          options={[
            { value: "desktop", label: t("management.emailDesign.preview.desktop"), icon: Monitor },
            { value: "mobile", label: t("management.emailDesign.preview.mobile"), icon: Smartphone },
          ]}
          value={previewDevice}
          onChange={setPreviewDevice}
        />
      </header>
      <div className="me-canvas" key={previewDevice}>
        <div className="me-device" data-device={previewDevice}>
          {previewDevice === "mobile" && (
            <img
              src={phoneMockup}
              alt=""
              draggable={false}
              className="absolute inset-0 w-full h-full pointer-events-none select-none z-20"
            />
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
                ? "absolute overflow-y-auto overflow-x-hidden bg-white text-slate-900 z-10 select-none scrollbar-hide"
                : "bg-white text-slate-900 relative"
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
            {/* Spacer to clear the SVG notch — mobile only */}
            {previewDevice === "mobile" && <div className="h-10 shrink-0 bg-gray-50" />}
            {/* Simulated Email Header (Subject Line Context) */}
            <div className="me-envelope">
              <div className="flex gap-2">
                <span>{t("management.emailDesign.preview.to")}</span>
                <span className="text-gray-900">customer@example.com</span>
              </div>
              <div className="flex gap-2">
                <span>{t("management.emailDesign.preview.subject")}</span>
                <span className="text-gray-900 font-bold">
                  {t("management.emailDesign.preview.welcome", { company: draft.companyName || brandName })}
                </span>
              </div>
            </div>

            {/* Email Body */}
            <div className="min-h-[500px] flex flex-col" style={{ fontFamily: draft.fontFamily }}>
              {/* HERO HEADER */}
              {(draft.headerMode || "logo") === "banner" && draft.bannerUrl && isSafeUrl(draft.bannerUrl) ? (
                <div>
                  <img
                    key={draft.bannerUrl}
                    src={draft.bannerUrl}
                    alt={t("management.emailDesign.brandInfo.banner")}
                    style={{ display: "block", width: "100%", height: "auto" }}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                  {((draft.showCompanyName ?? "true") === "true" || draft.headerText) && (
                    <div
                      className="px-8 py-4 text-center"
                      style={{ backgroundColor: draft.primaryColor, color: "#ffffff" }}
                    >
                      {(draft.showCompanyName ?? "true") === "true" && (
                        <h1 className="text-2xl font-bold mb-1 tracking-tight">
                          {draft.companyName || brandName}
                        </h1>
                      )}
                      {draft.headerText && (
                        <p className="text-base opacity-95 max-w-sm mx-auto leading-normal">
                          {draft.headerText}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="p-8"
                  style={{
                    backgroundColor: draft.primaryColor,
                    color: "#ffffff",
                    textAlign: alignment,
                  }}
                >
                  {draft.logoUrl && isSafeUrl(draft.logoUrl) ? (
                    <img
                      key={draft.logoUrl}
                      src={draft.logoUrl}
                      alt={t("management.emailDesign.brandInfo.logo")}
                      className="mb-4 object-contain"
                      style={{ height: logoHeights[draft.logoSize || "medium"] ?? 96, ...margins }}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <div
                      className="h-12 w-12 bg-white/20 rounded-full mb-4 flex items-center justify-center"
                      style={margins}
                    >
                      <span className="text-xl font-bold opacity-80">
                        {draft.companyName?.charAt(0) || "C"}
                      </span>
                    </div>
                  )}
                  {(draft.showCompanyName ?? "true") === "true" && (
                    <h1 className="text-2xl font-bold mb-2 tracking-tight">
                      {draft.companyName || brandName}
                    </h1>
                  )}
                  {draft.headerText && (
                    <p className="text-base opacity-95 max-w-sm leading-normal" style={margins}>
                      {draft.headerText}
                    </p>
                  )}
                </div>
              )}

              {/* BODY CONTENT */}
              <div className="p-8 flex-1">
                <div className="space-y-5">
                  <h2 className="text-xl font-bold text-slate-900">
                    {t("management.emailDesign.preview.greeting")}
                  </h2>
                  <p className="text-slate-600 leading-relaxed text-base">
                    {t("management.emailDesign.preview.sampleDescription")}
                  </p>

                  <div
                    className="p-5 rounded-lg my-6 border border-transparent"
                    style={{
                      backgroundColor: `${draft.secondaryColor}15`,
                      borderLeft: `4px solid ${draft.secondaryColor}`,
                    }}
                  >
                    <h3 className="font-bold text-base mb-1" style={{ color: draft.secondaryColor }}>
                      {t("management.emailDesign.preview.update")}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {t("management.emailDesign.preview.appointment")}
                    </p>
                  </div>

                  <p className="text-slate-600 leading-relaxed text-base">
                    {t("management.emailDesign.preview.questions")}
                  </p>
                </div>

                <div className="pt-8 pb-4 text-center">
                  <span
                    className="inline-block px-6 py-3 rounded font-bold text-white shadow-md"
                    style={{ backgroundColor: draft.accentColor }}
                  >
                    {t("management.emailDesign.preview.action")}
                  </span>
                </div>
              </div>

              {/* FOOTER */}
              <div className="bg-slate-100 p-8 text-center border-t border-slate-200 mt-auto">
                <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 mb-6 empty:hidden">
                  {platforms.map((platform) => {
                    const href = draft.socialLinks?.[platform];
                    return (
                      isSafeUrl(href) && (
                        <a
                          key={platform}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-500 hover:text-blue-700 transition-colors capitalize"
                        >
                          {platform === "linkedin" ? "LinkedIn" : platform}
                        </a>
                      )
                    );
                  })}
                </div>

                <div className="text-xs text-slate-500 space-y-2 max-w-xs mx-auto">
                  <p>
                    {draft.footerText ||
                      t("management.emailDesign.preview.rights", { year: new Date().getFullYear() })}
                  </p>
                  <p className="text-slate-500">
                    {t("management.emailDesign.preview.subscribed")}
                    <br />
                    <span className="underline">{t("management.emailDesign.preview.unsubscribe")}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
