import { z } from "zod";
import { illustratedThemes } from "./newsletterArtwork";
import { insertBlock, photoCreditSchema, template } from "./newsletterV1";

const copy = (max: number) => z.string().trim().min(1).max(max);
const line = (max: number) => copy(max).regex(/^[^\r\n]+$/);

// Slot zero is the cover. Positive slots follow the corresponding section.
export const photoRequestSchema = z.object({
  slot: z.number().int().min(0).max(5),
  query: z.string().trim().min(2).max(80).regex(/^[a-zA-Z0-9 '&-]+$/),
});
export const photoSchema = photoRequestSchema.extend({
  src: z.string().max(2048).url(),
  alt: copy(500),
  // Keep the source metadata for saved drafts, separate from visible content.
  credit: photoCreditSchema.extend({
    profileUrl: photoCreditSchema.shape.profileUrl.or(
      z.string().max(2048).url().regex(/^https:\/\/pixabay\.com\/users\/[\w.%-]+-\d+\/$/),
    ),
  }),
}).refine(({ src, credit }) => {
  const unsplash = credit.profileUrl.startsWith("https://unsplash.com/");
  // Previously saved Unsplash links and shared Pixabay files remain readable.
  if (unsplash && src.startsWith("https://images.unsplash.com/")) return true;
  const match = /^https:\/\/[\w.-]+(\/newsletter-stock\/(?:[\w-]+\/)?pixabay\/\d+\.jpg|\/newsletter-stock\/[\w-]+\/unsplash\/[\w-]{1,64}\.jpg)$/.exec(src);
  if (!match || match[1].includes("/unsplash/") !== unsplash) return false;
  return typeof window !== "undefined" || [process.env.R2_PUBLIC_URL, process.env.R2_LEGACY_PUBLIC_URL]
    .some(origin => origin && src === origin.trim().replace(/\/+$/, "") + match[1]);
});
export type NewsletterPhoto = z.infer<typeof photoSchema>;

export const newsletterThemes = [
  "basic", "spectrum", "folio", "market", "pulse",
  "supper", "roast", "habitat", "postcard", "still", "muse", "orbit", "gather", "primer", "encore",
  "shutter", "airwave", "ledger", "workshop", "kiln", "petal", "harvest", "cellar",
  "tide", "balance", "summit", "vow", "rally", "haven",
  "slice", "spritz", "sundae", "umami",
  "crumb", "steep", "masa", "malt",
  "guide", "gazette", "margin", "atlas", "cinema", "quasar", "archive",
  "blueprint", "counsel", "compass", "relay", "canopy", "launch", "garage", "station",
  "aura", "facet", "hifi", "nook", "range", "chapter", "sprout", "tempo",
  "stride", "nourish", "drift", "pause", "cadence", "smile", "glow", "rhythm",
  "detour", "lodge", "metro", "aloft", "forum", "marquee", "confetti", "lagoon",
  "local", "patch", "chorus", "beacon", "circle", "maker", "shelf", "shoreline",
  "vinyl", "canvas", "girder", "acre", "optic", "wick", "squeeze", "cocoa",
  "clipper", "boulder", "alpine", "savanna", "gambit", "pantry",
  "facade", "vanitas", "creamery", "homebase", "ribbon", "brickyard", "torte",
  "clementine", "reef", "fairway", "colosseum", "arctic", "skyrocket", "fetch",
  "splatter",
  "plume", "pigment", "turbine", "forge", "velvet", "console", "stack", "brunch",
  "freestyle", "lavender", "highway", "rialto", "whiskers", "volley",
  "depth", "sonata", "flask", "hotline", "skein", "fret", "frost", "bistro",
  "baseline", "grove", "aurora", "lantern", "stables", "dunk",
  "crossing", "meridian", "syntax", "beam", "iron", "linen", "parfait", "cactus",
  "sprint", "clay", "dusk", "wreath", "floodlight", "eclipse", "nib",
  "seedbed", "lounge", "aloe", "ruins", "marble", "swirl", "pasture", "spark",
  "teddy", "jubilee", "ganache", "burst", "stripes", "flamingo", "octopus",
  "latch", "gleam", "skimmer", "ridge", "moraine", "cascade", "snowfall", "russet",
  "sakura", "brew", "remote", "hush", "putt", "scuba", "remix",
  "fountain", "span", "wingtip", "mist", "cumulus", "squall", "bonsoir", "pagi",
  "saluti", "neon", "echo", "outpost", "thesis", "doorstep", "promise",
  ...illustratedThemes,
] as const;
export type NewsletterTheme = typeof newsletterThemes[number];
export const defaultThemeSchema = z.object({ theme: z.enum(newsletterThemes).nullable() });
export type DefaultTheme = z.infer<typeof defaultThemeSchema>;

export const designColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const sectionLayout = z.enum(["paragraphs", "bullets", "numbered"]);
export const designSchema = z.object({
  layout: sectionLayout.optional(),
  accent: designColor.optional(),
  background: designColor.optional(),
  text: designColor.optional(),
}).strict();
export type NewsletterDesign = z.infer<typeof designSchema>;

const actionSchema = z.object({
  label: line(60),
  href: z.string().max(2048).url().regex(/^https?:\/\//i),
});

export const letterSchema = z.object({
  // Older v2 drafts have no presentation metadata and use Basic.
  promotion: z.boolean().optional(),
  theme: z.enum(newsletterThemes).optional(),
  design: designSchema.optional(),
  edition: z.object({
    date: z.string().date(),
    publisher: line(160).optional(),
  }).optional(),
  photos: z.array(photoSchema).max(3).optional(),
  kicker: line(48),
  headline: line(140),
  intro: copy(1200),
  sections: z.array(z.object({
    heading: line(100),
    text: copy(1800),
    schedule: line(80).nullish(),
    price: line(48).nullish(),
    action: actionSchema.nullish(),
  })).max(5),
  action: actionSchema.nullable(),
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
const photoRequests = z.array(photoRequestSchema).min(1).max(3);
export const generationSchema = z.object({
  prompt: copy(4000).min(3),
  promotion: z.boolean().optional(),
  theme: z.enum(newsletterThemes).optional(),
  current: draftSchema.optional(),
  pendingPhotos: photoRequests.optional(),
});

// Recovery data travels with the response only, never in the saved letter.
export const photoRetrySchema = z.object({
  current: draftSchema,
  requests: photoRequests,
});
export type PhotoIssue = {
  reason: "rateLimited" | "configuration" | "unavailable" | "noMatch";
  requests: z.infer<typeof photoRetrySchema>["requests"];
  retryAfterMs?: number;
};

// Keep class times and prices visible when switching to a narrative layout.
export function sectionTitle(section: NewsletterV2["sections"][number]) {
  return [section.heading, section.schedule, section.price].filter(Boolean).join(" · ");
}

// Basic uses the existing React Email block layout.
export function letterBlocks(letter: NewsletterV2) {
  let doc = template("Blank");
  function addPhoto(slot: number) {
    const photo = letter.photos?.find(item => item.slot === slot);
    if (photo) doc = insertBlock(doc, "Image", { src: photo.src, alt: photo.alt });
  }
  doc = insertBlock(doc, "Heading", { text: letter.kicker.toUpperCase(), size: 12, color: "#6846bf", padding: 8 });
  doc = insertBlock(doc, "Heading", { text: letter.headline, size: 34, padding: 6 });
  addPhoto(0);
  doc = insertBlock(doc, "Text", { text: letter.intro, size: 17 });
  letter.sections.forEach((section, index) => {
    doc = insertBlock(doc, "Heading", { text: sectionTitle(section), size: 21, padding: 8 });
    doc = insertBlock(doc, "Text", { text: section.text, padding: 8 });
    addPhoto(index + 1);
    if (section.action) {
      doc = insertBlock(doc, "Button", { text: section.action.label, href: section.action.href, align: "left" });
    }
  });
  if (letter.action) {
    doc = insertBlock(doc, "Button", { text: letter.action.label, href: letter.action.href, align: "left" });
  }
  doc = insertBlock(doc, "Divider", {});
  return insertBlock(doc, "Text", { text: letter.closing, size: 15 });
}
