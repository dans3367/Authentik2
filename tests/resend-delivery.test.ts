import assert from "node:assert/strict";
import test from "node:test";
import { resourceCatalog } from "@trigger.dev/core/v3";
import { metadata } from "@trigger.dev/sdk/v3";
import { sendVerifiedBatch, sendVerifiedEmail } from "../shared/resendDelivery";
import { EmailProviderConfig } from "../server/providers/config";
import { EmailProviderManager } from "../server/providers/providerManager";

const message = { from: "admin@zendwise.com", to: "test@example.org", subject: "Test", html: "<p>Hello</p>" };

test("only Zendwise senders can reach Resend, including in batches and custom headers", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ id: "unexpected" }));
  for (const from of [
    "admin@zendwise.com.example.org", "other@example.org, admin@zendwise.com",
    "Name <other@example.org>", "Name\r\nSender: other@example.org <admin@zendwise.com>",
  ]) {
    await assert.rejects(sendVerifiedEmail({ ...message, from }), /zendwise.com/);
  }
  await assert.rejects(sendVerifiedEmail({ ...message, headers: { fRoM: "other@example.org" } }), /header/);
  await assert.rejects(sendVerifiedBatch([message, { ...message, from: "other@example.org" }], "test"), /zendwise.com/);
  assert.equal(fetch.mock.callCount(), 0);
});

test("incomplete Resend responses cannot count as accepted deliveries", async (t) => {
  const env = process.env;
  process.env = { ...env, RESEND_API_KEY: "re_test" };
  t.after(() => { process.env = env; });
  t.mock.method(globalThis, "fetch", async () => Response.json({ data: [{ id: "only-one" }] }));
  await assert.rejects(sendVerifiedEmail(message), /no email ID/);
  await assert.rejects(sendVerifiedBatch([message, { ...message, to: "two@example.org" }], "test"), /incomplete/);
});

test("the server uses only Resend even with previous backup credentials and a provider preference", async (t) => {
  const env = process.env;
  process.env = { ...env, RESEND_API_KEY: "re_test", AWS_SES_ACCESS_KEY_ID: "test", AWS_SES_SECRET_ACCESS_KEY: "test" };
  t.after(() => { process.env = env; });
  const configs = EmailProviderConfig.getDefaultConfigs();
  assert.deepEqual(configs.map(c => c.name), ["resend"]);
  const manager = new EmailProviderManager();
  manager.registerProvider(configs[0]);
  assert.throws(() => manager.registerProvider({ ...configs[0], name: "ses" }), /Unsupported/);
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ id: "server-id" }));
  const sent = await manager.sendEmail({ ...message, to: [message.to] }, "ses-backup");
  assert.equal(sent.messageId, "server-id");
  assert.equal(fetch.mock.calls[0].arguments[0], "https://api.resend.com/emails");
});

test("Trigger jobs keep replies, attachments, unsubscribe links and distinct retry keys on Resend", async (t) => {
  const env = process.env;
  process.env = { ...env, CUSTOMER_EMAIL_PROVIDER: "resend", RESEND_API_KEY: "re_test", EMAIL_FROM: message.from, INTERNAL_SERVICE_SECRET: "test",
    API_URL: "https://internal.example.org" };
  t.after(() => { process.env = env; });
  type Run = (payload: unknown, params: { ctx: { run: { id: string } } }) => Promise<any>;
  const tasks = new Map<string, Run>();
  t.mock.method(metadata, "set", () => {});
  t.mock.method(resourceCatalog, "registerTaskMetadata", ({ id, fns }: { id: string; fns: { run: Run } }) => {
    tasks.set(id, fns.run);
  });
  await import("../src/trigger/composeEmail");
  await import("../src/trigger/newsletter");
  await import("../src/trigger/newsletterPreview");
  await import("../src/trigger/requestBdayEmail");
  await import("../src/trigger/scheduleContactEmail");
  await import("../src/trigger/reminders");
  await import("../src/trigger/appointmentRescheduleEmail");
  await import("../src/trigger/appointmentThankYouEmail");
  const run = (id: string, payload: unknown) => tasks.get(id)!(payload, { ctx: { run: { id: "run_" + id } } });

  const calls: { url: string; body: any; key: string | null }[] = [];
  const recipients = Array.from({ length: 5 }, (_, i) => ({
    email: `contact${i}@example.org`, id: `contact${i}`, token: `token${i}`, unsubscribeToken: `token${i}`,
  }));
  let rejectBatch = false;
  let allowInvitation = false;
  let senderAddress = message.from;
  let fromName = "Shop";
  t.mock.method(globalThis, "fetch", async (url: string | URL, options: RequestInit) => {
    const endpoint = new URL(url);
    if (endpoint.origin === process.env.API_URL) {
      if (endpoint.pathname.endsWith("/delivery-sender")) return Response.json({ address: senderAddress, scope: "resend", fromName, replyTo });
      if (endpoint.pathname.endsWith("/validate-scheduled-contact-email") && JSON.parse(String(options.body)).category === "birthdays") {
        return Response.json({ allowed: allowInvitation });
      }
      if (endpoint.pathname.endsWith("/recipients")) {
        const ids = JSON.parse(String(options.body)).recipients.map((r: { id: string }) => r.id);
        return Response.json({ recipients: recipients.filter(r => ids.includes(r.id)).map(r => ({ ...r, type: "marketing" })) });
      }
      if (endpoint.pathname.endsWith("/claim")) return Response.json({ recipients: recipients.slice(0, 2) });
      if (endpoint.pathname.includes("email-design")) return Response.json({
        success: true, design: { companyName: "Garden Studio", logoUrl: "https://example.org/logo.png" },
      });
      return Response.json({ allowed: true });
    }
    calls.push({ url: endpoint.href, body: JSON.parse(String(options.body)), key: new Headers(options.headers).get("Idempotency-Key") });
    if (endpoint.pathname === "/emails/batch") {
      if (rejectBatch) return Response.json({ message: "test rejection" }, { status: 422 });
      return Response.json({ data: recipients.map(({ id }) => ({ id })) });
    }
    return Response.json({ id: "sent" });
  });

  const base = { tenantId: "tenant", baseUrl: process.env.API_URL, contactId: "contact", emailTrackingId: "tracking" };
  const replyTo = "shop@example.org";
  const attachments = [{ filename: "note.txt", content: "SGk=", contentType: "text/plain" }];
  const composed = await run("send-composed-email", {
    ...base, ids: ["contact0", "contact1"], jobId: "job", attachments,
    message: { subject: "Test", content: "Hi", fromEmail: message.from, fromName: "Shop", companyName: "Shop", replyTo, tags: [] },
  });
  assert.deepEqual(composed, { sent: 2, failed: 0 });
  assert.notEqual(calls[0].key, calls[1].key);
  assert.equal(calls[0].body.from, '"Shop" <admin@zendwise.com>');
  assert.match(calls[0].body.headers["List-Unsubscribe"], /token0/);
  assert.match(calls[1].body.headers["List-Unsubscribe"], /token1/);
  await run("schedule-contact-email", { ...base, ...message, scheduledForUTC: new Date().toISOString(), replyTo, attachments });
  for (const { body } of calls.slice(0, 3)) {
    assert.equal(body.reply_to, replyTo);
    assert.deepEqual(body.attachments, [{ filename: "note.txt", content: "SGk=", content_type: "text/plain" }]);
  }

  senderAddress = "ava@fly1.zendwise.com";
  fromName = "Ava Agent";
  const invitation = { ...base, tenantName: "Shop", contactEmail: message.to, profileUpdateUrl: "https://example.org/profile",
    unsubscribeUrl: "https://example.org/api/email/unsubscribe?token=bday&type=birthdays" };
  assert.equal((await run("request-bday-email", invitation)).blocked, true);
  assert.equal(calls.length, 3);
  allowInvitation = true;
  await run("request-bday-email", invitation);
  assert.match(calls.at(-1)?.body.html, /type=birthdays/);
  assert.match(calls.at(-1)?.body.headers["List-Unsubscribe"], /type=birthdays/);
  assert.equal(calls.at(-1)?.body.from, '"Ava Agent" <ava@fly1.zendwise.com>');
  assert.equal(calls.at(-1)?.body.reply_to, replyTo);
  assert.match(calls.at(-1)?.body.text, /https:\/\/example.org\/profile[\s\S]*30 days/);
  const visit = {
    ...base, appointmentId: "visit", customerEmail: message.to, reminderId: "reminder", customerId: "customer",
    customerName: "Test", appointmentTitle: "Visit", appointmentDate: "2027-01-02", appointmentTime: "11:00", reminderType: "email",
  };
  await run("send-appointment-reminder", { ...visit, confirmationToken: "a&b", content: "Bring ID" });
  assert.equal(calls.at(-1)?.body.tags[0].value, "appointment-reminder");
  assert.match(calls.at(-1)?.body.text, /Bring ID[\s\S]*confirm\?token=a%26b[\s\S]*decline\?token=a%26b/);
  await run("send-reschedule-email", { ...visit, status: "cancelled", bookingUrl: "https://example.org/book" });
  assert.match(calls.at(-1)?.body.text, /cancelled[\s\S]*https:\/\/example.org\/book/);
  await run("send-reschedule-email", { ...visit, status: "no_show", bookingUrl: "javascript:alert(1)" });
  assert.match(calls.at(-1)?.body.text, /missed you[\s\S]*contact us/);
  assert.doesNotMatch(calls.at(-1)?.body.text, /javascript:/);
  await run("send-thank-you-email", visit);
  assert.match(calls.at(-1)?.body.text, /thank you for your visit/i);
  for (const { body } of calls.slice(-5)) {
    assert.match(body.html, /logo.png" alt="Garden Studio"/);
    assert.match(body.text, /^Garden Studio/);
    assert.doesNotMatch(body.html + body.text, /cid:account-|ZIPP/);
    assert.equal(body.attachments, undefined);
  }
  await run("send-newsletter-preview", { ...base, ...message, wrappedHtml: message.html });
  assert.equal(calls.at(-1)?.body.subject, "[Preview] Test");
  assert.equal(calls.at(-1)?.body.from, '"Ava Agent" <ava@fly1.zendwise.com>');
  assert.equal(calls.at(-1)?.body.reply_to, replyTo);
  const newsletter = { ...base, recipients, subject: "Test", content: message.html, newsletterId: "news",
    groupUUID: "group", batchNumber: 1, totalBatches: 1, from: "stale@example.org", replyTo: "stale@example.org" };
  const single = await run("send-newsletter-email", { ...newsletter, recipient: recipients[0] });
  assert.equal(single.success, true);
  assert.match(calls.at(-1)?.body.html, /token0&type=marketing/);
  assert.equal(calls.at(-1)?.body.from, '"Ava Agent" <ava@fly1.zendwise.com>');
  assert.equal(calls.at(-1)?.body.reply_to, replyTo);
  senderAddress = "news@bakery.com";
  fromName = "Bakery, Inc.";
  const bulk = await run("process-newsletter-batch", newsletter);
  assert.equal(bulk.success, 5);
  assert.equal(bulk.results[4].providerMessageId, "contact4");
  const batch = calls.at(-1)!;
  assert.equal(batch.body[2].from, '"Bakery, Inc." <news@bakery.com>');
  assert.equal(batch.body[2].reply_to, replyTo);
  assert.match(batch.body[2].headers["List-Unsubscribe"], /token2&type=marketing/);
  rejectBatch = true;
  const failed = await run("process-newsletter-batch", newsletter);
  assert.equal(failed.failed, 5);
  assert.deepEqual(calls.at(-1), batch);
  assert.equal(calls.length, 12);
  for (const call of calls) {
    assert.match(call.url, /^https:\/\/api\.resend\.com\/emails(\/batch)?$/);
    assert.ok(call.key);
  }
});
