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
// 10:00 in Chicago today, so that rows created "now" count as recent.
const { fromZonedTime, formatInTimeZone } = await import("date-fns-tz");
const today = formatInTimeZone(new Date(), zone, "yyyy-MM-dd");
const year = Number(today.slice(0, 4));
const now = fromZonedTime(`${today}T10:00:00`, zone);
const shift = (days: number) => new Date(Date.parse(today + "T00:00:00Z") + days * 864e5).toISOString().slice(0, 10);
const born = (age: number, days = 0) => `${Number(shift(days).slice(0, 4)) - age}${shift(days).slice(4)}`;

let sent: { to: string; html: string; subject: string; from?: string; replyTo?: string }[] = [];
let failure: string | undefined;
let limit = Infinity;
let access = true;

before(async () => {
  for (const table of [schema.contactCustomFields, schema.contactCustomFieldValues, betterAuthUser, birthdaySettings, companies, emailSenders, masterEmailDesign, emailActivity, emailContacts, emailContent, emailSends, promotions, tenants, unsubscribeTokens]) {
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
  await local.delete(schema.contactCustomFieldValues);
  await local.delete(schema.contactCustomFields);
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

test("test emails can replace or remove the saved offer without changing settings", async () => {
  const { birthdaySendSettings, birthdayTestOffer } = await import("../server/utils/birthdaySendSettings");
  const offer = { tenantId: "acme", title: "Test gift", content: "Gift", isActive: true, userId: "owner" };
  await local.insert(promotions).values([
    { ...offer, id: "saved" }, { ...offer, id: "draft" },
    { ...offer, id: "inactive", isActive: false }, { ...offer, id: "foreign", tenantId: "other" },
  ]);
  await local.update(birthdaySettings).set({ promotionId: "saved" });
  const saved = (await birthdaySendSettings("acme"))?.promotion;
  const select = (id?: string | null) => birthdayTestOffer("acme", id, saved);
  assert.equal((await select())?.id, "saved");
  assert.equal((await select("draft"))?.id, "draft");
  for (const id of [null, "inactive", "foreign"]) assert.equal(await select(id), null);
  assert.equal((await birthdaySendSettings("acme"))?.promotionId, "saved");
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

test("one batch uses the right colors across age groups for each contact and falls back without a match", async t => {
  const previous = process.env.APP_URL;
  process.env.APP_URL = "https://example.test";
  t.after(() => { if (previous === undefined) delete process.env.APP_URL; else process.env.APP_URL = previous; });
  const theme = { imageUrl: "/images/birthday/toddler-dino.gif", backgroundGradient: "#d4f0ce", message: "A special wish" };
  const kids = { imageUrl: "/images/birthday/kids-unicorn.gif", backgroundGradient: "#ead4ff", message: "A magic wish" };
  const teens = { imageUrl: "/images/birthday/teen-orbit.gif", backgroundGradient: "#c6ccff", message: "A stellar wish" };
  const saved = JSON.stringify({ themes: { "age-toddlers": theme, "age-kids": kids, "age-teens": teens } });
  await local.update(birthdaySettings).set({ ageCardGroups: ["age-toddlers", "age-kids", "age-teens"], customThemeData: saved });
  await local.insert(schema.contactCustomFields).values([
    { id: "field", tenantId: "acme", name: "gender", label: "Gender" },
    { id: "elsewhere", tenantId: "other", name: "gender", label: "Gender" },
  ]);
  for (const id of ["first", "second", "unknown", "absent", "foreign"]) await add(id, { birthday: born(3) });
  await add("boy", { birthday: born(5) });
  await add("girl", { birthday: born(12) });
  await add("missing", { birthday: born(8) });
  await add("teenboy", { birthday: born(13) });
  await add("teengirl", { birthday: born(17) });
  await add("teenmissing", { birthday: born(15) });
  await local.insert(schema.contactCustomFieldValues).values([
    { tenantId: "acme", fieldId: "field", contactId: "teenboy", value: "M" },
    { tenantId: "acme", fieldId: "field", contactId: "teengirl", value: "female" },
    { tenantId: "acme", fieldId: "field", contactId: "boy", value: "Boy" },
    { tenantId: "acme", fieldId: "field", contactId: "girl", value: "F" },
    { tenantId: "acme", fieldId: "field", contactId: "first", value: " Girl " },
    { tenantId: "acme", fieldId: "field", contactId: "second", value: "male" },
    { tenantId: "acme", fieldId: "field", contactId: "unknown", value: "Other" },
    { tenantId: "other", fieldId: "elsewhere", contactId: "foreign", value: "female" },
  ]);
  await sendDueBirthdayCards(now);
  assert.equal(sent.length, 11);
  for (const { to, html } of sent) {
    if (to.startsWith("teen")) {
      const alternate = to === "teengirl@example.test";
      assert.ok(html.includes(alternate ? "teen-orbit-girls.gif" : "teen-orbit.gif"), to);
      assert.ok(html.includes(alternate ? "#f8cdf1" : "#c6ccff"), to);
      assert.match(html, /A stellar wish/);
      continue;
    }
    if (["boy@example.test", "girl@example.test", "missing@example.test"].includes(to)) {
      const blue = to === "boy@example.test";
      assert.ok(html.includes(blue ? "kids-unicorn-boys.gif" : "kids-unicorn.gif"), to);
      assert.ok(html.includes(blue ? "#b9eaff" : "#ead4ff"), to);
      assert.match(html, /A magic wish/);
      continue;
    }
    const alternate = to === "first@example.test";
    assert.ok(html.includes(alternate ? "toddler-dino-girls.gif" : "toddler-dino.gif"), to);
    assert.ok(html.includes(alternate ? "#fbd2eb" : "#d4f0ce"), to);
    assert.match(html, /A special wish/);
  }
  const { birthdayThemesFor } = await import("../server/utils/birthdaySendSettings");
  const select = birthdayThemesFor("acme", saved);
  assert.match((await select("age-teens", "teenboy", "girls")).imageUrl!, /teen-orbit-girls\.gif$/);
  assert.match((await select("age-kids", "girl", "boys")).imageUrl!, /kids-unicorn-boys\.gif$/);
  assert.match((await select("age-toddlers", "first", "boys")).imageUrl!, /toddler-dino\.gif$/);
  assert.match((await select("age-toddlers", undefined, "girls")).imageUrl!, /toddler-dino-girls\.gif$/);
});

test("senior birthdays use adult colors from age 60 and keep the original when unspecified", async t => {
  const previous = process.env.APP_URL;
  process.env.APP_URL = "https://example.test";
  t.after(() => { if (previous === undefined) delete process.env.APP_URL; else process.env.APP_URL = previous; });
  const theme = { imageUrl: "/images/birthday/senior-tea.gif", backgroundGradient: "#f4d4c6", message: "Tea and cake" };
  const saved = JSON.stringify({ themes: { "age-seniors": theme } });
  await local.update(birthdaySettings).set({ ageCardGroups: ["age-seniors"], customThemeData: saved });
  await local.insert(schema.contactCustomFields).values({ id: "gender", tenantId: "acme", name: "gender", label: "Gender" });
  const contacts = [
    ["sam", 60, " Man ", true], ["sara", 75, "Woman", false], ["kai", 62, "MALE", true],
    ["jo", 91, "Female", false], ["pat", 88, null, false], ["alex", 71, "Other", false],
  ] as const;
  for (const [id, age, value] of contacts) {
    await add(id, { birthday: born(age) });
    if (value) await local.insert(schema.contactCustomFieldValues).values({ tenantId: "acme", fieldId: "gender", contactId: id, value });
  }
  await sendDueBirthdayCards(now);
  assert.equal(sent.length, contacts.length);
  for (const [id, , , alternate] of contacts) {
    const html = sent.find(item => item.to === id + "@example.test")!.html;
    assert.ok(html.includes(alternate ? "senior-tea-men.gif" : "senior-tea.gif"), id);
    assert.ok(html.includes(alternate ? "#cadfe9" : "#f4d4c6"), id);
    assert.match(html, /Tea and cake/);
  }
  const { birthdayThemesFor } = await import("../server/utils/birthdaySendSettings");
  const select = birthdayThemesFor("acme", saved);
  assert.match((await select("age-seniors", "sara", "men")).imageUrl!, /senior-tea-men\.gif$/);
  assert.match((await select("age-seniors", "sam", "women")).imageUrl!, /senior-tea\.gif$/);
  const original = birthdayThemesFor("acme", null);
  assert.match((await original("age-seniors", "sara")).imageUrl!, /age-seniors-women\.jpg$/);
  assert.match((await original("age-seniors", "pat")).imageUrl!, /age-seniors\.jpg$/);
});

test("development servers only send when asked to", () => {
  assert.equal(birthdayCardsEnabled({ NODE_ENV: "development" }), false);
  assert.equal(birthdayCardsEnabled({ NODE_ENV: "development", BIRTHDAY_DAILY_SEND: "true" }), true);
  assert.equal(birthdayCardsEnabled({ NODE_ENV: "production" }), true);
  assert.equal(birthdayCardsEnabled({ NODE_ENV: "production", BIRTHDAY_DAILY_SEND: "false" }), false);
});
