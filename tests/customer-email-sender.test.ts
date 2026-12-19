import assert from "node:assert/strict";
import test from "node:test";
import { birthdayCardSender, customerEmailSender } from "../shared/customerEmailSender";
import { ahaSender } from "../src/trigger/ahasend";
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
  assert.deepEqual(ahaSender(sender.from), { name: 'Oak "A" \\ Studio extra', email: sender.email });
  assert.deepEqual(ahaSender("other@example.org"), { email: "other@example.org" });
});

test("Trigger sends the formatted From header to Resend and a structured sender to AhaSend", async (t) => {
  const calls: { host: string; from: unknown }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    const host = new URL(url).hostname;
    calls.push({ host, from: JSON.parse(String(options.body)).from });
    if (host === "api.resend.com" && calls.length === 1) return Response.json({ id: "card" });
    if (host === "api.resend.com") return Response.json({ message: "test rejection" }, { status: 422 });
    return Response.json({ data: [{ id: "promo" }] });
  });
  const { AHA_ACCOUNT_ID, AHA_API_KEY } = process.env;
  process.env.AHA_ACCOUNT_ID = "test";
  process.env.AHA_API_KEY = "test";
  try {
    const message = { to: "test@example.org", subject: "Test", html: "<p>Test</p>" };
    const card = birthdayCardSender("Café Luna");
    const offer = customerEmailSender("offer", "Café Luna");
    assert.equal((await sendEmailNow({ ...message, from: card.from })).success, true);
    assert.equal((await sendEmailNow({ ...message, from: offer.from })).success, true);
    assert.deepEqual(calls, [
      { host: "api.resend.com", from: card.from },
      { host: "api.resend.com", from: offer.from },
      { host: "api.ahasend.com", from: { name: offer.name, email: offer.email } },
    ]);
  } finally {
    if (AHA_ACCOUNT_ID === undefined) delete process.env.AHA_ACCOUNT_ID;
    else process.env.AHA_ACCOUNT_ID = AHA_ACCOUNT_ID;
    if (AHA_API_KEY === undefined) delete process.env.AHA_API_KEY;
    else process.env.AHA_API_KEY = AHA_API_KEY;
  }
});
