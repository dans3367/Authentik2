import { specificBusinessType } from "@shared/businessTypes";
import { and, eq, sql } from "drizzle-orm";
import { companies, shops } from "@shared/schema";
import { contentLanguageSchema } from "@shared/contentLanguages";
import { db } from "../db";

// Read the current setting for each request. A shop ID from the client is
// only a selector, never proof that the user can use that shop.
export async function editorContext(tenantId: string, shopId?: string | null) {
  const [company, available] = await Promise.all([
    db.query.companies.findFirst({
      where: eq(companies.tenantId, tenantId),
      columns: { businessType: true, businessDescription: true, geographicalLocation: true, language: true },
    }),
    db.query.shops.findMany({
      where: and(eq(shops.tenantId, tenantId), shopId ? eq(shops.id, shopId) : undefined,
        sql`${shops.suspendedByDowngrade} IS NOT TRUE`),
      columns: { category: true, country: true, language: true },
      // The picker is hidden for single-shop accounts. With multiple shops
      // and no selection, use the company defaults for All Shops.
      limit: shopId ? 1 : 2,
    }),
  ]);
  const shop = available.length === 1 ? available[0] : undefined;
  if (shopId && !shop) return null;
  const language = contentLanguageSchema.catch("en").parse(shop?.language ?? company?.language);
  if (company) company.businessType = specificBusinessType(company.businessType);
  return { company, shop, language };
}
