import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { CakeSlice, Check, Eye, Pause, Play, RotateCcw } from "lucide-react";
import { ageColors, ageDesigns, colorPairsFor, findAgeCard, type AgeDesign, type AgeCardColor } from "@shared/ageCards";

/** Artwork to choose from for one age group. Shows nothing for a group without a library. */
export function AgeDesignLibrary({ group, defaultChoice, image, disabled, onSelect, colorPreview, onPreview }: {
  defaultChoice?: { selected: boolean; onToggle: () => void };
  colorPreview?: AgeCardColor;
  onPreview: (color: AgeCardColor) => void;
  group: string;
  image: string | null;
  disabled: boolean;
  onSelect: (design: AgeDesign) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "cards.age.designs" });
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const original = findAgeCard(group);
  const designs = ageDesigns[group];
  const panel = useRef<HTMLDivElement>(null);
  const scrollToPair = useRef(false);
  const select = (design: AgeDesign) => {
    scrollToPair.current = true;
    onSelect(design);
  };
  const paired = !!colorPairsFor(group);
  const pair = ageColors(group, image);
  useLayoutEffect(() => {
    // Open at the default option even if the saved artwork is far down the gallery.
    if (pair && scrollToPair.current) panel.current?.scrollIntoView({ block: "nearest" });
    scrollToPair.current = false;
  }, [pair]);
  if (!original || !designs) return null;
  const originalSelected = image === original.image;
  const index = designs.findIndex(design => design.image === image);
  const thumbnail = (url: string) => paused ? url.replace(/\.gif$/, ".webp") : url;
  return (
    <div>
      <div className="cd-row">
        {t(group)}
        <button type="button" className="cd-reset" onClick={() => setPaused(!paused)}>
          {paused ? <Play size={14} /> : <Pause size={14} />}
          {t(paused ? "play" : "pause")}
        </button>
      </div>
      {defaultChoice && (
        <button type="button" className="cd-default-design" disabled={disabled}
          aria-pressed={defaultChoice.selected} aria-label={t("useDefault")} onClick={defaultChoice.onToggle}>
          <CakeSlice size={20} />
          <span>{t("useDefault")}<small>{t("defaultHint")}</small></span>
          {defaultChoice.selected && <Check size={18} />}
        </button>
      )}
      <div className="cd-design-grid" role="group" aria-label={t(group)}>
        {designs.map((design) => (
          <button type="button" className="cd-design-choice" key={design.id} disabled={disabled}
            aria-pressed={image === design.image}
            aria-expanded={paired ? image === design.image : undefined}
            onClick={() => select(design)}>
            <img src={thumbnail(design.image)} alt="" />
            <span>{t(design.id)}{paired && <i className="cd-color-dots" aria-hidden />}</span>
            {image === design.image && <Check className="cd-picked" size={20} strokeWidth={3} />}
          </button>
        ))}
        <button type="button" className="cd-original" disabled={disabled || originalSelected}
          onClick={() => select(original)}>
          {originalSelected ? <Check size={18} /> : <RotateCcw size={18} />}
          <span>{t("original")}</span>
        </button>
        {pair && (
          <div ref={panel} className="cd-color-pair" role="group"
            aria-label={t("previewColors", { design: t(originalSelected ? "original" : pair.id) })}
            style={{ "--row-wide": Math.floor(index / 3) + 2, "--row-narrow": Math.floor(index / 2) + 2 } as CSSProperties}>
            <div className="cd-pair-heading">
              <strong>{t(originalSelected ? "original" : pair.id)}</strong>
              <small><Check size={14} />{t("bothIncluded")}</small>
            </div>
            {pair.versions.map(({ color, image: cover }) => (
              <button key={color} type="button" disabled={disabled} aria-pressed={colorPreview === color}
                onClick={() => onPreview(color)}>
                <img src={thumbnail(cover)} alt="" />
                <span>{colorPreview === color && <Eye size={14} />}{t(color)}</span>
              </button>
            ))}
            <p>{t(group === "age-seniors" ? "seniorColorHint" : "colorHint")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
