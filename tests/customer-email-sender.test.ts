import assert from "node:assert/strict";
import test from "node:test";
import { formatEmailSender } from "../shared/customerEmailSender";
import { sendEmailNow } from "../src/trigger/email";

test("business names cannot add headers or replace the fixed sender address", () => {
  const sender = formatEmailSender('  Oak "A" \\ Studio\r\n<extra> ', "oak@example.org");
  assert.equal(sender.from, '"Oak \\"A\\" \\\\ Studio extra" <oak@example.org>');
  assert.equal(sender.fromName, 'Oak "A" \\ Studio extra');
});

test("cards and offers keep the business name and never switch providers on rejection", async (t) => {
  const env = process.env;
  process.env = { ...env, RESEND_API_KEY: "re_test", CUSTOMER_EMAIL_PROVIDER: "resend" };
  t.after(() => { process.env = env; });
  const calls: { url: string; from: string }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    const body = JSON.parse(String(options.body));
    assert.equal(body.reply_to, "hello@example.org");
    calls.push({ url, from: body.from });
    if (calls.length === 1) return Response.json({ id: "card" });
    return Response.json({ message: "test rejection" }, { status: 422 });
  });
  const message = { to: "test@example.org", subject: "Test", html: "<p>Test</p>" };
  const sender = { scope: "resend", address: "owner@fly1.zendwise.com", fromName: 'Café "Luna", LLC', replyTo: "hello@example.org" };
  const expected = formatEmailSender(sender.fromName, sender.address);
  const sent = await sendEmailNow({ ...message, from: "greetings@zendwise.com" }, { sender });
  assert.equal(sent.emailId, "card");
  assert.equal(sent.provider, "resend");
  const failed = await sendEmailNow({ ...message, from: "offers@zendwise.com", replyTo: "old@example.org" }, { sender });
  assert.equal(failed.success, false);
  assert.equal(failed.error, "test rejection");
  assert.deepEqual(calls, [
    { url: "https://api.resend.com/emails", from: expected.from },
    { url: "https://api.resend.com/emails", from: expected.from },
  ]);
});
