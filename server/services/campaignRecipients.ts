import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { emailContacts, newsletters, unsubscribeTokens, bouncedEmails } from '@shared/schema';
import { db } from '../db';
import { acceptsCampaign, isPromotionEmail } from '../utils/campaignPreferences';
import { readNewsletterPromotion } from '../utils/newsletterPromotion';

// A scheduled list is an upper bound. Check current consent and the address
// before releasing a preference link for this batch to the delivery worker.
export async function campaignRecipients(tenantId: string, newsletterId: string, recipients: { id: string; email: string }[]) {
  const campaign = await db.query.newsletters.findFirst({
    where: and(eq(newsletters.id, newsletterId), eq(newsletters.tenantId, tenantId), isNull(newsletters.deletedAt)),
    columns: { emailType: true, puckData: true },
  });
  if (!campaign) return [];
  const addresses = new Map(recipients.map(r => [r.id, r.email.trim().toLowerCase()]));
  const contacts = await db.select({
    id: emailContacts.id, email: emailContacts.email, prefMarketing: emailContacts.prefMarketing, prefNewsletters: emailContacts.prefNewsletters,
  }).from(emailContacts).where(and(eq(emailContacts.tenantId, tenantId), eq(emailContacts.status, 'active'),
      inArray(emailContacts.id, [...addresses.keys()]),
      sql`not exists (select 1 from ${bouncedEmails}
          where ${bouncedEmails.isActive} and lower(trim(${bouncedEmails.email})) = lower(trim(${emailContacts.email}))
          and (${bouncedEmails.bounceType} != 'complaint' or ${bouncedEmails.sourceTenantId} = ${tenantId}))`));
  const attached = !!readNewsletterPromotion(campaign.puckData ?? undefined);
  const eligible = contacts.filter(c => addresses.get(c.id) === c.email.trim().toLowerCase()
    && acceptsCampaign(campaign.emailType, c, attached));
  if (!eligible.length) return [];
  const existing = await db.select({ id: unsubscribeTokens.contactId, token: unsubscribeTokens.token })
    .from(unsubscribeTokens).where(and(eq(unsubscribeTokens.tenantId, tenantId), isNull(unsubscribeTokens.usedAt),
      inArray(unsubscribeTokens.contactId, eligible.map(c => c.id))));
  const tokens = new Map(existing.map(r => [r.id, r.token]));
  const missing = eligible.filter(c => !tokens.has(c.id)).map(c => ({
    tenantId, contactId: c.id, token: randomBytes(24).toString('base64url'),
  }));
  if (missing.length) {
    await db.insert(unsubscribeTokens).values(missing);
    for (const row of missing) tokens.set(row.contactId, row.token);
  }
  const type = isPromotionEmail(campaign.emailType) ? 'marketing' : 'newsletters';
  return eligible.map(({ id, email }) => ({ id, email, token: tokens.get(id)!, type }));
}
