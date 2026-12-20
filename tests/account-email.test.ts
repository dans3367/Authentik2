import assert from "node:assert/strict";
import test from "node:test";
import { resourceCatalog } from "@trigger.dev/core/v3";

test("account and signup tasks use the verified Resend sender, including on retry", async (t) => {
  // Capture the tasks locally so these checks never enqueue live Trigger.dev runs.
  type Run = (payload: unknown, params: { ctx: { run: { id: string } } }) => Promise<{ messageId: string }>;
  const tasks = new Map<string, Run>();
  t.mock.method(resourceCatalog, "registerTaskMetadata", ({ id, fns }: { id: string; fns: { run: Run } }) => {
    tasks.set(id, fns.run);
  });
  await import("../src/trigger/transactionalEmail");
  await import("../src/trigger/newSignupNotification");
  const account = tasks.get("send-transactional-email");
  const signup = tasks.get("send-new-signup-notification");
  assert.ok(account && signup);

  const env = process.env;
  process.env = { ...env, RESEND_API_KEY: "re_test", ADMIN_NOTIFICATION_EMAIL: "admin@example.org" };
  t.after(() => { process.env = env; });
  const calls: { from: string; to: string; html: string; text: string; key: string | null }[] = [];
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

  reject = true;
  await assert.rejects(account({ type: "welcome", recipientEmail }, context("welcome")), /rate limited/);
  assert.equal(calls.length, 5);
  assert.equal(calls.at(-1)?.key, calls[1].key);
});
