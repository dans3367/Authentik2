import { replacementPath } from "./stockImages";

// These themes come with their own illustration. It belongs to the layout, so it
// stays in place when the copy and stock photos are generated.
export const illustratedThemes = [
  "orchard", "voyage", "lunar", "playroom", "boulevard",
  "postmark", "bauhaus", "chatter", "corkboard", "transit", "mixtape", "clothesline",
  "lemonade", "diner", "bamboo", "drizzle", "lighthouse", "bazaar", "alumni",
  "ninepin",
  "byline", "brass", "circuit", "haul", "bobbin", "glasshouse", "noodle", "bonbon",
  "koi", "checkup", "timber", "midway", "hive", "symphony",
  "panel", "signal", "metrics", "joinery", "playbox", "rouge", "boba", "picnic",
  "soak", "roller", "regatta", "caravan", "kite", "quilt",
  "pond", "origami", "slate", "skate", "embers", "popsicle", "observatory", "reel",
  "glaze", "taqueria", "gondola", "pedal", "fossil", "robotics", "firehouse",
  "hearth", "terrace", "larder", "puppet", "prism", "modulo", "fable", "sonar",
  "crayon", "ginger", "blossom", "diya", "hoot", "floe", "flutter",
  "sitter", "airmail", "rinse", "magma", "relief", "sediment", "solstice", "pumpkin",
  "hop", "mentor", "dialogue", "memo", "tenpin", "quest", "illusion",
  "pulley", "piston", "booster", "swell", "rainbow", "gust", "hola", "sushi",
  "windmill", "manor", "saucer", "morel", "trophy", "swing", "lullaby",
] as const;
export type IllustratedTheme = typeof illustratedThemes[number];

export function isIllustratedTheme(theme: string): theme is IllustratedTheme {
  return (illustratedThemes as readonly string[]).includes(theme);
}

export function artworkPath(theme: IllustratedTheme) {
  return `/images/newsletter-artwork/${theme}.png`;
}

// Emails need an absolute address. The delivery pipeline copies it to storage.
export function artworkUrl(theme: IllustratedTheme) {
  return newsletterAssetUrl(artworkPath(theme));
}

export function newsletterAssetUrl(path: string) {
  const origin = typeof window === "undefined"
    ? (process.env.APP_URL || process.env.BASE_URL || `http://localhost:${process.env.PORT || 5002}`).replace(/\/$/, "")
    : window.location.origin;
  return origin + path;
}

/** The app's own copy of a theme illustration, whichever host the draft was edited on. */
export function trustedArtwork(src?: string) {
  if (src?.endsWith(replacementPath)) return newsletterAssetUrl(replacementPath);
  const photo = /^https?:\/\/[\w.:-]+(\/images\/(?:newsletter|promotion)-themes\/[a-z0-9-]+\.webp)$/.exec(src ?? "");
  if (photo) return newsletterAssetUrl(photo[1]);
  const theme = /^https?:\/\/[\w.:-]+\/images\/newsletter-artwork\/([a-z]+)\.png$/.exec(src ?? "")?.[1];
  return theme && isIllustratedTheme(theme) ? artworkUrl(theme) : undefined;
}
