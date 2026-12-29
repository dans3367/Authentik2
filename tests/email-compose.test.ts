import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRecipients, submissionSchema } from "../shared/emailCompose";
import { renderComposeMessage } from "../server/utils/composeMessage";

test("pasted addresses combine with existing chips without duplicating recipients", () => {
  const result = parseRecipients(
    'ANA@Example.com; Ben Smith <ben@example.org>, "Lee, Pat" <pat+work@example.net>\r\n' +
      "bob@example.org\tsue@example.com carl@example.com\n bad@@mail bad@domain ",
    ["ana@example.com"],
  );
  assert.deepEqual(result.addresses, [
    "ana@example.com",
    "ben@example.org",
    "pat+work@example.net",
    "bob@example.org",
    "sue@example.com",
    "carl@example.com",
  ]);
  assert.deepEqual(result.invalid, ["bad@@mail", "bad@domain"]);
});

test("a display name after a bare address leaves both mailboxes intact", () => {
  assert.deepEqual(parseRecipients("one@company.org Two <two@company.org> <a@b.com>").addresses, [
    "one@company.org",
    "two@company.org",
    "a@b.com",
  ]);
});

const message = {
  subject: "Hi {{first_name}}",
  content: "<p>Hi {{first_name}} at {{company_name}}</p>",
  fromName: 'Dan "D"',
  fromEmail: "sender@example.com",
  replyTo: "help@example.org",
  companyName: "A & B",
  tags: ["Event"],
};

test("plain text subject, escaped body, reply address and recipient-specific preferences", () => {
  const url = "https://app.example.org/api/email/unsubscribe?type=marketing&token=abc";
  const result = renderComposeMessage(message, { firstName: "Jo & <Lee>" }, url);
  assert.equal(result.subject, "Hi Jo & <Lee>");
  assert.match(result.html, /Jo &amp; &lt;Lee&gt; at A &amp; B/);
  assert.equal(result.replyTo, "help@example.org");
  assert.equal(result.headers?.["List-Unsubscribe"], "<" + url + ">");
  assert.equal(result.headers?.["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.ok(result.html.includes(url));
  assert.equal(result.from, '"Dan \\"D\\"" <sender@example.com>');
});

test("test payloads ignore lists, schedules and campaign recipients", () => {
  const payload = submissionSchema.parse({
    ...message,
    mode: "test",
    testEmail: "TEST@example.org",
    list: "all",
    to: ["customer@example.com"],
    scheduledFor: new Date().toISOString(),
  });
  assert.equal("list" in payload || "to" in payload || "scheduledFor" in payload, false);
  assert.equal(payload.mode === "test" && payload.testEmail, "test@example.org");
  assert.equal(renderComposeMessage(message, {}).headers, undefined);
});

test("campaigns reject bad recipients and header injection", () => {
  const input = {
    ...message,
    mode: "campaign",
    list: "",
    to: ["a@example.com"],
    revision: "abc",
    addContacts: false,
    requestId: crypto.randomUUID(),
  };
  assert.ok(submissionSchema.safeParse(input).success);
  for (const override of [
    { to: ["only@"] },
    { subject: "new\r\nBcc: example@example.org" },
    { scheduledFor: "tomorrow" },
  ]) {
    assert.ok(!submissionSchema.safeParse({ ...input, ...override }).success);
  }
});

test("submissions cannot override account sender or reply-to settings", () => {
  const payload = submissionSchema.parse({ ...message, fromName: "X <fake@host.com>", mode: "test", testEmail: "a@b.com" });
  for (const key of ["fromName", "fromEmail", "replyTo"]) assert.equal(key in payload, false);
});

test("business fields, legacy names and untrusted placeholder text render once", () => {
  const result = renderComposeMessage(
    {
      ...message,
      subject: "Hello {first_name}",
      content: "{{phone}} {{address}} {{office_hours}} {{email}} {{company_name}}",
      address: "1 <Main>",
      phone: "555-2222",
      operatingHours: '{"monday":{"open":"09:00","close":"17:00"}}',
    },
    { firstName: "$& {{company_name}}", email: "test@example.com" },
  );
  assert.equal(result.subject, "Hello $& {{company_name}}");
  assert.ok(result.html.includes("555-2222 1 &lt;Main&gt; Mon 09:00–17:00 test@example.com A &amp; B"));
});

test("onboarding validates the selected account fields and requires a reply inbox", async () => {
  const { completeOnboardingSchema } = await import("../shared/companySchemas");
  const base = { geographicalLocation: "north-america", language: "en", replyToEmail: "OWNER@example.org" };
  const individual = { ...base, accountType: "individual", profession: " Mechanic " };
  const business = { ...base, accountType: "business", companyName: "Lee Garage", businessType: "Auto repair",
    businessDescription: "We repair cars and trucks." };
  assert.deepEqual(completeOnboardingSchema.parse({ ...business, ...individual, logoUrl: "https://example.org" }), {
    ...individual, profession: "Mechanic", replyToEmail: "owner@example.org",
  });
  assert.deepEqual(completeOnboardingSchema.parse({ ...individual, ...business }), {
    ...business, replyToEmail: "owner@example.org",
  });
  for (const input of [base, { ...individual, profession: " " }, { ...business, companyName: "" },
    { ...business, businessType: "" }, { ...business, businessDescription: "" },
    { ...individual, replyToEmail: "bad" }, { ...business, replyToEmail: undefined },
    { ...individual, replyToEmail: "a@example.org\r\nBcc: x@example.org" }]) {
    assert.equal(completeOnboardingSchema.safeParse(input).success, false);
  }
});
