import { mailBackend } from '@shared/mail/backend';
import crypto from 'crypto';
import { and, asc, eq, lte } from 'drizzle-orm';
import { cardEmailText } from '@shared/cardEmail';
import { customerEmailSender } from '@shared/customerEmailSender';
import { emailContacts, emailContent, emailSends, unsubscribeTokens, yearlyContactEmails } from '@shared/schema';
import { db } from '../db';
import { triggerScheduleContactEmail } from '../lib/trigger';
import { storage } from '../storage';
import { getCustomerEmailBusiness } from '../utils/emailBranding';
import { replaceEmailPlaceholders } from '../utils/emailPlaceholders';
import { wrapNewsletterContent } from '../utils/newsletterEmailWrapper';
import { nextYearlyDate } from '../utils/yearlyDate';
import { hasAccess } from './stripeCheckout';

type YearlyEmail = typeof yearlyContactEmails.$inferSelect;

const HOUR = 60 * 60 * 1000;
const RETRY_AFTER = 6 * HOUR;
/** How late an email may still go out, e.g. once the monthly limit resets */
const GRACE = 7 * 24 * HOUR;

/** Send every yearly email that is due. Safe to run in several processes at once. */
export async function sendDueYearlyContacts(now = new Date()) {
  const due = await db.select().from(yearlyContactEmails)
    .where(lte(yearlyContactEmails.nextSendAt, now))
    .orderBy(asc(yearlyContactEmails.nextSendAt))
    .limit(200);
  for (const row of due) {
    try {
      await sendYearlyContact(row, now);
    } catch (error) {
      console.error(`[Yearly contact] Could not send ${row.id}:`, error);
    }
  }
}

async function sendYearlyContact(row: YearlyEmail, now: Date) {
  const update = (values: Partial<YearlyEmail>) => db.update(yearlyContactEmails)
    .set({ ...values, updatedAt: new Date() })
    .where(and(eq(yearlyContactEmails.id, row.id), eq(yearlyContactEmails.nextSendAt, row.nextSendAt)))
    .returning({ id: yearlyContactEmails.id });

  // Retries move nextSendAt, so work out this year's date again to see how late we are.
  const occurrence = nextYearlyDate(row, new Date(now.getTime() - GRACE));
  if (occurrence > now) {
    await update({ nextSendAt: occurrence, lastError: row.lastError ?? 'Missed: more than a week late' });
    return;
  }
  const nextYear = nextYearlyDate(row, now);
  const retryAt = new Date(now.getTime() + RETRY_AFTER);

  const contact = await db.query.emailContacts.findFirst({
    where: and(eq(emailContacts.id, row.contactId), eq(emailContacts.tenantId, row.tenantId)),
  });
  if (!contact) return;
  if (['unsubscribed', 'bounced', 'suppressed'].includes(contact.status) || contact.prefCustomerEngagement === false) {
    await update({ nextSendAt: nextYear, lastError: 'Skipped: this customer does not receive these emails' });
    return;
  }

  if (!hasAccess(await storage.getTenantSubscription(row.tenantId))) {
    await update({ nextSendAt: retryAt, lastError: 'Waiting for an active subscription' });
    return;
  }
  const limits = await storage.checkEmailLimits(row.tenantId);
  if (!limits.canSend) {
    await update({ nextSendAt: retryAt, lastError: `Monthly limit of ${limits.monthlyLimit} emails reached` });
    return;
  }

  // Claim the row before sending, so that no other process can send a second copy.
  const [claimed] = await update({ nextSendAt: nextYear, lastSentAt: now, lastError: null });
  if (!claimed) return;

  const trackingId = crypto.randomUUID();
  try {
    const business = await getCustomerEmailBusiness(row.tenantId);
    const sender = customerEmailSender('greeting', business.name);
    const token = crypto.randomBytes(24).toString('base64url');
    await db.insert(unsubscribeTokens).values({ tenantId: row.tenantId, contactId: contact.id, token });
    const unsubscribeUrl = `${process.env.APP_URL || 'http://localhost:5002'}/api/email/unsubscribe?token=${token}&type=customer_engagement`;

    const subject = replaceEmailPlaceholders(row.subject, contact, business.name, false);
    const html = await wrapNewsletterContent(row.tenantId, `
      <div style="padding:64px 48px;min-height:200px;font-size:16px;line-height:1.625;color:#334155;">
        ${replaceEmailPlaceholders(row.html, contact, business.name)}
        <p style="margin:48px 0 0;font-size:12px;color:#94a3b8;"><a href="${unsubscribeUrl}" style="color:#94a3b8;">Unsubscribe</a></p>
      </div>`);
    const text = cardEmailText(html);

    // Recorded first: this row is what counts towards the monthly limit.
    await db.insert(emailSends).values({
      id: trackingId,
      tenantId: row.tenantId,
      recipientEmail: contact.email,
      recipientName: [contact.firstName, contact.lastName].filter(Boolean).join(' ') || null,
      senderEmail: sender.email,
      senderName: sender.name,
      subject,
      emailType: 'yearly_contact',
      provider: mailBackend().name,
      status: 'pending',
      contactId: contact.id,
      shopId: contact.shopId,
    });
    await db.insert(emailContent).values({ emailSendId: trackingId, htmlContent: html, textContent: text });

    const result = await triggerScheduleContactEmail({
      to: contact.email,
      subject,
      html,
      text,
      from: sender.from,
      scheduledForUTC: now.toISOString(),
      timezone: row.timezone,
      contactId: contact.id,
      tenantId: row.tenantId,
      scheduledBy: row.createdBy ?? undefined,
      emailTrackingId: trackingId,
    });
    if (!result.success) throw new Error(result.error || 'Email service unavailable');
  } catch (error) {
    console.error(`[Yearly contact] Sending ${row.id} failed:`, error);
    await db.update(emailSends).set({ status: 'failed', updatedAt: new Date() }).where(eq(emailSends.id, trackingId));
    await db.update(yearlyContactEmails)
      .set({ nextSendAt: retryAt, lastSentAt: row.lastSentAt, lastError: 'Email service unavailable, trying again', updatedAt: new Date() })
      .where(and(eq(yearlyContactEmails.id, row.id), eq(yearlyContactEmails.nextSendAt, nextYear)));
  }
}
