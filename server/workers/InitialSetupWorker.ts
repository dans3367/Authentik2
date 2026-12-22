import { and, eq, isNotNull, isNull, lt, lte, sql } from "drizzle-orm";
import { contentLanguageSchema } from "@shared/contentLanguages";
import { betterAuthUser, blogDesign, companies, initialSetupJobs as jobs, masterEmailDesign, newsletters, shops } from "@shared/schema";
import { db } from "../db";
import { createSetupNewsletter, createSetupPlan, isSetupLogo } from "../services/initialSetup";
import { syncNewsletterToConvex } from "../utils/convexNewsletterListSync";
import { newsletterAiConfig } from "../utils/newsletterAiProvider";

const maxAttempts = 3;

function setupConfig() {
  return newsletterAiConfig(process.env.INITIAL_SETUP_MODEL?.trim() || "anthropic/claude-opus-5.6");
}

const exhausted = sql`${jobs.attempts} >= ${maxAttempts} AND ${jobs.runAfter} <= now()`;

export async function starterStatus(tenantId: string, shopId?: string | null) {
  const pending = await db.select({
    planning: sql<boolean>`${jobs.brief} IS NULL`,
    failed: sql<boolean>`${exhausted}`,
  }).from(jobs).innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(and(eq(companies.tenantId, tenantId), isNotNull(jobs.requestedBy),
      shopId ? eq(jobs.shopId, shopId) : undefined));
  if (!pending.length) return null;
  return {
    ready: pending.some(job => job.planning) ? 0 : 4 - pending.length,
    failed: pending.every(job => job.failed) || !setupConfig().ready,
  };
}

export async function requestStarters(tenantId: string, userId: string, shopId?: string | null) {
  if (!setupConfig().ready) return "unavailable";
  return db.transaction(async tx => {
    // Serialize clicks across tabs. Only one batch can be active per company.
    const [company] = await tx.select({ id: companies.id }).from(companies)
      .where(and(eq(companies.tenantId, tenantId), eq(companies.isActive, true),
        eq(companies.setupCompleted, true))).limit(1).for("update");
    if (!company) return "onboarding";
    const batch = and(eq(jobs.companyId, company.id), isNotNull(jobs.requestedBy));
    const [existing] = await tx.select({ shopId: jobs.shopId }).from(jobs).where(batch).limit(1);
    if (existing) {
      if (shopId && existing.shopId !== shopId) return "busy";
      // Completed jobs are gone. A retry only requeues exhausted drafts.
      await tx.update(jobs).set({ attempts: 0, runAfter: sql`now()` }).where(and(batch, exhausted));
      return "pending";
    }
    const [shop] = await tx.select({ id: shops.id }).from(shops)
      .where(and(eq(shops.tenantId, tenantId), eq(shops.isActive, true),
        sql`${shops.suspendedByDowngrade} IS NOT TRUE`,
        shopId ? eq(shops.id, shopId) : eq(shops.isDefault, true))).limit(1);
    if (!shop) return "shop";
    const [newsletter] = await tx.select({ id: newsletters.id }).from(newsletters).where(and(
      eq(newsletters.tenantId, tenantId), shopId ? eq(newsletters.shopId, shopId) : undefined,
      isNull(newsletters.deletedAt), sql`coalesce(${newsletters.emailType}, 'newsletter') = 'newsletter'`,
    )).limit(1);
    if (newsletter) return "exists";
    await tx.insert(jobs).values({ companyId: company.id, shopId: shop.id, requestedBy: userId });
    return "queued";
  });
}

// Lease one job without holding a connection while waiting on the model.
// A crashed worker's lease expires. Only the latest attempt can commit.
async function claimJob() {
  return db.transaction(async tx => {
    const [due] = await tx.select({ id: jobs.id }).from(jobs)
      .where(and(isNotNull(jobs.requestedBy), lt(jobs.attempts, maxAttempts), lte(jobs.runAfter, sql`now()`)))
      .orderBy(jobs.runAfter).limit(1).for("update", { skipLocked: true });
    if (!due) return;
    const [job] = await tx.update(jobs).set({
      attempts: sql`${jobs.attempts} + 1`, runAfter: sql`now() + interval '5 minutes'`,
    }).where(eq(jobs.id, due.id)).returning();
    return job;
  });
}

export async function processSetupJob() {
  const ai = setupConfig();
  if (!ai.ready) return false;
  const job = await claimJob();
  if (!job) return false;
  const lease = and(eq(jobs.id, job.id), eq(jobs.attempts, job.attempts));
  try {
    const [company] = await db.select({
      tenantId: companies.tenantId, userId: betterAuthUser.id, name: companies.name,
      firstName: betterAuthUser.firstName, lastName: betterAuthUser.lastName,
      businessType: companies.businessType, description: companies.businessDescription,
      region: companies.geographicalLocation, language: companies.language, shopLanguage: shops.language,
      shopId: shops.id, shopLogo: shops.logoUrl, emailLogo: masterEmailDesign.logoUrl, blogLogo: blogDesign.logoUrl,
    }).from(companies)
      .innerJoin(betterAuthUser, and(eq(betterAuthUser.id, job.requestedBy!), eq(companies.tenantId, betterAuthUser.tenantId)))
      .innerJoin(shops, and(eq(shops.tenantId, companies.tenantId), eq(shops.id, job.shopId!),
        eq(shops.isActive, true), sql`${shops.suspendedByDowngrade} IS NOT TRUE`))
      .leftJoin(masterEmailDesign, eq(masterEmailDesign.tenantId, companies.tenantId))
      .leftJoin(blogDesign, eq(blogDesign.tenantId, companies.tenantId))
      .where(and(eq(companies.id, job.companyId), eq(companies.setupCompleted, true), eq(companies.isActive, true)));
    if (!company) throw new Error("Company unavailable");
    const { tenantId, userId, shopId, firstName, lastName, name, businessType, description, region } = company;
    const owner = { tenantId, userId, shopId };
    const profile = {
      name: name.slice(0, 160), businessType, description: description?.slice(0, 2000) ?? null,
      region: region?.slice(0, 100) ?? null, language: contentLanguageSchema.catch("en").parse(company.shopLanguage ?? company.language),
    };
    if (job.brief === null) {
      const logo = [company.emailLogo, company.blogLogo, company.shopLogo].find(url => isSetupLogo(url, tenantId));
      // A missing/unreadable image must not prevent text-only setup on retry.
      const briefs = await createSetupPlan(profile, job.attempts < maxAttempts ? logo : undefined, ai);
      await db.transaction(async tx => {
        const [claimed] = await tx.delete(jobs).where(lease).returning();
        if (!claimed) return;
        await tx.insert(jobs).values(briefs.map(brief => ({ companyId: job.companyId, requestedBy: userId, shopId, brief })));
      });
    } else {
      const draft = await createSetupNewsletter(job.brief, profile, ai);
      const saved = await db.transaction(async tx => {
        const [claimed] = await tx.delete(jobs).where(lease).returning();
        if (!claimed) return;
        const now = new Date();
        const [row] = await tx.insert(newsletters).values({
          ...owner, ...draft, createdAt: now, updatedAt: now,
        }).returning();
        return row;
      });
      if (saved) void syncNewsletterToConvex({ ...saved, user: { firstName, lastName } });
    }
  } catch (error) {
    console.error("[Initial setup] Draft generation failed", {
      jobId: job.id, attempt: job.attempts, error: error instanceof Error ? error.name : "Unknown",
    });
    await db.update(jobs).set({
      runAfter: job.attempts >= maxAttempts ? sql`now()` : sql`now() + interval '30 seconds' * ${job.attempts}`,
    }).where(lease);
  }
  return true;
}

let timer: NodeJS.Timeout | undefined;
let active = 0;

export function runInitialSetupWorker() {
  if (active >= 2) return;
  active++;
  void processSetupJob().catch(error => {
    console.error("[Initial setup] Worker failed", error.code ?? error.name);
    return false;
  }).then(processed => {
    active--;
    if (timer && processed) runInitialSetupWorker();
  });
}

export function startInitialSetupWorker() {
  if (timer) return;
  const ai = setupConfig();
  if (!ai.ready) console.warn(`[Starter newsletters] Generation requires ${ai.needs}.`);
  timer = setInterval(runInitialSetupWorker, 10000);
  timer.unref();
  runInitialSetupWorker();
}

export function stopInitialSetupWorker() {
  clearInterval(timer);
  timer = undefined;
}
