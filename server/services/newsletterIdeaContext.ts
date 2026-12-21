import { and, count, countDistinct, desc, eq, gte, sql } from "drizzle-orm";
import { companies, shops, emailContacts, contactTags, contactTagAssignments } from "@shared/schema";
import { db } from "../db";
import { audienceSignals, type IdeaContext } from "../utils/newsletterIdeas";

async function readAudience(tenantId: string, shopId: string | null, includeTags: boolean) {
  const active = and(
    eq(emailContacts.tenantId, tenantId),
    shopId ? eq(emailContacts.shopId, shopId) : undefined,
    eq(emailContacts.status, "active"),
    eq(emailContacts.prefNewsletters, true),
    eq(emailContacts.prefMarketing, true),
  );
  const tagSize = countDistinct(emailContacts.id);
  const [[stats], tags] = await Promise.all([
    db.select({
      total: count(),
      recent: sql<number>`count(*) filter (where ${emailContacts.addedDate} >= now() - interval '30 days')`.mapWith(Number),
      engaged: sql<number>`count(*) filter (where ${emailContacts.emailsOpened} >= 3)`.mapWith(Number),
      unopened: sql<number>`count(*) filter (where ${emailContacts.emailsSent} >= 3 and ${emailContacts.emailsOpened} = 0)`.mapWith(Number),
    }).from(emailContacts).where(active),
    includeTags ? db.select({ name: contactTags.name }).from(emailContacts)
      .innerJoin(contactTagAssignments, eq(contactTagAssignments.contactId, emailContacts.id))
      .innerJoin(contactTags, eq(contactTags.id, contactTagAssignments.tagId))
      .where(and(active, eq(contactTagAssignments.tenantId, tenantId), eq(contactTags.tenantId, tenantId),
        shopId ? eq(contactTags.shopId, shopId) : undefined))
      .groupBy(contactTags.id).having(gte(tagSize, 3)).orderBy(desc(tagSize)).limit(20) : [],
  ]);
  return audienceSignals(stats, tags.map(tag => tag.name));
}

export async function newsletterIdeaContext(tenantId: string, shopId: string | null,
  permissions: Record<string, boolean>): Promise<IdeaContext> {
  const [company, shop, audience] = await Promise.all([
    db.query.companies.findFirst({
      where: eq(companies.tenantId, tenantId),
      columns: { businessType: true, businessDescription: true, geographicalLocation: true, language: true },
    }),
    shopId && permissions["shops.view"] ? db.query.shops.findFirst({
      where: and(eq(shops.tenantId, tenantId), eq(shops.id, shopId)),
      columns: { category: true, country: true },
    }) : undefined,
    permissions["contacts.view"] ? readAudience(tenantId, shopId, permissions["tags.view"]) : [],
  ]);
  return {
    businessType: company?.businessType,
    description: company?.businessDescription?.slice(0, 800),
    region: company?.geographicalLocation,
    language: company?.language,
    country: shop?.country,
    shopCategory: shop?.category,
    audience,
  };
}
