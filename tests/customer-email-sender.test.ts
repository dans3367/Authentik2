import assert from "node:assert/strict";
import test from "node:test";
import { birthdayCardSender, customerEmailSender } from "../shared/customerEmailSender";
import { sendEmailNow } from "../src/trigger/email";

test("a greeting uses the business name and an embedded or standalone promotion uses offers", () => {
  const business = "Café Luna, LLC";
  assert.equal(birthdayCardSender(business).from, '"Café Luna, LLC" <greetings@zendwise.com>');
  assert.equal(birthdayCardSender(business, "").email, "greetings@zendwise.com");
  const offer = customerEmailSender("offer", business);
  assert.equal(offer.from, '"Café Luna, LLC" <offers@zendwise.com>');
  assert.deepEqual(birthdayCardSender(business, "<p>Special offer</p>"), offer);
});

test("business names cannot add headers or replace the fixed sender address", () => {
  const sender = birthdayCardSender('  Oak "A" \\ Studio\r\n<extra> ');
  assert.equal(sender.from, '"Oak \\"A\\" \\\\ Studio extra" <greetings@zendwise.com>');
  assert.equal(sender.name, 'Oak "A" \\ Studio extra');
});

test("cards and offers keep the business name and never switch providers on rejection", async (t) => {
  const env = process.env;
  process.env = { ...env, RESEND_API_KEY: "re_test" };
  t.after(() => { process.env = env; });
  const calls: { url: string; from: string }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    calls.push({ url, from: JSON.parse(String(options.body)).from });
    if (calls.length === 1) return Response.json({ id: "card" });
    return Response.json({ message: "test rejection" }, { status: 422 });
  });
  const message = { to: "test@example.org", subject: "Test", html: "<p>Test</p>" };
  const card = birthdayCardSender('Café "Luna", LLC');
  const offer = customerEmailSender("offer", "Café Luna");
  const sent = await sendEmailNow({ ...message, from: card.from });
  assert.equal(sent.emailId, "card");
  assert.equal(sent.provider, "resend");
  const failed = await sendEmailNow({ ...message, from: offer.from });
  assert.equal(failed.success, false);
  assert.equal(failed.error, "test rejection");
  assert.deepEqual(calls, [
    { url: "https://api.resend.com/emails", from: card.from },
    { url: "https://api.resend.com/emails", from: offer.from },
  ]);
});
