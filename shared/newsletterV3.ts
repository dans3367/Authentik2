import { z } from "zod";
import { isProductTheme, type ProductTheme } from "./newsletterV1";
import { draftSchema, generationSchema, newsletterThemes } from "./newsletterV2";

// A saved newsletter default may have no product layout.
export function showcaseTheme(theme?: string): ProductTheme {
  return isProductTheme(theme) ? theme : "market";
}

// Positions refer to non-empty text runs in this snapshot only. Keep tracking
// separate from the email HTML and never save a second copy of the author's text.
const editedField = z.union([z.literal("subject"), z.number().int().min(0).max(64_000)]);
export type EditedField = z.infer<typeof editedField>;

export const offerItemLimit = 6;
export const imageDirectionLimit = 600;

// Authors often leave out the scheme. Only web pages can be item destinations.
const itemLink = z.string().trim().max(500)
  .transform(value => /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : "https://" + value)
  .refine(value => {
    if (!/^https?:\/\/[^\s<>"]+$/i.test(value)) return false;
    try {
      const { hostname, username, password } = new URL(value);
      return /\.[a-z\d-]{2,}$/i.test(hostname) && !username && !password;
    } catch {
      return false;
    }
  });

// The products or services a new promotion is built around.
export const offerSchema = z.object({
  kind: z.enum(["product", "service"]),
  items: z.array(z.object({
    name: z.string().trim().min(1).max(120),
    price: z.string().trim().min(1).max(60).optional(),
    details: z.string().trim().min(1).max(300).optional(),
    link: itemLink.optional(),
  })).min(1).max(offerItemLimit),
});
export type Offer = z.infer<typeof offerSchema>;

// The selected theme is only a starting point. The edited body is authoritative.
export const v3DocumentSchema = z.object({
  editor: z.literal("v3"),
  html: z.string().trim().min(1).max(64_000),
  manualEdits: z.array(editedField).max(64_000).optional(),
});
export type NewsletterV3 = z.infer<typeof v3DocumentSchema>;

export const v3DraftSchema = draftSchema.pick({ title: true, subject: true }).extend({
  html: v3DocumentSchema.shape.html,
});
export type DraftV3 = z.infer<typeof v3DraftSchema> & Pick<NewsletterV3, "manualEdits">;

export const v3StreamType = "application/x-ndjson";
const stageSchema = z.enum(["writing", "checking", "photos"]);
export type V3Stage = z.infer<typeof stageSchema>;
export const v3RevisionSchema = v3DraftSchema.extend({ requestedRewrites: z.array(editedField).optional() });
export const v3ResultSchema = v3RevisionSchema.extend({
  photosUnavailable: z.boolean().optional(),
  // Supplied item details that the draft left out or changed.
  missingDetails: z.array(z.string()).optional(),
});
// Only the preview layout contains pending slots. The draft is always safe to keep on cancel.
const imageProgressSchema = z.object({
  draft: v3DraftSchema,
  update: z.union([
    z.object({ layout: z.string().max(65_000) }),
    z.object({ slot: z.number().int().nonnegative(), src: z.string().url().startsWith("https://").optional() }),
  ]),
});
export type ImageProgress = z.infer<typeof imageProgressSchema>;
export const v3EventSchema = z.union([
  z.object({ stage: stageSchema }),
  z.object({ images: imageProgressSchema }),
  z.object({ draft: v3ResultSchema }),
  z.object({ message: z.string() }),
]);

export const v3GenerationSchema = z.object({
  // Optional context when a promotion already lists its items.
  prompt: generationSchema.shape.prompt.or(z.string().trim().max(0)).default(""),
  offer: offerSchema.optional(),
  promotion: z.boolean().optional(),
  generateImages: z.boolean().optional(),
  imageDirection: z.string().trim().max(imageDirectionLimit).optional(),
  theme: z.enum(newsletterThemes).default("basic"),
  edition: draftSchema.shape.letter.shape.edition,
  current: v3DraftSchema.optional(),
  manualText: z.array(z.object({ field: editedField, text: z.string().max(64_000) }))
    .refine(items => items.reduce((sum, item) => sum + item.text.length, 0) <= 64_160).optional(),
}).refine(input => input.offer ? input.promotion && !input.current : input.prompt, "Missing instructions")
  .refine(input => !input.generateImages || (!input.current && !input.promotion), "Only new newsletters can generate images")
  .refine(input => !input.imageDirection || input.generateImages, "Image direction requires AI images");
