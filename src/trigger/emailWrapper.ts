import { logger } from "@trigger.dev/sdk/v3";
import { createHmac } from "crypto";
import { renderEmailFrame } from "../../shared/emailFrame";

/**
 * Email design settings returned from the internal API
 */
export interface EmailDesign {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: string;
  headerMode: string | null;
  logoUrl: string | null;
  logoSize: string | null;
  logoAlignment: string | null;
  bannerUrl: string | null;
  showCompanyName: string | null;
  headerText: string | null;
  footerText: string | null;
  socialLinks: string | null;
  companyName: string;
}

/**
 * Fetch the master email design for a tenant via the internal API
 */
export async function fetchEmailDesign(tenantId: string): Promise<EmailDesign | null> {
  const apiUrl = process.env.API_URL || 'http://localhost:5002';
  const secret = process.env.INTERNAL_SERVICE_SECRET;

  if (!secret) {
    logger.warn("INTERNAL_SERVICE_SECRET not configured, cannot fetch email design");
    return null;
  }

  const timestamp = Date.now();
  const body = {};
  const signaturePayload = `${timestamp}.${JSON.stringify(body)}`;
  const signature = createHmac('sha256', secret).update(signaturePayload).digest('hex');

  try {
    const response = await fetch(`${apiUrl}/api/internal/email-design/${tenantId}`, {
      method: 'GET',
      headers: {
        'x-internal-service': 'trigger.dev',
        'x-internal-timestamp': timestamp.toString(),
        'x-internal-signature': signature,
      },
    });

    if (!response.ok) {
      logger.warn(`Failed to fetch email design: HTTP ${response.status}`);
      return null;
    }

    const data = await response.json();
    if (data.success && data.design) {
      return data.design as EmailDesign;
    }

    return null;
  } catch (err) {
    logger.warn(`Error fetching email design: ${err}`);
    return null;
  }
}

/**
 * Wrap email body content in the tenant's master email design template.
 * Falls back to a clean default design if the master design can't be fetched.
 *
 * @param tenantId - The tenant ID to fetch design for
 * @param bodyContent - The inner HTML content (will be placed in the body section)
 * @returns Full HTML email string
 */
export async function wrapInEmailDesign(tenantId: string, bodyContent: string): Promise<string> {
  return buildEmailHtml(await customerDesign(tenantId), bodyContent);
}

/** Use the business's own identity for both versions of customer notifications. */
export async function wrapCustomerEmail(tenantId: string, content: { html: string; text: string }) {
  const design = await customerDesign(tenantId);
  const name = String(design.showCompanyName ?? "true") === "true" && design.companyName;
  return {
    html: buildEmailHtml(design, content.html),
    text: [name, design.headerText, content.text, design.footerText].filter(Boolean).join("\n\n"),
  };
}

async function customerDesign(tenantId: string): Promise<EmailDesign> {
  return (await fetchEmailDesign(tenantId)) ?? {
    primaryColor: '#3B82F6',
    secondaryColor: '#1E40AF',
    accentColor: '#10B981',
    fontFamily: 'Arial, sans-serif',
    headerMode: 'logo',
    logoUrl: null,
    logoSize: null,
    logoAlignment: 'center',
    bannerUrl: null,
    showCompanyName: 'true',
    headerText: null,
    footerText: '',
    socialLinks: null,
    companyName: '',
  };
}

/**
 * Add email-compatible inline styles to Tiptap-generated data tables.
 * Mirrors server-side styleTablesForEmail() in newsletterEmailWrapper.ts.
 *
 * Puck (classic editor) uses `<table role="presentation">` for layout;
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
    (fullTag: string) => {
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
    (cellBlock: string) => {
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
 * the 600px email container.  Mirrors server-side styleContentForEmail().
 */
function styleContentForEmail(html: string): string {
  // Images: max-width 100%, height auto, display block
  html = html.replace(
    /<img([^>]*?)style="([^"]*?)"([^>]*?)>/gi,
    (match: string, before: string, existingStyle: string, after: string) => {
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
    (match: string, tag: string, before: string, existingStyle: string, after: string) => {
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
    (match: string, tag: string, before: string, existingStyle: string, after: string) => {
      if (/word-wrap|overflow-wrap|word-break/i.test(existingStyle)) return match;
      const newStyle = `word-wrap: break-word; overflow-wrap: break-word; ${existingStyle}`;
      return `<${tag}${before}style="${newStyle}"${after}>`;
    }
  );

  return html;
}

function buildEmailHtml(design: EmailDesign, bodyContent: string): string {
  return renderEmailFrame(design, styleContentForEmail(styleTablesForEmail(bodyContent)));
}
