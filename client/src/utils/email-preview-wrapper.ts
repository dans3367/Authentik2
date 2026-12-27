/**
 * Client-side email wrapper used to show how an email will look when received.
 * The layout is shared with the servers that send it: see shared/emailFrame.ts.
 */
import { renderEmailFrame } from '@shared/emailFrame';

export interface PreviewEmailDesign {
  primaryColor?: string;
  companyName?: string;
  headerMode?: string;
  headerText?: string;
  footerText?: string;
  logoUrl?: string;
  logoSize?: string;
  logoAlignment?: string;
  bannerUrl?: string;
  showCompanyName?: string;
  fontFamily?: string;
  contentBackgroundColor?: string;
  bodyBackgroundColor?: string;
  footerTextColor?: string;
  socialLinks?: {
    facebook?: string;
    twitter?: string;
    instagram?: string;
    linkedin?: string;
  };
}

const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Add email-compatible inline styles to Tiptap-generated data tables.
 * Mirrors server-side styleTablesForEmail() in newsletterEmailWrapper.ts.
 *
 * Email layouts (Editor v1, older Classic newsletters) use `<table role="presentation">`;
 * those must NOT receive borders/padding.  Only TipTap data tables
 * (which lack role="presentation") get styled.
 *
 * Uses a linear scan with a depth counter to correctly handle nested tables.
 */
function styleTablesForEmail(html: string): string {
  // Track nesting depth inside presentation tables.
  // When presDepth > 0 we are inside a layout table and must not add borders.
  let presDepth = 0;
  // Also track whether we're inside a data table (for margin zeroing)
  let dataDepth = 0;

  // Match every table-related opening/closing tag in one pass
  html = html.replace(
    /<(\/?)(?:table|td|th)\b[^>]*>/gi,
    (fullTag) => {
      const tagLower = fullTag.toLowerCase();

      // ── Closing tags: adjust depth ──
      if (tagLower.startsWith('</table')) {
        if (presDepth > 0) { presDepth--; return fullTag; }
        if (dataDepth > 0) { dataDepth--; }
        return fullTag;
      }

      // ── Opening <table> ──
      if (tagLower.startsWith('<table')) {
        const isPresentation = /role\s*=\s*["']presentation["']/i.test(fullTag);
        if (isPresentation || presDepth > 0) {
          presDepth++;
          return fullTag;
        }
        // Data table
        dataDepth++;
        // Add border-collapse and width
        if (/style\s*=\s*"/i.test(fullTag)) {
          return fullTag.replace(
            /style="([^"]*)"/i,
            (_: string, s: string) => `style="border-collapse: collapse; width: 100%; border-radius: 0; ${s}"`
          );
        }
        return fullTag.replace(/<table/i, '<table style="border-collapse: collapse; width: 100%; border-radius: 0;"');
      }

      // Inside a presentation table → don't touch td/th
      if (presDepth > 0) return fullTag;

      // Inside a data table → style td/th. The border defaults to transparent
      // (so untouched tables read as "no border"); a per-cell `border-color`
      // chosen in the editor is appended after and overrides it.
      if (dataDepth > 0) {
        if (tagLower.startsWith('<th')) {
          const thStyle = 'border: 1px solid transparent; padding: 8px 12px; text-align: left; background-color: #f3f4f6; font-weight: 600; font-size: 14px; line-height: 1.5; vertical-align: top;';
          if (/style\s*=\s*"/i.test(fullTag)) {
            return fullTag.replace(
              /style="([^"]*)"/i,
              (_: string, s: string) => `style="${thStyle} ${s}"`
            );
          }
          return fullTag.replace(/<th/i, `<th style="${thStyle}"`);
        }
        if (tagLower.startsWith('<td')) {
          const tdStyle = 'border: 1px solid transparent; padding: 8px 12px; font-size: 14px; line-height: 1.5; vertical-align: top;';
          if (/style\s*=\s*"/i.test(fullTag)) {
            return fullTag.replace(
              /style="([^"]*)"/i,
              (_: string, s: string) => `style="${tdStyle} ${s}"`
            );
          }
          return fullTag.replace(/<td/i, `<td style="${tdStyle}"`);
        }
      }

      return fullTag;
    }
  );

  // Second pass: zero-out margins on block elements inside data-table cells.
  // Data table cells now have the injected "border: 1px solid" marker so we
  // can identify them without nesting logic.
  html = html.replace(
    /<(t[dh])\b[^>]*border: 1px solid[^>]*>[\s\S]*?<\/\1>/gi,
    (cellBlock) => {
      return cellBlock.replace(
        /<(p|div|ul|ol|h[1-6])(\s[^>]*?)style="([^"]*?)"([^>]*?)>/gi,
        (_m: string, tag: string, before: string, style: string, after: string) =>
          `<${tag}${before}style="margin: 0; padding: 0; ${style}"${after}>`
      ).replace(
        /<(p|div|ul|ol|h[1-6])(?![^>]*style=)(\s[^>]*?)?>/gi,
        (_m: string, tag: string, attrs: string) =>
          `<${tag} style="margin: 0; padding: 0;"${attrs || ''}>`
      );
    }
  );

  return html;
}

function sanitizeBodyContent(html: string): string {
  if (!html) {
    return '';
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const forbiddenTags = ['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta'];

  forbiddenTags.forEach((tag) => {
    doc.querySelectorAll(tag).forEach((el) => el.remove());
  });

  doc.querySelectorAll<HTMLElement>('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      const value = attr.value;
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        return;
      }
      if (name === 'href' || name === 'src') {
        try {
          const parsed = new URL(value, window.location.origin);
          if (!SAFE_PROTOCOLS.has(parsed.protocol)) {
            el.removeAttribute(attr.name);
          }
        } catch {
          el.removeAttribute(attr.name);
        }
      }
    });
  });

  return doc.body.innerHTML;
}

/** Browser resets that make the preview iframe behave like an email client. */
const PREVIEW_CSS = `
      html, body { margin: 0; padding: 0; }
      * { box-sizing: border-box; }
      .email-content h1, .email-content h2, .email-content h3,
      .email-content h4, .email-content h5, .email-content h6 { overflow-wrap: anywhere; word-break: break-word; }
      .email-content pre { white-space: pre-wrap; word-break: break-word; }
      td p, td div, td ul, td ol, td h1, td h2, td h3, td h4, td h5, td h6,
      th p, th div, th ul, th ol, th h1, th h2, th h3, th h4, th h5, th h6 { margin: 0; }
`;

/**
 * Wrap newsletter body HTML in the full email template, matching the
 * server-side wrapper so the preview is accurate.
 */
export function wrapInEmailPreview(
  bodyContent: string,
  design: PreviewEmailDesign = {},
): string {
  return renderEmailFrame(design, styleTablesForEmail(sanitizeBodyContent(bodyContent)), {
    contentBackgroundColor: design.contentBackgroundColor,
    bodyBackgroundColor: design.bodyBackgroundColor,
    footerTextColor: design.footerTextColor,
    padding: '20px 24px 32px',
    css: PREVIEW_CSS,
  });
}
