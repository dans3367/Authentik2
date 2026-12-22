import type { CSSProperties } from "react";
import { formStyles, isFormStyle, savedFormHeader } from "@shared/form-themes";
import type { FormElement } from "@/types/form-builder";

const themeSwatches: Record<string, string> = {
  minimal: "linear-gradient(135deg, #64748b 0%, #334155 100%)",
  modern: formStyles.modern.swatch,
  professional: formStyles.professional.swatch,
  playful: formStyles.playful.swatch,
  elegant: formStyles.elegant.swatch,
  "modern-bold": "linear-gradient(135deg, #f97316 0%, #ef4444 60%, #7c3aed 100%)",
  neon: "linear-gradient(135deg, #22d3ee 0%, #34d399 100%)",
  nature: "linear-gradient(135deg, #10b981 0%, #047857 100%)",
  luxury: "linear-gradient(135deg, #fbbf24 0%, #92400e 100%)",
  retro: "linear-gradient(135deg, #f97316 0%, #ec4899 60%, #a855f7 100%)",
  "neo-modern": "linear-gradient(135deg, #34d399 0%, #0d9488 100%)",
  aurora: "linear-gradient(135deg, #0ea5e9 0%, #d946ef 60%, #f43f5e 100%)",
  cosmic: "linear-gradient(135deg, #a855f7 0%, #ec4899 60%, #22d3ee 100%)",
  brutalist: "linear-gradient(135deg, #1f2937 0%, #111827 100%)",
  "pastel-dream": "linear-gradient(135deg, #c4b5fd 0%, #fbcfe8 100%)",
  promotional: "linear-gradient(135deg, #ef4444 0%, #f97316 50%, #fbbf24 100%)",
  "brutalist-pop": "linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)",
  "brutalist-noir": "linear-gradient(135deg, #1e40af 0%, #0f172a 100%)",
  "ocean-breeze": "linear-gradient(135deg, #06b6d4 0%, #0ea5e9 100%)",
  "sunset-warmth": "linear-gradient(135deg, #f59e0b 0%, #ef6f6f 50%, #ec4899 100%)",
  "monospace-terminal": "linear-gradient(135deg, #16a34a 0%, #064e3b 100%)",
  silk: "linear-gradient(135deg, #fda4af 0%, #fde68a 50%, #fb7185 100%)",
  "art-deco": "linear-gradient(135deg, #c9a84c 0%, #8a6f24 100%)",
  vapor: "linear-gradient(135deg, #ff2d95 0%, #b967ff 50%, #01cdfe 100%)",
  custom: "linear-gradient(135deg, #7c5cff 0%, #5b3df5 60%, #2dd4bf 100%)",
};

export function parseFields(formData: string): FormElement[] {
  try {
    const { elements } = JSON.parse(formData);
    return Array.isArray(elements) ? elements : [];
  } catch {
    // A malformed form should not prevent the rest of the library from loading.
    return [];
  }
}

function themeId(theme: string) {
  try {
    const id = JSON.parse(theme)?.id;
    if (typeof id === "string") return id;
  } catch {
    // Older forms store just the theme id.
  }
  return theme || "minimal";
}

/** A decorative miniature of the form: its theme artwork and first few questions. */
export function FormCover({ theme, fields }: { theme: string; fields: FormElement[] }) {
  const id = themeId(theme);
  const photo = savedFormHeader(theme);
  const questions = fields.filter(({ type }) => type !== "spacer" && type !== "image").slice(0, 3);
  return (
    <span
      className="forms-cover-art"
      aria-hidden
      style={{ "--swatch": themeSwatches[id] || themeSwatches.minimal } as CSSProperties}
    >
      <span className="forms-sheet" data-theme={isFormStyle(id) ? id : undefined}>
        <span className="forms-band">
          {photo && (
            <img
              src={photo.url}
              alt=""
              loading="lazy"
              style={{ objectPosition: `${photo.frame.x}% ${photo.frame.y}%` }}
            />
          )}
        </span>
        {questions.map((field, index) => (
          <span key={field.id ?? index} className="forms-question" data-type={field.type}>
            <span>{field.label}</span>
            {field.type !== "label" && <i />}
          </span>
        ))}
        {!questions.length && (
          <span className="forms-question" data-type="empty">
            <i />
            <i />
          </span>
        )}
      </span>
    </span>
  );
}
