import { createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
import { Router, type RequestHandler, type Response } from "express";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { and, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { iconSizes, loyaltyHead, loyaltyIcon, loyaltyManifest } from "../utils/loyaltyApp";
import { checkoutDigits, checkoutPattern, loyaltyTermsVersion, programSettings, requestMinutes, themes, visibleStamps, type Checkout, type LoyaltyCustomer, type Program } from "@shared/loyalty";
import { isBirthdayDate } from "@shared/birthdayDate";
import { signupPassword } from "@shared/registration";
import { companies, tenants, shops, loyaltyPrograms as programs, loyaltyMembers as members,
  loyaltyChallenges as challenges, loyaltyEvents, loyaltyStampRequests as requests, loyaltyPushSubscriptions as devices, emailContacts } from "@shared/schema";
import { accountAppName } from "@shared/taskyEmail";
import { sendAccountEmail } from "../../src/trigger/accountEmail";
import { getAuthSecret } from "../auth";
import { db } from "../db";
import { storage } from "../storage";
import { authenticateToken, requestPermissions, requirePermission, requireTenant, type AuthRequest } from "../middleware/auth-middleware";
import type { ShopFilteredRequest } from "../middleware/shop-filter";
import { createRateLimiter } from "../middleware/security";
import { deviceInput, subscriptionInput, validSubscription, publicPushKey, notifyStampRequest } from "../services/loyaltyPush";
import { deliverStampReceipt } from "../services/loyaltyReceipts";
import { cookiesShouldBeSecure } from "../utils/cookieSecurity";

export const loyaltyRoutes = Router();
export const publicLoyaltyRoutes = Router();

function endpoint(run: (req: AuthRequest, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res) => {
    res.set("Cache-Control", "private, no-store");
    if (req.method !== "GET" && !req.is("application/json")) return res.sendStatus(415);
    run(req, res).catch(() => res.status(500).json({ message: "Unable to update the loyalty card. Try again." }));
  };
}

const programFields = {
  id: programs.id, version: programs.version, reward: programs.reward,
  goal: programs.goal, theme: programs.theme, active: programs.active,
};
const business = sql<string>`coalesce(${companies.name}, ${tenants.name})`;
const invalid = (res: Response) => res.status(400).json({ message: "Check your entries and try again." });
const stale = (res: Response) => res.status(409).json({ message: "The program changed. Reload this page." });
const clearOffline = { offlineCode: null, offlineExpires: null };
const clearCode = { checkoutCode: null, checkoutExpires: null, ...clearOffline };

loyaltyRoutes.use(authenticateToken, requireTenant);
loyaltyRoutes.get("/", requirePermission(["loyalty.manage", "loyalty.checkout"]), endpoint(async (req, res) => {
  const [row] = await db.select({ business, program: programFields })
    .from(tenants).leftJoin(companies, eq(companies.tenantId, tenants.id))
    .leftJoin(programs, eq(programs.tenantId, tenants.id)).where(eq(tenants.id, req.user!.tenantId));
  const [totals] = row.program ? await db.select({
    members: sql<number>`count(*)::int`, redeemed: sql<number>`coalesce(sum(${members.redeemed}),0)::int`,
  }).from(members).where(eq(members.programId, row.program.id)) : [{ members: 0, redeemed: 0 }];
  res.json({ ...row, ...totals });
}));

const settings = programSettings.extend({ version: z.number().int().nonnegative() });
loyaltyRoutes.put("/", requirePermission("loyalty.manage"), endpoint(async (req, res) => {
  const input = settings.safeParse(req.body);
  if (!input.success) return invalid(res);
  const { version, ...values } = input.data;
  const tenantId = req.user!.tenantId;
  const program = await db.transaction(async tx => {
    if (!version) {
      const [created] = await tx.insert(programs).values({ ...values, tenantId })
        .onConflictDoNothing().returning(programFields);
      return created;
    }
    const [saved] = await tx.update(programs).set({ ...values, version: version + 1 })
      .where(and(eq(programs.tenantId, tenantId), eq(programs.version, version))).returning(programFields);
    if (saved) {
      // Bank newly completed cards if the goal drops. Existing free items never disappear.
      await tx.update(members).set({
        rewards: sql`${members.rewards} + ${members.stamps} / ${saved.goal}`,
        stamps: sql`${members.stamps} % ${saved.goal}`,
      }).where(and(eq(members.programId, saved.id), sql`${members.stamps} >= ${saved.goal}`));
      if (!saved.active) {
        await tx.update(members).set(clearCode).where(eq(members.programId, saved.id));
        await tx.update(requests).set({ status: "cancelled", resolvedAt: sql`now()` }).where(and(
          eq(requests.status, "pending"),
          inArray(requests.memberId, tx.select({ id: members.id }).from(members).where(eq(members.programId, saved.id))),
        ));
      }
    }
    return saved;
  });
  return program ? res.json(program) : stale(res);
}));

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Called with the member locked. A guest is visible to staff immediately,
// but only a verified enrollment can activate our own pending contact.
const pendingLoyalty = "loyalty_pending";
async function syncLoyaltyContact(tx: Transaction, tenantId: string, email: string, language: string | null, verified: boolean) {
  const [existing] = await tx.select({
    id: emailContacts.id, status: emailContacts.status, method: emailContacts.consentMethod, consent: emailContacts.consentGiven,
  }).from(emailContacts)
    .where(and(eq(emailContacts.tenantId, tenantId), sql`lower(trim(${emailContacts.email})) = ${email}`))
    .limit(1).for("update");
  const consent = {
    consentGiven: verified, consentDate: verified ? new Date() : null,
    consentMethod: verified ? "loyalty_email_v" + loyaltyTermsVersion : pendingLoyalty,
  };
  const enrollment = {
    ...consent, status: verified ? "active" : "pending", prefNewsletters: verified, prefMarketing: verified,
    prefSurveysForms: verified, prefCustomerEngagement: verified,
  };
  if (existing) {
    if (!verified || existing.consent) return;
    // Never overwrite an existing subscription, suppression or opt-out.
    if (existing.status === "pending" && existing.method === pendingLoyalty) {
      await tx.update(emailContacts).set({ ...enrollment, updatedAt: new Date() }).where(eq(emailContacts.id, existing.id));
    } else if (existing.status === "active") {
      await tx.update(emailContacts).set(consent).where(eq(emailContacts.id, existing.id));
    }
    return;
  }
  const [shop] = await tx.select({ id: shops.id }).from(shops)
    .where(and(eq(shops.tenantId, tenantId), eq(shops.isDefault, true))).limit(1);
  await tx.insert(emailContacts).values({
    tenantId, shopId: shop?.id, email, preferredLanguage: language || "en", ...enrollment,
  }).onConflictDoNothing({ target: [emailContacts.tenantId, emailContacts.email] });
}

// Call only while holding the program and card locks.
async function applyCheckout(tx: Transaction, program: Program, card: Checkout, staffId: string, action: "stamp" | "redeem") {
  const redeem = action === "redeem";
  const count = card.stamps + (redeem ? 0 : 1);
  const [updated] = await tx.update(members).set({
    ...clearCode, stamps: count % program.goal,
    rewards: card.rewards + Math.floor(count / program.goal) - (redeem ? 1 : 0),
    redeemed: sql`${members.redeemed} + ${redeem ? 1 : 0}`,
  }).where(eq(members.id, card.id)).returning({ stamps: members.stamps, rewards: members.rewards });
  const [event] = await tx.insert(loyaltyEvents).values({
    memberId: card.id, staffId, action, reward: program.reward, goal: program.goal,
    stampsAfter: updated.stamps, rewardsAfter: updated.rewards,
    ...(!redeem && { receiptDue: sql`now()`, receiptStatus: "pending" }),
  }).returning({ id: loyaltyEvents.id });
  return { balance: updated, receiptId: redeem ? null : event.id };
}

function dispatchReceipt(id?: string | null) {
  if (id) void deliverStampReceipt(id).catch(() => console.warn("Stamp receipt queued for retry"));
}

const lookup = z.object({ code: z.string().regex(checkoutPattern), version: z.number().int().positive() });
const checkout = z.union([
  lookup.extend({ action: z.literal("lookup") }),
  lookup.extend({ action: z.enum(["stamp", "redeem"]), id: z.string().uuid() }),
]);
loyaltyRoutes.post("/checkout", requirePermission("loyalty.checkout"),
  createRateLimiter({ name: "loyalty-checkout", perUser: true, max: 20, windowMs: 60000, skipSuccessfulRequests: true }),
  endpoint(async (req, res) => {
    const parsed = checkout.safeParse(req.body);
    if (!parsed.success) return invalid(res);
    const input = parsed.data;
    const result = await db.transaction(async tx => {
      // Hold the goal steady through checkout. A second cashier must see the consumed code.
      const [program] = await tx.select().from(programs).where(and(
        eq(programs.tenantId, req.user!.tenantId), eq(programs.active, true),
        eq(programs.version, input.version),
      )).for("share");
      if (!program) return "stale";
      // Regular checkout codes never start with zero. A saved pass can only
      // earn one stamp, even if the customer has rewards ready to redeem.
      const stampOnly = input.code.startsWith("0");
      if (stampOnly && input.action === "redeem") return null;
      const [card] = await tx.select({ id: members.id, stamps: members.stamps, rewards: members.rewards })
        .from(members).where(and(eq(members.programId, program.id), stampOnly
          ? and(eq(members.offlineCode, input.code), gt(members.offlineExpires, sql`now()`), gt(members.sessionExpires, sql`now()`))
          : and(eq(members.checkoutCode, input.code), gt(members.checkoutExpires, sql`now()`)))).for("update");
      if (!card) return null;
      if (input.action === "lookup") return stampOnly ? { ...card, stampOnly } : card;
      if (card.id !== input.id || (input.action === "redeem" && !card.rewards)) return null;
      return applyCheckout(tx, program, card, req.user!.id, input.action);
    });
    if (result === "stale") return stale(res);
    if (!result) return res.status(409).json({ message: "Check the code or ask for a new one." });
    if (!("balance" in result)) return res.json(result);
    dispatchReceipt(result.receiptId);
    res.json(result.balance);
  }));

const cutoff = sql`now() - ${requestMinutes} * interval '1 minute'`;
const pending = and(eq(requests.status, "pending"), gt(requests.requestedAt, cutoff));
const recent = and(inArray(requests.status, ["approved", "declined"]), gt(requests.resolvedAt, sql`now() - interval '1 day'`));
const closed = (res: Response) => res.status(409).json({ message: "This request is no longer pending." });

const emailSchema = z.string().trim().max(254).email().toLowerCase();
const customerSearch = z.object({ query: z.string().trim().max(254).toLowerCase() });
const customerLimit = 20;

// Keep email searches out of URLs. Only contact viewers can browse the directory.
loyaltyRoutes.post("/customers/search", requirePermission("loyalty.checkout"),
  endpoint(async (req: ShopFilteredRequest, res) => {
    const input = customerSearch.safeParse(req.body);
    if (!input.success) return invalid(res);
    const { query } = input.data;
    const typed = emailSchema.safeParse(query);
    const canBrowse = (await requestPermissions(req))["contacts.view"];
    if (!canBrowse && !typed.success) return res.json({ customers: [], more: false });
    const tenantId = req.user!.tenantId;
    const [program] = await db.select({ id: programs.id }).from(programs)
      .where(and(eq(programs.tenantId, tenantId), eq(programs.active, true)));
    if (!program) return stale(res);

    // Scope both sides before joining so a contact or a card can exist on its own.
    const address = sql<string>`lower(trim(${emailContacts.email}))`;
    const contacts = db.select({
      email: address.as("contact_email"),
      name: sql<string | null>`max(nullif(trim(concat_ws(' ', ${emailContacts.firstName}, ${emailContacts.lastName})), ''))`.as("customer_name"),
    }).from(emailContacts).where(and(eq(emailContacts.tenantId, tenantId),
      req.shopId ? eq(emailContacts.shopId, req.shopId) : undefined, canBrowse ? undefined : sql`false`))
      .groupBy(address).as("contacts");
    const cards = db.select({
      email: members.email, stamps: members.stamps, rewards: members.rewards, redeemed: members.redeemed,
    }).from(members).where(eq(members.programId, program.id)).as("cards");
    const email = sql<string>`coalesce(${cards.email}, ${contacts.email})`;
    const rows = await db.select({ email, name: contacts.name,
      card: { stamps: cards.stamps, rewards: cards.rewards, redeemed: cards.redeemed },
    }).from(cards).fullJoin(contacts, eq(cards.email, contacts.email))
      .where(!canBrowse ? eq(cards.email, query) : query
        ? sql`strpos(${email}, ${query}) > 0 or strpos(lower(${contacts.name}), ${query}) > 0` : undefined)
      .orderBy(desc(sql`${email} = ${query}`), contacts.name, email).limit(customerLimit + 1);
    const customers: LoyaltyCustomer[] = rows.filter(row => emailSchema.safeParse(row.email).success);
    if (typed.success && customers[0]?.email !== typed.data) {
      customers.unshift({ email: typed.data, name: null, card: null });
    }
    res.json({ customers: customers.slice(0, customerLimit), more: rows.length > customerLimit || customers.length > customerLimit });
  }));

const customerStamp = z.object({
  email: emailSchema, version: z.number().int().positive(),
  card: z.object({ stamps: z.number().int().nonnegative(), rewards: z.number().int().nonnegative(),
    redeemed: z.number().int().nonnegative() }).nullable(),
}).strict();
loyaltyRoutes.post("/customers/stamp", requirePermission("loyalty.checkout"),
  endpoint(async (req, res) => {
    const input = customerStamp.safeParse(req.body);
    if (!input.success) return invalid(res);
    const { email, version, card: expected } = input.data;
    const { tenantId, id: staffId } = req.user!;
    const result = await db.transaction(async tx => {
      const [program] = await tx.select(programFields).from(programs).where(and(
        eq(programs.tenantId, tenantId), eq(programs.active, true), eq(programs.version, version),
      )).for("share");
      if (!program) return "stale";
      // Confirm only the displayed balance. Replays and concurrent cashiers cannot
      // stamp the same selection twice, even if a reward was earned and redeemed.
      const fields = { id: members.id, stamps: members.stamps, rewards: members.rewards, redeemed: members.redeemed };
      const [card] = expected
        ? await tx.select(fields).from(members).where(and(eq(members.programId, program.id), eq(members.email, email))).for("update")
        : await tx.insert(members).values({ programId: program.id, email }).onConflictDoNothing().returning(fields);
      if (!card || (expected && (card.stamps !== expected.stamps || card.rewards !== expected.rewards ||
        card.redeemed !== expected.redeemed))) return "changed";
      const [waiting] = await tx.select({ id: requests.id }).from(requests).where(and(eq(requests.memberId, card.id), pending));
      if (waiting) return "pending";
      return applyCheckout(tx, program, card, staffId, "stamp");
    });
    if (result === "stale") return stale(res);
    if (result === "changed") return res.status(409).json({ message: "The card changed. Select the customer again." });
    if (result === "pending") return res.status(409).json({ reason: "pending", message: "Review the customer's pending stamp request." });
    dispatchReceipt(result.receiptId);
    res.json(result.balance);
  }));

const ownsDevice = (req: AuthRequest, value: string) => and(
  eq(devices.userId, req.user!.id), eq(devices.tenantId, req.user!.tenantId),
  eq(devices.sessionId, req.authSessionId!), eq(devices.endpoint, value),
);

loyaltyRoutes.post("/push/status", requirePermission("loyalty.checkout"), endpoint(async (req, res) => {
  const input = deviceInput.partial().safeParse(req.body);
  if (!input.success) return invalid(res);
  const [existing] = input.data.endpoint ? await db.select({ id: devices.id }).from(devices)
    .where(ownsDevice(req, input.data.endpoint)) : [];
  res.json({ publicKey: publicPushKey(), enabled: !!existing });
}));

loyaltyRoutes.put("/push", requirePermission("loyalty.checkout"),
  createRateLimiter({ name: "loyalty-push", perUser: true, max: 12, windowMs: 60000 }),
  endpoint(async (req, res) => {
    if (!publicPushKey()) return res.status(503).json({ message: "Push is unavailable." });
    const input = subscriptionInput.safeParse(req.body);
    if (!input.success || !validSubscription(input.data)) return invalid(res);
    const values = { tenantId: req.user!.tenantId, userId: req.user!.id, sessionId: req.authSessionId!,
      endpoint: input.data.endpoint, ...input.data.keys };
    await db.insert(devices).values(values).onConflictDoUpdate({
      target: devices.endpoint, set: { ...values, id: randomUUID() },
    });
    res.json({ enabled: true });
  }));

loyaltyRoutes.delete("/push", requirePermission("loyalty.checkout"), endpoint(async (req, res) => {
  const input = deviceInput.safeParse(req.body);
  if (!input.success) return invalid(res);
  await db.delete(devices).where(ownsDevice(req, input.data.endpoint));
  res.json({ enabled: false });
}));

// The shared header only needs opaque IDs. A cancellation and a new request
// between polls can leave the total unchanged.
loyaltyRoutes.get("/requests/pending", requirePermission("loyalty.checkout"), endpoint(async (req, res) => {
  const [active] = await db.select({ id: programs.id }).from(programs)
    .where(and(eq(programs.tenantId, req.user!.tenantId), eq(programs.active, true)));
  if (!active) return res.json({ active: false, ids: [] });
  const rows = await db.select({ id: requests.id }).from(requests)
    .innerJoin(members, eq(members.id, requests.memberId))
    .where(and(eq(members.programId, active.id), pending)).orderBy(requests.requestedAt);
  res.json({ active: true, ids: rows.map(row => row.id) });
}));

loyaltyRoutes.get("/requests", requirePermission("loyalty.checkout"), endpoint(async (req, res) => {
  const tenantId = req.user!.tenantId;
  const [program] = await db.select(programFields).from(programs).where(eq(programs.tenantId, tenantId));
  if (!program?.active) return res.json({ program: program ?? null, pending: [], recent: [] });
  const canView = (await requestPermissions(req))["contacts.view"];
  const visits = () => db.select({
    id: requests.id, status: requests.status, requestedAt: requests.requestedAt, resolvedAt: requests.resolvedAt,
    email: members.email, stamps: members.stamps, rewards: members.rewards,
    guest: sql<boolean>`${requests.visitHash} is not null`,
    firstName: canView ? emailContacts.firstName : sql`null`,
    lastName: canView ? emailContacts.lastName : sql`null`,
    birthday: canView ? sql`coalesce(nullif(${emailContacts.birthday}, ''), nullif(${emailContacts.dateOfBirth}, ''), ${members.birthday})` : sql`null`,
  }).from(requests).innerJoin(members, eq(members.id, requests.memberId))
    .leftJoin(emailContacts, and(eq(emailContacts.tenantId, tenantId), eq(emailContacts.email, members.email)));
  const scope = eq(members.programId, program.id);
  const waiting = await visits().where(and(scope, pending)).orderBy(requests.requestedAt);
  const reviewed = await visits().where(and(scope, recent)).orderBy(desc(requests.resolvedAt)).limit(8);
  res.json({ program, pending: waiting, recent: reviewed });
}));

const review = z.object({ action: z.enum(["approve", "decline"]), version: z.number().int().positive() });
loyaltyRoutes.post("/requests/:id/review", requirePermission("loyalty.checkout"), endpoint(async (req, res) => {
  const input = review.safeParse(req.body);
  if (!input.success || !z.string().uuid().safeParse(req.params.id).success) return invalid(res);
  const { action, version } = input.data;
  const { tenantId, id: staffId } = req.user!;
  const result = await db.transaction(async tx => {
    const [program] = await tx.select(programFields).from(programs).where(and(
      eq(programs.tenantId, tenantId), eq(programs.active, true), eq(programs.version, version),
    )).for("share");
    if (!program) return "stale";
    const [card] = await tx.select({ id: members.id, stamps: members.stamps, rewards: members.rewards })
      .from(members).innerJoin(requests, eq(members.id, requests.memberId))
      .where(and(eq(members.programId, program.id), eq(requests.id, req.params.id), pending)).for("update", { of: members });
    if (!card) return null;
    const [resolved] = await tx.update(requests).set({
      status: action === "approve" ? "approved" : "declined", staffId, resolvedAt: sql`now()`,
    }).where(and(eq(requests.id, req.params.id), pending)).returning({ id: requests.id });
    if (!resolved) return null;
    const stamp = action === "approve" ? await applyCheckout(tx, program, card, staffId, "stamp") : null;
    return { resolved, receiptId: stamp?.receiptId };
  });
  if (result === "stale") return stale(res);
  if (!result) return closed(res);
  dispatchReceipt(result.receiptId);
  return res.json(result.resolved);
}));

loyaltyRoutes.post("/requests/:id/birthday", requirePermission("loyalty.checkout"), requirePermission("contacts.view"),
  requirePermission("contacts.edit"), endpoint(async (req, res) => {
    const birthday = req.body?.birthday;
    if (!z.string().uuid().safeParse(req.params.id).success || !isBirthdayDate(birthday)
      || birthday > new Date().toISOString().slice(0, 10)) return invalid(res);
    const tenantId = req.user!.tenantId;
    const saved = await db.transaction(async tx => {
      const [card] = await tx.select({ id: members.id, email: members.email, birthday: members.birthday })
        .from(members).innerJoin(programs, eq(programs.id, members.programId))
        .innerJoin(requests, eq(members.id, requests.memberId))
        .where(and(eq(programs.tenantId, tenantId), eq(programs.active, true),
          eq(requests.id, req.params.id), or(pending, recent))).for("update", { of: members });
      if (!card || card.birthday) return false;
      const [contact] = await tx.select({ id: emailContacts.id, birthday: emailContacts.birthday, dob: emailContacts.dateOfBirth })
        .from(emailContacts).where(and(eq(emailContacts.tenantId, tenantId), eq(emailContacts.email, card.email))).for("update");
      if (contact?.birthday || contact?.dob) return false;
      if (contact) {
        await tx.update(emailContacts).set({ birthday, dateOfBirth: birthday, updatedAt: new Date() })
          .where(eq(emailContacts.id, contact.id));
      } else {
        await tx.update(members).set({ birthday }).where(eq(members.id, card.id));
      }
      return true;
    });
    return saved ? res.json({ ok: true }) : res.status(409).json({ message: "Refresh the customer details." });
  }));

const login = z.union([
  z.object({ email: emailSchema, code: z.string().regex(/^\d{6}$/), newPassword: signupPassword.optional() }).strict(),
  z.object({ email: emailSchema, password: z.string().min(1).max(128) }).strict(),
]);
const digest = (...parts: string[]) => createHmac("sha256", getAuthSecret())
  .update(JSON.stringify(["loyalty", ...parts])).digest("hex");
const cookieName = "loyalty_session";
const cookieOptions = (id: string) => ({
  httpOnly: true, secure: cookiesShouldBeSecure(), sameSite: "lax" as const, path: "/api/public/loyalty/" + id,
});
const sessionDuration = 30 * 86400_000;
const sessionWhere = (req: AuthRequest, id: string) => and(
  eq(members.programId, id), eq(members.sessionHash, digest("session", req.cookies?.[cookieName] || "")),
  gt(members.sessionExpires, sql`now()`),
);

async function publicProgram(programId: string) {
  const id = z.string().uuid().safeParse(programId);
  if (!id.success) return null;
  const [row] = await db.select({ program: programFields, tenantId: tenants.id, business })
    .from(programs).innerJoin(tenants, eq(tenants.id, programs.tenantId))
    .leftJoin(companies, eq(companies.tenantId, tenants.id))
    .where(and(eq(programs.id, id.data), eq(programs.active, true),
      eq(tenants.isActive, true), isNull(tenants.deletionScheduledAt)));
  if (!row || await storage.isLightTenant(row.tenantId)) return null;
  return row;
}

function publicEndpoint(run: (req: AuthRequest, res: Response, program: Program, name: string, tenantId: string) => Promise<unknown>) {
  return endpoint(async (req, res) => {
    const row = await publicProgram(req.params.id);
    if (!row) return res.status(404).json({ message: "This loyalty card is unavailable." });
    return run(req, res, row.program, row.business, row.tenantId);
  });
}

export const loyaltyPage: RequestHandler = async (req, res, next) => {
  try {
    const row = await publicProgram(req.params.id);
    if (row) res.locals.loyaltyHead = loyaltyHead(row.program, row.business);
    next();
  } catch (error) { next(error); }
};

publicLoyaltyRoutes.get("/:id/manifest.webmanifest", publicEndpoint(async (_req, res, program, name) => {
  res.type("application/manifest+json").json(loyaltyManifest(program, name));
}));

publicLoyaltyRoutes.get("/icons/:theme/:size.png", endpoint(async (req, res) => {
  const theme = z.enum(themes).safeParse(req.params.theme);
  const size = iconSizes.find(value => String(value) === req.params.size);
  if (!theme.success || !size) return res.sendStatus(404);
  const png = await loyaltyIcon(theme.data, size);
  res.set("Cache-Control", "public, max-age=86400").type("png").send(png);
}));

publicLoyaltyRoutes.get("/:id", publicEndpoint(async (req, res, program, name) => {
  // Read the decision and balance in one snapshot so polling never stops on an old balance.
  const latest = db.select({
    id: requests.id, status: requests.status, requestedAt: requests.requestedAt,
    resolvedAt: requests.resolvedAt,
  }).from(requests).where(eq(requests.memberId, members.id))
    .orderBy(desc(requests.requestedAt)).limit(1).as("latest");
  // Approval and checkout use the same PostgreSQL transaction timestamp. Match
  // at full precision before serializing dates, including for older visits.
  const history = db.select({
    id: loyaltyEvents.id, addedAt: loyaltyEvents.createdAt, goal: loyaltyEvents.goal,
    requestedAt: requests.requestedAt,
  }).from(loyaltyEvents).leftJoin(requests, and(
    eq(requests.memberId, loyaltyEvents.memberId), eq(requests.status, "approved"),
    eq(requests.resolvedAt, loyaltyEvents.createdAt),
  )).where(and(eq(loyaltyEvents.memberId, members.id), eq(loyaltyEvents.action, "stamp")))
    .orderBy(desc(loyaltyEvents.createdAt), desc(loyaltyEvents.id)).limit(program.goal).as("history");
  const rows = req.cookies?.[cookieName] ? await db.select({
    email: members.email, stamps: members.stamps, rewards: members.rewards,
    code: members.checkoutCode, expires: members.checkoutExpires,
    offlineCode: members.offlineCode, offlineExpires: members.offlineExpires,
    request: { id: latest.id, status: latest.status, requestedAt: latest.requestedAt, resolvedAt: latest.resolvedAt },
    stamp: { addedAt: history.addedAt, requestedAt: history.requestedAt, goal: history.goal },
  }).from(members).leftJoinLateral(latest, sql`true`).leftJoinLateral(history, sql`true`)
    .where(sessionWhere(req, program.id)).orderBy(desc(history.addedAt), desc(history.id)) : [];
  const [card] = rows;
  // A completed card may have been earned with a smaller goal.
  const count = card ? visibleStamps(card, Math.min(program.goal, card.stamp?.goal ?? program.goal)) : 0;
  const request = card?.request;
  const expiresAt = request ? request.requestedAt.getTime() + requestMinutes * 60000 : 0;
  const showRequest = request && request.status !== "cancelled" &&
    (request.resolvedAt?.getTime() ?? expiresAt) + 60000 > Date.now();
  const seconds = card?.code?.length === checkoutDigits
    ? Math.max(0, Math.ceil(((card.expires?.getTime() ?? 0) - Date.now()) / 1000)) : 0;
  res.json({ business: name, program, member: card ? {
    email: card.email, stamps: card.stamps, rewards: card.rewards, code: seconds ? card.code : null, seconds,
    offlinePass: card.offlineCode?.length === checkoutDigits && card.offlineExpires && card.offlineExpires.getTime() > Date.now()
      ? { code: card.offlineCode, expiresAt: card.offlineExpires.getTime() } : null,
    stampDetails: rows.slice(0, count).reverse().flatMap(({ stamp }) =>
      stamp ? [{ addedAt: stamp.addedAt, requestedAt: stamp.requestedAt }] : []),
    request: showRequest ? {
      id: request.id, requestedAt: request.requestedAt,
      status: request.status === "pending" && Date.now() >= expiresAt ? "expired" : request.status,
    } : null,
  } : null });
}));

publicLoyaltyRoutes.post("/:id/email",
  createRateLimiter({ name: "loyalty-email", max: 15, windowMs: 600000 }),
  publicEndpoint(async (req, res, program) => {
    const input = z.object({
      email: emailSchema, termsVersion: z.literal(loyaltyTermsVersion),
      language: z.enum(["en", "es"]).default("en"),
    }).strict().safeParse(req.body);
    if (!input.success) return invalid(res);
    const { email, termsVersion, language } = input.data;
    const visitToken = randomBytes(32).toString("hex");
    const emailHash = digest("email", email);
    const code = String(randomInt(100000, 1000000));
    const values = {
      visitHash: digest("visit", program.id, email, visitToken),
      termsVersion, marketing: true, language, acceptedAt: new Date(),
      programId: program.id, emailHash, codeHash: digest(program.id, email, code),
      expires: new Date(Date.now() + 600000), attempts: 0,
    };
    await db.delete(challenges).where(lt(challenges.expires, sql`now()`));
    const [issued] = await db.insert(challenges).values(values).onConflictDoUpdate({
      target: [challenges.programId, challenges.emailHash], set: values,
      setWhere: lt(challenges.expires, sql`now() + interval '9 minutes'`),
    }).returning();
    if (!issued) return res.status(429).json({ message: "Wait one minute before requesting another code." });
    try {
      const spanish = language === "es";
      await sendAccountEmail(randomUUID(), {
        senderName: accountAppName(), to: email, subject: spanish ? "Código para tu tarjeta de fidelidad" : "Your loyalty card sign-in code",
        text: spanish
          ? `Ingresa ${code} para abrir tu tarjeta de fidelidad. Este código caduca en 10 minutos. No lo compartas con el personal. Si no lo pediste, ignora este correo.`
          : `Enter ${code} to open your loyalty card. This code expires in 10 minutes. Never share it with staff. If you didn't request a code, ignore this email.`,
        tags: [{ name: "type", value: "loyalty-sign-in" }],
      });
      res.json({ visitToken });
    } catch {
      await db.delete(challenges).where(eq(challenges.codeHash, values.codeHash));
      res.status(503).json({ message: "Could not send your code. Try again later." });
    }
  }));

publicLoyaltyRoutes.post("/:id/login",
  createRateLimiter({ name: "loyalty-login", max: 12, windowMs: 600000, skipSuccessfulRequests: true }),
  publicEndpoint(async (req, res, program, _name, tenantId) => {
    const parsed = login.safeParse(req.body);
    if (!parsed.success) return invalid(res);
    const input = parsed.data;
    const { email } = input;
    const token = randomBytes(32).toString("hex");
    const session = { sessionHash: digest("session", token), sessionExpires: new Date(Date.now() + sessionDuration), ...clearCode };
    const programId = program.id;
    if ("code" in input) {
      const verified = await db.transaction(async tx => {
        const where = and(eq(challenges.programId, programId), eq(challenges.emailHash, digest("email", email)),
          gt(challenges.expires, sql`now()`), lt(challenges.attempts, 5));
        const [challenge] = await tx.update(challenges).set({ attempts: sql`${challenges.attempts} + 1` })
          .where(where).returning();
        if (!challenge || challenge.codeHash !== digest(programId, email, input.code)) return false;
        await tx.delete(challenges).where(eq(challenges.codeHash, challenge.codeHash));
        const values = {
          ...session, language: challenge.language,
          ...(input.newPassword && { passwordHash: await hashPassword(input.newPassword) }),
        };
        const terms = { termsVersion: challenge.termsVersion, acceptedAt: challenge.acceptedAt };
        // Keep the original terms and confirmation on repeat sign-ins. Staff-created
        // cards have no terms yet, and guest cards have terms but no confirmation.
        const [card] = await tx.insert(members).values({ programId, email, ...values, ...terms })
          .onConflictDoUpdate({ target: [members.programId, members.email], set: values })
          .returning({ id: members.id, version: members.termsVersion, confirmed: members.marketingConfirmedAt });
        if (challenge.marketing && challenge.termsVersion === loyaltyTermsVersion &&
            !card.confirmed && (!card.version || card.version === loyaltyTermsVersion)) {
          await tx.update(members).set({ ...terms, marketingConfirmedAt: new Date() }).where(eq(members.id, card.id));
          await syncLoyaltyContact(tx, tenantId, email, challenge.language, true);
        }
        return true;
      });
      if (!verified) return res.status(400).json({ message: "Invalid or expired email code." });
    } else {
      const [card] = await db.select({ id: members.id, hash: members.passwordHash }).from(members)
        .where(and(eq(members.programId, programId), eq(members.email, email)));
      if (!card?.hash) await hashPassword(input.password);
      const valid = card?.hash && await verifyPassword({ password: input.password, hash: card.hash });
      const [updated] = valid ? await db.update(members).set(session)
        .where(and(eq(members.id, card.id), eq(members.passwordHash, card.hash!))).returning({ id: members.id }) : [];
      if (!updated) return res.status(400).json({ message: "Check your email and password or use an email code." });
    }
    res.cookie(cookieName, token, { ...cookieOptions(programId), maxAge: sessionDuration }).json({ ok: true });
  }));

// A guest can submit and follow only the visit tied to a successfully sent
// code. This token never opens a wallet, changes credentials or authorizes checkout.
const visitInput = z.object({
  email: emailSchema, visitToken: z.string().regex(/^[a-f0-9]{64}$/), action: z.enum(["request", "status"]),
}).strict();
publicLoyaltyRoutes.post("/:id/visit",
  createRateLimiter({ name: "loyalty-visit", max: 30, windowMs: 60000, skipSuccessfulRequests: true }),
  publicEndpoint(async (req, res, program, _name, tenantId) => {
    const parsed = visitInput.safeParse(req.body);
    if (!parsed.success) return invalid(res);
    const { email, visitToken, action } = parsed.data;
    const visitHash = digest("visit", program.id, email, visitToken);
    const status = async () => {
      const [row] = await db.select({ status: requests.status, requestedAt: requests.requestedAt })
        .from(requests).where(and(eq(requests.visitHash, visitHash),
          gt(requests.requestedAt, sql`now() - interval '30 minutes'`)));
      if (!row) return closed(res);
      const expired = row.status === "pending" && Date.now() - row.requestedAt.getTime() >= requestMinutes * 60000;
      return res.json({ status: expired ? "expired" : row.status });
    };
    if (action === "status") return status();
    const created = await db.transaction(async tx => {
      const [active] = await tx.select({ id: programs.id }).from(programs)
        .where(and(eq(programs.id, program.id), eq(programs.active, true))).for("share");
      if (!active) return null;
      const [challenge] = await tx.select().from(challenges).where(and(
        eq(challenges.programId, program.id), eq(challenges.emailHash, digest("email", email)),
        eq(challenges.visitHash, visitHash), eq(challenges.termsVersion, loyaltyTermsVersion),
        gt(challenges.expires, sql`now()`),
      )).for("update");
      if (!challenge) return null;
      const terms = { termsVersion: challenge.termsVersion, acceptedAt: challenge.acceptedAt };
      await tx.insert(members).values({ programId: program.id, email, language: challenge.language, ...terms })
        .onConflictDoNothing();
      const [card] = await tx.select({ id: members.id, checkoutExpires: members.checkoutExpires }).from(members)
        .where(and(eq(members.programId, program.id), eq(members.email, email))).for("update");
      // Never replace a signed-in customer's open checkout or another visit.
      if (card.checkoutExpires && card.checkoutExpires.getTime() > Date.now()) return null;
      const own = eq(requests.memberId, card.id);
      const [waiting] = await tx.select({ id: requests.id }).from(requests).where(and(own, pending));
      if (waiting) return null;
      await syncLoyaltyContact(tx, tenantId, email, challenge.language, false);
      await expireVisits(tx, card.id);
      await tx.update(members).set(clearOffline).where(eq(members.id, card.id));
      await tx.update(challenges).set({ visitHash: null }).where(eq(challenges.visitHash, visitHash));
      const [request] = await tx.insert(requests).values({ memberId: card.id, visitHash, ...terms })
        .returning({ id: requests.id });
      return request;
    });
    if (!created) return status();
    void notifyStampRequest(created.id).catch(() => console.warn("Stamp push dispatch failed"));
    return res.json({ status: "pending" });
  }));

function expireVisits(tx: Transaction, memberId: string) {
  return tx.update(requests).set({ status: "expired", resolvedAt: sql`${requests.requestedAt} + ${requestMinutes} * interval '1 minute'` })
    .where(and(eq(requests.memberId, memberId), eq(requests.status, "pending"), sql`${requests.requestedAt} <= ${cutoff}`));
}

// Reserve the leading zero for offline stamps. Let the program's unique index
// arbitrate concurrent assignments, using a savepoint to retry collisions.
async function issueCheckoutCode(tx: Transaction, memberId: string, offline: boolean, expiresAt: number) {
  const boundary = 10 ** (checkoutDigits - 1);
  for (let attempt = 0; ; attempt++) {
    const code = offline ? String(randomInt(boundary)).padStart(checkoutDigits, "0")
      : String(randomInt(boundary, 10 * boundary));
    try {
      await tx.transaction(async savepoint => {
        await savepoint.update(members).set(offline
          ? { offlineCode: code, offlineExpires: new Date(expiresAt) }
          : { checkoutCode: code, checkoutExpires: new Date(expiresAt) }
        ).where(eq(members.id, memberId));
      });
      return code;
    } catch (error) {
      const dbError = error instanceof Error ? error.cause ?? error : error;
      if (attempt >= 4 || (dbError as { code?: string })?.code !== "23505") throw error;
    }
  }
}

// A card can have either a scannable checkout code or a pending visit. Serialize
// changes with checkout and review so a code cannot also stamp a requested visit.
for (const action of ["requests", "cancel", "checkout"] as const) {
  publicLoyaltyRoutes.post("/:id/" + action, publicEndpoint(async (req, res, program) => {
    if (action === "cancel" && !z.string().uuid().safeParse(req.body?.requestId).success) return invalid(res);
    const result = await db.transaction(async tx => {
      const [active] = await tx.select({ id: programs.id }).from(programs)
        .where(and(eq(programs.id, program.id), eq(programs.active, true))).for("share");
      if (!active) return "stale";
      const [card] = await tx.select({
        id: members.id, offlineCode: members.offlineCode, offlineExpires: members.offlineExpires, sessionExpires: members.sessionExpires,
      }).from(members)
        .where(sessionWhere(req, program.id)).for("update");
      if (!card) return "unauthorized";
      const own = eq(requests.memberId, card.id);
      if (action === "cancel") {
        const [cancelled] = await tx.update(requests).set({ status: "cancelled", resolvedAt: sql`now()` })
          .where(and(own, eq(requests.id, req.body.requestId), pending)).returning({ id: requests.id });
        return cancelled ? "ok" : "closed";
      }
      const [waiting] = await tx.select({ id: requests.id }).from(requests).where(and(own, pending));
      if (waiting) return action === "requests" ? "ok" : "closed";
      if (action === "checkout" && req.body?.offline === true) {
        const now = Date.now();
        if (card.offlineCode?.length === checkoutDigits && card.offlineExpires && card.offlineExpires.getTime() > now) {
          return { code: card.offlineCode, expiresAt: card.offlineExpires.getTime() };
        }
        const expiresAt = Math.min(now + 86400_000, card.sessionExpires!.getTime());
        const code = await issueCheckoutCode(tx, card.id, true, expiresAt);
        return { code, expiresAt };
      }
      if (action === "checkout") {
        await issueCheckoutCode(tx, card.id, false, Date.now() + 300000);
      } else {
        await expireVisits(tx, card.id);
        await tx.update(members).set(clearCode).where(eq(members.id, card.id));
        const [created] = await tx.insert(requests).values({ memberId: card.id }).returning({ id: requests.id });
        return { requestId: created.id };
      }
      return "ok";
    });
    // Only a committed insert triggers an alert. Repeated taps and failed transactions stay silent.
    if (typeof result === "object") {
      if ("code" in result) return res.json(result);
      void notifyStampRequest(result.requestId).catch(() => console.warn("Stamp push dispatch failed"));
      return res.json({ ok: true });
    }
    if (result === "unauthorized") return res.status(401).json({ message: "Sign in again." });
    if (result === "stale") return stale(res);
    return result === "ok" ? res.json({ ok: true }) : closed(res);
  }));
}

publicLoyaltyRoutes.post("/:id/logout", endpoint(async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) return invalid(res);
  await db.update(members).set({ ...clearCode, sessionHash: null, sessionExpires: null })
    .where(sessionWhere(req, id.data));
  res.clearCookie(cookieName, cookieOptions(id.data)).json({ ok: true });
}));
