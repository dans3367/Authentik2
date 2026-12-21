import { z } from "zod";
import { draftSchema, generationSchema, newsletterThemes } from "./newsletterV2";

// The selected theme is only a starting point. The edited body is authoritative.
export const v3DocumentSchema = z.object({
  editor: z.literal("v3"),
  html: z.string().trim().min(1).max(64_000),
});
export type NewsletterV3 = z.infer<typeof v3DocumentSchema>;

export const v3DraftSchema = draftSchema.pick({ title: true, subject: true }).extend({
  html: v3DocumentSchema.shape.html,
});
export type DraftV3 = z.infer<typeof v3DraftSchema>;

export const v3StreamType = "application/x-ndjson";
const stageSchema = z.enum(["writing", "checking", "photos"]);
export type V3Stage = z.infer<typeof stageSchema>;
export const v3ResultSchema = v3DraftSchema.extend({ photosUnavailable: z.boolean().optional() });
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
});
