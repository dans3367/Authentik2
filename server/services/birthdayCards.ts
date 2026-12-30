import { acceptsBirthdays } from '@shared/emailPreferences';
import { customerBackend } from '@shared/mail/backend';
import { birthdayTemplateFor } from '@shared/ageCards';
import { cardEmailText, renderCardOffer } from '@shared/cardEmail';
import { betterAuthUser, birthdaySettings, emailActivity, emailContacts, emailContent, emailSends, tenants, unsubscribeTokens } from '@shared/schema';
import crypto from 'crypto';
import { and, eq, gte, inArray, isNull, lt, ne, notExists, sql } from 'drizzle-orm';
import { db } from '../db';
import { enqueuePromotionalEmailJob, renderBirthdayTemplate, sanitizeEmailHtml } from '../routes/email/emailUtils';
import { storage } from '../storage';
import { birthdayRecipient, prepareBirthdayTheme } from '../utils/birthdayCardEmail';
import { dueBirthdays, validTimezone } from '../utils/birthdayDue';
import { birthdaySendSettings } from '../utils/birthdaySendSettings';
import { getCustomerEmailSender } from './senderSettings';
import { birthdayCardSubject } from '../utils/emailPlaceholders';
import { birthdayCardOffer } from '../utils/promotionTerms';
import { hasAccess } from './stripeCheckout';

type Contact = typeof emailContacts.$inferSelect;
type Settings = NonNullable<Awaited<ReturnType<typeof birthdaySendSettings>>>;

const HOUR = 60 * 60 * 1000;
const RETRY_AFTER = HOUR;
const MAX_ATTEMPTS = 3;
/** A card sent by hand this recently already covers the birthday */
const RECENT = 30 * 24 * HOUR;

/** One ID per customer and birthday, so the database refuses a second automatic card. */
export function birthdaySendId(contactId: string, year: number) {
  const hash = crypto.createHash('sha256').update(`birthday-card:${contactId}:${year}`).digest('hex');
  return hash.slice(0, 32).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** Prepare what every card of one business shares, then send cards one at a time. */
export async function birthdayCardMailer(tenantId: string, settings: Settings) {
  const sender = await getCustomerEmailSender(tenantId);
  const tenant = await db.query.tenants.findFirst({ where: eq(tenants.id, tenantId), columns: { slug: true } });
  const configuredOffer = birthdayCardOffer(settings.promotion, tenant?.slug || '');
  const themes = new Map<string, ReturnType<typeof prepareBirthdayTheme>>();
  const themeFor = (template: string) => {
    let theme = themes.get(template);
    if (!theme) themes.set(template, theme = prepareBirthdayTheme(tenantId, template, settings.customThemeData));
    return theme;
  };

  /** Returns false when this birthday's card is already sent, or being sent by another process. */
  return async function send(contact: Contact, year: number): Promise<boolean> {
    if (contact.status !== 'active' || !acceptsBirthdays(contact)) return false;
    const offer = contact.prefMarketing ? configuredOffer : undefined;
    const split = !!(settings.splitPromotionalEmail && offer);
    const id = birthdaySendId(contact.id, year);
    const recipient = birthdayRecipient(contact);
    const subject = birthdayCardSubject(recipient.firstName);

    // Claim the birthday before sending. The row also counts towards the monthly limit.
    let [claim] = await db.insert(emailSends).values({
      id, tenantId, recipientEmail: contact.email, recipientName: recipient.recipientName,
      senderEmail: sender.fromEmail, senderName: sender.fromName, subject, emailType: 'birthday_card',
      provider: customerBackend().name, status: 'pending', contactId: contact.id, shopId: contact.shopId,
      promotionId: split || !offer ? null : settings.promotion?.id || null,
    }).onConflictDoNothing().returning({ id: emailSends.id });
    if (!claim) {
      // Only retry an attempt that never reached the email provider.
      [claim] = await db.update(emailSends)
        .set({ status: 'pending', sendAttempts: sql`${emailSends.sendAttempts} + 1`, errorMessage: null, updatedAt: new Date() })
        .where(and(
          eq(emailSends.id, id), eq(emailSends.status, 'failed'), isNull(emailSends.providerMessageId),
          lt(emailSends.sendAttempts, MAX_ATTEMPTS), lt(emailSends.updatedAt, new Date(Date.now() - RETRY_AFTER)),
        )).returning({ id: emailSends.id });
    }
    if (!claim) return false;

    let html: string;
    let unsubscribeToken: string;
    let result;
    try {
      unsubscribeToken = crypto.randomBytes(24).toString('base64url');
      await db.insert(unsubscribeTokens).values({ tenantId, contactId: contact.id, token: unsubscribeToken });
      const unsubscribeUrl = `${process.env.APP_URL || 'http://localhost:5002'}/api/email/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}&type=birthdays`;
      const template = birthdayTemplateFor(settings, contact);
      html = renderBirthdayTemplate(template, {
        ...recipient,
        message: settings.customMessage || undefined,
        brandName: sender.fromName,
        email: contact.email,
        phone: sender.phone ?? undefined,
        address: sender.address ?? undefined,
        customThemeData: await themeFor(template),
        senderName: sender.fromName,
        offer: split ? undefined : offer,
        unsubscribeToken,
      });
      const { enhancedEmailService } = await import('../emailService');
      result = await enhancedEmailService.sendCustomEmail(contact.email, subject, html, {
        tenantId,
        text: cardEmailText(html),
        from: sender.from,
        replyTo: sender.replyTo,
        headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        metadata: {
          type: 'birthday-card', contactId: contact.id, tenantId, auto: true,
          tags: ['birthday', 'auto', `tenant-${tenantId}`], unsubscribeToken,
        },
      });
      if (!result.success) throw new Error(result.error || 'Birthday delivery failed');
    } catch (error) {
      await db.update(emailSends).set({
        status: 'failed', errorMessage: String(error instanceof Error ? error.message : error).slice(0, 1000), updatedAt: new Date(),
      }).where(eq(emailSends.id, id));
      throw error;
    }

    // The card is out. A problem from here on must not mark it as failed and send another.
    try {
      const now = new Date();
      await db.update(emailSends).set({
        status: 'sent', sentAt: now, updatedAt: now, providerMessageId: result.messageId,
        senderEmail: result.senderEmail ?? sender.fromEmail,
      }).where(eq(emailSends.id, id));
      await db.insert(emailContent).values({
        emailSendId: id, htmlContent: html, textContent: cardEmailText(html),
        metadata: JSON.stringify({ split, auto: true, birthdayCard: true, promotional: !split && !!offer }),
      });
      await db.insert(emailActivity).values({
        tenantId, contactId: contact.id, activityType: 'sent', occurredAt: now,
        activityData: JSON.stringify({ type: 'birthday-card', auto: true, ...(split && { split }), subject, recipient: contact.email, from: sender.from }),
      });
      await db.update(emailContacts)
        .set({ emailsSent: sql`${emailContacts.emailsSent} + 1`, lastActivity: now, updatedAt: now })
        .where(and(eq(emailContacts.id, contact.id), eq(emailContacts.tenantId, tenantId)));
    } catch (error) {
      console.error(`[Birthday cards] Sent ${id} but could not record it:`, error);
    }

    if (split && offer) {
      await enqueuePromotionalEmailJob({
        tenantId, contactId: contact.id, recipientEmail: contact.email, recipientName: recipient.recipientName,
        senderName: sender.fromName, promoSubject: sanitizeEmailHtml(offer.title || 'Special Birthday Offer!'),
        htmlPromo: renderCardOffer(offer, {
          ...recipient, brandName: sender.fromName, email: contact.email,
          phone: sender.phone ?? undefined, address: sender.address ?? undefined,
        }),
        unsubscribeToken, promotionId: settings.promotion?.id || null, manual: false,
      }, 20000);
    }
    return true;
  };
}

/** Send every birthday card that is due. Safe to run in several processes at once. */
export async function sendDueBirthdayCards(now = new Date()) {
  const businesses = await db.select({ tenantId: birthdaySettings.tenantId }).from(birthdaySettings)
    .where(eq(birthdaySettings.enabled, true));
  for (const tenantId of new Set(businesses.map((row) => row.tenantId))) {
    try {
      await sendTenantCards(tenantId, now);
    } catch (error) {
      console.error(`[Birthday cards] Could not send for tenant ${tenantId}:`, error);
    }
  }
}

async function sendTenantCards(tenantId: string, now: Date) {
  // The owner's time zone is the business's own.
  const owner = await db.query.betterAuthUser.findFirst({
    where: and(eq(betterAuthUser.tenantId, tenantId), eq(betterAuthUser.role, 'Owner')),
    columns: { timezone: true },
    orderBy: betterAuthUser.createdAt,
  });
  let send: Awaited<ReturnType<typeof birthdayCardMailer>> | undefined;

  for (const { year, dates } of dueBirthdays(now, validTimezone(owner?.timezone))) {
    const contacts = await db.select().from(emailContacts).where(and(
      eq(emailContacts.tenantId, tenantId),
      eq(emailContacts.status, 'active'),
      eq(emailContacts.birthdayEmailEnabled, true),
      isNull(emailContacts.birthdayUnsubscribedAt),
      sql`coalesce(${emailContacts.prefBirthdays}, ${emailContacts.prefCustomerEngagement})`,
      inArray(sql`substr(coalesce(nullif(${emailContacts.birthday}, ''), ${emailContacts.dateOfBirth}), 6)`, dates),
      notExists(db.select({ id: emailSends.id }).from(emailSends).where(and(
        eq(emailSends.tenantId, tenantId),
        eq(emailSends.contactId, emailContacts.id),
        eq(emailSends.emailType, 'birthday_card'),
        ne(emailSends.status, 'failed'),
        gte(emailSends.createdAt, new Date(now.getTime() - RECENT)),
      ))),
    ));
    for (const contact of contacts) {
      if (!send) {
        if (!hasAccess(await storage.getTenantSubscription(tenantId))) return;
        const settings = await birthdaySendSettings(tenantId);
        if (!settings?.enabled) return;
        send = await birthdayCardMailer(tenantId, settings);
      }
      // Cards that don't fit this month's limit wait for the next run.
      if (!(await storage.checkEmailLimits(tenantId)).canSend) return;
      try {
        await send(contact, year);
      } catch (error) {
        console.error(`[Birthday cards] Could not send to contact ${contact.id}:`, error);
      }
    }
  }
}
