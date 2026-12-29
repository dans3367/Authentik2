import { and, eq, sql } from "drizzle-orm";
import { companies, masterEmailDesign, shops, tenants, type CompleteOnboardingData } from "@shared/schema";
import { db } from "../db";
import { sanitizeString } from "../utils/sanitization";

export async function completeOnboarding(companyId: string, tenantId: string, data: CompleteOnboardingData, ownerName?: string) {
  const name = data.accountType === "individual" ? sanitizeString(ownerName) : data.companyName;
  if (!name) throw new Error("Missing account name");
  const logoUrl = data.accountType === "business" ? data.logoUrl : undefined;

  return db.transaction(async tx => {
    const [company] = await tx.update(companies).set({
      name,
      accountType: data.accountType,
      profession: data.accountType === "individual" ? data.profession : null,
      replyToEmail: data.replyToEmail,
      geographicalLocation: sanitizeString(data.geographicalLocation),
      language: sanitizeString(data.language),
      businessType: data.accountType === "business" ? data.businessType : null,
      businessDescription: data.accountType === "business" ? sanitizeString(data.businessDescription) : null,
      setupCompleted: true,
      updatedAt: new Date(),
    }).where(and(eq(companies.id, companyId), eq(companies.tenantId, tenantId),
      sql`${companies.setupCompleted} IS NOT TRUE`)).returning();
    if (!company) return;

    // Checkout creates these before the owner picks an account type and name.
    const identity = { name, updatedAt: new Date() };
    await tx.update(tenants).set({ ...identity, blogSubdomain: data.blogSubdomain }).where(eq(tenants.id, tenantId));
    await tx.update(shops).set(identity).where(and(eq(shops.tenantId, tenantId), eq(shops.isDefault, true)));
    await tx.insert(masterEmailDesign).values({ tenantId, companyName: name, logoUrl })
      .onConflictDoUpdate({ target: masterEmailDesign.tenantId, set: { companyName: name, logoUrl, updatedAt: new Date() } });
    return company;
  });
}
