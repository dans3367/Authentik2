import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, Wand2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { generatePromotionalCodes, type CodeFormat } from "@/utils/codeGeneration";

/** One shared code, a pasted list or a generated batch, all kept as text. */
export function PromotionCodes({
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
    <>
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
    </>
  );
}
