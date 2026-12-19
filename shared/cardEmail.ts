import xss from "xss";

export const BACKGROUND_PRESETS = [
  { id: "purple-haze", label: "Purple Haze", style: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" },
  { id: "sunset-glow", label: "Sunset Glow", style: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)" },
  { id: "ocean-breeze", label: "Ocean Breeze", style: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)" },
  { id: "emerald-dream", label: "Emerald Dream", style: "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)" },
  { id: "white", label: "White", style: "#ffffff" },
  { id: "black", label: "Black", style: "#1a1a2e" },
] as const;

export const defaultThemeImages = {
  default: "/images/birthday/cake.jpg",
  confetti: "/images/birthday/confetti.jpg",
  balloons: "/images/birthday/balloons.jpg",
};

export const defaultBirthdayMessage = "We hope you have a wonderful day and a year full of happy moments. We're glad to celebrate with you!";

// Older designs may contain a stock photo URL. Keep the stored design intact
// and use a bundled cover for both the preview and the delivered birthday card.
export function birthdayArtwork(template: string, imageUrl?: string | null) {
  const preset = Object.hasOwn(defaultThemeImages, template)
    ? defaultThemeImages[template as keyof typeof defaultThemeImages]
    : undefined;
  if (!imageUrl) return template === "custom" ? undefined : preset || defaultThemeImages.default;
  if (/^https?:\/\/(?:images(?:-plus)?\.unsplash\.com|picsum\.photos)\//i.test(imageUrl)) {
    return preset || defaultThemeImages.default;
  }
  return imageUrl;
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

export function processPlaceholders(content: string, data: Partial<CardEmail>) {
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
    return Object.hasOwn(values, key) ? escape(values[key] || "") : token;
  });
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

export const CARD_COVER_WIDTH = 360;
export const CARD_COVER_PIXELS = CARD_COVER_WIDTH * 2;
export const CARD_COVER_QUALITY = 72;
const CARD_FRAME_PADDING = 16;
const CARD_FRAME_WIDTH = CARD_COVER_WIDTH + 2 * CARD_FRAME_PADDING;

// Request the crop from the image host. Desktop mail clients need a real
// image with an intrinsic aspect ratio, without CSS background-size or object-fit.
export function cardCoverUrl(value?: string | null) {
  const src = webUrl(value);
  if (!src) return "";
  const url = new URL(src);
  if (url.hostname === "images.unsplash.com") {
    url.searchParams.delete("auto");
    url.searchParams.set("fm", "jpg");
    url.searchParams.delete("dpr");
    url.searchParams.set("w", String(CARD_COVER_PIXELS));
    url.searchParams.set("h", String(CARD_COVER_PIXELS / 2));
    url.searchParams.set("q", String(CARD_COVER_QUALITY));
    url.searchParams.set("fit", "crop");
  }
  return url.href;
}

const font = "Arial, Helvetica, sans-serif";
const wrap = "word-break:break-word;word-wrap:break-word;overflow-wrap:anywhere;";
const text = `font-family:${font};font-size:16px;line-height:25px;color:#434b60;${wrap}`;
const table = 'role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0"';

// Accept the editor's formatting, but never let pasted dimensions force a
// message or a promotion wider than the containing table on a phone.
function richText(content: string, data: CardEmail) {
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
      if (tag === "img" && name === "src" && !webUrl(value)) return "";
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

function background(value?: string) {
  const css = resolveCardBackground(BACKGROUND_PRESETS, value) || "#f1eff9";
  const fallback = css.match(/#[0-9a-f]{6}/i)?.[0] || "#f1eff9";
  return {
    fallback,
    style: `background-color:${fallback};` + (css.startsWith("linear-gradient") ? `background-image:${css};` : ""),
  };
}

// Shared by the preview iframe and the actual mailers. Keep essential sizing
// inline. Outlook uses the fixed wrapper instead of the fluid table's max-width.
export function renderCardEmail(data: CardEmail): string {
  const { fallback, style } = background(data.backgroundGradient);
  const cover = cardCoverUrl(data.imageUrl);
  const artwork = cover
    ? `<tr><td align="center" style="padding:0;font-size:0;line-height:0;">
      <img src="${escape(cover)}" width="${CARD_COVER_WIDTH}" alt="" style="display:block;width:100%;max-width:${CARD_COVER_WIDTH}px;height:auto;border:0;border-radius:${data.birthday ? "0 0 14px 14px" : "14px 14px 0 0"};">
    </td></tr>`
    : "";
  const copy = data.birthday ? birthdayCopy(data.title, data.message) : data;
  const title = processPlaceholders(escape(copy.title), data);
  const signature = processPlaceholders(escape(data.signature || data.senderName || "The Team"), data);
  const unsubscribe = webUrl(data.unsubscribeUrl);
  const promotion = data.promotionContent
    ? `
    <tr><td class="pad" style="padding:0 24px 22px;">
      <table ${table} style="table-layout:fixed;">
        <tr><td bgcolor="#f3f5fa" style="${text}background-color:#f3f5fa;border-left:4px solid ${fallback};padding:14px;">
          ${data.promotionTitle ? `<h2 style="font-size:18px;line-height:24px;margin:0 0 8px;">${richText(data.promotionTitle, data)}</h2>` : ""}
          ${data.promotionDescription ? `<div style="margin-bottom:10px;">${richText(data.promotionDescription, data)}</div>` : ""}
          ${richText(data.promotionContent, data)}
        </td></tr>
      </table>
    </td></tr>`
    : "";
  return `<!doctype html>
<html lang="en" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>${title}</title>
  <!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
  <style>
    table {mso-table-lspace:0pt;mso-table-rspace:0pt;border-spacing:0}
    p {margin:0 0 12px}
    p:last-child {margin-bottom:0}
    img {max-width:100%;height:auto}
    @media only screen and (max-width:${CARD_FRAME_WIDTH}px) {
      .gutter {padding:12px 10px!important}
      .frame {padding:10px!important}
      .pad {padding-left:18px!important;padding-right:18px!important}
      .greeting {font-size:24px!important;line-height:30px!important}
    }
  </style>
</head>
<body style="margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<table ${table} style="width:100%;table-layout:fixed;">
<tr><td class="gutter" align="center" valign="top" style="padding:24px 12px;">
  <!--[if mso]><table role="presentation" align="center" width="${CARD_FRAME_WIDTH}" border="0" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
  <table ${table} align="center" style="width:100%;max-width:${CARD_FRAME_WIDTH}px;table-layout:fixed;">
  <tr><td class="frame" align="center" bgcolor="${fallback}" style="padding:${CARD_FRAME_PADDING}px;border-radius:26px;${style}">
  <table ${table} align="center" bgcolor="#ffffff" style="width:100%;max-width:${CARD_COVER_WIDTH}px;table-layout:fixed;background-color:#ffffff;border-radius:14px;box-shadow:0 0 0 1px rgba(27,28,41,0.08);">
    ${data.birthday ? "" : artwork}
    <tr><td class="pad" align="center" style="padding:24px 24px 12px;${wrap}">
      <h1 class="greeting" style="font-family:${font};font-size:26px;line-height:32px;letter-spacing:-0.6px;color:#1b1c29;font-weight:700;margin:0;text-wrap:balance;${wrap}">${title}</h1>
    </td></tr>
    <tr><td class="pad" align="center" style="${text}padding:0 24px 20px;">
      ${richText(copy.message, data)}
    </td></tr>
    ${promotion}
    <tr><td class="pad" style="padding:0 24px 22px;">
      <table ${table} style="table-layout:fixed;"><tr>
        <td align="center" style="${text}border-top:1px solid #e5e8ef;font-size:14px;line-height:21px;font-weight:bold;padding:16px 0 0;">${signature}</td>
      </tr></table>
    </td></tr>
    ${
      promotion && unsubscribe
        ? `<tr><td class="pad" align="center" style="${text}padding:0 24px 20px;font-size:13px;line-height:19px;">
      Don't want to receive these emails? <a href="${escape(unsubscribe)}" style="color:#4749aa;text-decoration:underline;">Manage preferences</a>
    </td></tr>`
        : ""
    }
    ${data.birthday ? artwork : ""}
  </table>
  </td></tr></table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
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
