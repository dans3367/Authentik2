import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Check, Palette } from "lucide-react";
import { getPromotionTypeTheme, renderPromotionEmailWrapper, type PromotionType } from "@shared/promotionTypeTheme";
import {
  DEFAULT_PROMOTION_ACCENT,
  PROMOTION_TEMPLATES,
  type PromotionColors,
  type PromotionDesign,
  type PromotionTemplate,
} from "@shared/promotionTemplates";
import "./promotion-style.css";

type Style = Pick<PromotionDesign, "template" | "accent">;

/** Fill in merge tags the way a recipient would see them. */
export function withSampleCustomer(html: string) {
  return html
    .replace(/\{\{\s*first_?name\s*\}\}|\{(?:customer|first)_name\}/gi, "Maria")
    .replace(/\{\{\s*last_?name\s*\}\}/gi, "Lopez")
    .replace(/\{\{\s*full_?name\s*\}\}/gi, "Maria Lopez");
}

export function PromotionStylePicker({ type, value, onChange, templateColors }: {
  type: PromotionType;
  value: Style;
  templateColors?: PromotionColors;
  onChange: (style: Style) => void;
}) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const { template, accent } = value;
  const typeColor = getPromotionTypeTheme(type).accent;
  const custom = !!accent && accent !== DEFAULT_PROMOTION_ACCENT;

  const samples = useMemo(() => Object.fromEntries(PROMOTION_TEMPLATES.map((key) => [key,
    renderPromotionEmailWrapper({
      type,
      title: t("promotionsPage.builder.sampleTitle"),
      contentHtml: t("promotionsPage.styles.sample"),
      code: "SAVE20",
      design: { template: key, accent, language: i18n.language },
    }, templateColors),
  ])) as Record<PromotionTemplate, string>, [type, accent, t, i18n.language, templateColors]);

  return (
    <div className="ps-picker">
      <div className="ps-templates" role="radiogroup" aria-label={t("promotionsPage.styles.label")}>
        {PROMOTION_TEMPLATES.map((key) => (
          <label key={key} className="ps-template">
            <input
              type="radio"
              name={id}
              value={key}
              checked={template === key}
              onChange={() => onChange({ template: key, accent })}
            />
            <span className="ps-thumb" aria-hidden>
              <span dangerouslySetInnerHTML={{ __html: samples[key] }} />
            </span>
            <span className="ps-name">
              {t("promotionsPage.styles." + key)}
              {template === key && <Check size={14} aria-hidden />}
            </span>
          </label>
        ))}
      </div>
      {!templateColors && template !== "classic" && (
        <div className="ps-accent">
          <span>{t("promotionsPage.styles.accent")}</span>
          <div role="group" aria-label={t("promotionsPage.styles.accent")}>
            {[
              { color: DEFAULT_PROMOTION_ACCENT, accent: DEFAULT_PROMOTION_ACCENT, label: t("promotionsPage.styles.gold") },
              { color: typeColor, accent: undefined, label: t("promotionsPage.styles.matchType") },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                className="ps-swatch"
                aria-pressed={accent === option.accent}
                aria-label={option.label}
                title={option.label}
                style={{ background: option.color }}
                onClick={() => onChange({ template, accent: option.accent })}
              >
                {accent === option.accent && <Check size={15} color="#fff" />}
              </button>
            ))}
            <label className="ps-custom" data-active={custom} title={t("promotionsPage.styles.custom")}>
              <Palette size={15} aria-hidden />
              {t("promotionsPage.styles.custom")}
              <input
                type="color"
                value={accent ?? typeColor}
                onChange={(e) => onChange({ template, accent: e.target.value })}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
