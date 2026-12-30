/**
 * Server-side utility to wrap newsletter body content in the tenant's master
 * email design. The layout itself lives in shared/emailFrame.ts.
 */

import { prepareStockImages } from './newsletterImageRehost';
import { db } from '../db';
import { masterEmailDesign, companies } from '@shared/schema';
import { eq, sql } from 'drizzle-orm';
import { renderEmailFrame, safeEmailColor, safeEmailFont } from '@shared/emailFrame';

interface NewsletterDesign {
  primaryColor: string;
  fontFamily: string;
  logoUrl: string | null;
  logoSize: string;
  logoAlignment: string;
  bannerUrl: string | null;
  headerMode: string;
  showCompanyName: boolean;
  headerText: string | null;
  footerText: string;
  displayCompanyName: string;
  socialLinks: { facebook?: string; twitter?: string; instagram?: string; linkedin?: string } | null;
}

export async function fetchNewsletterDesign(tenantId: string): Promise<NewsletterDesign> {
  const company = await db.query.companies.findFirst({
    where: eq(companies.tenantId, tenantId),
  });
  const companyName = (company?.name || '').trim();

  const emailDesign = await db.query.masterEmailDesign.findFirst({
    where: sql`${masterEmailDesign.tenantId} = ${tenantId}`,
  });

  let socialLinks: NewsletterDesign['socialLinks'] = null;
  if (emailDesign?.socialLinks) {
    try {
      const parsed = JSON.parse(emailDesign.socialLinks);
      if (parsed && typeof parsed === 'object') socialLinks = parsed;
    } catch { /* ignore */ }
  }

  return {
    primaryColor: safeEmailColor(emailDesign?.primaryColor, '#3b82f6'),
    fontFamily: safeEmailFont(emailDesign?.fontFamily),
    logoUrl: emailDesign?.logoUrl || (company as any)?.logoUrl || null,
    logoSize: emailDesign?.logoSize || 'medium',
    logoAlignment: emailDesign?.logoAlignment || 'center',
    bannerUrl: emailDesign?.bannerUrl || null,
    headerMode: emailDesign?.headerMode || 'logo',
    showCompanyName: (emailDesign?.showCompanyName ?? 'true') === 'true',
    headerText: emailDesign?.headerText || null,
    footerText: emailDesign?.footerText || (companyName ? `© ${new Date().getFullYear()} ${companyName}. All rights reserved.` : ''),
    displayCompanyName: emailDesign?.companyName || companyName,
    socialLinks,
  };
}

/** Public header fields only. Call after checking the recipient's link. */
export async function fetchCustomerHeader(tenantId: string) {
  try {
    const design = await fetchNewsletterDesign(tenantId);
    return {
      companyName: design.displayCompanyName,
      showCompanyName: design.showCompanyName,
      headerMode: design.headerMode,
      headerText: design.headerText,
      primaryColor: design.primaryColor,
      logoUrl: design.logoUrl,
      logoSize: design.logoSize,
      logoAlignment: design.logoAlignment,
      bannerUrl: design.bannerUrl,
    };
  } catch (error) {
    // An unavailable logo or design must never block an unsubscribe or response.
    console.error('Failed to load customer page branding', error);
    return null;
  }
}

// ── Puck data color extraction ───────────────────────────────────────────

/**
 * Extract content and body background colors from stored puckData JSON.
 * Returns undefined values if puckData is missing or invalid.
 */
export function extractPuckColorOverrides(puckDataJson: string | null | undefined): NewsletterColorOverrides | undefined {
  if (!puckDataJson) return undefined;
  try {
    const puckData = JSON.parse(puckDataJson);
    const rootProps = puckData?.root?.props;
    if (!rootProps) return undefined;
    const overrides: NewsletterColorOverrides = {};
    if (rootProps.backgroundColor) overrides.contentBackgroundColor = rootProps.backgroundColor;
    if (rootProps.bodyBackgroundColor) overrides.bodyBackgroundColor = rootProps.bodyBackgroundColor;
    if (rootProps.footerTextColor) overrides.footerTextColor = rootProps.footerTextColor;
    return Object.keys(overrides).length > 0 ? overrides : undefined;
  } catch {
    return undefined;
  }
}

// ── HTML builder ────────────────────────────────────────────────────────

function stripOuterHtmlWrapper(html: string): string {
  let content = html.trim();
  content = content.replace(/^<!DOCTYPE\s+html[^>]*>/i, '').trim();
  content = content.replace(/^<html[^>]*>/i, '').replace(/<\/html\s*>$/i, '').trim();
  content = content.replace(/^<head[^>]*>[\s\S]*?<\/head\s*>/i, '').trim();
  content = content.replace(/^<body[^>]*>/i, '').replace(/<\/body\s*>$/i, '').trim();
  return content;
}

/**
 * Add email-compatible inline styles to Tiptap-generated data tables.
 *
 * Email layouts (Editor v1, older Classic newsletters) use `<table role="presentation">`;
 * those must NOT receive borders/padding.  Only TipTap data tables
 * (which lack role="presentation") get styled.
 *
 * Uses a linear scan with a depth counter to correctly handle nested tables.
 */
function styleTablesForEmail(html: string): string {
  let presDepth = 0;
  let dataDepth = 0;

  html = html.replace(
    /<(\/?)(?:table|td|th)\b[^>]*>/gi,
    (fullTag) => {
      const tagLower = fullTag.toLowerCase();

      if (tagLower.startsWith('</table')) {
        if (presDepth > 0) { presDepth--; return fullTag; }
        if (dataDepth > 0) { dataDepth--; }
        return fullTag;
      }

      if (tagLower.startsWith('<table')) {
        const isPresentation = /role\s*=\s*["']presentation["']/i.test(fullTag);
        if (isPresentation || presDepth > 0) {
          presDepth++;
          return fullTag;
        }
        dataDepth++;
        if (/style\s*=\s*"/i.test(fullTag)) {
          return fullTag.replace(
            /style="([^"]*)"/i,
            (_: string, s: string) => `style="border-collapse: collapse; width: 100%; border-radius: 0; ${s}"`
          );
        }
        return fullTag.replace(/<table/i, '<table style="border-collapse: collapse; width: 100%; border-radius: 0;"');
      }

      if (presDepth > 0) return fullTag;

      // Border defaults to transparent (untouched tables read as "no border");
      // a per-cell `border-color` chosen in the editor is appended after and wins.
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

/**
 * Constrain images, headings, and block-level elements so they don't overflow
 * the 600px email container.  Older newsletters contain bare
 * <img>, <h1>–<h3>, <p>, etc. without inline max-width, which causes content
 * to burst past the header/footer width in email clients.
 */
function styleContentForEmail(html: string): string {
  // Images: max-width 100%, height auto, display block
  html = html.replace(
    /<img([^>]*?)style="([^"]*?)"([^>]*?)>/gi,
    (match, before, existingStyle, after) => {
      // Skip if already has max-width
      if (/max-width/i.test(existingStyle)) return match;
      const newStyle = `max-width: 100%; height: auto; display: block; ${existingStyle}`;
      return `<img${before}style="${newStyle}"${after}>`;
    }
  );
  html = html.replace(
    /<img(?![^>]*style=)([^>]*?)>/gi,
    '<img style="max-width: 100%; height: auto; display: block;"$1>'
  );

  // Headings h1-h3: word-wrap to prevent long text overflow
  html = html.replace(
    /<(h[1-3])([^>]*?)style="([^"]*?)"([^>]*?)>/gi,
    (match, tag, before, existingStyle, after) => {
      if (/word-wrap|overflow-wrap|word-break/i.test(existingStyle)) return match;
      const newStyle = `word-wrap: break-word; overflow-wrap: break-word; ${existingStyle}`;
      return `<${tag}${before}style="${newStyle}"${after}>`;
    }
  );
  html = html.replace(
    /<(h[1-3])(?![^>]*style=)([^>]*?)>/gi,
    '<$1 style="word-wrap: break-word; overflow-wrap: break-word;"$2>'
  );

  // Divs and paragraphs: word-wrap
  html = html.replace(
    /<(p|div)([^>]*?)style="([^"]*?)"([^>]*?)>/gi,
    (match, tag, before, existingStyle, after) => {
      if (/word-wrap|overflow-wrap|word-break/i.test(existingStyle)) return match;
      const newStyle = `word-wrap: break-word; overflow-wrap: break-word; ${existingStyle}`;
      return `<${tag}${before}style="${newStyle}"${after}>`;
    }
  );

  return html;
}

export interface NewsletterColorOverrides {
  contentBackgroundColor?: string;
  bodyBackgroundColor?: string;
  footerTextColor?: string;
}

export function buildNewsletterEmailHtml(design: NewsletterDesign, bodyContent: string, colorOverrides?: NewsletterColorOverrides): string {
  bodyContent = stripOuterHtmlWrapper(bodyContent);
  bodyContent = styleTablesForEmail(bodyContent);
  bodyContent = styleContentForEmail(bodyContent);
  return renderEmailFrame({ ...design, companyName: design.displayCompanyName }, bodyContent, {
    ...colorOverrides,
    padding: '20px 24px 32px',
  });
}

/**
 * Convenience: fetch design + wrap content in one call.
 */
export async function wrapNewsletterContent(tenantId: string, bodyContent: string, colorOverrides?: NewsletterColorOverrides): Promise<string> {
  try {
    const design = await fetchNewsletterDesign(tenantId);
    bodyContent = buildNewsletterEmailHtml(design, bodyContent, colorOverrides);
  } catch (err) {
    console.error(`⚠️ [wrapNewsletterContent] Failed to wrap email in master design for tenant ${tenantId}, sending unwrapped:`, err);
  }
  return prepareStockImages(bodyContent, tenantId);
}
