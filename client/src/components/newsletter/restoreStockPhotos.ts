import { newsletterAssetUrl } from "@shared/newsletterArtwork";
import { needsPhotoReplacement, replacementPath } from "@shared/stockImages";
import { photoCreditSchema } from "@shared/newsletterV1";

// Upgrade the in-memory copy only. Keep old HTML slots clickable without
// contacting a retired image host or silently choosing a different photo.
export function restoreStockPhotos(data: string, fallbackHtml: string) {
  const placeholder = newsletterAssetUrl(replacementPath);
  let needsPhotos = false;
  function image(src: string) {
    if (!needsPhotoReplacement(src)) return src;
    needsPhotos = true;
    return placeholder;
  }
  function html(value: string) {
    return value.replace(/(<img\b[^>]*?\ssrc\s*=\s*)(["'])([^"']+)\2/gi,
      (_, attr, quote, src) => attr + quote + image(src) + quote);
  }
  let parsed;
  try {
    parsed = JSON.parse(data, (key, value) => {
      if (key === "photoCredit" && !photoCreditSchema.safeParse(value).success) return undefined;
      if (key === "src" && typeof value === "string") return image(value);
      if (["html", "notionHtml", "contentHtml"].includes(key) && typeof value === "string") return html(value);
      return value;
    });
  } catch {
    // Classic drafts can have only the rendered body.
  }
  // Structured V2 letters can regenerate missing slots with Add photos.
  if (parsed?.editor === "v2" && Array.isArray(parsed.photos)) {
    parsed.photos = parsed.photos.filter((photo: { src?: string }) => photo?.src !== placeholder);
  }
  const legacyHtml = parsed?.editor && ["v1", "v2", "v3"].includes(parsed.editor)
    ? "" : parsed?.notionHtml ?? html(fallbackHtml);
  return { parsed, legacyHtml, needsPhotos };
}
