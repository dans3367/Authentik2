import { needsPhotoReplacement } from "./stockImages";
import { CARD_COVER_WIDTH } from "./cardCover";
import xss from "xss";
import { ageCards, ageDesigns, allColorPairs, findAgeCard } from "./ageCards";
import { birthdayEmailTemplate, cardEmailTemplate } from "./cardEmail.generated";
import { readPromotionDesign } from "./promotionTemplates";
import { renderPromotionEmailWrapper } from "./promotionTypeTheme";

export const BACKGROUND_PRESETS = [
  { id: "blush", label: "Blush", style: "#ffd9e4" },
  { id: "purple-haze", label: "Purple Haze", style: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" },
  { id: "sunset-glow", label: "Sunset Glow", style: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)" },
  { id: "ocean-breeze", label: "Ocean Breeze", style: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)" },
  { id: "emerald-dream", label: "Emerald Dream", style: "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)" },
  { id: "white", label: "White", style: "#ffffff" },
  { id: "black", label: "Black", style: "#1a1a2e" },
] as const;

// Birthday cards use this frame until the business picks another one.
export const defaultBirthdayBackground = "blush";

// The designs every account starts with. Published covers are cached by filename,
// so give replacement artwork a new name.
export const defaultThemeImages = {
  default: "/images/birthday/cake.jpg",
  confetti: "/images/birthday/confetti-party.jpg",
  balloons: "/images/birthday/balloon-sky.jpg",
  flowers: "/images/birthday/flowers.jpg",
  papercut: "/images/birthday/papercut.jpg",
  starlight: "/images/birthday/starlight.jpg",
};

/** Every cover that ships with the app, including those for age groups. */
export const bundledCovers: string[] = [
  ...Object.values(defaultThemeImages),
  ...ageCards.map(({ image }) => image),
  ...allColorPairs.map(({ alternate }) => alternate.image),
  ...Object.values(ageDesigns).flatMap((designs) => designs?.map(({ image }) => image) ?? []),
];

// Saved designs may still point to these covers, which have been replaced.
const replacedCovers = new Map([
  ["/images/birthday/confetti.jpg", defaultThemeImages.confetti],
  ["/images/birthday/balloons.jpg", defaultThemeImages.balloons],
]);

export const defaultBirthdayMessage = "We hope you have a wonderful day and a year full of happy moments. We're glad to celebrate with you!";

// Older designs may contain a stock photo URL. Keep the stored design intact
// and use a bundled cover for both the preview and the delivered birthday card.
export function birthdayArtwork(template: string, imageUrl?: string | null) {
  const preset = Object.hasOwn(defaultThemeImages, template)
    ? defaultThemeImages[template as keyof typeof defaultThemeImages]
    : findAgeCard(template)?.image;
  if (!imageUrl) return template === "custom" ? undefined : preset || defaultThemeImages.default;
  if (needsPhotoReplacement(imageUrl) || /^https?:\/\/picsum\.photos\//i.test(imageUrl)) {
    return preset || defaultThemeImages.default;
  }
  return replacedCovers.get(imageUrl) ?? imageUrl;
}

export function birthdaySignature(signature?: string, business?: string) {
  const saved = signature?.trim();
  return saved && !/^awesome corporation$/i.test(saved) ? saved : business;
}

// Some saved cards use a generic heading and repeat it with the first-name
// token in the first paragraph. Move that greeting to the heading once.
export function birthdayCopy(title: string, message: string) {
  if (!/^Happy Birthday(?:, \{\{first_name\}\})?!?$/i.test(title.trim())) return { title, message };
  const intro = /^(\s*(?:<p\b[^>]*>)?\s*)Happy Birthday,\s*(?:<span\b[^>]*>\s*)?\{\{\s*first_?name\s*\}\}(?:\s*<\/span>)?[.!]\s*/i;
  if (!intro.test(message)) return { title, message };
  const rest = message.replace(intro, "$1").replace(/^\s*<p\b[^>]*>\s*<\/p>/i, "");
  if (!rest.replace(/<[^>]*>/g, "").trim()) return { title, message };
  return { title: "Happy Birthday, {{first_name}}!", message: rest };
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** A custom card background is stored as a "#rrggbb" hex string in place of a preset id. */
export function isCustomBackground(value?: string | null): value is `#${string}` {
  return !!value && HEX_COLOR.test(value);
}

export function resolveCardBackground(
  presets: readonly { id: string; style: string }[],
  selected?: string | null,
): string | undefined {
  if (isCustomBackground(selected)) return selected;
  return presets.find((p) => p.id === selected)?.style;
}

export interface CardOffer {
  title: string;
  description?: string | null;
  type: string;
  content: string;
  metadata?: string | null;
  validTo?: Date | string | null;
  code?: string;
  termsUrl?: string | null;
}

export interface CardEmail {
  birthday?: boolean;
  firstName?: string;
  lastName?: string;
  title: string;
  message: string;
  imageUrl?: string | null;
  signature?: string;
  senderName?: string;
  backgroundGradient?: string;
  recipientName?: string;
  brandName?: string;
  email?: string;
  phone?: string;
  address?: string;
  officeHours?: string;
  offer?: CardOffer;
  promotionTitle?: string;
  promotionDescription?: string;
  promotionContent?: string;
  unsubscribeUrl?: string;
}

function escape(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function personalize(content: string, data: Partial<CardEmail>, encode: (value: string) => string) {
  const [firstName, ...rest] = (data.recipientName || "").trim().split(/\s+/);
  const values: Record<string, string | undefined> = {
    firstname: data.firstName ?? firstName,
    lastname: data.lastName ?? rest.join(" "),
    fullname: data.recipientName,
    companyname: data.brandName,
    businessname: data.brandName,
    email: data.email,
    phone: data.phone,
    address: data.address,
    officehours: data.officeHours,
  };
  if (data.birthday && !(data.firstName ?? firstName)) {
    // The rich-text editor may wrap a name token in a span.
    content = content.replace(/Happy Birthday,\s*(?:<span[^>]*>\s*)?\{\{\s*(?:first|full)_?name\s*\}\}(?:\s*<\/span>)?[.!]?/gi, "Happy Birthday!");
  }
  return content.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (token, name: string) => {
    const key = name.replace(/_/g, "").toLowerCase();
    return Object.hasOwn(values, key) ? encode(values[key] || "") : token;
  });
}

export function processPlaceholders(content: string, data: Partial<CardEmail>) {
  return personalize(content, data, escape);
}

function webUrl(value?: string | null) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    // Local files and temporary browser URLs cannot be used in delivered email.
  }
  return "";
}

export { CARD_COVER_WIDTH };
export const CARD_COVER_PIXELS = CARD_COVER_WIDTH * 2;
export const CARD_COVER_QUALITY = 72;

// Stock selections are cropped and hosted by the server before delivery.
export function cardCoverUrl(value?: string | null) {
  const src = webUrl(value);
  return src && !needsPhotoReplacement(src) ? src : "";
}

// Accept the editor's formatting, but never let pasted dimensions force a
// message or a promotion wider than the containing table on a phone.
function richText(content: string, data: Partial<CardEmail>) {
  const safe = xss(processPlaceholders(content, data), {
    whiteList: {
      p: ["align", "style"],
      div: ["align", "style"],
      span: ["style"],
      br: [],
      hr: [],
      strong: ["style"],
      b: ["style"],
      em: ["style"],
      i: ["style"],
      u: ["style"],
      s: [],
      strike: [],
      h1: ["style"],
      h2: ["style"],
      h3: ["style"],
      h4: ["style"],
      h5: ["style"],
      h6: ["style"],
      blockquote: ["style"],
      pre: [],
      code: [],
      ol: [],
      ul: [],
      li: ["style"],
      img: ["src", "alt"],
      a: ["href", "title", "style"],
      table: ["role", "align", "style"],
      thead: [],
      tbody: [],
      tr: ["style"],
      th: ["style", "align", "colspan", "rowspan"],
      td: ["style", "align", "colspan", "rowspan", "bgcolor"],
    },
    stripIgnoreTag: true,
    stripIgnoreTagBody: ["script", "style", "noscript", "iframe", "object", "embed"],
    onTagAttr: (tag, name, value) => {
      if (tag === "img" && name === "src" && !cardCoverUrl(value)) return "";
      if (name === "style") {
        const styles = value
          .split(";")
          .filter(
            (rule) =>
              /^\s*(?:color|background-color|text-align|font-weight|font-style|text-decoration|vertical-align|border(?:-radius)?|padding)\s*:\s*[-#a-z0-9.,%() ]+$/i.test(
                rule,
              ) && !/url\s*\(/i.test(rule),
          );
        return styles.length ? `style="${escape(styles.join(";"))}"` : "";
      }
    },
  });
  return safe
    .replace(/<img\b/gi, '<img style="display:block;max-width:100%;height:auto;border:0;"')
    .replace(/<table\b/gi, '<table width="100%" cellpadding="0" cellspacing="0" border="0"')
    .replace(/<pre>/gi, '<pre style="white-space:pre-wrap;word-break:break-all;">');
}

// Sanitize the editable copy before applying the library layout. Running the
// whole template through richText would strip its typography and sizing.
export function renderCardOffer(offer: CardOffer, data: Partial<CardEmail>, placement: "attached" | "separate" = "separate") {
  const text = (value: string) => personalize(value, data, (part) => part);
  return renderPromotionEmailWrapper({
    compact: placement === "attached",
    type: offer.type,
    title: text(offer.title),
    description: offer.description && text(offer.description),
    contentHtml: richText(offer.content, data),
    code: offer.code,
    design: readPromotionDesign(offer.metadata),
    validTo: offer.validTo,
    termsUrl: escape(webUrl(offer.termsUrl)),
  });
}

// The designer and send routes share the same precompiled MJML templates. Choose blocks
// before filling slots in one pass, so user content is never template syntax.
export function renderCardEmail(data: CardEmail): string {
  const background = resolveCardBackground(BACKGROUND_PRESETS, data.backgroundGradient) || "#f1eff9";
  const cover = cardCoverUrl(data.imageUrl);
  const unsubscribe = webUrl(data.unsubscribeUrl);
  const copy = data.birthday ? birthdayCopy(data.title, data.message) : data;
  const blocks: Record<string, boolean> = {
    cover: !!cover,
    offer: !!data.offer,
    promotion: !data.offer && !!data.promotionContent,
    unsubscribe: !!unsubscribe,
  };
  const fields: Record<string, string> = {
    BACKGROUND: background,
    COLOR: background.match(/#[0-9a-f]{6}/i)?.[0] || "#f1eff9",
    COVER: escape(cover),
    TITLE: processPlaceholders(escape(copy.title), data),
    MESSAGE: richText(copy.message, data),
    SIGNATURE: processPlaceholders(escape(data.signature || data.senderName || "The Team"), data),
    OFFER: data.offer ? renderCardOffer(data.offer, data, "attached") : "",
    PROMOTION: data.promotionContent
      ? [
          data.promotionTitle && `<h2 style="font-size:18px;line-height:24px;margin:0 0 4px;">${richText(data.promotionTitle, data)}</h2>`,
          data.promotionDescription && `<div style="margin-bottom:10px;">${richText(data.promotionDescription, data)}</div>`,
          richText(data.promotionContent, data),
        ].join("")
      : "",
    UNSUBSCRIBE: escape(unsubscribe),
  };
  return (data.birthday ? birthdayEmailTemplate : cardEmailTemplate)
    .replace(/<!-- if (\w+) -->([\s\S]*?)<!-- endif -->/g, (_, block, html) => blocks[block] ? html : "")
    .replace(/__([A-Z]+)__/g, (_, field) => fields[field]);
}

// Include readable links and line breaks in the multipart text alternative.
// Simply stripping tags would expose the stylesheet and lose the link URLs.
export function cardEmailText(html: string): string {
  return html
    .replace(/<head>[\s\S]*?<\/head>/i, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]*\n\s*/g, "\n")
    .trim();
}
