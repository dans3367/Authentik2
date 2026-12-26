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
export const v3ResultSchema = v3RevisionSchema.extend({ photosUnavailable: z.boolean().optional() });
export const v3EventSchema = z.union([
  z.object({ stage: stageSchema }),
  z.object({ draft: v3ResultSchema }),
  z.object({ message: z.string() }),
]);

export const v3GenerationSchema = z.object({
  prompt: generationSchema.shape.prompt,
  promotion: z.boolean().optional(),
  theme: z.enum(newsletterThemes).default("basic"),
  edition: draftSchema.shape.letter.shape.edition,
  current: v3DraftSchema.optional(),
  manualText: z.array(z.object({ field: editedField, text: z.string().max(64_000) }))
    .refine(items => items.reduce((sum, item) => sum + item.text.length, 0) <= 64_160).optional(),
});
