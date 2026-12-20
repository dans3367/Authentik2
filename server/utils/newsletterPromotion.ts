import { z } from "zod";
import { cleanNewsletterHtml } from "./newsletterHtml";

const attachment = z.object({
  title: z.string(),
  html: z
    .string()
    .transform((html) => cleanNewsletterHtml(html))
    .pipe(z.string().min(1)),
});

// Keep the attachment outside the versioned editor document. Each editor owns
// only the body, so changing or re-saving the draft cannot duplicate the offer.
export function readNewsletterPromotion(data?: string) {
  if (!data) return;
  let parsed;
  try {
    parsed = JSON.parse(data);
  } catch {
    return;
  }
  if (parsed?.attachedPromotion) return attachment.parse(parsed.attachedPromotion);
}
