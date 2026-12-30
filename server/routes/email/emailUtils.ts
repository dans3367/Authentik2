import { getCustomerEmailSender } from '../../services/senderSettings';
import xss from 'xss';
import crypto from 'crypto';
import { db } from '../../db';
import { emailActivity, emailSends, emailContent } from '@shared/schema';
import { prepareBirthdayOffer } from '../../services/emailPreferences';
import { sanitizeString } from '../../utils/sanitization';

// Sanitize HTML content for emails - allows safe formatting tags, strips scripts and event handlers
export function sanitizeEmailHtml(html: string): string {
  const preprocessed = html.replace(/url\(\s*"([^"]*?)"\s*\)/gi, "url('$1')");
  return xss(preprocessed, {
    whiteList: {
      // Text formatting
      p: ['style', 'class', 'align'],
      br: [],
      strong: ['style'],
      b: ['style'],
      em: ['style'],
      i: ['style'],
      u: ['style'],
      s: ['style'],
      strike: ['style'],
      // Headings
      h1: ['style', 'class', 'align'],
      h2: ['style', 'class', 'align'],
      h3: ['style', 'class', 'align'],
      h4: ['style', 'class', 'align'],
      h5: ['style', 'class', 'align'],
      h6: ['style', 'class', 'align'],
      // Links and images
      a: ['href', 'title', 'target', 'style', 'class'],
      img: ['src', 'alt', 'title', 'width', 'height', 'style', 'class'],
      // Lists
      ul: ['style', 'class'],
      ol: ['style', 'class'],
      li: ['style', 'class'],
      // Layout
      div: ['style', 'class', 'align'],
      span: ['style', 'class'],
      blockquote: ['style', 'class'],
      pre: ['style', 'class'],
      code: ['style', 'class'],
      // Tables (common in emails)
      table: ['style', 'class', 'width', 'height', 'border', 'cellpadding', 'cellspacing', 'align', 'role'],
      colgroup: ['style'],
      col: ['style', 'span', 'width'],
      thead: ['style', 'class'],
      tbody: ['style', 'class'],
      tr: ['style', 'class'],
      th: ['style', 'class', 'colspan', 'rowspan', 'width', 'height', 'valign', 'align', 'background'],
      td: ['style', 'class', 'colspan', 'rowspan', 'width', 'height', 'valign', 'align', 'background', 'bgcolor'],
      // Misc
      hr: ['style'],
      center: ['style'],
    },
    css: false,
    stripIgnoreTag: true,
    stripIgnoreTagBody: ['script', 'style', 'noscript', 'iframe', 'object', 'embed'],
    onTagAttr: (tag, name, value) => {
      if (name === 'style') {
        const safeValue = value.replace(/url\(\s*"([^"]*?)"\s*\)/gi, "url('$1')");
        return `${name}="${(xss as any).escapeAttrValue(safeValue)}"`;
      }
      if (tag === 'img' && name === 'src') {
        if (value.startsWith('data:image/') || value.startsWith('http://') || value.startsWith('https://')) {
          return `${name}="${(xss as any).escapeAttrValue(value)}"`;
        }
        return '';
      }
      if ((tag === 'td' || tag === 'th') && name === 'background') {
        if (value.startsWith('http://') || value.startsWith('https://')) {
          return `${name}="${(xss as any).escapeAttrValue(value)}"`;
        }
        return '';
      }
      if (name === 'href') {
        const lowerValue = value.toLowerCase().trim();
        if (lowerValue.startsWith('javascript:') || lowerValue.startsWith('vbscript:') || lowerValue.startsWith('data:')) {
          return '';
        }
      }
      if (name.startsWith('on')) {
        return '';
      }
      return undefined;
    },
  });
}

export function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (c: string) => {
    switch (c) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return c;
    }
  });
}

export function sanitizeFontFamily(fontFamily: string | undefined | null): string {
  if (!fontFamily) return 'Arial, sans-serif';

  const allowedFonts = [
    'Arial, sans-serif',
    'Arial, Helvetica, sans-serif',
    'Helvetica, sans-serif',
    'Georgia, serif',
    "'Times New Roman', serif",
    'Times New Roman, Times, serif',
    "'Courier New', monospace",
    'Courier New, Courier, monospace',
    'Verdana, sans-serif',
    'Verdana, Geneva, sans-serif',
    "'Trebuchet MS', sans-serif",
    'Trebuchet MS, Helvetica, sans-serif',
    "'Inter', sans-serif",
    'Tahoma, Geneva, sans-serif',
    'Impact, Charcoal, sans-serif',
    'Lucida Console, Monaco, monospace',
  ];

  const normalized = fontFamily.trim();
  const match = allowedFonts.find(f => f.toLowerCase() === normalized.toLowerCase());
  return match || 'Arial, sans-serif';
}

export function maskEmail(email: string): string {
  const trimmed = String(email || '').trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) {
    return '***';
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  return `${local[0]}***@${domain}`;
}

export type PromotionalEmailJobPayload = {
  tenantId: string;
  contactId: string;
  recipientEmail: string;
  recipientName: string;
  senderName: string;
  promoSubject: string;
  htmlPromo: string;
  unsubscribeToken?: string;
  promotionId?: string | null;
  manual?: boolean;
};

/**
 * Enqueue a promotional email job using Trigger.dev for durable scheduling
 */
export async function enqueuePromotionalEmailJob(
  payload: PromotionalEmailJobPayload,
  delayMs: number
): Promise<{ success: boolean; runId?: string; error?: string }> {
  try {
    const { tasks } = await import('@trigger.dev/sdk/v3');
    const { logTriggerTask } = await import('../../lib/trigger');
    const taskId = 'schedule-promotional-email';

    const handle = await tasks.trigger(taskId, {
      ...payload,
      delayMs,
    });

    console.log(`✅ [PromotionalEmailJob] Scheduled via Trigger.dev (ID: ${handle.id}) with ${delayMs}ms delay for ${maskEmail(payload.recipientEmail)}`);

    await logTriggerTask({
      taskId,
      runId: handle.id,
      payload: { ...payload, delayMs },
      status: 'triggered',
      tenantId: payload.tenantId,
      relatedType: 'email',
      relatedId: payload.contactId,
    });

    return {
      success: true,
      runId: handle.id,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    console.error('❌ [PromotionalEmailJob] Failed to schedule via Trigger.dev:', errorMessage);

    console.log('⚠️ [PromotionalEmailJob] Falling back to direct execution');
    void sendPromotionalEmailJob(payload).catch((fallbackErr) => {
      console.error('❌ [PromotionalEmailJob] Fallback execution failed:', fallbackErr);
    });

    return {
      success: false,
      error: errorMessage,
    };
  }
}

export async function sendPromotionalEmailJob(payload: PromotionalEmailJobPayload): Promise<void> {
  const { enhancedEmailService } = await import('../../emailService');

  const message = await prepareBirthdayOffer(payload.tenantId, payload.contactId, payload.recipientEmail, payload.htmlPromo);
  if (!message) return;
  const wrappedHtmlPromo = message.html;
  const sender = await getCustomerEmailSender(payload.tenantId);

  const promoResult = await enhancedEmailService.sendCustomEmail(
    payload.recipientEmail,
    payload.promoSubject,
    wrappedHtmlPromo,
    {
      text: message.text,
      headers: message.headers,
      tenantId: payload.tenantId,
      from: sender.from,
      replyTo: sender.replyTo,
      metadata: {
        type: 'birthday-promotion',
        contactId: payload.contactId,
        tenantId: payload.tenantId,
        manual: !!payload.manual,
        tags: ['birthday', ...(payload.manual ? ['manual'] : []), 'promotion', `tenant-${payload.tenantId}`],
        unsubscribeToken: payload.unsubscribeToken || 'none',
      },
    }
  );

  if (!promoResult.success) {
    console.error(`❌ [PromotionalEmailJob] Failed to send promotional email:`, {
      recipient: payload.recipientEmail,
      contactId: payload.contactId,
      tenantId: payload.tenantId,
      error: promoResult.error,
      providerId: promoResult.providerId,
    });

    try {
      await db.insert(emailActivity).values({
        tenantId: payload.tenantId,
        contactId: payload.contactId,
        activityType: 'failed',
        activityData: JSON.stringify({
          type: 'birthday-promotion',
          manual: !!payload.manual,
          split: true,
          subject: payload.promoSubject,
          recipient: payload.recipientEmail,
          from: sender.from,
          error: promoResult.error,
          providerId: promoResult.providerId,
        }),
        occurredAt: new Date(),
      });
    } catch (logError) {
      console.error(`⚠️ [PromotionalEmailJob] Failed to log failed email activity:`, logError);
    }

    try {
      const emailSendId = crypto.randomUUID ? crypto.randomUUID() : require("crypto").randomUUID();
      await db.insert(emailSends).values({
        id: emailSendId,
        tenantId: payload.tenantId,
        recipientEmail: payload.recipientEmail,
        recipientName: payload.recipientName,
        senderEmail: promoResult.senderEmail ?? sender.fromEmail,
        senderName: sender.fromName,
        subject: payload.promoSubject,
        emailType: 'promotional',
        provider: promoResult.providerId || 'resend',
        providerMessageId: promoResult.messageId || null,
        status: 'failed',
        contactId: payload.contactId,
        promotionId: payload.promotionId || null,
        sentAt: null,
      });
    } catch (logError) {
      console.error(`⚠️ [PromotionalEmailJob] Failed to log failed send to email_sends table:`, logError);
    }

    return;
  }

  const providerMessageId = promoResult.messageId || null;

  console.log(`✅ [PromotionalEmailJob] Successfully sent promotional email:`, {
    recipient: payload.recipientEmail,
    contactId: payload.contactId,
    messageId: providerMessageId,
    providerId: promoResult.providerId,
  });

  try {
    await db.insert(emailActivity).values({
      tenantId: payload.tenantId,
      contactId: payload.contactId,
      activityType: 'sent',
      activityData: JSON.stringify({
        type: 'birthday-promotion',
        manual: !!payload.manual,
        split: true,
        subject: payload.promoSubject,
        recipient: payload.recipientEmail,
        from: sender.from,
        messageId: providerMessageId,
        providerId: promoResult.providerId,
      }),
      occurredAt: new Date(),
    });
  } catch (logError) {
    console.error(`⚠️ [PromotionalEmailJob] Failed to log promotional email activity:`, logError);
  }

  try {
    const emailSendId = crypto.randomUUID ? crypto.randomUUID() : require("crypto").randomUUID();
    await db.insert(emailSends).values({
      id: emailSendId,
      tenantId: payload.tenantId,
      recipientEmail: payload.recipientEmail,
      recipientName: payload.recipientName,
      senderEmail: promoResult.senderEmail ?? sender.fromEmail,
      senderName: sender.fromName,
      subject: payload.promoSubject,
      emailType: 'promotional',
      provider: promoResult.providerId || 'resend',
      providerMessageId: providerMessageId,
      status: 'sent',
      contactId: payload.contactId,
      promotionId: payload.promotionId || null,
      sentAt: new Date(),
    });

    await db.insert(emailContent).values({
      emailSendId: emailSendId,
      htmlContent: wrappedHtmlPromo,
      textContent: wrappedHtmlPromo.replace(/<[^>]*>/g, ''),
      metadata: JSON.stringify({
        split: true,
        manual: !!payload.manual,
        birthdayCard: false,
        promotional: true,
        messageId: providerMessageId,
        providerId: promoResult.providerId,
      }),
    });
  } catch (logError) {
    console.error(`⚠️ [PromotionalEmailJob] Failed to log to email_sends/email_content table:`, logError);
  }
}

export { processPlaceholders } from '@shared/cardEmail';
export { renderBirthdayTemplate } from '../../utils/birthdayCardEmail';

// ── Validation helpers for master email design ──────────────────────────

export const ALLOWED_HEADER_MODES = ['logo', 'banner'] as const;
export const ALLOWED_LOGO_SIZES = ['small', 'medium', 'large', 'xlarge'] as const;
export const ALLOWED_LOGO_ALIGNMENTS = ['left', 'center', 'right'] as const;
export const ALLOWED_FONT_FAMILIES = [
  'Arial, sans-serif',
  'Arial, Helvetica, sans-serif',
  'Helvetica, sans-serif',
  'Georgia, serif',
  "'Times New Roman', serif",
  'Times New Roman, Times, serif',
  "'Courier New', monospace",
  'Courier New, Courier, monospace',
  'Verdana, sans-serif',
  'Verdana, Geneva, sans-serif',
  "'Trebuchet MS', sans-serif",
  'Trebuchet MS, Helvetica, sans-serif',
  "'Inter', sans-serif",
  'Tahoma, Geneva, sans-serif',
  'Impact, Charcoal, sans-serif',
  'Lucida Console, Monaco, monospace',
] as const;

export function validateDesignColor(color: unknown): string | null {
  if (typeof color !== 'string') return null;
  const normalized = color.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(normalized)) return normalized;
  return null;
}

export function validateDesignUrl(url: unknown): string | null {
  if (url === null || url === '') return null;
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return trimmed;
  } catch { /* invalid URL */ }
  return null;
}

export function sanitizeDesignText(text: unknown, maxLength: number = 500): string | null {
  if (text === null || text === undefined) return null;
  if (typeof text !== 'string') return null;
  return sanitizeString(text.slice(0, maxLength)) || null;
}

export function validateSocialLinks(raw: unknown): Record<string, string> | null {
  let obj: Record<string, unknown>;
  if (raw === null) return null;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch { return null; }
  } else if (typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  } else {
    return null;
  }
  const allowed = ['facebook', 'twitter', 'instagram', 'linkedin'];
  const result: Record<string, string> = {};
  for (const key of allowed) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) {
      const validated = validateDesignUrl(val);
      if (validated) {
        result[key] = validated;
      }
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}
