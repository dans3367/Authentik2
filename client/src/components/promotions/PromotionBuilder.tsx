import { useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import type { Editor } from "@tiptap/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Gift,
  Loader2,
  Mail,
  Megaphone,
  MessageSquare,
  Palette,
  Percent,
  ScrollText,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import type { Promotion, UpdatePromotionData } from "@shared/schema";
import { promotionType, renderPromotionEmailWrapper, type PromotionType } from "@shared/promotionTypeTheme";
import {
  DEFAULT_PROMOTION_ACCENT,
  DEFAULT_PROMOTION_TEMPLATE,
  parsePromotionMetadata,
  readPromotionDesign,
  writePromotionDesign,
  type PromotionDesign,
} from "@shared/promotionTemplates";
import RichTextEditor from "@/components/LazyRichTextEditor";
import { DeviceSwitch, type PreviewDevice } from "@/components/TaskyPage";
import { PromotionCodes } from "@/components/promotions/PromotionCodes";
import { insertPromotion, PromotionPicker } from "@/components/promotions/PromotionPicker";
import { PromotionStylePicker, withSampleCustomer } from "@/components/promotions/PromotionStylePicker";
import { Switch } from "@/components/ui/switch";
import { formatCodesForDisplay, parseUserCodes, validatePromotionalCodes } from "@/utils/codeGeneration";
import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import "@/pages/promotions/create.css";
import "./promotion-builder.css";

const TYPES: { key: PromotionType; icon: LucideIcon }[] = [
  { key: "sale", icon: Percent },
  { key: "birthday", icon: Gift },
  { key: "announcement", icon: Megaphone },
  { key: "event", icon: Calendar },
  { key: "newsletter", icon: Mail },
  { key: "survey", icon: MessageSquare },
];

const STEPS = [
  { id: "offer", label: "promotionsPage.builder.offerStep" },
  { id: "design", label: "promotionsPage.styles.label" },
  { id: "codes", label: "promotionsPage.builder.codes" },
  { id: "rules", label: "promotionsPage.builder.rulesStep" },
  { id: "review", label: "promotionsPage.builder.review" },
] as const;
type Step = (typeof STEPS)[number]["id"];

type Problem = { step: Step; section?: string; field: string };

/** An offer as the API returns it, with its codes already parsed. */
export type SavedPromotion = Omit<Promotion, "promotionalCodes"> & { promotionalCodes: string[] | null };

/** Empty optional values are null, which clears them on an existing offer. */
export type PromotionValues = Omit<UpdatePromotionData, "title" | "content" | "metadata"> & {
  title: string;
  content: string;
  metadata: string;
};

function hasContent(html: string) {
  return !!html.replace(/<[^>]*>|&nbsp;|&#160;|\u200b/gi, "").trim() || /<img\s/i.test(html);
}

function dateInput(value: Date | string | null | undefined) {
  return value ? format(new Date(value), "yyyy-MM-dd") : "";
}

function initialValues(promotion?: SavedPromotion) {
  return {
    title: promotion?.title ?? "",
    content: promotion?.content ?? "",
    description: promotion?.description ?? "",
    terms: promotion?.termsContent ?? "",
    type: promotion ? promotionType(promotion.type) : ("sale" as PromotionType),
    design: promotion
      ? readPromotionDesign(promotion.metadata)
      : ({ template: DEFAULT_PROMOTION_TEMPLATE, accent: DEFAULT_PROMOTION_ACCENT } as PromotionDesign),
    codeText: formatCodesForDisplay(promotion?.promotionalCodes ?? []),
    validFrom: dateInput(promotion?.validFrom),
    validTo: dateInput(promotion?.validTo),
    maxUses: promotion?.maxUses ? String(promotion.maxUses) : "",
    isActive: promotion?.isActive ?? true,
  };
}

/** A card on the page, or a collapsed row for the optional parts of a new offer. */
function Section({
  id,
  icon: Icon,
  title,
  help,
  summary,
  collapsible,
  hidden,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  help?: string;
  summary?: string;
  collapsible?: boolean;
  hidden?: boolean;
  children: ReactNode;
}) {
  if (collapsible)
    return (
      <details id={id}>
        <summary>
          <Icon size={18} />
          {title}
          <span>{summary}</span>
          <ChevronDown size={17} />
        </summary>
        <div className="pc-fields">
          {help && <p className="pc-hint">{help}</p>}
          {children}
        </div>
      </details>
    );
  return (
    <section id={id} className="pb-card" aria-labelledby={id + "-title"} hidden={hidden}>
      <header>
        <h2 id={id + "-title"}>
          <Icon size={20} />
          {title}
        </h2>
        {help && <p className="pc-hint">{help}</p>}
      </header>
      {children}
    </section>
  );
}

/**
 * The offer form with its live email preview. A new offer is a single page with
 * the optional parts folded away; an existing one is split into steps that can
 * be opened, and saved from, in any order.
 */
export function PromotionBuilder({
  promotion,
  pending,
  onSubmit,
  onCancel,
}: {
  promotion?: SavedPromotion;
  pending: boolean;
  onSubmit: (values: PromotionValues) => void;
  onCancel: () => void;
}) {
  const { t, i18n } = useTranslation();
  const editing = !!promotion;
  const editor = useRef<Editor | null>(null);
  const stepper = useRef<HTMLElement>(null);
  const [initial] = useState(() => initialValues(promotion));
  const [form, setForm] = useState(initial);
  const [step, setStep] = useState<Step>("offer");
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [ready, setReady] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { title, content, description, terms, type, codeText, validFrom, validTo, maxUses, isActive } = form;

  function update(values: Partial<typeof form>) {
    setForm((current) => ({ ...current, ...values }));
  }

  const codes = useMemo(() => parseUserCodes(codeText), [codeText]);
  const validCodes = useMemo(() => !validatePromotionalCodes(codes).errors.length, [codes]);
  // Codes saved earlier stay exactly as they are until someone edits them.
  const codesChanged = codeText !== initial.codeText;
  const invalidCodes = codesChanged && !!codeText.trim() && !validCodes;
  const invalidDates = !!validFrom && !!validTo && validFrom > validTo;
  const invalidLimit = !!maxUses && (!Number.isInteger(+maxUses) || +maxUses < 1 || +maxUses > 2147483647);
  const hasMessage = hasContent(content);
  const hasTerms = hasContent(terms);
  const endDate = validTo ? new Date(validTo + "T23:59:59.999") : null;
  const design: PromotionDesign = {
    ...form.design,
    language: form.design.language ?? i18n.language,
    // The dates above are read in this browser's calendar.
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };

  const problems: Problem[] = [];
  if (!title.trim()) problems.push({ step: "offer", field: "#title" });
  if (!hasMessage) problems.push({ step: "offer", field: "#message .tiptap" });
  if (invalidCodes) problems.push({ step: "codes", section: "codes", field: "#codeInput" });
  if (invalidDates) problems.push({ step: "rules", section: "availability", field: "#validTo" });
  if (invalidLimit) problems.push({ step: "rules", section: "availability", field: "#maxUses" });

  const stepIndex = STEPS.findIndex(({ id }) => id === step);

  function goTo(next: Step) {
    flushSync(() => setStep(next));
    if (stepper.current && stepper.current.getBoundingClientRect().top < 0) stepper.current.scrollIntoView();
  }

  function show({ step: target, section, field }: Problem) {
    flushSync(() => {
      setSubmitted(true);
      setStep(target);
    });
    const details = section && document.getElementById(section);
    if (details instanceof HTMLDetailsElement) details.open = true;
    document.querySelector<HTMLElement>(field)?.focus();
  }

  function next() {
    const problem = problems.find((item) => item.step === step);
    if (problem) show(problem);
    else goTo(STEPS[stepIndex + 1].id);
  }

  function submit() {
    if (pending) return;
    if (problems.length) return show(problems[0]);
    onSubmit({
      title: title.trim(),
      content,
      type,
      description: description.trim(),
      isActive,
      promotionalCodes: codesChanged ? codes : undefined,
      termsContent: hasTerms ? terms : null,
      validFrom: validFrom ? new Date(validFrom + "T00:00:00") : null,
      validTo: endDate,
      maxUses: maxUses ? +maxUses : null,
      metadata: writePromotionDesign(design, {
        ...parsePromotionMetadata(promotion?.metadata),
        ...(editing && { codesEnabled: codes.length > 0 }),
      }),
    });
  }

  const example = !editing && !title.trim() && !hasMessage && !description.trim() && !codeText.trim() && !hasTerms;
  const preview = withSampleCustomer(
    renderPromotionEmailWrapper({
      title: title.trim() || t(example ? "promotionsPage.builder.sampleTitle" : "promotionsPage.builder.titleHint"),
      description,
      type,
      contentHtml: hasMessage
        ? sanitizeHtmlForPreview(content)
        : t(example ? "promotionsPage.builder.sampleBody" : "promotionsPage.builder.messageHint"),
      termsUrl: hasTerms ? "#terms" : null,
      // Private lists are never printed in a message.
      code: example ? "SAVE20" : codes.length === 1 && !invalidCodes ? codes[0] : undefined,
      design,
      validTo: endDate,
    }),
  );

  const day = (value: string) =>
    new Date(value + "T00:00:00").toLocaleDateString(i18n.language, { dateStyle: "medium" });
  const dateSummary =
    validFrom && validTo
      ? `${day(validFrom)} – ${day(validTo)}`
      : validFrom
        ? t("promotionsPage.builder.fromDate", { date: day(validFrom) })
        : validTo
          ? t("promotionsPage.builder.untilDate", { date: day(validTo) })
          : "";
  const usesSummary = maxUses ? `${maxUses} ${t("promotionsPage.list.uses", { count: +maxUses })}` : "";
  const codeSummary =
    codes.length === 1 ? codes[0] : codes.length ? t("promotionsPage.list.codes", { count: codes.length }) : "";

  const review: { label: string; value: string; step: Step }[] = [
    { label: t("promotionsPage.builder.headline"), value: title.trim() || t("common.none"), step: "offer" },
    { label: t("promotionsPage.builder.style"), value: t("promotionsPage.types." + type), step: "design" },
    {
      label: t("promotionsPage.styles.label"),
      value: t("promotionsPage.styles." + form.design.template),
      step: "design",
    },
    { label: t("promotionsPage.builder.codes"), value: codeSummary || t("common.none"), step: "codes" },
    {
      label: t("promotionsPage.builder.dates"),
      value: [
        dateSummary || t("promotionsPage.builder.anytime"),
        usesSummary || t("promotionsPage.builder.unlimited"),
      ].join(" · "),
      step: "rules",
    },
    {
      label: t("promotionsPage.builder.terms"),
      value: t(hasTerms ? "promotionsPage.builder.added" : "common.none"),
      step: "rules",
    },
    {
      label: t("promotionsPage.createPage.previewStatus"),
      value: t(isActive ? "promotionsPage.status.active" : "promotionsPage.status.inactive"),
      step: "rules",
    },
  ];

  const offerFields = (
    <Section
      id="offer"
      icon={FileText}
      title={t("promotionsPage.builder.offer")}
      help={t("promotionsPage.builder.offerHelp")}
      hidden={editing && step !== "offer"}
    >
      <div>
        <label htmlFor="title">{t("promotionsPage.builder.headline")}</label>
        <input
          id="title"
          required
          placeholder={t("promotionsPage.builder.sampleTitle")}
          value={title}
          aria-invalid={submitted && !title.trim()}
          onChange={(e) => update({ title: e.target.value })}
        />
        {submitted && !title.trim() && <p role="alert">{t("promotionsPage.builder.needTitle")}</p>}
      </div>
      <div>
        <label htmlFor="description">
          {t("promotionsPage.createPage.description")} <small>({t("promotionsPage.builder.optionalField")})</small>
        </label>
        <textarea
          id="description"
          rows={2}
          value={description}
          onChange={(e) => update({ description: e.target.value })}
          placeholder={t("promotionsPage.createPage.descriptionPlaceholder")}
        />
      </div>
      <div>
        <div className="pc-line">
          <label onClick={() => editor.current?.commands.focus()}>{t("promotionsPage.builder.message")}</label>
          <PromotionPicker
            disabled={!ready}
            className="pc-action"
            onSelect={(offer) => insertPromotion(editor.current, offer)}
          />
        </div>
        <div id="message" className="pc-editor" data-invalid={submitted && !hasMessage}>
          <RichTextEditor
            compact
            value={content}
            onChange={(html) => update({ content: html })}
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
    </Section>
  );

  const designFields = (
    <Section
      id="design"
      icon={Palette}
      title={t("promotionsPage.styles.label")}
      help={t("promotionsPage.builder.designHelp")}
      hidden={editing && step !== "design"}
    >
      <PromotionStylePicker
        type={type}
        value={form.design}
        onChange={(style) => update({ design: { ...form.design, ...style } })}
      />
      <fieldset>
        <legend>{t("promotionsPage.builder.style")}</legend>
        <div className="pb-types">
          {TYPES.map(({ key, icon: Icon }) => (
            <label key={key} data-kind={key}>
              <input
                type="radio"
                name="promotion-type"
                className="sr-only"
                checked={type === key}
                onChange={() => update({ type: key })}
              />
              <Icon size={16} aria-hidden />
              {t("promotionsPage.types." + key)}
            </label>
          ))}
        </div>
      </fieldset>
    </Section>
  );

  const optionalFields = (
    <>
      <Section
        id="codes"
        icon={Ticket}
        title={t("promotionsPage.builder.codes")}
        summary={invalidCodes ? "" : codeSummary}
        collapsible={!editing}
        hidden={step !== "codes"}
      >
        <PromotionCodes
          codes={codes}
          valid={validCodes}
          value={codeText}
          onChange={(value) => update({ codeText: value })}
        />
      </Section>
      <Section
        id="availability"
        icon={CalendarDays}
        title={t("promotionsPage.builder.dates")}
        summary={[dateSummary || usesSummary, !isActive && t("promotionsPage.status.inactive")]
          .filter(Boolean)
          .join(" · ")}
        collapsible={!editing}
        hidden={step !== "rules"}
      >
        <div className="pc-pair">
          <label>
            {t("promotionsPage.createPage.validFrom")}
            <input type="date" value={validFrom} onChange={(e) => update({ validFrom: e.target.value })} />
          </label>
          <label>
            {t("promotionsPage.createPage.validTo")}
            <input
              id="validTo"
              type="date"
              min={validFrom}
              value={validTo}
              aria-invalid={invalidDates}
              onChange={(e) => update({ validTo: e.target.value })}
            />
          </label>
        </div>
        {invalidDates && <p role="alert">{t("promotionsPage.validation.dateRangeInvalid")}</p>}
        <div>
          <label htmlFor="maxUses">{t("promotionsPage.createPage.maxUses")}</label>
          <input
            type="number"
            id="maxUses"
            min="1"
            placeholder={t("promotionsPage.createPage.maxUsesPlaceholder")}
            value={maxUses}
            aria-invalid={invalidLimit}
            onChange={(e) => update({ maxUses: e.target.value })}
          />
          {invalidLimit && <p role="alert">{t("promotionsPage.builder.limitError")}</p>}
          <p className="pc-hint">{t("promotionsPage.builder.limitHelp")}</p>
        </div>
        <div className="pb-toggle">
          <div>
            <label htmlFor="active">{t("promotionsPage.status.active")}</label>
            <p className="pc-hint">{t("promotionsPage.builder.activeHelp")}</p>
          </div>
          <Switch id="active" checked={isActive} onCheckedChange={(checked) => update({ isActive: checked })} />
        </div>
      </Section>
      <Section
        id="terms"
        icon={ScrollText}
        title={t("promotionsPage.builder.terms")}
        help={t("promotionsPage.builder.termsHelp")}
        summary={hasTerms ? t("promotionsPage.builder.added") : ""}
        collapsible={!editing}
        hidden={step !== "rules"}
      >
        <div className="pc-editor">
          <RichTextEditor
            compact
            value={terms}
            onChange={(html) => update({ terms: html })}
            ariaLabel={t("promotionsPage.builder.terms")}
            placeholder={t("promotionsPage.builder.termsPrompt")}
          />
        </div>
      </Section>
    </>
  );

  return (
    <>
      {editing && (
        <nav className="pb-steps" ref={stepper} aria-label={t("promotionsPage.builder.steps")}>
          <ol>
            {STEPS.map(({ id, label }, index) => {
              const invalid = submitted && problems.some((problem) => problem.step === id);
              return (
                <li key={id} data-done={index < stepIndex}>
                  <button
                    type="button"
                    aria-current={id === step ? "step" : undefined}
                    data-invalid={invalid}
                    onClick={() => goTo(id)}
                  >
                    <i aria-hidden>
                      {invalid ? <AlertCircle size={15} /> : index < stepIndex ? <Check size={15} /> : index + 1}
                    </i>
                    <b>{t(label)}</b>
                    {invalid && <span className="sr-only">{t("promotionsPage.builder.stepError")}</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <div className="pc-layout pb-layout">
        <div className="pb-form">
          {offerFields}
          {designFields}
          {editing ? (
            optionalFields
          ) : (
            <section className="pb-card pb-optional">
              <h2>{t("promotionsPage.builder.optional")}</h2>
              {optionalFields}
            </section>
          )}
          {editing && (
            <Section
              id="review"
              icon={ClipboardCheck}
              title={t("promotionsPage.builder.review")}
              help={t("promotionsPage.builder.reviewHelp")}
              hidden={step !== "review"}
            >
              <dl className="pb-review">
                {review.map((row) => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                    <button
                      type="button"
                      className="pc-action"
                      aria-label={t("promotionsPage.builder.change", { section: row.label })}
                      onClick={() => goTo(row.step)}
                    >
                      {t("common.edit")}
                    </button>
                  </div>
                ))}
              </dl>
              <dl className="pb-facts" aria-label={t("promotionsPage.editPage.promotionInfo")}>
                <div>
                  <dt>{t("promotionsPage.editPage.timesUsed")}</dt>
                  <dd>
                    {promotion.usageCount ?? 0}
                    {promotion.maxUses ? ` / ${promotion.maxUses}` : ""}
                  </dd>
                </div>
                {([
                  ["created", promotion.createdAt],
                  ["lastUpdated", promotion.updatedAt],
                ] as const).map(
                  ([key, value]) =>
                    value && (
                      <div key={key}>
                        <dt>{t("promotionsPage.editPage." + key)}</dt>
                        <dd>{new Date(value).toLocaleDateString(i18n.language, { dateStyle: "medium" })}</dd>
                      </div>
                    ),
                )}
              </dl>
            </Section>
          )}
        </div>
        <aside className="pc-preview pb-preview">
          <div className="pc-line">
            <h2>
              <Mail size={20} />
              {t("promotionsPage.builder.preview")}
            </h2>
            <span className="pc-status" data-live={!example}>
              {t(example ? "promotionsPage.builder.example" : "promotionsPage.builder.live")}
            </span>
            <DeviceSwitch value={device} onChange={setDevice} />
          </div>
          <div className="pc-stage">
            <div className="pc-email" data-device={device}>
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
        </aside>
      </div>
      <div className="tasky-actionbar pb-bar">
        {editing && stepIndex > 0 ? (
          <button type="button" className="nl-btn" disabled={pending} onClick={() => goTo(STEPS[stepIndex - 1].id)}>
            <ArrowLeft size={17} />
            <b>{t("common.back")}</b>
          </button>
        ) : (
          <button type="button" className="nl-btn" disabled={pending} onClick={onCancel}>
            {t("promotionsPage.createPage.cancel")}
          </button>
        )}
        {editing && step !== "review" && (
          <button type="button" className="nl-btn" disabled={pending} onClick={next}>
            {t("common.next")}
            <ArrowRight size={17} />
          </button>
        )}
        <button type="button" className="nl-btn nl-primary" disabled={pending} onClick={submit}>
          {pending ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
          {t(
            editing
              ? pending
                ? "promotionsPage.editPage.updating"
                : "promotionsPage.editPage.updatePromotion"
              : pending
                ? "promotionsPage.createPage.creating"
                : "promotionsPage.builder.save",
          )}
        </button>
      </div>
    </>
  );
}
