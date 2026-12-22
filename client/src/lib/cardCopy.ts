import { processPlaceholders } from "@shared/cardEmail";

/** Card copy as plain text, filled in with the same sample name the designer uses. */
export function plainCopy(html: string, brandName?: string) {
  const filled = processPlaceholders(html, { firstName: "Alex", recipientName: "Alex", brandName });
  const spaced = filled.replace(/<\/(?:p|div|li|h[1-6])>|<br\s*\/?>/gi, "$& ");
  const text = new DOMParser().parseFromString(spaced, "text/html").body.textContent ?? "";
  return text.replace(/\s+/g, " ").trim();
}
