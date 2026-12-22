import { fallbackNewsletterStyle, starterCounts, type StarterKind } from "@shared/starters";
import { and, eq, isNotNull, isNull, lt, lte, sql } from "drizzle-orm";
import { ZodError } from "zod";
import { contentLanguageSchema } from "@shared/contentLanguages";
import { betterAuthUser, blogDesign, companies, forms, initialSetupJobs as jobs, masterEmailDesign, newsletters, shops } from "@shared/schema";
import { db } from "../db";
import { createSetupNewsletter, createSetupForm, starterBriefs, isSetupLogo } from "../services/initialSetup";
import { syncNewsletterToConvex } from "../utils/convexNewsletterListSync";
import { pickCover } from "../utils/newsletterV2";
import { newsletterAiConfig } from "../utils/newsletterAiProvider";

const maxAttempts = 3;

function setupConfig() {
  return newsletterAiConfig(process.env.INITIAL_SETUP_MODEL?.trim() || "anthropic/claude-opus-5.6");
}

const exhausted = sql`${jobs.attempts} >= ${maxAttempts} AND ${jobs.runAfter} <= now()`;

// Existing queued newsletter briefs predate the kind field.
const ofKind = (kind: StarterKind) => sql`coalesce(${jobs.brief}->>'kind', 'newsletter') = ${kind}`;

export async function starterStatus(tenantId: string, kind: StarterKind, shopId?: string | null) {
  const pending = await db.select({
    planning: sql<boolean>`${jobs.brief} IS NULL`,
    failed: sql<boolean>`${exhausted}`,
  }).from(jobs).innerJoin(companies, eq(jobs.companyId, companies.id))
    .where(and(eq(companies.tenantId, tenantId), ofKind(kind), isNotNull(jobs.requestedBy),
      shopId ? eq(jobs.shopId, shopId) : undefined));
  if (!pending.length) return null;
  return {
    ready: pending.some(job => job.planning) ? 0 : starterCounts[kind] - pending.length,
    failed: pending.every(job => job.failed) || !setupConfig().ready,
  };
}

export async function requestStarters(tenantId: string, userId: string, kind: StarterKind,
  request: { style: string } | { retry: true }, shopId?: string | null) {
  if (!setupConfig().ready) return "unavailable";
  const briefs = "style" in request ? starterBriefs(kind, request.style) : null;
  return db.transaction(async tx => {
    // Serialize clicks across tabs. Only one batch can be active per company and library.
    const [company] = await tx.select({ id: companies.id }).from(companies)
      .where(and(eq(companies.tenantId, tenantId), eq(companies.isActive, true),
        eq(companies.setupCompleted, true))).limit(1).for("update");
    if (!company) return "onboarding";
    const batch = and(eq(jobs.companyId, company.id), ofKind(kind), isNotNull(jobs.requestedBy));
    const [existing] = await tx.select({ shopId: jobs.shopId }).from(jobs).where(batch).limit(1);
    if (existing) {
      if (shopId && existing.shopId !== shopId) return "busy";
      // Completed jobs are gone. A retry only requeues exhausted drafts.
      if (!briefs) await tx.update(jobs).set({ attempts: 0, runAfter: sql`now()` }).where(and(batch, exhausted));
      return "pending";
    }
    if (!briefs) return "finished";
    const [shop] = await tx.select({ id: shops.id }).from(shops)
      .where(and(eq(shops.tenantId, tenantId), eq(shops.isActive, true),
        sql`${shops.suspendedByDowngrade} IS NOT TRUE`,
        shopId ? eq(shops.id, shopId) : eq(shops.isDefault, true))).limit(1);
    if (!shop) return "shop";
    const [existingDraft] = kind === "form"
      ? await tx.select({ id: forms.id }).from(forms).where(and(
        eq(forms.tenantId, tenantId), shopId ? eq(forms.shopId, shopId) : undefined,
      )).limit(1)
      : await tx.select({ id: newsletters.id }).from(newsletters).where(and(
        eq(newsletters.tenantId, tenantId), shopId ? eq(newsletters.shopId, shopId) : undefined,
        isNull(newsletters.deletedAt), sql`coalesce(${newsletters.emailType}, 'newsletter') = 'newsletter'`,
      )).limit(1);
    if (existingDraft) return "exists";
    await tx.insert(jobs).values(briefs.map(brief => ({ companyId: company.id, shopId: shop.id, requestedBy: userId, brief })));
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

// All four jobs can finish their searches at once, even on different workers.
// Lock in a stable order and carry the choices forward on every remaining job
// so finishing a draft or retrying a sibling cannot lose the photo history.
async function reserveCover(job: typeof jobs.$inferSelect, keys: string[]) {
  return db.transaction(async tx => {
    const batch = and(eq(jobs.companyId, job.companyId), isNotNull(jobs.requestedBy), ofKind("newsletter"));
    const pending = await tx.select({ id: jobs.id, attempts: jobs.attempts, brief: jobs.brief })
      .from(jobs).where(batch).orderBy(jobs.id).for("update");
    const current = pending.find(row => row.id === job.id && row.attempts === job.attempts);
    if (!current) return;
    const { usedCovers = [] } = current.brief as { usedCovers?: string[] };
    const key = pickCover(keys, usedCovers);
    if (key) {
      await tx.update(jobs).set({
        brief: sql`jsonb_set(${jobs.brief}, '{usedCovers}', ${JSON.stringify([...usedCovers, key])}::jsonb)`,
      }).where(batch);
    }
    return key;
  });
}

export async function processSetupJob() {
  const ai = setupConfig();
  if (!ai.ready) return false;
  const job = await claimJob();
  if (!job) return false;
  const lease = and(eq(jobs.id, job.id), eq(jobs.attempts, job.attempts));
  const isForm = job.brief !== null && typeof job.brief === "object" && "kind" in job.brief && job.brief.kind === "form";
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
    const logo = (isForm ? job.attempts === 1 : job.attempts < maxAttempts)
      ? [company.emailLogo, company.blogLogo, company.shopLogo].find(url => isSetupLogo(url, tenantId)) : undefined;
    if (job.brief === null) {
      // Honor explicit requests queued before style selection was introduced.
      const briefs = starterBriefs("newsletter", fallbackNewsletterStyle);
      await db.transaction(async tx => {
        const [claimed] = await tx.delete(jobs).where(lease).returning();
        if (!claimed) return;
        await tx.insert(jobs).values(briefs.map(brief => ({ companyId: job.companyId, requestedBy: userId, shopId, brief })));
      });
    } else if (isForm) {
      const draft = await createSetupForm(job.brief, profile, ai, logo);
      await db.transaction(async tx => {
        const [claimed] = await tx.delete(jobs).where(lease).returning();
        if (claimed) await tx.insert(forms).values({ ...owner, ...draft });
      });
    } else {
      const draft = await createSetupNewsletter(job.brief, profile, ai, logo, keys => reserveCover(job, keys));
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
    const name = error instanceof Error ? error.name : "Unknown";
    console.error("[Initial setup] Draft generation failed", {
      jobId: job.id, attempt: job.attempts, kind: isForm ? "form" : "newsletter", error: name,
      issues: error instanceof ZodError ? error.issues.map(({ code, path }) => ({ code, path: path.join(".") })) : undefined,
    });
    // Retry unusable form output or a slow vision call with text alone.
    // Preserve backoff for rate limits, provider outages and database errors.
    const retryNow = isForm && (error instanceof ZodError || error instanceof SyntaxError || name === "TimeoutError");
    await db.update(jobs).set({
      runAfter: retryNow || job.attempts >= maxAttempts ? sql`now()` : sql`now() + interval '30 seconds' * ${job.attempts}`,
    }).where(lease);
  }
  return true;
}

let timer: NodeJS.Timeout | undefined;
let active = 0;

// Fill available slots immediately on an explicit request. Idle polling only
// needs a single claim until it finds work.
export function runInitialSetupWorker(slots: number = starterCounts.newsletter) {
  while (active < slots) {
    active++;
    void processSetupJob().catch(error => {
      console.error("[Initial setup] Worker failed", error.code ?? error.name);
      return false;
    }).then(processed => {
      active--;
      if (timer && processed) runInitialSetupWorker();
    });
  }
}

export function startInitialSetupWorker() {
  if (timer) return;
  const ai = setupConfig();
  if (!ai.ready) console.warn(`[Starter drafts] Generation requires ${ai.needs}.`);
  timer = setInterval(() => runInitialSetupWorker(1), 10000);
  timer.unref();
  runInitialSetupWorker();
}

export function stopInitialSetupWorker() {
  clearInterval(timer);
  timer = undefined;
}
