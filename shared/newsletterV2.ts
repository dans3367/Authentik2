import { z } from "zod";
import { insertBlock, photoCreditSchema, template } from "./newsletterV1";

const copy = (max: number) => z.string().trim().min(1).max(max);
const line = (max: number) => copy(max).regex(/^[^\r\n]+$/);

// Slot zero is the cover. Positive slots follow the corresponding section.
export const photoRequestSchema = z.object({
  slot: z.number().int().min(0).max(5),
  query: z.string().trim().min(2).max(80).regex(/^[a-zA-Z0-9 '&-]+$/),
});
export const photoSchema = photoRequestSchema.extend({
  src: z.string().max(2048).url().regex(/^https:\/\/images\.unsplash\.com\//),
  alt: copy(500),
  credit: photoCreditSchema,
});
export type NewsletterPhoto = z.infer<typeof photoSchema>;

export const letterSchema = z.object({
  photos: z.array(photoSchema).max(3).optional(),
  kicker: line(48),
  headline: line(140),
  intro: copy(1200),
  sections: z.array(z.object({ heading: line(100), text: copy(1800) })).max(5),
  action: z.object({
    label: line(60),
    href: z.string().max(2048).url().regex(/^https?:\/\//i),
  }).nullable(),
  closing: copy(600),
});

// Title and subject live in their usual newsletter columns. Only the letter
// goes into puckData, never the author's private instructions or edit history.
export const v2DocumentSchema = letterSchema.extend({ editor: z.literal("v2") });
export type NewsletterV2 = z.infer<typeof v2DocumentSchema>;
export const draftSchema = z.object({
  title: line(120),
  subject: line(160),
  letter: letterSchema,
});
export type Draft = z.infer<typeof draftSchema>;
export const generationSchema = z.object({
  prompt: copy(4000).min(3),
  current: draftSchema.optional(),
});

// Keep styling out of the model output. Preview and storage use the same
// conversion to the existing React Email renderer's validated block format.
export function letterBlocks(letter: NewsletterV2) {
  let doc = template("Blank");
  function addPhoto(slot: number) {
    const photo = letter.photos?.find(item => item.slot === slot);
    if (photo) doc = insertBlock(doc, "Image", { src: photo.src, alt: photo.alt, photoCredit: photo.credit });
  }
  doc = insertBlock(doc, "Heading", { text: letter.kicker.toUpperCase(), size: 12, color: "#6846bf", padding: 8 });
  doc = insertBlock(doc, "Heading", { text: letter.headline, size: 34, padding: 6 });
  addPhoto(0);
  doc = insertBlock(doc, "Text", { text: letter.intro, size: 17 });
  letter.sections.forEach((section, index) => {
    doc = insertBlock(doc, "Heading", { text: section.heading, size: 21, padding: 8 });
    doc = insertBlock(doc, "Text", { text: section.text, padding: 8 });
    addPhoto(index + 1);
  });
  if (letter.action) {
    doc = insertBlock(doc, "Button", { text: letter.action.label, href: letter.action.href, align: "left" });
  }
  doc = insertBlock(doc, "Divider", {});
  return insertBlock(doc, "Text", { text: letter.closing, size: 15 });
}
