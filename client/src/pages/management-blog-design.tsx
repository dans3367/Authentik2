import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  BookOpen,
  Check,
  Eye,
  Globe,
  ImageIcon,
  Layout,
  LayoutTemplate,
  Loader2,
  Monitor,
  Moon,
  Palette,
  PenTool,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Smartphone,
  Sun,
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
import { BLOG_TEMPLATES, resolveBlogTemplate, type BlogTemplate } from "@shared/blogTemplates";
import { GridOrbit, IssueCover, JournalLandscape } from "@/components/public-newsletter/BlogArtwork";
import { BlogArchive, BlogArticle, type BlogIssue } from "@/components/public-newsletter/BlogPages";
import { LogoUpload, useLogoUpload } from "./management-design-logo";
import { LOGO_HEIGHT } from "@/lib/designLogo";
import {
  PublicNewsletterShell,
  type PublicBranding,
} from "@/components/public-newsletter/PublicNewsletterShell";
import "./management-email-design.css";
import "./management-blog-design.css";

interface BlogDesignData extends PublicBranding {
  id: string;
  newsletterEditorType?: string;
  updatedAt: string;
}

// Layout changes keep the tenant's styling. Presets are a separate, explicit action.
const templateStyles = {
  grid: {
    primaryColor: "#3B82F6",
    secondaryColor: "#1E40AF",
    accentColor: "#10B981",
    pageBackgroundColor: "#F3F4F6",
    fontFamily: "Arial, sans-serif",
  },
  journal: {
    primaryColor: "#94432C",
    secondaryColor: "#40312B",
    accentColor: "#C47C36",
    pageBackgroundColor: "#F8F4EC",
    fontFamily: "Georgia, serif",
  },
} satisfies Record<
  BlogTemplate,
  Pick<
    PublicBranding,
    "primaryColor" | "secondaryColor" | "accentColor" | "pageBackgroundColor" | "fontFamily"
  >
>;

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
function isSafeUrl(url: string | null | undefined): url is string {
  if (!url || typeof url !== "string") return false;
  const trimmedUrl = url.trim();
  if (!trimmedUrl) return false;
  try {
    const parsed = new URL(trimmedUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// The API stores links as JSON text. Normalize both fresh and cached designs.
type BlogDesignResponse = Omit<BlogDesignData, "socialLinks"> & {
  socialLinks?: BlogDesignData["socialLinks"] | string | null;
};

function readDesign({ socialLinks, ...design }: BlogDesignResponse): BlogDesignData {
  design.templateId = resolveBlogTemplate(design.templateId);
  if (typeof socialLinks !== "string") return { ...design, socialLinks: socialLinks ?? null };
  try {
    return { ...design, socialLinks: JSON.parse(socialLinks) };
  } catch {
    return { ...design, socialLinks: null };
  }
}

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
          onChange={(e) => onChange(e.target.value.slice(0, 9))}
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

type LogoField = "logoUrl" | "darkLogoUrl";

function DesignSettings({
  draft,
  uploads,
  changeLogo,
  change,
  disabled,
}: {
  draft: BlogDesignData;
  uploads: Record<LogoField, ReturnType<typeof useLogoUpload>>;
  changeLogo: (field: LogoField, url: string) => void;
  change: (values: Partial<BlogDesignData>) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const template = resolveBlogTemplate(draft.templateId);
  const preset = templateStyles[template];
  const usingPreset =
    colorFields.every(([key]) => draft[key] === preset[key]) && draft.fontFamily === preset.fontFamily;
  const banner = draft.headerMode === "banner";
  return (
    <fieldset disabled={disabled} className="blog-settings">
      <Accordion type="single" collapsible defaultValue="template" className="me-settings">
        <DesignSection
          value="template"
          title={t("management.blogDesign.templates")}
          icon={LayoutTemplate}
          detail={t(`management.blogDesign.${template}`)}
        >
          <div className="blog-templates" role="group" aria-label={t("management.blogDesign.templates")}>
            {BLOG_TEMPLATES.map((id) => (
              <button
                key={id}
                type="button"
                className="blog-template"
                aria-pressed={template === id}
                onClick={() => template !== id && change({ templateId: id })}
              >
                <span className="blog-mini" data-layout={id} aria-hidden>
                  {id === "grid" ? (
                    <>
                      <span className="blog-mini-orbit">
                        <GridOrbit />
                      </span>
                      {SAMPLE_NEWSLETTERS.map(({ id }) => (
                        <IssueCover key={id} id={id} />
                      ))}
                    </>
                  ) : (
                    <>
                      <span className="blog-mini-title">{t("management.blogDesign.journal")}</span>
                      <JournalLandscape />
                      <i />
                      <i />
                    </>
                  )}
                </span>
                <strong>
                  {t(`management.blogDesign.${id}`)}
                  {template === id && <Check size={15} aria-hidden />}
                </strong>
                {t(`management.blogDesign.${id}Hint`)}
              </button>
            ))}
          </div>
          <div className="blog-preset">
            <span className="me-palette" aria-hidden>
              {colorFields.map(([key]) => (
                <span key={key} style={{ backgroundColor: preset[key] }} />
              ))}
            </span>
            <span style={{ fontFamily: preset.fontFamily }}>{preset.fontFamily.split(",")[0]}</span>
            <button type="button" disabled={usingPreset} onClick={() => change(preset)}>
              {t(usingPreset ? "management.blogDesign.presetApplied" : "management.blogDesign.applyPreset")}
            </button>
          </div>
        </DesignSection>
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
          {banner ? (
            <div className="mp-field">
              <label htmlFor="bannerUrl">{t("management.emailDesign.brandInfo.bannerUrl")}</label>
              <div className="flex gap-2">
                <input
                  className="mp-input"
                  id="bannerUrl"
                  value={draft.bannerUrl || ""}
                  onChange={(e) => change({ bannerUrl: e.target.value })}
                  placeholder="https://…"
                  inputMode="url"
                />
                {isSafeUrl(draft.bannerUrl) && (
                  <img
                    key={draft.bannerUrl}
                    src={draft.bannerUrl}
                    alt=""
                    className="blog-thumbnail"
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                )}
              </div>
              <small>{t("management.blogDesign.bannerHint")}</small>
            </div>
          ) : (
            <>
              {(["logoUrl", "darkLogoUrl"] as const).map((field) => {
                const dark = field === "darkLogoUrl";
                const Icon = dark ? Moon : Sun;
                const url = draft[field];
                return (
                  <div key={field} className="mp-field blog-logo-field">
                    <label htmlFor={field}>
                      <Icon size={16} aria-hidden />
                      {t(dark ? "management.blogDesign.darkLogo" : "management.blogDesign.lightLogo")}
                    </label>
                    <LogoUpload
                      darkMode={dark}
                      upload={uploads[field]}
                      logoUrl={isSafeUrl(url) ? url : null}
                      disabled={disabled}
                      onRemove={() => changeLogo(field, "")}
                    />
                    <input
                      className="mp-input"
                      id={field}
                      value={url || ""}
                      onChange={(e) => changeLogo(field, e.target.value)}
                      placeholder="https://…"
                      inputMode="url"
                      aria-describedby={field + "Hint"}
                    />
                    <small id={field + "Hint"}>
                      {t(dark ? "management.blogDesign.darkLogoHint" : "management.blogDesign.logoHint")}
                    </small>
                  </div>
                );
              })}
              <div className="mp-field">
                <span id="blog-size">{t("management.emailDesign.brandInfo.logoSize")}</span>
                <div role="group" aria-labelledby="blog-size" className="me-choices blog-sizes">
                  {Object.entries(LOGO_HEIGHT).map(([size, height]) => (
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
            .filter(([key]) => isSafeUrl(draft.socialLinks?.[key]))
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
                value={draft.socialLinks?.[key] || ""}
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

  const [previewDark, setPreviewDark] = useState(false);
  const changeLogo = (field: LogoField, url: string) => {
    setChanges((prev) => ({ ...prev, [field]: url }));
    setPreviewDark(field === "darkLogoUrl");
  };
  const logoUpload = useLogoUpload((url) => changeLogo("logoUrl", url));
  const darkLogoUpload = useLogoUpload((url) => changeLogo("darkLogoUrl", url));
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
      void qc.invalidateQueries({ queryKey: ["public-newsletters"] });
      void qc.invalidateQueries({ queryKey: ["public-newsletter"] });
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
  const hasChanges = (Object.keys(changes) as (keyof BlogDesignData)[]).some(
    (key) => draft[key] !== data[key],
  );
  const saving = updateMutation.isPending;
  const busy = saving || logoUpload.isPending || darkLogoUpload.isPending;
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
            disabled={!hasChanges || busy}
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
            disabled={!hasChanges || busy}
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
          uploads={{ logoUrl: logoUpload, darkLogoUrl: darkLogoUpload }}
          changeLogo={changeLogo}
          disabled={busy}
          change={(values) => setChanges((prev) => ({ ...prev, ...values }))}
        />
        <BlogPreview draft={draft} dark={previewDark} onToggleTheme={() => setPreviewDark((prev) => !prev)} />
      </div>
    </div>
  );
}

const SAMPLE_NEWSLETTERS: BlogIssue[] = [
  {
    id: "launch",
    webSlug: "launch",
    title: "Our Latest Product Launch",
    subject: "Exciting new features you'll love",
    publishedAt: "2026-03-05T12:00:00",
  },
  {
    id: "roundup",
    webSlug: "roundup",
    title: "Monthly Industry Roundup",
    subject: "Key trends and insights from the past month",
    publishedAt: "2026-02-28T12:00:00",
  },
  {
    id: "team",
    webSlug: "team",
    title: "Behind the Scenes",
    subject: "A look at how our team builds amazing products",
    publishedAt: "2026-02-15T12:00:00",
  },
];

const previewTenant = { name: "Your Company", slug: "preview" };

function BlogPreview({
  draft,
  dark,
  onToggleTheme,
}: {
  draft: BlogDesignData;
  dark: boolean;
  onToggleTheme: () => void;
}) {
  const { t } = useTranslation();
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">(() =>
    window.matchMedia("(max-width: 640px)").matches ? "mobile" : "desktop",
  );
  const [previewPage, setPreviewPage] = useState<"hub" | "article">("hub");
  const [issue, setIssue] = useState(SAMPLE_NEWSLETTERS[0]);
  const showHub = () => setPreviewPage("hub");
  const branding = {
    ...draft,
    logoUrl: isSafeUrl(draft.logoUrl) ? draft.logoUrl : null,
    darkLogoUrl: isSafeUrl(draft.darkLogoUrl) ? draft.darkLogoUrl : null,
    bannerUrl: isSafeUrl(draft.bannerUrl) ? draft.bannerUrl : null,
    socialLinks: Object.fromEntries(
      Object.entries(draft.socialLinks ?? {}).filter(([, url]) => isSafeUrl(url)),
    ),
  };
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
      <div className="me-canvas" key={previewDevice + previewPage + draft.templateId}>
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
            <PublicNewsletterShell
              branding={branding}
              tenant={previewTenant}
              back={previewPage === "article"}
              dark={dark}
              onToggleTheme={onToggleTheme}
              onPreviewHome={showHub}
            >
              {previewPage === "hub" ? (
                <BlogArchive
                  branding={branding}
                  tenant={previewTenant}
                  issues={SAMPLE_NEWSLETTERS}
                  total={SAMPLE_NEWSLETTERS.length}
                  onOpen={(selected) => {
                    setIssue(selected);
                    setPreviewPage("article");
                  }}
                />
              ) : (
                <BlogArticle branding={branding} tenant={previewTenant} issue={issue} onHome={showHub}>
                  <div className="pn-content">
                    <h2>Hello there,</h2>
                    <p>Welcome back! In this issue, we’re sharing a few highlights from the past month.</p>
                    <blockquote>Our favorite ideas start with conversations with our readers.</blockquote>
                    <p>Thanks for following along. We look forward to hearing what you think.</p>
                  </div>
                </BlogArticle>
              )}
            </PublicNewsletterShell>
          </div>
        </div>
      </div>
    </section>
  );
}
