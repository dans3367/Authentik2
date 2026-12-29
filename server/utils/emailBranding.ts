import { composeAddress } from "@shared/emailCompose";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { companies, tenants, betterAuthUser } from "@shared/schema";

const APP_FALLBACK_NAME = process.env.APP_NAME || "SaaS Platform";

const tenantNameCache = new Map<string, string>();

// Customer mail belongs to the account, even when a team member sends it.
export async function getAccountEmailIdentity(tenantId: string) {
  const [account] = await db.select({
    type: companies.accountType,
    name: companies.name,
    ownerName: betterAuthUser.name,
    ownerEmail: betterAuthUser.email,
    replyTo: companies.replyToEmail,
    phone: companies.phone,
    address: companies.address,
  }).from(companies).innerJoin(betterAuthUser, and(
    eq(betterAuthUser.id, companies.ownerId), eq(betterAuthUser.tenantId, companies.tenantId),
  )).where(eq(companies.tenantId, tenantId)).limit(1);
  if (!account) return null;
  const name = account.type === "individual" ? account.ownerName.trim() || account.name : account.name;
  return {
    fromName: name.replace(/[\x00-\x1f\x7f]+/g, " ").trim(),
    replyTo: composeAddress.parse(account.replyTo || account.ownerEmail),
    phone: account.phone,
    address: account.address,
  };
}

export async function getTenantDisplayName(tenantId?: string | null): Promise<string> {
  if (!tenantId) {
    return APP_FALLBACK_NAME;
  }

  const cached = tenantNameCache.get(tenantId);
  if (cached) {
    return cached;
  }

  let displayName: string | null | undefined;

  try {
    const companyRecord = await db.query.companies.findFirst({
      where: eq(companies.tenantId, tenantId),
      columns: {
        name: true,
      },
    });

    displayName = companyRecord?.name?.trim();

    if (!displayName) {
      const tenantRecord = await db.query.tenants.findFirst({
        where: eq(tenants.id, tenantId),
        columns: {
          name: true,
        },
      });

      displayName = tenantRecord?.name?.trim();
    }
  } catch (error) {
    console.warn("[emailBranding] Failed to resolve tenant display name", { tenantId, error });
  }

  const resolvedName = displayName && displayName.length > 0 ? displayName : APP_FALLBACK_NAME;
  tenantNameCache.set(tenantId, resolvedName);
  return resolvedName;
}

export async function getTenantBrandingForEmail(email: string): Promise<{ tenantId: string | null; displayName: string }> {
  try {
    const userRecord = await db.query.betterAuthUser.findFirst({
      where: eq(betterAuthUser.email, email),
      columns: {
        tenantId: true,
      },
    });

    const tenantId = userRecord?.tenantId || null;
    const displayName = await getTenantDisplayName(tenantId);

    return { tenantId, displayName };
  } catch (error) {
    console.warn("[emailBranding] Failed to resolve branding for email", { email, error });
    return { tenantId: null, displayName: APP_FALLBACK_NAME };
  }
}

export interface EmailBrandingContext {
  tenantId?: string | null;
  userEmail?: string | null;
  explicitName?: string | null;
}

export async function resolveEmailBranding(context: EmailBrandingContext): Promise<{ tenantId: string | null; displayName: string }>
{
  if (context.explicitName && context.explicitName.trim().length > 0) {
    return { tenantId: context.tenantId ?? null, displayName: context.explicitName.trim() };
  }

  if (context.tenantId) {
    const displayName = await getTenantDisplayName(context.tenantId);
    return { tenantId: context.tenantId, displayName };
  }

  if (context.userEmail) {
    return await getTenantBrandingForEmail(context.userEmail);
  }

  return { tenantId: null, displayName: APP_FALLBACK_NAME };
}
