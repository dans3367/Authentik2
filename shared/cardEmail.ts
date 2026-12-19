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
  default:
    "https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?q=80&w=2550&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  confetti:
    "https://images.unsplash.com/photo-1530103862676-de8c9debad1d?q=80&w=2550&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  balloons:
    "https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?q=80&w=2550&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
};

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
    firstname: firstName,
    lastname: rest.join(" "),
    fullname: data.recipientName,
    companyname: data.brandName,
    businessname: data.brandName,
    email: data.email,
    phone: data.phone,
    address: data.address,
    officehours: data.officeHours,
  };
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

// Request the crop from the image host. Desktop mail clients need a real
// image with an intrinsic aspect ratio, without CSS background-size or object-fit.
export function cardCoverUrl(value?: string | null) {
  const src = webUrl(value);
  if (!src) return "";
  const url = new URL(src);
  if (url.hostname === "images.unsplash.com") {
    url.searchParams.delete("auto");
    url.searchParams.set("fm", "jpg");
    url.searchParams.set("w", "1200");
    url.searchParams.set("h", "600");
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
// inline, and use an Outlook-only table to cap the fluid layout at 600px.
export function renderCardEmail(data: CardEmail): string {
  const { fallback, style } = background(data.backgroundGradient);
  const cover = cardCoverUrl(data.imageUrl);
  const title = processPlaceholders(escape(data.title), data);
  const signature = processPlaceholders(escape(data.signature || data.senderName || "The Team"), data);
  const unsubscribe = webUrl(data.unsubscribeUrl);
  const promotion = data.promotionContent
    ? `
    <tr><td class="pad" style="padding:0 28px 24px;">
      <table ${table} style="table-layout:fixed;">
        <tr><td bgcolor="#f3f5fa" style="${text}background-color:#f3f5fa;border-left:4px solid ${fallback};padding:18px;">
          ${data.promotionTitle ? `<h2 style="font-size:20px;line-height:26px;margin:0 0 10px;">${richText(data.promotionTitle, data)}</h2>` : ""}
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
    html {height:100%}
    table {mso-table-lspace:0pt;mso-table-rspace:0pt;border-spacing:0}
    p {margin:0 0 12px}
    img {max-width:100%;height:auto}
    @media only screen and (max-width:480px) {
      .gutter {padding:12px 10px!important}
      .pad {padding-left:16px!important;padding-right:16px!important}
      .greeting {font-size:25px!important;line-height:31px!important}
    }
  </style>
</head>
<body style="margin:0;padding:0;height:100%;background-color:${fallback};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<table ${table} height="100%" bgcolor="${fallback}" style="width:100%;height:100%;table-layout:fixed;${style}">
<tr><td class="gutter" align="center" valign="top" style="padding:24px 16px;">
  <!--[if mso]><table role="presentation" align="center" width="600" border="0" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
  <table ${table} align="center" bgcolor="#ffffff" style="width:100%;max-width:600px;table-layout:fixed;background-color:#ffffff;border-radius:14px;">
    ${
      cover
        ? `<tr><td align="center" style="padding:0;font-size:0;line-height:0;">
      <img src="${escape(cover)}" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:14px 14px 0 0;">
    </td></tr>`
        : ""
    }
    <tr><td class="pad" align="center" style="padding:26px 28px 14px;${wrap}">
      <h1 class="greeting" style="font-family:${font};font-size:32px;line-height:39px;color:#1b1c29;font-weight:700;margin:0;${wrap}">${title}</h1>
    </td></tr>
    <tr><td class="pad" align="center" style="${text}padding:0 28px 22px;">
      ${richText(data.message, data)}
    </td></tr>
    ${promotion}
    <tr><td class="pad" align="center" style="${text}border-top:1px solid #e5e8ef;font-size:15px;font-weight:bold;padding:18px 28px;">${signature}</td></tr>
    ${
      promotion && unsubscribe
        ? `<tr><td class="pad" align="center" style="${text}padding:0 28px 20px;font-size:14px;">
      Don't want to receive these emails? <a href="${escape(unsubscribe)}" style="color:#4749aa;text-decoration:underline;">Manage preferences</a>
    </td></tr>`
        : ""
    }
  </table>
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
