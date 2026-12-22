import type { FormStyle } from "./form-themes";

export const fallbackNewsletterStyle = "spectrum";
export const starterFormStyles = ["modern", "minimal", "nature", "professional", "playful", "elegant"] as const satisfies readonly FormStyle[];

export const newsletterAngles = [
  "Welcome new customers and introduce the business with one easy first step.",
  "Teach one practical skill customers can use at home. Include a concrete example.",
  "Give a short preparation checklist for a first visit, purchase or inquiry.",
  "Answer a common customer question about comparing options. Explain a tradeoff.",
] as const;
export const starterCategories = ["intake", "survey", "email-signup"] as const;
export const starterCounts = { newsletter: newsletterAngles.length, form: starterCategories.length };
export type StarterKind = keyof typeof starterCounts;
export type StarterStatus = { ready: number; failed: boolean };
