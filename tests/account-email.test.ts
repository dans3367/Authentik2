import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { resourceCatalog } from "@trigger.dev/core/v3";
import { SESv2Client, type SendEmailCommand } from "@aws-sdk/client-sesv2";
import { deletionRequestedEmail, deletionCancelledEmail, deletionCompletedEmail } from "../shared/deletionEmails";
import { verificationEmail } from "../shared/accountEmails";

test("verification stays branded and actionable when images or HTML are unavailable", () => {
  const url = "http://localhost:5002/verify-email?token=example";
  const { html, text } = verificationEmail(" Ana", url, "ZIPP");
  const withoutImages = html.replace(/<img\b[^>]*>/g, "");
  assert.match(withoutImages, />Welcome to ZIPP</);
  assert.ok(withoutImages.includes(`href="${url}"`));
  assert.match(text, /^Welcome to ZIPP\n/);
  assert.match(text, /Verify my email/);
  assert.match(text, /24 hours/);
  assert.ok(text.includes(url));
  assert.doesNotMatch(text, /cid:|<img/);

  const custom = verificationEmail("", url, "Acme & Co");
  assert.match(custom.html, /Welcome to Acme &amp; Co/);
  assert.doesNotMatch(custom.html, /ZIPP|cid:/);
  assert.equal(custom.attachments, undefined);
});

test("direct and enhanced account sends preserve inline images and plain text on SES", async (t) => {
  const env = process.env;
  process.env = {
    ...env, APP_NAME: "ZIPP", EMAIL_PROVIDER: "ses", AWS_SES_REGION: "us-east-1",
    FROM_EMAIL: "noreply@zendwise.com", BASE_URL: "http://localhost:5002",
  };
  t.after(() => { process.env = env; });
  const calls: SendEmailCommand[] = [];
  t.mock.method(SESv2Client.prototype, "send", async (command: SendEmailCommand) => {
    calls.push(command);
    return { MessageId: "test-id" };
  });
  const { EmailService, enhancedEmailService } = await import("../server/emailService");
  for (const enhanced of ["true", "false"]) {
    process.env.USE_ENHANCED_EMAIL = enhanced;
    const service = new EmailService();
    await service.sendVerificationEmail("test@example.org", "verify-test");
    await service.sendWelcomeEmail("test@example.org", "Ana");
    await service.sendReviewerApprovalEmail("test@example.org", "https://example.org/approve", "Spring sale");
    assert.match(calls.at(-3)!.input.Content!.Simple!.Body!.Text!.Data!, /Welcome to ZIPP[\s\S]*verify-test/);
    assert.match(calls.at(-1)!.input.Content!.Simple!.Body!.Text!.Data!, /Spring sale[\s\S]*https:\/\/example.org\/approve/);
  }
  const requested = deletionRequestedEmail(new Date(2027, 0, 15), 30);
  assert.match(requested.text, /January 15, 2027[\s\S]*30 days[\s\S]*localhost:5002\/auth/);
  for (const content of [requested, deletionCancelledEmail(), deletionCompletedEmail("Shop <A>")]) {
    await enhancedEmailService.sendAccountNotification("test@example.org", "Deletion", content, {});
  }
  assert.equal(calls.length, 9);
  for (const { input } of calls) {
    const email = input.Content!.Simple!;
    assert.equal(email.Attachments?.length, 2);
    for (const file of email.Attachments!) {
      assert.equal(file.ContentDisposition, "INLINE");
      assert.ok(email.Body!.Html!.Data!.includes(`src="cid:${file.ContentId}"`));
    }
    assert.match(email.Body!.Html!.Data!.replace(/<img\b[^>]*>/g, ""), /ZIPP/);
    assert.match(email.Body!.Text!.Data!, /ZIPP/);
  }
});

test("account and signup tasks use the verified Resend sender, including on retry", async (t) => {
  // Capture the tasks locally so these checks never enqueue live Trigger.dev runs.
  type Run = (payload: unknown, params: { ctx: { run: { id: string } } }) => Promise<{ messageId: string }>;
  const tasks = new Map<string, Run>();
  t.mock.method(resourceCatalog, "registerTaskMetadata", ({ id, fns }: { id: string; fns: { run: Run } }) => {
    tasks.set(id, fns.run);
  });
  await import("../src/trigger/transactionalEmail");
  await import("../src/trigger/newSignupNotification");
  await import("../src/trigger/planChangeNotification");
  await import("../src/trigger/subscriptionEventNotification");
  await import("../src/trigger/newsletterReviewNotification");
  const account = tasks.get("send-transactional-email");
  const signup = tasks.get("send-new-signup-notification");
  assert.ok(account && signup);

  const env = process.env;
  process.env = { ...env, APP_NAME: "ZIPP", EMAIL_PROVIDER: "resend", RESEND_API_KEY: "re_test", ADMIN_NOTIFICATION_EMAIL: "admin@example.org" };
  t.after(() => { process.env = env; });
  const calls: {
    from: string; to: string; html: string; text: string; key: string | null;
    attachments?: { filename: string; content_id: string; content_type: string; content: string }[];
  }[] = [];
  let reject = false;
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "https://api.resend.com/emails");
    const body = JSON.parse(String(options.body));
    calls.push({ ...body, key: new Headers(options.headers).get("Idempotency-Key") });
    if (reject) return Response.json({ message: "rate limited" }, { status: 429 });
    return Response.json({ id: "resend-id" });
  });

  const recipientEmail = "signup@example.org";
  const context = (id: string) => ({ ctx: { run: { id } } });
  for (const type of ["verification", "welcome", "password-reset"]) {
    const result = await account({
      type, recipientEmail, verificationToken: "verify-test", resetToken: "reset-test",
    }, context(type));
    assert.equal(result.messageId, "resend-id");
    const message = calls.at(-1)!;
    assert.equal(message.to, recipientEmail);
    assert.equal(message.key, `account-email/${type}`);
    if (type !== "welcome") {
      const token = type === "verification" ? "verify-test" : "reset-test";
      assert.ok(message.html.includes(token) && message.text.includes(token));
    }
  }
  await signup({
    userName: "Test", userEmail: recipientEmail, tenantName: "Test", tenantSlug: "test",
    planName: "Plus Plan", planPrice: "49", billingCycle: "monthly", signupDate: "2026-12-20",
  }, context("signup"));
  assert.equal(calls.at(-1)?.to, "admin@example.org");
  assert.equal(calls.length, 4);
  for (const message of calls) assert.match(message.from, / <noreply@zendwise\.com>$/);

  const owner = { ownerEmail: recipientEmail, planName: "Plus", billingCycle: "monthly" };
  for (const changeType of ["upgrade", "downgrade"]) {
    await tasks.get("send-plan-change-notification")!({
      ...owner, changeType, previousPlanName: "Basic", newPlanName: "Plus",
      previousPrice: "10", newPrice: "20", effectiveDate: "2027-01-01",
    }, context(changeType));
  }
  for (const eventType of ["payment_succeeded", "payment_failed", "subscription_updated", "subscription_cancelled"]) {
    const notify = tasks.get("send-subscription-event-notification")!;
    await notify({ ...owner, eventType }, context(eventType));
    if (eventType === "subscription_cancelled") {
      await notify({ ...owner, eventType, cancelAtPeriodEnd: true }, context("scheduled"));
    }
  }
  for (const promotion of [true, false]) {
    await tasks.get("send-newsletter-review-notification")!({
      promotion, newsletterTitle: "Spring", newsletterSubject: "News", newsletterId: "news", tenantId: "shop",
      submitterName: "Ana", submitterEmail: recipientEmail, reviewerName: "Avery", reviewerEmail: recipientEmail,
      submittedAt: "2027-01-01", approvalCode: "123456",
    }, context(promotion ? "promotion" : "newsletter"));
    assert.ok(calls.at(-1)!.text.includes(promotion ? "/promotion-campaigns/news" : "/newsletters/news"));
    assert.match(calls.at(-1)!.text, /123456/);
  }
  assert.equal(calls.length, 13);
  for (const message of calls) {
    assert.match(message.html.split("<body")[1].replace(/<img\b[^>]*>/g, ""), /ZIPP/);
    assert.match(message.text, /ZIPP/);
    assert.doesNotMatch(message.text, /cid:|<img/);
    assert.match(message.html, /src="cid:account-zipp" alt="ZIPP"/);
    assert.doesNotMatch(message.html, /src="https?:/);
    assert.deepEqual(message.attachments?.map(file => file.filename), ["zipp.png", "letter.png"]);
    for (const file of message.attachments!) {
      assert.ok(message.html.includes(`src="cid:${file.content_id}"`));
      assert.equal(file.content_type, "image/png");
      assert.equal(file.content, readFileSync(`client/public/images/account/${file.filename}`, "base64"));
    }
  }

  reject = true;
  await assert.rejects(account({ type: "welcome", recipientEmail }, context("welcome")), /rate limited/);
  assert.equal(calls.length, 14);
  assert.equal(calls.at(-1)?.key, calls[1].key);
});
