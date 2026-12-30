import { randomBytes } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { emailContacts, unsubscribeTokens } from '@shared/schema';
import { acceptsBirthdays, type emailCategories } from '@shared/emailPreferences';
import { addEmailUnsubscribe } from '@shared/emailFrame';
import { db } from '../db';
import { wrapNewsletterContent } from '../utils/newsletterEmailWrapper';

export async function preferenceToken(tenantId: string, contactId: string) {
  const existing = await db.query.unsubscribeTokens.findFirst({
    where: and(eq(unsubscribeTokens.tenantId, tenantId), eq(unsubscribeTokens.contactId, contactId), isNull(unsubscribeTokens.usedAt)),
    columns: { token: true },
  });
  const token = existing?.token ?? randomBytes(24).toString('base64url');
  if (!existing) await db.insert(unsubscribeTokens).values({ tenantId, contactId, token });
  return token;
}

export async function preferenceUrl(tenantId: string, contactId: string, type: typeof emailCategories[number]['type']) {
  const token = await preferenceToken(tenantId, contactId);
  return `${process.env.APP_URL || 'http://localhost:5002'}/api/email/unsubscribe?token=${encodeURIComponent(token)}&type=${type}`;
}

// A separate birthday offer requires both permissions, including after a queue delay.
export async function prepareBirthdayOffer(tenantId: string, contactId: string, email: string, content: string) {
  const contact = await db.query.emailContacts.findFirst({
    where: and(eq(emailContacts.tenantId, tenantId), eq(emailContacts.id, contactId)),
  });
  if (!contact || contact.status !== 'active' || contact.email.trim().toLowerCase() !== email.trim().toLowerCase()
    || !acceptsBirthdays(contact) || !contact.prefMarketing) return;

  const url = await preferenceUrl(tenantId, contactId, 'marketing');
  const html = addEmailUnsubscribe(await wrapNewsletterContent(tenantId, content), url);
  return {
    html,
    text: content.replace(/<[^>]*>/g, '') + '\n\nUnsubscribe: ' + url,
    headers: { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}
