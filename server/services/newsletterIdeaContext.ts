import { and, count, countDistinct, desc, eq, gte, sql } from "drizzle-orm";
import { emailContacts, contactTags, contactTagAssignments } from "@shared/schema";
import { editorContext } from "./editorContext";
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
  permissions: Record<string, boolean>): Promise<IdeaContext | null> {
  const [context, audience] = await Promise.all([
    editorContext(tenantId, shopId),
    permissions["contacts.view"] ? readAudience(tenantId, shopId, permissions["tags.view"]) : [],
  ]);
  if (!context) return null;
  const { company, shop, language } = context;
  return {
    businessType: company?.businessType,
    description: company?.businessDescription?.slice(0, 800),
    region: company?.geographicalLocation,
    language,
    country: permissions["shops.view"] ? shop?.country : undefined,
    shopCategory: permissions["shops.view"] ? shop?.category : undefined,
    audience,
  };
}
