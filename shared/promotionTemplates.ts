// Layouts an offer can use in emails, newsletters and forms. Everything is
// inline-styled and table-based, because email clients drop stylesheets.
import type { PromotionTypeTheme } from './promotionTypeTheme';

export const PROMOTION_TEMPLATES = ['simple', 'classic', 'boutique', 'coupon', 'spotlight'] as const;
export type PromotionTemplate = typeof PROMOTION_TEMPLATES[number];
type StyledTemplate = Exclude<PromotionTemplate, 'classic'>;

/** Preselected when someone creates an offer. */
export const NEW_PROMOTION_TEMPLATE: PromotionTemplate = 'simple';
/** Saved newsletters without a stored style rely on this, so changing it restyles them. */
export const DEFAULT_PROMOTION_TEMPLATE: PromotionTemplate = 'boutique';
export const DEFAULT_PROMOTION_ACCENT = '#c98f1b';

/** Stored in the promotion's metadata, so older offers simply stay classic. */
export interface PromotionDesign {
  template: PromotionTemplate;
  /** Omitted when the design follows the offer type's color. */
  accent?: string;
  language?: string;
  /** The calendar the offer's dates were chosen in. */
  timeZone?: string;
}

export function promotionTemplate(value: unknown): PromotionTemplate {
  return PROMOTION_TEMPLATES.find(template => template === value) ?? 'classic';
}

function hexColor(value: unknown) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : undefined;
}

export function parsePromotionMetadata(metadata: unknown): Record<string, unknown> {
  try {
    const parsed = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

export function readPromotionDesign(metadata: unknown): PromotionDesign {
  const { designTemplate, accentColor, language, timeZone } = parsePromotionMetadata(metadata);
  return {
    template: promotionTemplate(designTemplate),
    accent: hexColor(accentColor),
    language: typeof language === 'string' ? language : undefined,
    timeZone: typeof timeZone === 'string' ? timeZone : undefined,
  };
}

export function writePromotionDesign(design: PromotionDesign, existing?: unknown): string {
  // `borderStyle` belonged to an old control that never reached an email.
  const { borderStyle: _unused, ...metadata } = parsePromotionMetadata(existing);
  return JSON.stringify({
    ...metadata,
    designTemplate: design.template,
    accentColor: hexColor(design.accent),
    language: design.language,
    timeZone: design.timeZone,
  });
}

export function promotionLabels(language?: string) {
  return language?.startsWith('es')
    ? { code: 'Tu código', until: 'Válido hasta el', terms: 'Términos y condiciones' }
    : { code: 'Your code', until: 'Valid until', terms: 'Terms and Conditions' };
}

export function promotionEndDate(validTo: Date | string | null | undefined, design: PromotionDesign): string {
  const date = validTo ? new Date(validTo) : undefined;
  if (!date || Number.isNaN(+date)) return '';
  const locale = design.language?.startsWith('es') ? 'es' : 'en';
  const format = (timeZone?: string) => date.toLocaleDateString(locale, { dateStyle: 'long', timeZone });
  try {
    return `${promotionLabels(design.language).until} ${format(design.timeZone)}`;
  } catch {
    return `${promotionLabels(design.language).until} ${format()}`;
  }
}

// ── Color ────────────────────────────────────────────────────────────────

const channels = (hex: string) => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));

function mix(from: string, to: string, amount: number) {
  const target = channels(to);
  return '#' + channels(from)
    .map((value, i) => Math.round(value + (target[i] - value) * amount).toString(16).padStart(2, '0'))
    .join('');
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map(value => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// Any accent can be picked, so shift it only as far as the text needs.
function readable(color: string, background: string, toward: string) {
  let result = color;
  for (let step = 1; step <= 20 && contrast(result, background) < 4.5; step++) result = mix(color, toward, step / 20);
  return result;
}

export interface PromotionColors {
  accent: string;
  background: string;
  text: string;
}

export function promotionPalette(accent: string, colors?: PromotionColors) {
  const tint = mix(accent, colors?.background ?? '#ffffff', 0.93);
  const ink = luminance(tint) > 0.179 ? '#000000' : '#ffffff';
  const text = colors && readable(colors.text, tint, ink);
  const dark = mix(accent, '#111111', 0.9);
  const bright = readable(accent, dark, '#ffffff');
  return {
    accent,
    tint,
    dark,
    bright,
    line: mix(accent, colors?.background ?? '#ffffff', 0.5),
    heading: text ?? mix(accent, '#111111', 0.92),
    body: text ?? mix(accent, '#333333', 0.85),
    label: readable(accent, tint, ink),
    codeBackground: colors?.background ?? '#ffffff',
    onAccent: contrast('#000000', accent) >= contrast('#ffffff', accent) ? '#000000' : '#ffffff',
    onDark: mix(accent, '#ffffff', 0.85),
  };
}

// ── Layouts ──────────────────────────────────────────────────────────────

const SANS = 'Arial,Helvetica,sans-serif';
const SERIF = 'Georgia,Times,serif';
const MONO = 'Courier New,Courier,monospace';

export interface PromotionTemplateContent {
  title: string;
  description: string;
  /** Already sanitized HTML. Every other field is escaped plain text. */
  contentHtml: string;
  code: string;
  note: string;
  termsUrl?: string | null;
  inlineTerms?: { html: string; label: string };
  language?: string;
}

/** Pulls "20% off" out of a headline, so the coupon can print it large. */
export function splitDiscount(title: string) {
  const match = title.match(
    /^\s*(\d{1,3}(?:[.,]\d+)?\s?%|[$€£]\s?\d[\d.,]*|\d[\d.,]*\s?€)\s*(off|de descuento)(?![\p{L}\p{N}])[\s:,–—-]*(.*)$/iu,
  );
  if (!match) return undefined;
  const rest = match[3].trim();
  return { amount: match[1].replace(/\s/g, ''), word: match[2], rest: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

function heading(html: string, style: string, size: number, lineHeight: number, margin: string) {
  // Email wrappers resize h2 on phones; the span keeps the design's own size.
  return `<h2 style="margin:${margin};padding:0;font-size:${size}px;line-height:${lineHeight};font-weight:400;"><span style="font-size:${size}px;line-height:${lineHeight};${style}">${html}</span></h2>`;
}

const paragraph = (html: string, style: string, margin = '0') => html && `<p style="margin:${margin};padding:0;font-family:${SANS};${style}">${html}</p>`;

function fitTitle(title: string, sizes: [number, number, number]) {
  return title.length <= 32 ? sizes[0] : title.length <= 70 ? sizes[1] : sizes[2];
}

function footer(content: PromotionTemplateContent, color: string, line: string, compact = false) {
  const { termsUrl, inlineTerms, note } = content;
  const link = termsUrl
    ? `<a href="${termsUrl}" target="_blank" rel="noopener noreferrer" style="color:${color};text-decoration:underline;">${promotionLabels(content.language).terms}</a>`
    : '';
  const text = paragraph([note, link].filter(Boolean).join(' &middot; '), `font-size:13px;line-height:1.6;color:${color};`, compact ? '10px 0 0' : '18px 0 0');
  const details = inlineTerms
    ? `<details style="margin:18px 0 0;padding:14px 0 0;border-top:1px solid ${line};font-family:${SANS};font-size:14px;line-height:1.55;color:${color};"><summary style="cursor:pointer;font-weight:700;">${inlineTerms.label}</summary><div style="padding-top:10px;text-align:left;">${inlineTerms.html}</div></details>`
    : '';
  return text + details;
}

type Palette = ReturnType<typeof promotionPalette>;

// Inside a birthday card the offer has about 320px, and sits below a 27px greeting.
// Keep the design's colors and typography while sizing the copy for that space.
export function renderCompactPromotion(template: PromotionTemplate, type: string, accent: string,
  content: PromotionTemplateContent, theme: PromotionTypeTheme) {
  const c = promotionPalette(accent);
  const { title, description, contentHtml, code } = content;
  const panels = {
    simple: {
      style: 'padding:16px 8px 0;border-top:1px solid #ebeaf1;',
      title: c.heading, body: c.heading,
    },
    classic: {
      style: `padding:16px;background-color:${theme.bgStart};background-image:linear-gradient(135deg,${theme.bgStart},${theme.bgEnd});border:1px solid ${theme.border};border-radius:12px;`,
      title: theme.titleColor, body: theme.bodyColor,
    },
    boutique: {
      style: `padding:16px;text-align:center;background-color:${c.tint};border:1px solid ${c.line};border-radius:12px;`,
      title: c.heading, body: c.body,
    },
    coupon: {
      style: `padding:14px 16px;background-color:${c.tint};border-left:5px solid ${accent};border-radius:12px;`,
      title: c.heading, body: c.body,
    },
    spotlight: {
      style: `padding:16px 18px;background-color:${c.dark};border-radius:12px;`,
      title: c.bright, body: c.onDark,
    },
  };
  const panel = panels[template];
  const boutique = template === 'boutique';
  const headline = boutique ? `font-family:${SERIF};` : `font-family:${SANS};font-weight:700;letter-spacing:-0.3px;`;
  const codeStyle = template === 'spotlight' ? `background-color:${c.bright};color:${c.dark};`
    : boutique ? `background-color:${c.dark};color:#ffffff;`
    : `background-color:#ffffff;color:${panel.title};border:1px dashed ${template === 'classic' ? theme.accent : accent};`;
  return `<div data-promotion-type="${type}" data-promotion-template="${template}" style="overflow-wrap:anywhere;word-wrap:break-word;font-family:${SANS};font-size:14px;line-height:1.5;color:${panel.body};${panel.style}">`
    + heading(title, `display:block;text-wrap:balance;${headline}color:${panel.title};`, fitTitle(title, [20, 18, 17]), 1.2, '0')
    + paragraph(description, `font-size:14px;line-height:1.5;color:${panel.body};`, '6px 0 0')
    + (contentHtml && `<div style="margin-top:6px;">${contentHtml}</div>`)
    + (code && `<div style="margin-top:10px;"><span style="display:inline-block;max-width:100%;box-sizing:border-box;padding:5px 10px;border-radius:6px;font-family:${MONO};font-size:15px;font-weight:700;letter-spacing:1px;${codeStyle}">${code}</span></div>`)
    + footer(content, panel.body, c.line, true)
    + '</div>';
}

const LAYOUTS: Record<StyledTemplate, (content: PromotionTemplateContent, palette: Palette) => string> = {
  // The birthday card's look: a plain white panel, a bold title and the text under it.
  simple(content, c) {
    const { title, description, contentHtml, code } = content;
    return `<div style="padding:26px 28px 28px;border-radius:20px;background-color:${c.codeBackground};text-align:left;">`
      + heading(title, `font-family:${SANS};font-weight:700;letter-spacing:-0.9px;color:${c.heading};`, fitTitle(title, [27, 25, 22]), 1.2, '0')
      + paragraph(description, `font-size:16px;line-height:1.56;color:${c.heading};`, '12px 0 0')
      + `<div style="margin:12px 0 0;font-family:${SANS};font-size:16px;line-height:1.56;color:${c.heading};">${contentHtml}</div>`
      + (code && `<p style="margin:18px 0 0;padding:0;"><span style="display:inline-block;padding:9px 14px;border:1px solid ${c.accent};border-radius:8px;font-family:${MONO};font-size:18px;line-height:1.3;font-weight:700;letter-spacing:2px;color:${c.heading};">${code}</span></p>`)
      + footer(content, c.body, c.line)
      + '</div>';
  },

  boutique(content, c) {
    const { title, description, contentHtml, code } = content;
    return `<div style="padding:36px 24px 28px;border:1px solid ${c.line};background-color:${c.tint};text-align:center;">`
      + paragraph(description, `font-size:14px;line-height:1.5;color:${c.label};`, '0 0 12px')
      + heading(title, `font-family:${SERIF};font-weight:400;color:${c.heading};`, fitTitle(title, [38, 30, 25]), 1.15, '0')
      + `<div style="width:44px;height:2px;margin:18px auto;background-color:${c.accent};font-size:0;line-height:0;">&nbsp;</div>`
      + `<div style="font-family:${SANS};font-size:16px;line-height:1.6;color:${c.body};">${contentHtml}</div>`
      + (code && `<div style="max-width:300px;margin:24px auto 0;padding:16px 20px;background-color:${c.dark};text-align:center;">`
        + paragraph(promotionLabels(content.language).code, `font-size:12px;line-height:1.4;color:${c.onDark};`, '0 0 4px')
        + `<p style="margin:0;padding:0;font-family:${MONO};font-size:22px;line-height:1.3;font-weight:700;letter-spacing:2px;color:#ffffff;">${code}</p></div>`)
      + footer(content, c.body, c.line)
      + '</div>';
  },

  coupon(content, c) {
    const { title, description, contentHtml, code } = content;
    const discount = splitDiscount(title);
    const amountSize = !discount || discount.amount.length <= 3 ? 42 : discount.amount.length <= 5 ? 30 : 22;
    // Without a discount to print, the stub becomes a plain color edge.
    const stub = discount
      ? `<td width="34%" align="center" valign="middle" style="width:34%;padding:28px 8px;border:0;background-color:${c.accent};text-align:center;vertical-align:middle;">`
        + paragraph(discount.amount, `font-size:${amountSize}px;line-height:1.05;font-weight:700;color:${c.onAccent};`)
        + paragraph(discount.word, `font-size:17px;line-height:1.2;font-weight:700;color:${c.onAccent};`, '4px 0 0') + '</td>'
      : `<td width="12" style="width:12px;padding:0;border:0;background-color:${c.accent};font-size:0;line-height:0;">&nbsp;</td>`;
    // The headline is always kept whole somewhere for a discount on its own.
    const offer = discount?.rest || (discount ? '' : title);
    return `<div style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.6;color:${c.body};">${contentHtml}</div>`
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0;border:0;border-collapse:collapse;table-layout:fixed;"><tbody><tr style="border:0;">${stub}`
      + `<td valign="middle" style="padding:24px 18px;border:0;border-left:3px dashed #ffffff;background-color:${c.tint};text-align:left;vertical-align:middle;">`
      + (offer && heading(offer, `font-family:${SANS};font-weight:700;color:${c.heading};`, fitTitle(offer, [20, 18, 17]), 1.3, '0'))
      + paragraph(description, `font-size:14px;line-height:1.5;color:${c.body};`, '4px 0 0')
      + (code && `<p style="margin:14px 0 0;padding:0;"><span style="display:inline-block;padding:9px 14px;border:1px solid ${c.accent};background-color:${c.codeBackground};font-family:${MONO};font-size:18px;line-height:1.3;font-weight:700;letter-spacing:2px;color:${c.heading};">${code}</span></p>`)
      + '</td></tr></tbody></table>'
      + footer(content, c.body, c.line);
  },

  spotlight(content, c) {
    const { title, description, contentHtml, code } = content;
    return `<div style="padding:40px 28px 34px;background-color:${c.dark};text-align:left;">`
      + heading(title, `font-family:${SANS};font-weight:700;letter-spacing:-1px;color:${c.bright};`, fitTitle(title, [42, 32, 26]), 1.08, '0')
      + paragraph(description, 'font-size:17px;line-height:1.5;color:#ffffff;', '16px 0 0')
      + `<div style="margin:18px 0 0;font-family:${SANS};font-size:16px;line-height:1.6;color:${c.onDark};">${contentHtml}</div>`
      + (code && `<p style="margin:22px 0 0;padding:0;"><span style="display:inline-block;padding:13px 20px;border-radius:6px;background-color:${c.bright};font-family:${MONO};font-size:21px;line-height:1.3;font-weight:700;letter-spacing:2px;color:${c.dark};">${code}</span></p>`)
      + footer(content, c.onDark, mix(c.dark, '#ffffff', 0.25))
      + '</div>';
  },
};

export function renderPromotionTemplate(template: StyledTemplate, type: string, accent: string, content: PromotionTemplateContent, colors?: PromotionColors) {
  // Coupon copy and terms sit outside the stub. Give them their own surface
  // even if a dark offer is placed on the white paper below a design.
  const surface = template === 'coupon' && colors ? `background-color:${colors.background};padding:16px;` : '';
  return `<div data-promotion-type="${type}" data-promotion-template="${template}" style="${promotionTemplateStyle}${surface}">${LAYOUTS[template](content, promotionPalette(accent, colors))}</div>`;
}

export const promotionTemplateStyle = 'max-width:600px;margin:20px auto;overflow-wrap:anywhere;';
