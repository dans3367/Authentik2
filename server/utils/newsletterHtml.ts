import { v3DocumentSchema } from "../../shared/newsletterV3";
import { cleanNewsletterHtml } from "../../shared/cleanNewsletterHtml";

export { cleanNewsletterHtml };

export const newsletterBody = v3DocumentSchema.shape.html.refine(html =>
  /^<[a-z]/i.test(html) && !!html.replace(/<[^>]*>/g, "").trim(), "Missing newsletter body");

// Revalidate even when an API caller bypasses the AI and posts a document directly.
export const safeV3Document = v3DocumentSchema.extend({
  html: v3DocumentSchema.shape.html.transform(html => cleanNewsletterHtml(html)).pipe(newsletterBody),
});
