import { and, eq, sql } from "drizzle-orm";
import { companies, masterEmailDesign, type CompleteOnboardingData } from "@shared/schema";
import { db } from "../db";
import { sanitizeString } from "../utils/sanitization";

export async function completeOnboarding(companyId: string, tenantId: string, data: CompleteOnboardingData) {
  return db.transaction(async tx => {
    const [company] = await tx.update(companies).set({
      geographicalLocation: sanitizeString(data.geographicalLocation),
      language: sanitizeString(data.language),
      businessType: data.businessType,
      businessDescription: sanitizeString(data.businessDescription),
      setupCompleted: true,
      updatedAt: new Date(),
    }).where(and(eq(companies.id, companyId), eq(companies.tenantId, tenantId),
      sql`${companies.setupCompleted} IS NOT TRUE`)).returning();
    if (!company) return;

    if (data.logoUrl) {
      await tx.insert(masterEmailDesign).values({ tenantId, companyName: company.name, logoUrl: data.logoUrl })
        .onConflictDoUpdate({ target: masterEmailDesign.tenantId, set: { logoUrl: data.logoUrl, updatedAt: new Date() } });
    }
    return company;
  });
}
