import { useState, useRef, useMemo, type KeyboardEvent } from "react";
import type { Editor } from "@tiptap/react";
import { SINGLE_PURPOSE_PRESETS, type SinglePurposePreset } from "@/config/templatePresets";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { TaskyPage, DeviceSwitch, type PreviewDevice } from "@/components/TaskyPage";
import { TemplatesIllustration } from "@/components/tasky-illustrations";
import {
  Cake,
  CalendarClock,
  Check,
  Clock,
  CreditCard,
  FileText,
  Hand,
  Heart,
  Loader2,
  Mail,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  Star,
  Undo2,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import RichTextEditor from "@/components/LazyRichTextEditor";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import type { PreviewEmailDesign } from "@/utils/email-preview-wrapper";
import { LOGO_HEIGHT } from "@/lib/designLogo";
import { emailTint, inkOn, safeEmailColor } from "@shared/emailFrame";
// The compose-and-preview layout (pc-*) shared with /promotions/create.
import "../promotions/create.css";
import "../templates.css";

const categoryOptions = [
  { value: "welcome", label: "Welcome & Onboarding" },
  { value: "retention", label: "Retention & Engagement" },
  { value: "seasonal", label: "Seasonal & Events" },
  { value: "update", label: "Product Updates" },
  { value: "custom", label: "Custom" },
];

const getCategoryOptions = (t: any) => [
  { value: "welcome", label: t('templatesPage.categories.welcome') },
  { value: "retention", label: t('templatesPage.categories.retention') },
  { value: "seasonal", label: t('templatesPage.categories.seasonal') },
  { value: "update", label: t('templatesPage.categories.update') },
  { value: "custom", label: t('templatesPage.categories.custom') },
];

// Shared preset id → translation key map (avoids duplication between handleSelectPreset and the render loop)
const PRESET_LABEL_KEYS: Record<string, { label: string; description: string }> = {
  "appointment-thank-you": { label: "templatesPage.createTemplatePage.presets.appointmentThankYou", description: "templatesPage.createTemplatePage.presets.appointmentThankYouDesc" },
  "appointment-reminder": { label: "templatesPage.createTemplatePage.presets.appointmentReminder", description: "templatesPage.createTemplatePage.presets.appointmentReminderDesc" },
  "follow-up": { label: "templatesPage.createTemplatePage.presets.followUp", description: "templatesPage.createTemplatePage.presets.followUpDesc" },
  "birthday-greeting": { label: "templatesPage.createTemplatePage.presets.birthdayGreeting", description: "templatesPage.createTemplatePage.presets.birthdayGreetingDesc" },
  "review-request": { label: "templatesPage.createTemplatePage.presets.reviewRequest", description: "templatesPage.createTemplatePage.presets.reviewRequestDesc" },
  "welcome-new-customer": { label: "templatesPage.createTemplatePage.presets.welcomeNewCustomer", description: "templatesPage.createTemplatePage.presets.welcomeNewCustomerDesc" },
  "missed-you": { label: "templatesPage.createTemplatePage.presets.weMissYou", description: "templatesPage.createTemplatePage.presets.weMissYouDesc" },
  "referral-request": { label: "templatesPage.createTemplatePage.presets.referralRequest", description: "templatesPage.createTemplatePage.presets.referralRequestDesc" },
};

// Icon and pastel of each starting point
const PRESET_LOOKS: Record<string, { icon: LucideIcon; tone: string }> = {
  "appointment-thank-you": { icon: Heart, tone: "pink" },
  "appointment-reminder": { icon: CalendarClock, tone: "blue" },
  "follow-up": { icon: MessageCircle, tone: "green" },
  "birthday-greeting": { icon: Cake, tone: "yellow" },
  "review-request": { icon: Star, tone: "peach" },
  "welcome-new-customer": { icon: Hand, tone: "lilac" },
  "missed-you": { icon: Undo2, tone: "blue" },
  "referral-request": { icon: Users, tone: "green" },
};

type TemplateCategory = (typeof categoryOptions)[number]["value"];

interface CreateTemplatePayload {
  name: string;
  channel: string;
  category: TemplateCategory;
  subjectLine: string;
  body: string;
  tags: string[];
}

function hasContent(html: string): boolean {
  const text = html.replace(/<[^>]*>/g, '').trim();
  return text.length > 0;
}

function appendIntoLastBlock(prev: string, token: string): string {
  // Regex matches closing block tags: p, div, h1-h6, li, blockquote, pre
  const closingBlockRegex = /<\/(p|div|h[1-6]|li|blockquote|pre)>\s*$/i;
  const match = prev.match(closingBlockRegex);
  const wrappedToken = `<p>${token}</p>`;

  if (match && match.index !== undefined) {
    // Append after the closing tag to keep the last block intact
    return prev + wrappedToken;
  }

  // Fallback: if no closing block found, wrap in a new paragraph
  // This ensures valid HTML structure even if the previous content was empty or malformed
  return prev ? (prev + wrappedToken) : wrappedToken;
}

const TEMPLATE_VARIABLES = [
  { key: 'first_name', icon: User, labelKey: 'ecards.editor.firstName' },
  { key: 'last_name', icon: User, labelKey: 'ecards.editor.lastName' },
  { key: 'email', icon: Mail, labelKey: 'ecards.editor.emailVar' },
  { key: 'phone', icon: Phone, labelKey: 'ecards.editor.phone' },
  { key: 'address', icon: MapPin, labelKey: 'ecards.editor.address' },
  { key: 'office_hours', icon: Clock, labelKey: 'ecards.editor.officeHours' },
] as const;

const CONTACT_CARD_TEMPLATE = `<p><strong>{{company_name}}</strong></p><p>\u2709 {{email}}</p><p>\u260E {{phone}}</p><p>\u{1F4CD} {{address}}</p>`;

function formatOperatingHours(raw: string | undefined | null): string {
  if (!raw) return 'Mon–Fri 9AM–5PM';
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const dayOrder = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const dayAbbr: Record<string, string> = {
      monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu',
      friday: 'Fri', saturday: 'Sat', sunday: 'Sun',
    };

    const fmt = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      const suffix = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;
      return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, '0')}${suffix}`;
    };

    // Group consecutive days with the same hours
    const groups: { days: string[]; hours: string }[] = [];
    for (const day of dayOrder) {
      const info = data[day];
      const hours = info?.closed ? 'Closed' : info?.open && info?.close ? `${fmt(info.open)}\u2013${fmt(info.close)}` : null;
      if (!hours) continue;
      const last = groups[groups.length - 1];
      if (last && last.hours === hours) {
        last.days.push(dayAbbr[day]);
      } else {
        groups.push({ days: [dayAbbr[day]], hours });
      }
    }

    return groups.map(g => {
      const label = g.days.length > 2
        ? `${g.days[0]}\u2013${g.days[g.days.length - 1]}`
        : g.days.join(', ');
      return `${label}: ${g.hours}`;
    }).join(' | ');
  } catch {
    return String(raw);
  }
}


const createTemplate = async (templateData: CreateTemplatePayload) => {
  const response = await fetch('/api/templates', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(templateData),
  });

  if (!response.ok) {
    throw new Error('Failed to create template');
  }

  return response.json();
};

export default function CreateTemplatePage() {
  const { t } = useTranslation();


  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Get localized options
  const localizedCategoryOptions = getCategoryOptions(t);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<TemplateCategory>("welcome");
  const [subjectLine, setSubjectLine] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("desktop");
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const editorRef = useRef<Editor | null>(null);

  const missingName = submitted && !name.trim();
  const missingSubject = submitted && !subjectLine.trim();
  const missingContent = submitted && !hasContent(content);

  const handleSelectPreset = (preset: SinglePurposePreset) => {
    setSelectedPreset(preset.id);
    const contentKey = `templatesPage.createTemplatePage.presetContent.${preset.id}`;
    setName(t(PRESET_LABEL_KEYS[preset.id]?.label ?? preset.label));
    setCategory(preset.category);
    setSubjectLine(t(`${contentKey}.subjectLine`, preset.subjectLine));
    setContent(t(`${contentKey}.body`, preset.body));
    setTags(preset.tags);
    setTagInput("");
  };

  const commitTag = () => {
    const tag = tagInput.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setTagInput("");
  };

  const handleTagKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commitTag();
    } else if (event.key === "Backspace" && !tagInput) {
      setTags(tags.slice(0, -1));
    }
  };

  const insertVariable = (key: string) => {
    if (editorRef.current) {
      editorRef.current.chain().focus().insertContent({ type: "handlebarVariable", attrs: { variable: key } }).run();
    } else {
      setContent((prev) => appendIntoLastBlock(prev, `{{${key}}}`));
    }
  };

  const insertContactCard = () => {
    if (editorRef.current) {
      editorRef.current.chain().focus().insertContent(CONTACT_CARD_TEMPLATE).run();
    } else {
      setContent((prev) => prev + CONTACT_CARD_TEMPLATE);
    }
  };

  const { data: masterDesign } = useQuery({
    queryKey: ["/api/master-email-design"],
    queryFn: async () => {
      const response = await fetch('/api/master-email-design', {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch email design');
      return response.json();
    },
  });

  const { data: companyData } = useQuery({
    queryKey: ["/api/company"],
    queryFn: async () => {
      const response = await fetch('/api/company', {
        credentials: 'include',
      });
      if (!response.ok) return null;
      return response.json();
    },
  });

  const { data: shopsData } = useQuery({
    queryKey: ["/api/shops", "preview"],
    queryFn: async () => {
      const response = await fetch('/api/shops?limit=1', {
        credentials: 'include',
      });
      if (!response.ok) return null;
      return response.json();
    },
  });

  const replaceVariables = useMemo(() => {
    const firstShop = shopsData?.shops?.[0];
    const variableMap: Record<string, string> = {
      first_name: 'John',
      last_name: 'Doe',
      email: companyData?.companyEmail || 'john.doe@example.com',
      phone: companyData?.phone || '(555) 123-4567',
      address: companyData?.address || '123 Main St',
      office_hours: formatOperatingHours(firstShop?.operatingHours),
      company_name: companyData?.name || masterDesign?.companyName || 'Your Company',
    };

    return (text: string) => {
      return text.replace(/\{\{(\w+)\}\}/g, (match, key) => {
        return variableMap[key] ?? match;
      });
    };
  }, [companyData, shopsData, masterDesign]);

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setSubmitted(true);
    if (!name.trim()) return document.getElementById("template-name")?.focus();
    if (!subjectLine.trim()) return document.getElementById("template-subject")?.focus();
    if (!hasContent(content)) return editorRef.current?.commands.focus();

    setIsSubmitting(true);

    try {
      await createTemplate({
        name: name.trim(),
        channel: "single-purpose",
        category,
        subjectLine: subjectLine.trim(),
        body: content.trim(),
        tags,
      });

      toast({
        title: t('templatesPage.createTemplatePage.toasts.templateCreated'),
        description: t('templatesPage.createTemplatePage.toasts.templateCreatedDesc', { name }),
      });

      setLocation('/templates');
    } catch (error) {
      toast({
        title: t('templatesPage.createTemplatePage.toasts.error'),
        description: t('templatesPage.createTemplatePage.toasts.createError'),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const preview = (
    <EmailPreview
      design={masterDesign}
      subject={replaceVariables(subjectLine)}
      html={hasContent(content) ? sanitizeHtmlForPreview(replaceVariables(content)) : ""}
    />
  );

  return (
    <TaskyPage
      title={t('templatesPage.createTemplatePage.title')}
      illustration={<TemplatesIllustration />}
      intro={t('templatesPage.createTemplatePage.builder.intro')}
      className="pc-page tp-create"
      actions={
        <>
          <button type="button" className="nl-btn" disabled={isSubmitting} onClick={() => setLocation('/templates')}>
            {t('templatesPage.createTemplatePage.cancel')}
          </button>
          <button type="button" className="nl-btn nl-primary" disabled={isSubmitting} onClick={handleSubmit}>
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            {t(isSubmitting ? 'templatesPage.createTemplatePage.creating' : 'templatesPage.createTemplatePage.createTemplate')}
          </button>
        </>
      }
    >
      <section className="tp-starters" aria-labelledby="template-starters">
        <h2 id="template-starters">{t('templatesPage.createTemplatePage.builder.startFrom')}</h2>
        <div>
          {SINGLE_PURPOSE_PRESETS.map((preset) => {
            const keys = PRESET_LABEL_KEYS[preset.id];
            const { icon: Icon, tone } = PRESET_LOOKS[preset.id] ?? { icon: FileText, tone: "lilac" };
            const selected = selectedPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={selected}
                style={{ "--tone": `var(--${tone})` } as React.CSSProperties}
                onClick={() => handleSelectPreset(preset)}
              >
                <span className="tp-starter-icon">
                  {selected ? <Check size={18} /> : <Icon size={18} />}
                </span>
                <span>
                  <strong>{keys ? t(keys.label) : preset.label}</strong>
                  <small>{keys ? t(keys.description) : preset.description}</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="pc-layout">
        <section className="pc-compose">
          <div className="pc-main">
            <div className="pc-line">
              <h2>
                <FileText size={20} />
                {t('templatesPage.createTemplatePage.templateDetails')}
              </h2>
            </div>

            <div>
              <label htmlFor="template-name">{t('templatesPage.createTemplatePage.templateName')}</label>
              <input
                id="template-name"
                required
                placeholder={t('templatesPage.createTemplatePage.templateNamePlaceholder')}
                value={name}
                aria-invalid={missingName}
                aria-describedby={missingName ? "template-name-error" : undefined}
                onChange={(event) => setName(event.target.value)}
              />
              {missingName && (
                <p id="template-name-error" role="alert">{t('templatesPage.createTemplatePage.builder.needName')}</p>
              )}
            </div>

            <div>
              <label htmlFor="template-subject">{t('templatesPage.createTemplatePage.subjectLine')}</label>
              <input
                id="template-subject"
                required
                placeholder={t('templatesPage.createTemplatePage.subjectLinePlaceholder')}
                value={subjectLine}
                aria-invalid={missingSubject}
                aria-describedby={missingSubject ? "template-subject-error" : undefined}
                onChange={(event) => setSubjectLine(event.target.value)}
              />
              {missingSubject && (
                <p id="template-subject-error" role="alert">{t('templatesPage.createTemplatePage.builder.needSubject')}</p>
              )}
            </div>

            <div>
              <label onClick={() => editorRef.current?.commands.focus()}>
                {t('templatesPage.createTemplatePage.content')}
              </label>
              <div className="pc-editor" data-invalid={missingContent}>
                <RichTextEditor
                  value={content}
                  onChange={setContent}
                  ariaLabel={t('templatesPage.createTemplatePage.content')}
                  placeholder={t('templatesPage.createTemplatePage.contentPlaceholder')}
                  onEditorReady={(editor) => { editorRef.current = editor; }}
                />
              </div>
              {missingContent && <p role="alert">{t('templatesPage.createTemplatePage.builder.needContent')}</p>}

              <div className="tp-variables" role="group" aria-labelledby="template-variables">
                <p id="template-variables" className="pc-hint">
                  {t('templatesPage.createTemplatePage.builder.variablesHelp')}
                </p>
                {TEMPLATE_VARIABLES.map(({ key, icon: Icon, labelKey }) => (
                  <button key={key} type="button" title={`{{${key}}}`} onClick={() => insertVariable(key)}>
                    <Icon size={13} />
                    {t(labelKey, key)}
                  </button>
                ))}
                <button type="button" data-block onClick={insertContactCard}>
                  <CreditCard size={13} />
                  {t('ecards.editor.contactCard', 'Contact Card')}
                </button>
              </div>
            </div>
          </div>

          <div className="tp-organize">
            <div>
              <label htmlFor="template-category">{t('templatesPage.createTemplatePage.category')}</label>
              <select
                id="template-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                {localizedCategoryOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="template-tags">{t('templatesPage.createTemplatePage.tags')}</label>
              <div className="tp-tagbox">
                {tags.map((tag) => (
                  <span key={tag}>
                    {tag}
                    <button
                      type="button"
                      aria-label={t('templatesPage.createTemplatePage.builder.removeTag', { tag })}
                      onClick={() => setTags(tags.filter((other) => other !== tag))}
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
                <input
                  id="template-tags"
                  aria-describedby="template-tags-help"
                  placeholder={tags.length ? "" : t('templatesPage.createTemplatePage.addTagPlaceholder')}
                  value={tagInput}
                  onChange={(event) => setTagInput(event.target.value)}
                  onKeyDown={handleTagKey}
                  onBlur={commitTag}
                />
              </div>
              <p id="template-tags-help" className="pc-hint">
                {t('templatesPage.createTemplatePage.builder.tagsHelp')}
              </p>
            </div>
          </div>
        </section>

        <aside className="pc-preview">
          <div className="pc-line">
            <h2>
              <Mail size={20} />
              {t('templatesPage.createTemplatePage.preview')}
            </h2>
            <button type="button" className="pc-action" onClick={() => setShowPreview(true)}>
              <Maximize2 size={14} />
              {t('templatesPage.createTemplatePage.builder.fullSize')}
            </button>
          </div>
          <div className="pc-stage">{preview}</div>
          <p className="pc-hint">{t('templatesPage.createTemplatePage.builder.previewHelp')}</p>
        </aside>
      </div>

      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="tasky-dialog tp-preview">
          <DialogHeader>
            <DialogTitle>{name.trim() || t('templatesPage.createTemplatePage.preview')}</DialogTitle>
            <DialogDescription>{t('templatesPage.createTemplatePage.builder.previewHelp')}</DialogDescription>
          </DialogHeader>
          <DeviceSwitch value={previewDevice} onChange={setPreviewDevice} />
          <div className="pr-stage">
            <div className="tp-device" data-device={previewDevice}>{preview}</div>
          </div>
        </DialogContent>
      </Dialog>
    </TaskyPage>
  );
}

const SOCIAL_NETWORKS = [
  ["facebook", "Facebook"],
  ["twitter", "Twitter"],
  ["instagram", "Instagram"],
  ["linkedin", "LinkedIn"],
] as const;

/** The message as the customer gets it: subject, then the body inside the company's email design. */
function EmailPreview({ design, subject, html }: { design?: PreviewEmailDesign; subject: string; html: string }) {
  const { t } = useTranslation();
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  const company = design?.companyName || t('templatesPage.createTemplatePage.builder.yourCompany');
  const showName = (design?.showCompanyName ?? "true") === "true";
  const banner = design?.headerMode === "banner" && design.bannerUrl;
  const image = banner || design?.logoUrl;
  const alignment = banner ? "center" : design?.logoAlignment || "center";
  const logoHeight = LOGO_HEIGHT[design?.logoSize || "medium"] ?? LOGO_HEIGHT.medium;
  const headerImage = image && image !== brokenImage && (
    <img
      className={banner ? "tp-mail-banner" : "tp-mail-logo"}
      src={image}
      alt={showName ? "" : company}
      style={banner ? undefined : { maxHeight: `calc(${logoHeight} * var(--tp-logo-unit, 1px))` }}
      onError={() => setBrokenImage(image)}
    />
  );
  const logo = !banner && headerImage;
  const primary = safeEmailColor(design?.primaryColor, "#3b82f6");
  const socials = SOCIAL_NETWORKS.filter(([key]) => design?.socialLinks?.[key]);
  return (
    <div className="tp-mail">
      <div className="tp-mail-subject" data-empty={!subject.trim()}>
        {subject.trim() || t('templatesPage.createTemplatePage.builder.subjectHint')}
      </div>
      <div style={{ fontFamily: design?.fontFamily || "Arial, sans-serif" }}>
        {banner && headerImage}
        {(logo || showName || design?.headerText) && (
          <header
            data-align={alignment}
            style={logo ? { backgroundColor: primary, color: inkOn(primary) } : { backgroundColor: emailTint(primary) }}
          >
            {logo}
            {showName && (
              <strong>
                {!logo && !banner && (
                  <span aria-hidden="true" style={{ backgroundColor: primary, color: inkOn(primary) }}>
                    {Array.from(company.trim())[0]?.toUpperCase()}
                  </span>
                )}
                {company}
              </strong>
            )}
            {design?.headerText && <p>{design.headerText}</p>}
          </header>
        )}
        {html ? (
          <div
            className="tp-mail-body prose prose-sm max-w-none"
            onClick={(event) => event.preventDefault()}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <p className="tp-mail-body tp-mail-hint">{t('templatesPage.createTemplatePage.builder.contentHint')}</p>
        )}
        <footer>
          {socials.length > 0 && <p>{socials.map(([, label]) => label).join(" · ")}</p>}
          <p>{design?.footerText || `© ${new Date().getFullYear()} ${company}`}</p>
          <p>
            {t('templatesPage.createTemplatePage.builder.footerReason')}{" "}
            <u>{t('templatesPage.createTemplatePage.builder.unsubscribe')}</u>
          </p>
        </footer>
      </div>
    </div>
  );
}
