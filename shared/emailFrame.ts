/**
 * The branded layout around every customer email: header, body card and footer.
 * The main server, form server, background tasks and in-app previews all render
 * through here, so a preview always matches what is sent. Runs in Node and browsers.
 */

export interface EmailFrameDesign {
  companyName?: string | null;
  headerMode?: string | null;
  primaryColor?: string | null;
  logoUrl?: string | null;
  logoSize?: string | null;
  logoAlignment?: string | null;
  bannerUrl?: string | null;
  showCompanyName?: string | boolean | null;
  headerText?: string | null;
  footerText?: string | null;
  fontFamily?: string | null;
  /** Parsed links, or the JSON text stored in the database. */
  socialLinks?: Partial<Record<"facebook" | "twitter" | "instagram" | "linkedin", string>> | string | null;
}

export interface EmailFrameOptions {
  contentBackgroundColor?: string | null;
  bodyBackgroundColor?: string | null;
  footerTextColor?: string | null;
  /** Padding around the body content. "0" lets the content run edge to edge. */
  padding?: string;
  /** Extra rules for the document head. */
  css?: string;
}

const INK = "#0f172a";
const CANVAS = "#f3f5f9";
const LOGO_HEIGHTS: Record<string, number> = { small: 64, medium: 96, large: 128, xlarge: 160 };
const SOCIAL_LABELS = { facebook: "Facebook", twitter: "Twitter", instagram: "Instagram", linkedin: "LinkedIn" } as const;

const FONTS = [
  "Arial, sans-serif",
  "Arial, Helvetica, sans-serif",
  "Helvetica, sans-serif",
  "Georgia, serif",
  "'Times New Roman', serif",
  "Times New Roman, Times, serif",
  "'Courier New', monospace",
  "Courier New, Courier, monospace",
  "Verdana, sans-serif",
  "Verdana, Geneva, sans-serif",
  "'Trebuchet MS', sans-serif",
  "Trebuchet MS, Helvetica, sans-serif",
  "'Inter', sans-serif",
  "Tahoma, Geneva, sans-serif",
  "Impact, Charcoal, sans-serif",
  "Lucida Console, Monaco, monospace",
];

const NAMED_COLORS = new Set([
  "black", "white", "red", "green", "blue", "yellow", "orange", "purple", "pink", "brown", "gray", "grey",
  "cyan", "magenta", "lime", "navy", "teal", "aqua", "maroon", "olive", "silver", "fuchsia", "transparent",
]);

export function escapeEmailHtml(value: string): string {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (char) => entities[char]);
}

export function isHttpUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    return ["http:", "https:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

/** Only complete, known color forms pass, so a stored value can't inject CSS. */
export function safeEmailColor(color: string | null | undefined, fallback: string): string {
  const value = color?.trim().toLowerCase();
  if (!value) return fallback;
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(value) || NAMED_COLORS.has(value)) return value;
  const alpha = "(?:\\s*,\\s*(?:0|1|0?\\.\\d+))?";
  const rgb = value.match(new RegExp(`^rgba?\\(\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})${alpha}\\s*\\)$`));
  if (rgb && rgb.slice(1, 4).every((part) => Number(part) <= 255)) return value;
  const hsl = value.match(new RegExp(`^hsla?\\(\\s*(\\d{1,3})\\s*,\\s*(\\d{1,3})%\\s*,\\s*(\\d{1,3})%${alpha}\\s*\\)$`));
  if (hsl && Number(hsl[1]) <= 360 && Number(hsl[2]) <= 100 && Number(hsl[3]) <= 100) return value;
  return fallback;
}

export function safeEmailFont(font: string | null | undefined): string {
  const value = font?.trim().toLowerCase();
  return FONTS.find((allowed) => allowed.toLowerCase() === value) ?? FONTS[0];
}

function channels(color: string): number[] | null {
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (!hex) return null;
  const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  return [0, 2, 4].map((start) => parseInt(full.slice(start, start + 2), 16));
}

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((part) => {
    const value = part / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first: string, second: string): number | null {
  const a = channels(first);
  const b = channels(second);
  if (!a || !b) return null;
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** A pale, solid version of a brand color. Email clients don't all support transparency. */
export function emailTint(color: string, strength = 0.1): string {
  const rgb = channels(color);
  if (!rgb) return "#f4f6fa";
  return `#${rgb.map((part) => Math.round(255 - (255 - part) * strength).toString(16).padStart(2, "0")).join("")}`;
}

/** White on a brand color, or dark ink where white would be hard to read. */
export function inkOn(background: string): string {
  return (contrast("#ffffff", background) ?? 21) >= 3 ? "#ffffff" : INK;
}

/** The brand color as text, or dark ink where it would be hard to read. */
export function readableOn(color: string, background: string): string {
  return (contrast(color, background) ?? 0) >= 4.5 ? color : INK;
}

/** Spacing and type for a plain written message, as opposed to a designed newsletter. */
export function emailMessageBody(html: string): string {
  return `<div class="email-message" style="padding: 16px 16px 8px; font-size: 16px; line-height: 1.65; color: #334155;">${html}</div>`;
}

const UNSUBSCRIBE_COPY = { text: "Don't want to receive these emails?", label: "Unsubscribe" };

/** Adds the unsubscribe line under the card of a rendered frame. */
export function addEmailUnsubscribe(html: string, url: string | null, copy = UNSUBSCRIBE_COPY): string {
  const label = escapeEmailHtml(copy.label);
  const style = "color: #5b6478; text-decoration: underline;";
  const link = url ? `<a href="${escapeEmailHtml(url)}" style="${style}">${label}</a>` : `<span style="${style}">${label}</span>`;
  const block = `<p style="margin: 0 auto; padding: 20px 24px 4px; max-width: 480px; font-size: 12px; line-height: 1.6; text-align: center; color: #5b6478;">${escapeEmailHtml(copy.text)} ${link}</p>\n    `;
  // Content that was sent unwrapped has no frame, but still needs its link.
  const end = html.search(/<\/div>\s*<\/body>/i);
  return end < 0 ? html + block : html.slice(0, end) + block + html.slice(end);
}

function renderSocialLinks(links: EmailFrameDesign["socialLinks"], color: string): string {
  let parsed: unknown = links;
  if (typeof links === "string") {
    try {
      parsed = JSON.parse(links);
    } catch {
      return "";
    }
  }
  if (!parsed || typeof parsed !== "object") return "";
  const profiles = parsed as Record<string, unknown>;
  const anchors = Object.entries(SOCIAL_LABELS).flatMap(([key, label]) => {
    const url = profiles[key];
    return isHttpUrl(url)
      ? [`<a href="${escapeEmailHtml(url)}" style="display: inline-block; margin: 0 8px; padding: 4px 0; color: ${color}; text-decoration: none; font-weight: bold;">${label}</a>`]
      : [];
  });
  return anchors.length ? `<div style="margin: 0 0 12px; font-size: 13px; line-height: 1.5;">${anchors.join(" ")}</div>` : "";
}

function visibleCompanyName(design: EmailFrameDesign): string {
  const showName = String(design.showCompanyName ?? "true") === "true";
  return showName ? escapeEmailHtml(design.companyName?.trim() || "") : "";
}

/** The same escaped company header appears on an invitation and its response page. */
export function renderEmailHeader(design: EmailFrameDesign): string {
  const name = visibleCompanyName(design);
  const primary = safeEmailColor(design.primaryColor, "#3b82f6");
  const tint = emailTint(primary);
  const text = design.headerText ? escapeEmailHtml(design.headerText) : "";
  const alt = escapeEmailHtml(design.companyName?.trim() || "");
  const copy = (color: string, margin: string) => text
    ? `<p class="email-hero-copy" style="margin: ${margin}; max-width: 420px; font-size: 15px; line-height: 1.55; color: ${color};">${text}</p>`
    : "";
  const title = (color: string) => name
    ? `<div class="email-hero-title" style="font-size: 22px; font-weight: bold; line-height: 1.25; color: ${color};">${name}</div>`
    : "";

  if (design.headerMode === "banner" && isHttpUrl(design.bannerUrl)) {
    return `<img src="${escapeEmailHtml(design.bannerUrl)}" alt="${alt}" width="600" style="display: block; width: 100%; height: auto; border: 0;" />
      ${name || text ? `<div class="email-hero-header-banner" style="padding: 22px 32px; text-align: center; background-color: ${tint};">${title(INK)}${copy("#475569", name ? "6px auto 0" : "0 auto")}</div>` : ""}`;
  }

  const align = design.logoAlignment === "left" || design.logoAlignment === "right" ? design.logoAlignment : "center";
  const margin = (top: number) => `${top}px ${align === "right" ? "0" : "auto"} 0 ${align === "left" ? "0" : "auto"}`;

  // Logos stay on the solid brand color: many are white artwork that would vanish on a pale one.
  if (isHttpUrl(design.logoUrl)) {
    const ink = inkOn(primary);
    const height = LOGO_HEIGHTS[design.logoSize || "medium"] ?? LOGO_HEIGHTS.medium;
    return `<div class="email-hero-header" style="padding: 28px 32px; text-align: ${align}; background-color: ${primary}; color: ${ink};">
        <img class="email-hero-logo" src="${escapeEmailHtml(design.logoUrl)}" alt="${alt}" height="${height}" style="display: block; max-height: ${height}px; max-width: 100%; width: auto; margin: ${margin(0)}; object-fit: contain; border: 0;" />
        ${name ? `<div style="height: 14px; line-height: 14px; font-size: 0;">&nbsp;</div>${title(ink)}` : ""}
        ${copy(ink, margin(name ? 6 : 14))}
      </div>`;
  }

  if (!name && !text) return "";
  const initial = escapeEmailHtml(Array.from(design.companyName?.trim() || "")[0]?.toUpperCase() ?? "");
  return `<div class="email-hero-header" style="padding: 26px 32px; text-align: ${align}; background-color: ${tint};">
        ${name ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: separate; margin: ${margin(0)};">
          <tr>
            <td width="44" height="44" align="center" valign="middle" style="width: 44px; height: 44px; border-radius: 13px; background-color: ${primary}; color: ${inkOn(primary)}; font-size: 20px; font-weight: bold; line-height: 44px; text-align: center;">${initial}</td>
            <td valign="middle" style="padding-left: 13px; text-align: left;">${title(INK)}</td>
          </tr>
        </table>` : ""}
        ${copy("#475569", margin(name ? 14 : 0))}
      </div>`;
}

/**
 * Wrap body HTML in the tenant's branded layout.
 *
 * Senders insert reactions and unsubscribe links by looking for the
 * `<!-- Footer -->` comment and the closing `</div></body>`, so keep both.
 */
export function renderEmailFrame(design: EmailFrameDesign, bodyHtml: string, options: EmailFrameOptions = {}): string {
  const name = visibleCompanyName(design);
  const canvas = safeEmailColor(options.bodyBackgroundColor, CANVAS);
  const card = safeEmailColor(options.contentBackgroundColor, "#ffffff");
  const footerColor = safeEmailColor(options.footerTextColor, "#5b6478");
  const padding = options.padding ?? "32px";
  const footer = [
    renderSocialLinks(design.socialLinks, footerColor),
    name ? `<p style="margin: 0; font-size: 13px; font-weight: bold; line-height: 1.6; color: ${footerColor};">${name}</p>` : "",
    design.footerText ? `<p style="margin: 0; font-size: 12px; line-height: 1.6; color: ${footerColor};">${escapeEmailHtml(design.footerText)}</p>` : "",
  ].filter(Boolean).join("\n          ");

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <!--[if mso]>
    <style type="text/css">
      table { border-collapse: collapse; }
      img { display: block; outline: none; border: 0; }
    </style>
    <![endif]-->
    <style type="text/css">
      img { max-width: 100% !important; height: auto !important; }
      /* Data tables from the editor carry an inline min-width that would overflow a phone. */
      .email-content table:not([role="presentation"]) { max-width: 100% !important; min-width: 0 !important; }
      .email-content table:not([role="presentation"]) col,
      .email-content table:not([role="presentation"]) td,
      .email-content table:not([role="presentation"]) th { min-width: 0 !important; }
      .email-content td, .email-content th, .email-content p, .email-content li, .email-content a,
      .email-content blockquote, .email-hero-title, .email-hero-copy { overflow-wrap: anywhere; word-break: break-word; }
      @media screen and (max-width: 480px) {
        .email-canvas { padding: 12px 10px 20px !important; }
        .email-card { border-radius: 16px !important; }
        .email-hero-header, .email-hero-header-banner { padding: 20px !important; }
        .email-hero-logo { max-height: 72px !important; }
        .email-hero-title { font-size: 19px !important; }
        .email-hero-copy { font-size: 14px !important; }
        .email-pad { padding: 20px !important; }
        .email-message { padding: 4px 0 !important; }
        .email-footer { padding: 0 20px 24px !important; }
        .email-content h1 { font-size: 22px !important; line-height: 1.25 !important; }
        .email-content h2 { font-size: 20px !important; line-height: 1.3 !important; }
        .email-content h3 { font-size: 18px !important; line-height: 1.35 !important; }
        .email-content table:not([role="presentation"]) { width: 100% !important; table-layout: fixed !important; }
        .email-content table:not([role="presentation"]) col,
        .email-content table:not([role="presentation"]) td,
        .email-content table:not([role="presentation"]) th { width: auto !important; }
      }
      ${options.css ?? ""}
    </style>
  </head>
  <body style="font-family: ${safeEmailFont(design.fontFamily)}; margin: 0; padding: 0; background-color: ${canvas}; -webkit-font-smoothing: antialiased;">
    <div class="email-canvas" style="padding: 28px 16px 32px; background-color: ${canvas};">
      <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" align="center" style="width:600px;"><tr><td><![endif]-->
      <div class="email-card" style="max-width: 600px; margin: 0 auto; background-color: ${card}; border-radius: 20px; overflow: hidden;">
      ${renderEmailHeader(design)}
      <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse: collapse;">
        <tr>
          <td class="email-content${padding === "0" ? "" : " email-pad"}" style="padding: ${padding}; font-size: 16px; line-height: 1.625; color: #334155; border: none; background-color: ${card}; vertical-align: top;">
            ${bodyHtml}
          </td>
        </tr>
      </table>
      <!-- Footer -->
      ${footer ? `<div class="email-footer" style="padding: 0 32px 28px; text-align: center; color: ${footerColor};">
          <div style="height: 22px; border-top: 1px solid #e6e9f0; font-size: 0; line-height: 0;">&nbsp;</div>
          ${footer}
      </div>` : ""}
      </div>
      <!--[if mso]></td></tr></table><![endif]-->
    </div>
  </body>
</html>`;
}
