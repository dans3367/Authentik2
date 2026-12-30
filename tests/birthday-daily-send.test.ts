// node --import tsx --test tests/birthday-daily-send.test.ts
import assert from "node:assert/strict";
import test, { after, before, beforeEach, mock } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { eq, getTableColumns, getTableName } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";

// Never reach a real database, provider or image store from this test.
process.env.CUSTOMER_EMAIL_PROVIDER = "resend";
process.env.EMAIL_ALIAS_DOMAIN = "fly1.zendwise.com";
process.env.DATABASE_URL = "postgres://nobody@127.0.0.1:1/none";
const schema = await import("../shared/schema");
const { db } = await import("../server/db");
const { storage } = await import("../server/storage");
const { enhancedEmailService } = await import("../server/emailService");
const { R2_CONFIG } = await import("../server/config/r2");
const { birthdayCardMailer, birthdaySendId, sendDueBirthdayCards } = await import("../server/services/birthdayCards");
const { dueBirthdays, validTimezone } = await import("../server/utils/birthdayDue");
const { birthdayCardsEnabled } = await import("../server/workers/BirthdayCardWorker");

const { betterAuthUser, birthdaySettings, companies, emailSenders, masterEmailDesign, emailActivity, emailContacts, emailContent, emailSends, promotions, tenants, unsubscribeTokens } = schema;
const memory = new PGlite();
const local = drizzle(memory, { schema });
const zone = "America/Chicago";
const year = new Date().getUTCFullYear();
// 10:00 in Chicago today, so that rows created "now" count as recent.
const { fromZonedTime, formatInTimeZone } = await import("date-fns-tz");
const today = formatInTimeZone(new Date(), zone, "yyyy-MM-dd");
const now = fromZonedTime(`${today}T10:00:00`, zone);
const shift = (days: number) => new Date(Date.parse(today + "T00:00:00Z") + days * 864e5).toISOString().slice(0, 10);
const born = (age: number, days = 0) => `${Number(shift(days).slice(0, 4)) - age}${shift(days).slice(4)}`;

let sent: { to: string; html: string; subject: string; from?: string; replyTo?: string }[] = [];
let failure: string | undefined;
let limit = Infinity;
let access = true;

before(async () => {
  for (const table of [betterAuthUser, birthdaySettings, companies, emailSenders, masterEmailDesign, emailActivity, emailContacts, emailContent, emailSends, promotions, tenants, unsubscribeTokens]) {
    const columns = Object.values(getTableColumns(table)).map((column) => {
      const fallback = column.name === "id" ? " PRIMARY KEY DEFAULT gen_random_uuid()::text"
        : ["created_at", "updated_at"].includes(column.name) ? " DEFAULT now()"
        : column.name === "send_attempts" ? " DEFAULT 1" : "";
      return `"${column.name}" ${column.getSQLType()}${fallback}`;
    });
    await memory.exec(`CREATE TABLE "${getTableName(table)}" (${columns.join(", ")})`);
  }
  for (const method of ["select", "insert", "update", "delete", "transaction", "execute"] as const) {
    (db as any)[method] = (local as any)[method].bind(local);
  }
  (db as any).query = local.query;
  R2_CONFIG.isConfigured = false;
  mock.method(console, "error", () => {});
  mock.method(storage, "getTenantSubscription", async () => (access ? { status: "active" } : undefined) as any);
  mock.method(storage, "isLightTenant", async () => false);
  mock.method(storage, "checkEmailLimits", async () => ({ canSend: sent.length < limit }) as any);
  mock.method(enhancedEmailService, "sendCustomEmail", async (to: string, subject: string, html: string, options?: { from?: string; replyTo?: string }) => {
    if (failure) return { success: false, error: failure } as any;
    sent.push({ to, subject, html, from: options?.from, replyTo: options?.replyTo });
    return { success: true, messageId: "msg-" + sent.length } as any;
  });
});
after(() => memory.close());

beforeEach(async () => {
  sent = []; failure = undefined; limit = Infinity; access = true;
  for (const table of [betterAuthUser, birthdaySettings, companies, emailSenders, masterEmailDesign, emailActivity, emailContacts, emailContent, emailSends, tenants, unsubscribeTokens]) await local.delete(table);
  await local.insert(tenants).values({ id: "acme", name: "Acme", slug: "acme" });
  await local.insert(betterAuthUser).values({ id: "owner", tenantId: "acme", role: "Owner", timezone: zone, email: "o@example.test", name: "O" } as any);
  await local.insert(companies).values({ id: "company", tenantId: "acme", ownerId: "owner", name: "Acme", accountType: "business", replyToEmail: "team@example.org" });
  await local.insert(emailSenders).values({ tenantId: "acme", mode: "alias", alias: "acme@fly1.zendwise.com" });
  await local.insert(birthdaySettings).values({ tenantId: "acme", enabled: true, emailTemplate: "flowers", customMessage: "Our usual message", ageCardGroups: [] });
});

const add = (id: string, values: Partial<typeof emailContacts.$inferInsert> = {}) => local.insert(emailContacts).values({
  id, tenantId: "acme", email: id + "@example.test", firstName: id, status: "active",
  birthday: born(30), birthdayEmailEnabled: true, prefCustomerEngagement: true, prefMarketing: true, emailsSent: 0, ...values,
} as any);
const recipients = () => sent.map(({ to }) => to.split("@")[0]).sort();

test("cards are due in the daytime on the birthday and the day after", () => {
  const at = (iso: string, timezone = zone) => dueBirthdays(new Date(iso), timezone);
  assert.deepEqual(at("2026-06-15T15:00:00Z"), [{ year: 2026, dates: ["06-15"] }, { year: 2026, dates: ["06-14"] }]);
  assert.deepEqual(at("2026-06-15T13:59:00Z"), []);
  assert.deepEqual(at("2026-06-16T01:00:00Z"), []);
  assert.equal(at("2026-06-16T00:00:00Z", "Asia/Tokyo")[0].dates[0], "06-16");
  assert.deepEqual(at("2027-01-01T16:00:00Z"), [{ year: 2027, dates: ["01-01"] }, { year: 2026, dates: ["12-31"] }]);
  assert.deepEqual(at("2027-02-28T16:00:00Z")[0].dates, ["02-28", "02-29"]);
  assert.deepEqual(at("2028-02-28T16:00:00Z")[0].dates, ["02-28"]);
  assert.deepEqual(at("2028-02-29T16:00:00Z")[0].dates, ["02-29"]);
  // The day after a clock change is still the day after.
  assert.deepEqual(at("2026-03-09T14:30:00Z").map(({ dates }) => dates[0]), ["03-09", "03-08"]);
  assert.equal(validTimezone("Mars/Base"), zone);
  assert.equal(validTimezone("Europe/Madrid"), "Europe/Madrid");
});

test("each due customer gets one card, however often or concurrently the job runs", async () => {
  await add("today"); await add("yesterday", { birthday: born(30, -1) });
  await add("dob", { birthday: null, dateOfBirth: born(30) });
  await add("tomorrow", { birthday: born(30, 1) }); await add("late", { birthday: born(30, -2) });
  await Promise.all([sendDueBirthdayCards(now), sendDueBirthdayCards(now)]);
  await sendDueBirthdayCards(now);
  assert.deepEqual(recipients(), ["dob", "today", "yesterday"]);
  const rows = await local.select().from(emailSends);
  assert.equal(rows.length, 3);
  for (const row of rows) {
    assert.equal(row.status, "sent");
    assert.equal(row.emailType, "birthday_card");
    assert.equal(row.senderName, "Acme");
    assert.equal(row.senderEmail, "acme@fly1.zendwise.com");
    assert.match(row.providerMessageId!, /^msg-/);
  }
  assert.equal((await local.select().from(emailContent)).length, 3);
  assert.equal((await local.select().from(emailActivity)).length, 3);
  assert.equal(sent[0].from, '"Acme" <acme@fly1.zendwise.com>');
  assert.equal(sent[0].replyTo, "team@example.org");
  assert.match(sent[0].html, /Our usual message/);
  assert.match(sent[0].html + sent[0].subject, /Happy Birthday/);
});

test("a delayed birthday offer uses the current individual sender even with a stale job name", async () => {
  const { sendPromotionalEmailJob } = await import("../server/routes/email/emailUtils");
  await add("buyer");
  await local.update(companies).set({ accountType: "individual", replyToEmail: "bookings@example.org" });
  await local.update(betterAuthUser).set({ name: "Ava Agent" });
  await local.update(emailSenders).set({ alias: "ava@fly1.zendwise.com" });
  await sendPromotionalEmailJob({
    tenantId: "acme", contactId: "buyer", recipientName: "Buyer", recipientEmail: "buyer@example.test",
    senderName: "Old brand", promoSubject: "Birthday offer", htmlPromo: "<p>Offer</p>",
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].from, '"Ava Agent" <ava@fly1.zendwise.com>');
  assert.equal(sent[0].replyTo, "bookings@example.org");
  const [row] = await local.select().from(emailSends);
  assert.equal(row.senderName, "Ava Agent");
  assert.equal(row.senderEmail, "ava@fly1.zendwise.com");
});

test("birthday cards and their offers respect separate choices, including a delayed offer", async () => {
  await add("card", { prefBirthdays: true, prefCustomerEngagement: false, prefMarketing: false });
  await add("no-card", { prefBirthdays: false });
  await add("both");
  await local.insert(promotions).values({
    id: "offer", tenantId: "acme", title: "Special discount", content: "<p>Enjoy a discount</p>",
    type: "sale", isActive: true, usageCount: 0,
  });
  await local.update(birthdaySettings).set({ promotionId: "offer" });
  await sendDueBirthdayCards(now);
  assert.deepEqual(recipients(), ["both", "card"]);
  assert.match(sent.find(m => m.to.startsWith("both@"))!.html, /Special discount/);
  const plain = sent.find(m => m.to.startsWith("card@"))!.html;
  assert.doesNotMatch(plain, /Special discount/);
  assert.match(plain, /type=birthdays/);
  const { sendPromotionalEmailJob } = await import("../server/routes/email/emailUtils");
  await local.update(emailContacts).set({ prefMarketing: false }).where(eq(emailContacts.id, "both"));
  await sendPromotionalEmailJob({
    tenantId: "acme", contactId: "both", recipientName: "Buyer", recipientEmail: "both@example.test",
    senderName: "Acme", promoSubject: "Birthday offer", htmlPromo: "<p>Offer</p>",
  });
  assert.equal(sent.length, 2);
});

test("customers who opted out, or never had birthday emails turned on, get nothing", async () => {
  await add("off", { birthdayEmailEnabled: false }); await add("unset", { birthdayEmailEnabled: null });
  await add("optout", { prefCustomerEngagement: false }); await add("left", { birthdayUnsubscribedAt: new Date() });
  for (const status of ["unsubscribed", "bounced", "suppressed", "pending"]) await add(status, { status });
  await add("nodate", { birthday: null });
  await sendDueBirthdayCards(now);
  assert.deepEqual(recipients(), []);
});

test("nothing is sent while automatic sending is off, the plan lapsed or it is night", async () => {
  await add("today");
  await sendDueBirthdayCards(fromZonedTime(`${today}T03:00:00`, zone));
  access = false;
  await sendDueBirthdayCards(now);
  access = true;
  await local.update(birthdaySettings).set({ enabled: false });
  await sendDueBirthdayCards(now);
  assert.deepEqual(recipients(), []);
  assert.equal((await local.select().from(emailSends)).length, 0);
});

test("a card already sent by hand is not repeated, but last year's does not count", async () => {
  await add("manual"); await add("lastyear");
  const card = { tenantId: "acme", senderEmail: "a@example.test", subject: "Hi", emailType: "birthday_card", provider: "test", status: "sent" };
  await local.insert(emailSends).values([
    { ...card, contactId: "manual", recipientEmail: "m@example.test", createdAt: new Date(now.getTime() - 3 * 864e5) },
    { ...card, id: birthdaySendId("lastyear", year - 1), contactId: "lastyear", recipientEmail: "l@example.test", createdAt: new Date(now.getTime() - 365 * 864e5) },
  ]);
  await sendDueBirthdayCards(now);
  assert.deepEqual(recipients(), ["lastyear"]);
});

test("the card added with a new contact and the daily job share one claim", async () => {
  await add("fresh");
  const { birthdaySendSettings } = await import("../server/utils/birthdaySendSettings");
  const [contact] = await local.select().from(emailContacts);
  const send = await birthdayCardMailer("acme", (await birthdaySendSettings("acme"))!);
  assert.deepEqual((await Promise.all([send(contact, year), send(contact, year)])).sort(), [false, true]);
  await sendDueBirthdayCards(now);
  assert.equal(sent.length, 1);
});

test("the monthly limit holds cards back until there is room", async () => {
  await add("a"); await add("b");
  limit = 1;
  await sendDueBirthdayCards(now);
  assert.equal(sent.length, 1);
  limit = Infinity;
  await sendDueBirthdayCards(now);
  assert.deepEqual(recipients(), ["a", "b"]);
});

test("a failed send is retried after an hour, at most three times", async () => {
  await add("today");
  failure = "Provider unavailable";
  const row = async () => (await local.select().from(emailSends))[0];
  const hourLater = () => local.update(emailSends).set({ updatedAt: new Date(Date.now() - 2 * 36e5) });
  await sendDueBirthdayCards(now);
  assert.deepEqual([(await row()).status, (await row()).errorMessage, (await row()).sendAttempts], ["failed", failure, 1]);
  await sendDueBirthdayCards(now);
  assert.equal((await row()).sendAttempts, 1);
  for (let i = 0; i < 4; i++) { await hourLater(); await sendDueBirthdayCards(now); }
  assert.equal((await row()).sendAttempts, 3);
  await local.update(emailSends).set({ sendAttempts: 2 });
  await hourLater();
  failure = undefined;
  await sendDueBirthdayCards(now);
  assert.equal((await row()).status, "sent");
  assert.equal(sent.length, 1);
});

test("a send interrupted midway is never repeated", async () => {
  await add("today");
  await local.insert(emailSends).values({
    id: birthdaySendId("today", Number(today.slice(0, 4))), tenantId: "acme", contactId: "today", recipientEmail: "t@example.test",
    senderEmail: "a@example.test", subject: "Hi", emailType: "birthday_card", provider: "test", status: "pending",
  });
  await sendDueBirthdayCards(now);
  assert.equal(sent.length, 0);
});

test("age cards are chosen for each customer", async () => {
  await local.update(birthdaySettings).set({ ageCardGroups: ["age-toddlers", "age-teens"] });
  await add("tot", { birthday: born(3) }); await add("teen", { birthday: born(15) });
  await add("kid", { birthday: born(8) }); await add("adult");
  await sendDueBirthdayCards(now);
  const html = (name: string) => sent.find(({ to }) => to.startsWith(name + "@"))!.html;
  assert.match(html("tot"), /Hip hip hooray/);
  assert.match(html("teen"), /level up/);
  for (const name of ["kid", "adult"]) assert.match(html(name), /Our usual message/);
});

test("development servers only send when asked to", () => {
  assert.equal(birthdayCardsEnabled({ NODE_ENV: "development" }), false);
  assert.equal(birthdayCardsEnabled({ NODE_ENV: "development", BIRTHDAY_DAILY_SEND: "true" }), true);
  assert.equal(birthdayCardsEnabled({ NODE_ENV: "production" }), true);
  assert.equal(birthdayCardsEnabled({ NODE_ENV: "production", BIRTHDAY_DAILY_SEND: "false" }), false);
});
