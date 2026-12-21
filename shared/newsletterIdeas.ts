import { z } from "zod";

const title = z.string().trim().min(1).max(100);
const ideaKind = z.enum(["newsletter", "promotion"]);
export type IdeaKind = z.infer<typeof ideaKind>;

export const ideaRequestSchema = z.object({
  kind: ideaKind,
  timeZone: z.string().max(80).optional(),
  exclude: z.array(title).max(53).default([]),
}).strict();

export const ideaBatchSchema = (kind: IdeaKind) => z.object({
  ideas: z.array(z.object({
    kind: z.literal(kind),
    title,
    hook: z.string().trim().min(1).max(240),
    prompt: z.string().trim().min(10).max(1000),
  })).length(5),
});
export type NewsletterIdea = z.infer<ReturnType<typeof ideaBatchSchema>>["ideas"][number];
