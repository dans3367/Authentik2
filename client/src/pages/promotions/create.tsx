import { useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  FileText,
  Loader2,
  Mail,
  ScrollText,
  SlidersHorizontal,
  Ticket,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import type { Editor } from "@tiptap/react";
import type { CreatePromotionData } from "@shared/schema";
import {
  getPromotionTypeTheme,
  renderPromotionEmailWrapper,
  type PromotionType,
} from "@shared/promotionTypeTheme";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PromotionsShell } from "@/components/promotions/PromotionsShell";
import { insertPromotion, PromotionPicker } from "@/components/promotions/PromotionPicker";
import RichTextEditor from "@/components/LazyRichTextEditor";
import { Switch } from "@/components/ui/switch";
import {
  generatePromotionalCodes,
  parseUserCodes,
  validatePromotionalCodes,
  type CodeFormat,
} from "@/utils/codeGeneration";
import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import "./create.css";

const types: PromotionType[] = ["sale", "birthday", "announcement", "event", "newsletter", "survey"];

function hasContent(html: string) {
  return !!html.replace(/<[^>]*>|&nbsp;|&#160;|\u200b/gi, "").trim() || /<img\s/i.test(html);
}

function Option({
  id,
  icon: Icon,
  label,
  summary,
  children,
}: {
  id: string;
  icon: LucideIcon;
  label: string;
  summary?: string;
  children: ReactNode;
}) {
  return (
    <details id={id}>
      <summary>
        <Icon size={18} />
        {label}
        <span>{summary}</span>
        <ChevronDown size={17} />
      </summary>
      <div className="pc-fields">{children}</div>
    </details>
  );
}

function Codes({
  value,
  onChange,
  codes,
  valid,
}: {
  value: string;
  onChange: (value: string) => void;
  codes: string[];
  valid: boolean;
}) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [generator, setGenerator] = useState(false);
  const [options, setOptions] = useState({
    count: "10",
    length: "8",
    format: "alphanumeric" as CodeFormat,
    prefix: "",
    suffix: "",
  });
  const canGenerate =
    /^\d+$/.test(options.count) &&
    +options.count > 0 &&
    +options.count <= 10000 &&
    /^\d+$/.test(options.length) &&
    +options.length >= 4 &&
    +options.length <= 20 &&
    /^[A-Z0-9_-]*$/.test(options.prefix + options.suffix);

  function generate() {
    if (!canGenerate) return;
    const batch = generatePromotionalCodes({ ...options, count: +options.count, length: +options.length });
    onChange(batch.join("\n"));
    setGenerator(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      toast({ title: t("promotionsPage.toasts.codesCopied") });
    } catch {
      toast({ title: t("promotionsPage.toasts.copyError"), variant: "destructive" });
    }
  }

  return (
    <Option
      id="codes"
      icon={Ticket}
      label={t("promotionsPage.builder.codes")}
      summary={
        valid
          ? codes.length === 1
            ? codes[0]
            : t("promotionsPage.list.codes", { count: codes.length })
          : undefined
      }
    >
      <textarea
        id="codeInput"
        aria-label={t("promotionsPage.builder.codes")}
        rows={codes.length > 1 ? 4 : 1}
        value={value}
        placeholder="SAVE20"
        onChange={(e) => onChange(e.target.value.toUpperCase())}
      />
      <p className="pc-hint">{t("promotionsPage.builder.codeHelp")}</p>
      {value.trim() && !valid && <p role="alert">{t("promotionsPage.builder.codeError")}</p>}
      <div className="pc-line">
        <button
          type="button"
          className="pc-action"
          aria-expanded={generator}
          onClick={() => setGenerator(!generator)}
        >
          <Wand2 size={15} />
          {t("promotionsPage.createPage.generateCodesCta")}
        </button>
        {valid && (
          <button type="button" className="pc-action" onClick={copy}>
            <Copy size={15} />
            {t("promotionsPage.createPage.copyAll")}
          </button>
        )}
      </div>
      {generator && (
        <div className="pc-fields">
          <div className="pc-pair">
            {(["count", "length"] as const).map((key) => (
              <label key={key}>
                {t(
                  key === "count"
                    ? "promotionsPage.createPage.numberOfCodes"
                    : "promotionsPage.createPage.codeLength",
                )}
                <input
                  type="number"
                  min={key === "count" ? 1 : 4}
                  max={key === "count" ? 10000 : 20}
                  value={options[key]}
                  onChange={(e) => setOptions({ ...options, [key]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <label>
            {t("promotionsPage.createPage.codeFormat")}
            <select
              value={options.format}
              onChange={(e) => setOptions({ ...options, format: e.target.value as CodeFormat })}
            >
              {["alphanumeric", "alphabetic", "numeric"].map((key) => (
                <option key={key} value={key}>
                  {t("promotionsPage.createPage.codeFormats." + key)}
                </option>
              ))}
            </select>
          </label>
          <div className="pc-pair">
            {(["prefix", "suffix"] as const).map((key) => (
              <label key={key}>
                {t("promotionsPage.createPage." + key)}
                <input
                  maxLength={10}
                  value={options[key]}
                  onChange={(e) => setOptions({ ...options, [key]: e.target.value.toUpperCase() })}
                />
              </label>
            ))}
          </div>
          {!canGenerate && <p role="alert">{t("promotionsPage.builder.generatorError")}</p>}
          <button className="nl-btn" type="button" disabled={!canGenerate} onClick={generate}>
            {t(codes.length ? "promotionsPage.builder.replace" : "promotionsPage.createPage.generateCodesCta")}
          </button>
        </div>
      )}
    </Option>
  );
}

export default function CreatePromotionPage() {
  const [, navigate] = useLocation();
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const editor = useRef<Editor | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [description, setDescription] = useState("");
  const [terms, setTerms] = useState("");
  const [type, setType] = useState<PromotionType>("sale");
  const [codeText, setCodeText] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [isActive, setActive] = useState(true);
  const [ready, setReady] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const codes = useMemo(() => parseUserCodes(codeText), [codeText]);
  const validCodes = useMemo(() => !validatePromotionalCodes(codes).errors.length, [codes]);
  const invalidCodes = !!codeText.trim() && !validCodes;
  const invalidDates = !!validFrom && !!validTo && validFrom > validTo;
  const invalidLimit = !!maxUses && (!Number.isInteger(+maxUses) || +maxUses < 1 || +maxUses > 2147483647);
  const hasMessage = hasContent(content);
  const hasTerms = hasContent(terms);

  const create = useMutation({
    mutationFn: (data: CreatePromotionData) => apiRequest("POST", "/api/promotions", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/promotions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/promotion-stats"] });
      toast({
        title: t("promotionsPage.toasts.promotionCreated"),
        description: t(isActive ? "promotionsPage.builder.saved" : "promotionsPage.builder.inactive"),
      });
      navigate("/promotions");
    },
    onError: (error) =>
      toast({ title: t("promotionsPage.toasts.createError"), description: error.message, variant: "destructive" }),
  });

  function submit() {
    if (create.isPending) return;
    setSubmitted(true);
    if (!title.trim()) return document.getElementById("title")?.focus();
    if (!hasMessage) return editor.current?.commands.focus();
    if (invalidCodes || invalidDates || invalidLimit) {
      const section = document.getElementById(invalidCodes ? "codes" : "availability") as HTMLDetailsElement;
      section.open = true;
      document.getElementById(invalidCodes ? "codeInput" : invalidDates ? "validTo" : "maxUses")?.focus();
      return;
    }
    create.mutate({
      title: title.trim(),
      content,
      type,
      description: description.trim(),
      isActive,
      targetAudience: "all",
      promotionalCodes: codes.length ? codes : undefined,
      termsContent: hasTerms ? terms : undefined,
      validFrom: validFrom ? new Date(validFrom + "T00:00:00") : undefined,
      validTo: validTo ? new Date(validTo + "T23:59:59.999") : undefined,
      maxUses: maxUses ? +maxUses : undefined,
    });
  }

  const example = !title.trim() && !hasMessage && !description.trim() && !codeText.trim() && !hasTerms;
  const preview = renderPromotionEmailWrapper({
    title: title.trim() || t(example ? "promotionsPage.builder.sampleTitle" : "promotionsPage.builder.titleHint"),
    description,
    type,
    contentHtml: hasMessage
      ? sanitizeHtmlForPreview(content)
      : t(example ? "promotionsPage.builder.sampleBody" : "promotionsPage.builder.messageHint"),
    termsUrl: hasTerms ? "#terms" : null,
    code: example ? "SAVE20" : codes.length === 1 && !invalidCodes ? codes[0] : undefined,
  });

  return (
    <PromotionsShell
      className="pc-page"
      title={t("promotionsPage.builder.title")}
      intro={t("promotionsPage.builder.intro")}
      actions={
        <>
          <button className="nl-btn" disabled={create.isPending} onClick={() => navigate("/promotions")}>
            {t("promotionsPage.createPage.cancel")}
          </button>
          <button className="nl-btn nl-primary" disabled={create.isPending} onClick={submit}>
            {create.isPending ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
            {t(create.isPending ? "promotionsPage.createPage.creating" : "promotionsPage.builder.save")}
          </button>
        </>
      }
    >
      <div className="pc-layout">
        <section className="pc-compose">
          <div className="pc-main">
            <div className="pc-line">
              <h2>
                <FileText size={20} />
                {t("promotionsPage.builder.offer")}
              </h2>
              <PromotionPicker
                disabled={!ready}
                className="pc-action"
                onSelect={(offer) => insertPromotion(editor.current, offer)}
              />
            </div>
            <div>
              <label htmlFor="title">{t("promotionsPage.builder.headline")}</label>
              <input
                id="title"
                required
                placeholder={t("promotionsPage.builder.sampleTitle")}
                value={title}
                aria-invalid={submitted && !title.trim()}
                onChange={(e) => setTitle(e.target.value)}
              />
              {submitted && !title.trim() && <p role="alert">{t("promotionsPage.builder.needTitle")}</p>}
            </div>
            <div>
              <label onClick={() => editor.current?.commands.focus()}>{t("promotionsPage.builder.message")}</label>
              <div className="pc-editor" data-invalid={submitted && !hasMessage}>
                <RichTextEditor
                  compact
                  value={content}
                  onChange={setContent}
                  ariaLabel={t("promotionsPage.builder.message")}
                  onEditorReady={(instance) => {
                    editor.current = instance;
                    setReady(true);
                  }}
                  placeholder={t("promotionsPage.builder.prompt")}
                />
              </div>
              {submitted && !hasMessage && <p role="alert">{t("promotionsPage.builder.needMessage")}</p>}
            </div>
          </div>
          <div className="pc-options">
            <h3>{t("promotionsPage.builder.optional")}</h3>
            <Codes codes={codes} valid={validCodes} value={codeText} onChange={setCodeText} />
            <Option
              id="availability"
              icon={CalendarDays}
              label={t("promotionsPage.builder.dates")}
              summary={
                [validFrom, validTo].filter(Boolean).join(" – ") ||
                (maxUses ? maxUses + " " + t("promotionsPage.list.uses", { count: +maxUses }) : "")
              }
            >
              <div className="pc-pair">
                <label>
                  {t("promotionsPage.createPage.validFrom")}
                  <input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
                </label>
                <label>
                  {t("promotionsPage.createPage.validTo")}
                  <input
                    id="validTo"
                    type="date"
                    min={validFrom}
                    value={validTo}
                    onChange={(e) => setValidTo(e.target.value)}
                  />
                </label>
              </div>
              {invalidDates && <p role="alert">{t("promotionsPage.validation.dateRangeInvalid")}</p>}
              <label>
                {t("promotionsPage.createPage.maxUses")}
                <input
                  type="number"
                  id="maxUses"
                  min="1"
                  placeholder={t("promotionsPage.createPage.maxUsesPlaceholder")}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                />
              </label>
              <p className="pc-hint">{t("promotionsPage.builder.limitHelp")}</p>
              {invalidLimit && <p role="alert">{t("promotionsPage.builder.limitError")}</p>}
            </Option>
            <Option
              id="terms"
              icon={ScrollText}
              label={t("promotionsPage.builder.terms")}
              summary={hasTerms ? t("promotionsPage.builder.added") : ""}
            >
              <p className="pc-hint">{t("promotionsPage.builder.termsHelp")}</p>
              <div className="pc-editor">
                <RichTextEditor
                  compact
                  value={terms}
                  onChange={setTerms}
                  ariaLabel={t("promotionsPage.builder.terms")}
                  placeholder={t("promotionsPage.builder.termsPrompt")}
                />
              </div>
            </Option>
            <Option
              id="settings"
              icon={SlidersHorizontal}
              label={t("promotionsPage.builder.settings")}
              summary={!isActive ? t("promotionsPage.status.inactive") : ""}
            >
              <label>
                {t("promotionsPage.createPage.description")}
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("promotionsPage.createPage.descriptionPlaceholder")}
                />
              </label>
              <div className="pc-line">
                <label htmlFor="active">{t("promotionsPage.createPage.active")}</label>
                <Switch id="active" checked={isActive} onCheckedChange={setActive} />
              </div>
            </Option>
          </div>
        </section>
        <aside className="pc-preview">
          <div className="pc-line">
            <h2>
              <Mail size={20} />
              {t("promotionsPage.builder.preview")}
            </h2>
            <span className="pc-status" data-live={!example}>
              {t(example ? "promotionsPage.builder.example" : "promotionsPage.builder.live")}
            </span>
          </div>
          <div className="pc-stage">
            <div className="pc-email">
              <div className="pc-sender" aria-hidden>
                <span>
                  <Mail size={17} />
                </span>
                <i />
              </div>
              <div
                className="pc-body"
                onClick={(e) => e.preventDefault()}
                dangerouslySetInnerHTML={{ __html: preview }}
              />
              <div className="pc-tail" aria-hidden />
            </div>
          </div>
          <div className="pc-line pc-style">
            <div>
              {t("promotionsPage.builder.style")} <span>{t("promotionsPage.types." + type)}</span>
            </div>
            <div role="group" aria-label={t("promotionsPage.builder.style")}>
              {types.map((key) => (
                <button
                  key={key}
                  aria-pressed={type === key}
                  title={t("promotionsPage.types." + key)}
                  aria-label={t("promotionsPage.types." + key)}
                  style={{ background: getPromotionTypeTheme(key).border }}
                  onClick={() => setType(key)}
                >
                  {type === key && <Check size={16} />}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </PromotionsShell>
  );
}
