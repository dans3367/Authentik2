import { z } from "zod";

const title = z.string().trim().min(1).max(100);
const ideaKind = z.enum(["newsletter", "promotion"]);
export type IdeaKind = z.infer<typeof ideaKind>;
export const ideaBriefLimit = 1000;

export const ideaRequestSchema = z.object({
  kind: ideaKind,
  brief: z.string().trim().max(ideaBriefLimit).transform(text => text || undefined).optional(),
  timeZone: z.string().max(80).optional(),
  exclude: z.array(title).max(53).default([]),
}).strict();

const idea = (kind: IdeaKind) => z.object({
  kind: z.literal(kind),
  title,
  hook: z.string().trim().min(1).max(240),
  prompt: z.string().trim().min(10).max(1000),
});

// Only the user can mark an idea as a favorite, never the generator.
export const ideaBatchSchema = (kind: IdeaKind) => z.object({
  ideas: z.array(idea(kind)).length(5),
});
export type NewsletterIdea = z.infer<ReturnType<typeof idea>>;

const batchId = z.number().int().positive().max(2147483647);
export const ideaFavoriteSchema = z.object({
  batchId,
  index: z.number().int().min(0).max(4),
  favorite: z.boolean(),
}).strict();

export const ideaHistoryQuerySchema = z.object({
  kind: z.union([ideaKind, z.literal("favorites")]),
  before: z.coerce.number().pipe(batchId).optional(),
});
export type IdeaHistoryView = z.infer<typeof ideaHistoryQuerySchema>["kind"];

export const savedIdeaBatchSchema = (kind: IdeaKind) => z.object({
  id: batchId,
  createdAt: z.string().datetime(),
  ideas: z.array(idea(kind).extend({ favorite: z.boolean().optional() })).length(5),
});
export type SavedIdeaBatch = z.infer<ReturnType<typeof savedIdeaBatchSchema>>;

export const ideaHistorySchema = (kind: IdeaHistoryView) => z.object({
  batches: z.array(kind === "favorites"
    ? z.union([savedIdeaBatchSchema("newsletter"), savedIdeaBatchSchema("promotion")])
    : savedIdeaBatchSchema(kind)),
  hasMore: z.boolean(),
});
