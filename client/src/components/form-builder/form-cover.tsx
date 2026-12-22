import type { CSSProperties } from "react";
import { formStyles, isFormStyle, isPhotoStyle, savedFormBackground, savedFormHeader } from "@shared/form-themes";
import { FormBackgroundPhoto } from "@shared/form-themes/header-photo";
import "@shared/form-themes/styles.css";
import type { FormElement } from "@/types/form-builder";

const themeSwatches: Record<string, string> = {
  "brutalist-pop": "linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)",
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
  const style = isFormStyle(id) ? formStyles[id] : undefined;
  const photo = savedFormHeader(theme);
  const questions = fields.filter(({ type }) => type !== "spacer" && type !== "image").slice(0, 3);
  return (
    <span
      className={style && isPhotoStyle(id) ? `forms-cover-art tf-photo tf-${id}` : "forms-cover-art"}
      aria-hidden
      style={{ "--swatch": style?.swatch ?? themeSwatches[id] ?? formStyles.minimal.swatch } as CSSProperties}
    >
      <FormBackgroundPhoto photo={savedFormBackground(theme)} />
      <span className={style ? `forms-sheet tf-${style.id}` : "forms-sheet"} data-theme={style?.id}>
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
