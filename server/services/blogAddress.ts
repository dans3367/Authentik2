import { and, eq, exists, isNull } from "drizzle-orm";
import { companies, tenants } from "@shared/schema";
import { db } from "../db";

// postgres-js may be wrapped in a DrizzleQueryError. Only translate a collision
// on this index, leaving unrelated transaction failures intact.
export function isBlogNameConflict(error: unknown) {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  return !!cause && typeof cause === "object" && "code" in cause && cause.code === "23505"
    && "constraint_name" in cause && cause.constraint_name === "tenants_blog_subdomain_unique";
}

// An address is a one-time choice. Ownership and onboarding must still be
// valid when the write occurs, even if the editor has been open for a while.
function completedAccount(tenantId: string, userId: string) {
  return exists(db.select({ id: companies.id }).from(companies).where(and(
    eq(companies.tenantId, tenantId), eq(companies.ownerId, userId), eq(companies.setupCompleted, true),
  )));
}

export async function getBlogAddress(tenantId: string, userId: string) {
  const [account] = await db.select({
    blogSubdomain: tenants.blogSubdomain,
    owner: completedAccount(tenantId, userId),
    name: tenants.name,
  }).from(tenants).where(eq(tenants.id, tenantId));
  return account;
}

export async function claimBlogAddress(tenantId: string, userId: string, name: string) {
  const [saved] = await db.update(tenants)
    .set({ blogSubdomain: name, updatedAt: new Date() })
    .where(and(eq(tenants.id, tenantId), isNull(tenants.blogSubdomain), completedAccount(tenantId, userId)))
    .returning({ blogSubdomain: tenants.blogSubdomain });
  return saved;
}
