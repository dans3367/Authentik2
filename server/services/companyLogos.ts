import { eq, sql } from "drizzle-orm";
import { blogDesign, companies, masterEmailDesign, tenants } from "@shared/schema";
import { db } from "../db";

// The design settings name logos by background. darkLogoUrl is the white
// artwork for dark backgrounds. Existing forms use the email logo by default.
export async function companyBranding(tenantId: string, conn: Pick<typeof db, "select"> = db) {
  const [branding] = await conn.select({
    companyName: sql<string | null>`coalesce(nullif(${masterEmailDesign.companyName}, ''), ${companies.name})`,
    logoUrl: sql<string | null>`case when ${masterEmailDesign.id} is null then ${blogDesign.logoUrl} else ${masterEmailDesign.logoUrl} end`,
    darkLogoUrl: blogDesign.darkLogoUrl,
  }).from(tenants)
    .leftJoin(companies, eq(companies.tenantId, tenants.id))
    .leftJoin(masterEmailDesign, eq(masterEmailDesign.tenantId, tenants.id))
    .leftJoin(blogDesign, eq(blogDesign.tenantId, tenants.id))
    .where(eq(tenants.id, tenantId)).limit(1);
  return branding;
}

export async function saveCompanyLogos(tenantId: string, changes: {
  logoUrl?: string | null;
  darkLogoUrl?: string | null;
}) {
  return db.transaction(async tx => {
    const [company] = await tx.select({ name: companies.name }).from(companies)
      .where(eq(companies.tenantId, tenantId)).for("update");
    if (!company) return null;
    const email = await tx.query.masterEmailDesign.findFirst({ where: eq(masterEmailDesign.tenantId, tenantId) });
    const blog = await tx.query.blogDesign.findFirst({
      columns: { logoUrl: true }, where: eq(blogDesign.tenantId, tenantId),
    });
    const updatedAt = new Date();
    if (changes.logoUrl !== undefined) {
      await tx.insert(masterEmailDesign).values({ tenantId, companyName: company.name, logoUrl: changes.logoUrl })
        .onConflictDoUpdate({ target: masterEmailDesign.tenantId, set: { logoUrl: changes.logoUrl, updatedAt } });
    }

    // Preserve a separately customized blog logo and all other design fields.
    if (blog) {
      const linked = !email || !blog.logoUrl || blog.logoUrl === email.logoUrl;
      if (changes.darkLogoUrl !== undefined || (linked && changes.logoUrl !== undefined)) {
        await tx.update(blogDesign).set({
          logoUrl: linked ? changes.logoUrl : undefined,
          darkLogoUrl: changes.darkLogoUrl, updatedAt,
        }).where(eq(blogDesign.tenantId, tenantId));
      }
    } else if (changes.darkLogoUrl) {
      // A blog without its own settings inherits the email design. Preserve
      // that appearance when saving its first dark-mode logo.
      const { id, createdAt, ...defaults } = email ?? {};
      await tx.insert(blogDesign).values({
        ...defaults, tenantId, updatedAt,
        companyName: email?.companyName || company.name,
        logoUrl: changes.logoUrl !== undefined ? changes.logoUrl : email?.logoUrl,
        darkLogoUrl: changes.darkLogoUrl,
      });
    }
    return companyBranding(tenantId, tx);
  });
}
