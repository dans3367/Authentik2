import { z } from "zod";

// Only text and stable positions within the submitted snapshot cross the AI
// boundary. There is no operation for changing an image, link or block tree.
export const promotionCopyRequest = z.object({
  promotion: z.literal(true),
  prompt: z.string().trim().min(3).max(2000),
  fields: z.array(z.object({
    role: z.string().max(80),
    text: z.string().max(64_000),
    insertOnly: z.boolean().optional(),
    selected: z.boolean().optional(),
  })).min(1).max(2000).refine(fields => fields.reduce((n, f) => n + f.text.length, 0) <= 128_000),
});

export const promotionCopyResult = z.object({
  edits: z.array(z.object({
    field: z.number().int().nonnegative(),
    action: z.enum(["before", "after", "replace"]),
    text: z.string().trim().min(1).max(20_000),
  }).strict()).max(100),
}).strict();

// V1 can delegate a request that needs more than a text edit. The model
// never supplies a replacement document in the text-edit response.
export const promotionRoute = z.object({ route: z.enum(["design", "new"]) }).strict();

export type PromotionCopyRequest = z.infer<typeof promotionCopyRequest>;
