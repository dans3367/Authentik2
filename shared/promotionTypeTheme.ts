import { promotionEndDate, promotionPalette, type PromotionColors, renderCompactPromotion, renderPromotionTemplate, type PromotionDesign } from './promotionTemplates';

export type PromotionType = 'newsletter' | 'survey' | 'birthday' | 'announcement' | 'sale' | 'event';

export interface PromotionTypeTheme {
  border: string;        // Border color (Tailwind *-300 range)
  bgStart: string;       // Gradient start (Tailwind *-50)
  bgEnd: string;         // Gradient end (Tailwind *-100)
  accent: string;        // Link/accent color (Tailwind *-500/600)
  titleColor: string;    // Heading color (Tailwind *-900)
  bodyColor: string;     // Body text color
}

const THEMES: Record<PromotionType, PromotionTypeTheme> = {
  newsletter: { border: '#93c5fd', bgStart: '#eff6ff', bgEnd: '#dbeafe', accent: '#2563eb', titleColor: '#1e3a8a', bodyColor: '#1e40af' },
  survey:     { border: '#86efac', bgStart: '#f0fdf4', bgEnd: '#dcfce7', accent: '#16a34a', titleColor: '#14532d', bodyColor: '#166534' },
  birthday:   { border: '#f9a8d4', bgStart: '#fdf2f8', bgEnd: '#fce7f3', accent: '#db2777', titleColor: '#831843', bodyColor: '#9d174d' },
  announcement: { border: '#c4b5fd', bgStart: '#f5f3ff', bgEnd: '#ede9fe', accent: '#7c3aed', titleColor: '#4c1d95', bodyColor: '#5b21b6' },
  sale:       { border: '#fdba74', bgStart: '#fff7ed', bgEnd: '#ffedd5', accent: '#ea580c', titleColor: '#7c2d12', bodyColor: '#9a3412' },
  event:      { border: '#a5b4fc', bgStart: '#eef2ff', bgEnd: '#e0e7ff', accent: '#4f46e5', titleColor: '#312e81', bodyColor: '#3730a3' },
};

export function promotionType(value: string | null | undefined): PromotionType {
  return value && Object.prototype.hasOwnProperty.call(THEMES, value) ? value as PromotionType : 'newsletter';
}

export function promotionStyle(type: PromotionType, theme = THEMES[type]) {
  return `max-width:600px;overflow-wrap:anywhere;margin:20px auto;padding:32px 24px;${theme === THEMES[type] ? '' : 'background-color:' + theme.bgStart + ';'}background:linear-gradient(135deg, ${theme.bgStart} 0%, ${theme.bgEnd} 100%);border:2px solid ${theme.border};border-radius:12px;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;color:${theme.bodyColor};`;
}

export function getPromotionTypeTheme(type: string | null | undefined): PromotionTypeTheme {
  return THEMES[promotionType(type)];
}

/**
 * Render the inline-styled email wrapper that surrounds promotion content.
 * Used in both the admin preview (React) and the actual email HTML so what
 * the user sees in the wizard matches what recipients receive.
 */
export function renderPromotionEmailWrapper(params: {
  type: string | null | undefined;
  title: string;
  description?: string | null;
  contentHtml: string;
  termsUrl?: string | null;
  inlineTerms?: { html: string; label: string };
  code?: string;
  footerNote?: string;
  design?: PromotionDesign;
  /** An offer embedded below a card's signature. */
  compact?: boolean;
  /** Only the newer designs show an end date. */
  validTo?: Date | string | null;
}, colors?: PromotionColors): string {
  let theme = getPromotionTypeTheme(params.type);
  const { contentHtml, termsUrl, footerNote } = params;
  const escapeText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const title = escapeText(params.title);
  const description = params.description && escapeText(params.description);
  const type = promotionType(params.type);
  const { design = { template: 'classic' } } = params;
  const { template } = design;
  if (params.compact || template !== 'classic') {
    const accent = colors?.accent ?? design.accent ?? theme.accent;
    const content = {
      title,
      description: description || '',
      contentHtml,
      code: params.code ? escapeText(params.code) : '',
      note: escapeText(footerNote || (template === 'classic' ? '' : promotionEndDate(params.validTo, design))),
      termsUrl,
      inlineTerms: params.inlineTerms && { html: params.inlineTerms.html, label: escapeText(params.inlineTerms.label) },
      language: design.language,
    };
    if (template !== 'classic' && !params.compact) return renderPromotionTemplate(template, type, accent, content, colors);
    return renderCompactPromotion(template, type, accent, content, theme);
  }
  if (colors) {
    const palette = promotionPalette(colors.accent, colors);
    theme = {
      accent: colors.accent, border: palette.line, bgStart: colors.background, bgEnd: palette.tint,
      titleColor: palette.heading, bodyColor: palette.body,
    };
  }
  const codeBlock = params.code
    ? `<p style="margin:20px 0 0;"><strong style="display:inline-block;padding:8px 18px;border:1px dashed ${theme.accent};border-radius:8px;background:${colors?.background ?? '#fff'};color:${theme.titleColor};font:700 16px monospace;letter-spacing:1px;">${escapeText(params.code)}</strong></p>`
    : '';
  const termsBlock = params.inlineTerms
    ? `<details style="margin-top:20px;border-top:1px solid ${theme.border};padding-top:14px;font-size:14px;line-height:1.55;">
        <summary style="cursor:pointer;font-weight:600;">${escapeText(params.inlineTerms.label)}</summary>
        <div style="padding-top:10px;">${params.inlineTerms.html}</div>
      </details>`
    : termsUrl
    ? `<div style="margin-top:24px;padding-top:16px;border-top:1px solid ${theme.border};text-align:center;font-size:12px;line-height:1.5;color:${theme.bodyColor};">
        <a href="${termsUrl}" target="_blank" rel="noopener noreferrer" style="color:${theme.accent};text-decoration:underline;">Terms and Conditions</a>
      </div>`
    : '';
  const footerBlock = footerNote
    ? `<hr style="margin:32px 0 16px;border:none;border-top:1px solid ${theme.border};" />
       <p style="margin:0;font-size:0.85rem;color:${theme.bodyColor};opacity:0.75;text-align:center;">${footerNote}</p>`
    : '';
  const descBlock = description
    ? `<p style="margin:0 0 20px;color:${theme.bodyColor};font-size:1rem;line-height:1.5;">${description}</p>`
    : '';

  return `<div data-promotion-type="${type}" style="${promotionStyle(type, theme)}">
    <h2 style="font-size:1.5rem;font-weight:700;margin:0 0 16px;color:${theme.titleColor};">${title}</h2>
    ${descBlock}
    <div style="color:${theme.bodyColor};font-size:1rem;line-height:1.6;">${contentHtml}</div>
    ${codeBlock}
    ${termsBlock}
    ${footerBlock}
  </div>`;
}

// A copy travels with the draft so edits to the library cannot change an approved message.
export interface AttachedPromotion {
  title: string;
  html: string;
}
