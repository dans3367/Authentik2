import { readFile } from "node:fs/promises";
import { Resolver } from "node:dns/promises";
import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { SESv2Client } from "@aws-sdk/client-sesv2";
import { checkRecord } from "../shared/mail/dns";
import { resend } from "../shared/mail/resend";
import { mailBackend } from "../shared/mail/backend";
import { sendVerifiedEmail, sendVerifiedBatch } from "../shared/resendDelivery";
import { workerSender } from "../shared/mail/workerSender";

const message = {
  from: '"Bakery, Inc." <admin@zendwise.com>',
  to: "test@example.org",
  replyTo: "staff@example.org",
  subject: "Hello",
  html: "Hi",
};

test("migration, tenant isolation, domain ownership, activation and revocation", async (t) => {
  const original = process.env;
  process.env = {
    ...original,
    DATABASE_URL: "postgres://localhost/unused",
    EMAIL_PROVIDER: "resend",
    RESEND_API_KEY: "test",
    EMAIL_ALIAS_DOMAIN: "zendwise.com",
    ADMIN_NOTIFICATION_EMAIL: "",
    EMAIL_RESERVED_ALIASES: "warehouse, accounts",
  };
  t.after(() => {
    process.env = original;
  });
  const memory = new PGlite();
  t.after(() => memory.close());
  await memory.exec(
    "CREATE TABLE tenants (id varchar primary key); INSERT INTO tenants VALUES ('alice'), ('bob');",
  );
  const sql = await readFile("migrations/061_email_senders.sql", "utf8");
  await memory.exec(sql);
  await memory.exec(sql);
  const pg = drizzle(memory);
  const { db } = await import("../server/db");
  for (const method of ["select", "insert", "update"] as const) t.mock.method(db, method, pg[method].bind(pg));
  const { updateSender, getSender, deliverySender, senderAction } =
    await import("../server/services/senderSettings");
  const update = (body: object, id = "alice") => updateSender(id, senderAction.parse(body));
  assert.equal((await deliverySender("bob")).address, null);
  for (const local of [
    "admin",
    "Dan",
    "accounts",
    "No-Reply",
    "a..b",
    "a@evil.com",
    "a\nBCC: victim",
    "x".repeat(65),
  ]) {
    await assert.rejects(update({ action: "alias", local }));
  }
  for (const domain of ["zendwise.com", "host.zendwise.com", "co.uk", "example.local", "com"]) {
    await assert.rejects(async () => update({ action: "setup", address: "x@" + domain }));
  }
  const alias = await update({ action: "alias", local: "BakeryShop.Store1", tenantId: "bob" });
  assert.equal(alias.alias, "bakeryshop.store1@zendwise.com");
  await assert.rejects(update({ action: "alias", local: "bakeryshop.store1" }, "bob"), /already in use/);
  const draft = { action: "setup", address: "news@bakery.com" };
  const alice = (await update(draft)).setup!;
  const bob = (await update(draft, "bob")).setup!;
  const proof = alice.records[0].value;
  assert.notEqual(proof, bob.records[0].value);
  let owner = proof;
  let priority = 20;
  let status = "not_started";
  let verified = 0;
  let created = 0;
  t.mock.method(Resolver.prototype, "resolveTxt", async (name: string) =>
    name === "_zendwise.bakery.com."
      ? [[owner]]
      : name === "send.bakery.com."
        ? [["v=spf1 include:amazonses.com ~all"]]
        : [["p=abc", "def"]],
  );
  t.mock.method(Resolver.prototype, "resolve4", async () => ["192.0.2.1"]);
  t.mock.method(Resolver.prototype, "resolve6", async () => []);
  t.mock.method(Resolver.prototype, "resolveMx", async (name: string) =>
    name === "bakery.com."
      ? [{ priority: 5, exchange: "inbox.example.org" }]
      : [{ priority, exchange: "FEEDBACK.example.org." }],
  );
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (url.includes("?limit=")) return Response.json({ data: [] });
    if (url.endsWith("/verify")) {
      verified++;
      return Response.json({ id: "domain" });
    }
    if (url.endsWith("/domains")) {
      created++;
      assert.equal(JSON.parse(String(init.body)).name, "bakery.com");
    }
    return Response.json({
      id: "domain",
      name: "bakery.com",
      status,
      records: [
        { type: "TXT", name: "resend._domainkey", value: "p=abcdef", record: "DKIM" },
        { type: "TXT", name: "send", value: '"v=spf1 include:amazonses.com ~all"', record: "SPF" },
        { type: "MX", name: "send.bakery.com", priority: 10, value: "feedback.example.org", record: "SPF" },
        { type: "MX", name: "@", priority: 10, record: "Receiving" },
      ],
    });
  });
  const denied = await update({ action: "activate" }, "bob");
  assert.equal(denied.mode, "default");
  assert.equal(created, 0);
  const invalid = await update({ action: "activate" });
  assert.deepEqual(invalid.setup?.incoming?.exchanges, ["5 inbox.example.org"]);
  assert.deepEqual(invalid.setup?.incoming?.unresolved, []);
  assert.equal(invalid.setup?.records.at(-1)?.status, "different");
  assert.equal(invalid.mode, "alias");
  assert.equal(verified, 0);
  priority = 10;
  assert.equal((await update({ action: "check" })).setup?.ready, false);
  assert.equal(verified, 1);
  status = "verified";
  assert.equal((await update({ action: "activate" })).mode, "domain");
  assert.equal(created, 1);
  assert.equal((await deliverySender("alice")).address, draft.address);
  assert.equal((await deliverySender("bob")).address, null);
  process.env.EMAIL_PROVIDER = "ses";
  process.env.AWS_SES_REGION = "us-west-2";
  await assert.rejects(deliverySender("alice"), /sending domain/);
  process.env.EMAIL_PROVIDER = "resend";
  owner = bob.records[0].value;
  await assert.rejects(update({ action: "activate" }, "bob"), /already in use/);
  // Expire a previously approved domain. The send itself must notice lost ownership.
  await memory.exec("UPDATE email_senders SET setup = setup - 'checkedAt' WHERE tenant_id = 'alice'");
  await assert.rejects(deliverySender("alice"), /sending domain/);
  assert.equal((await getSender("alice")).setup?.ready, false);
  await update({ action: "disconnect" });
  assert.equal((await getSender("alice")).setup, null);
  assert.equal((await deliverySender("alice")).address, null);
  assert.equal((await update({ action: "activate" }, "bob")).mode, "domain");
  // Disconnect during a provider lookup must win over the pending check.
  const inspect = resend.inspect;
  t.mock.method(resend, "inspect", async (domain: string, id: string) => {
    await update({ action: "disconnect" }, "bob");
    return inspect(domain, id);
  });
  await assert.rejects(update({ action: "check" }, "bob"), /Settings changed/);
  assert.equal((await getSender("bob")).setup, null);
  await update({ action: "alias", local: "bob-shop" }, "bob");
  await memory.exec("DELETE FROM tenants WHERE id = 'bob'");
  assert.equal((await getSender("bob")).alias, null);
  assert.equal((await getSender("bob")).setup, null);
});

test("DNS distinguishes missing, unavailable, duplicate SPF and conflicting return paths", async (t) => {
  const dns = new Resolver();
  const record = {
    type: "TXT",
    purpose: "SPF",
    name: "send.bakery.com",
    value: "v=spf1 include:amazonses.com ~all",
  } as const;
  let code = "ENODATA";
  t.mock.method(dns, "resolveTxt", async () => {
    if (code) throw Object.assign(new Error(), { code });
    return [[record.value], ["v=spf1 -all"]];
  });
  assert.equal((await checkRecord(record, dns)).status, "missing");
  code = "ETIMEOUT";
  assert.equal((await checkRecord(record, dns)).status, "unavailable");
  code = "";
  assert.equal((await checkRecord(record, dns)).status, "different");
  t.mock.method(dns, "resolveMx", async () => [
    { priority: 10, exchange: "valid" },
    { priority: 20, exchange: "extra" },
  ]);
  assert.equal(
    (await checkRecord({ ...record, type: "MX", priority: 10, value: "valid" }, dns)).status,
    "different",
  );
});

test("worker lookup is signed, rejects failure and sender overrides preserve the original envelope", async (t) => {
  const original = process.env;
  process.env = {
    ...original,
    EMAIL_PROVIDER: "resend",
    INTERNAL_SERVICE_SECRET: "test",
    API_URL: "https://internal.example.org",
  };
  t.after(() => {
    process.env = original;
  });
  const { verifyInternalSignature } = await import("../server/middleware/internal-service-auth");
  let ok = true;
  t.mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    const headers = new Headers(init.headers);
    assert.equal(url.pathname, "/api/internal/delivery-sender");
    assert.ok(
      verifyInternalSignature(
        JSON.parse(String(init.body)),
        Number(headers.get("x-internal-timestamp")),
        headers.get("x-internal-signature")!,
        "test",
      ),
    );
    return ok ? Response.json({ scope: "resend", address: "news@bakery.com" }) : new Response("", { status: 503 });
  });
  const sender = await workerSender("alice");
  t.mock.method(resend, "send", async (payload) => {
    assert.equal(payload.from, '"Bakery, Inc." <news@bakery.com>');
    assert.equal(payload.replyTo, message.replyTo);
    return { data: { id: "message-id" }, error: null };
  });
  await sendVerifiedEmail(message, "key", sender);
  await assert.rejects(sendVerifiedEmail(message, "key", { ...sender, scope: "ses:us-west-2" }), /mismatch/);
  await assert.rejects(sendVerifiedEmail({ ...message, from: "other-shop@zendwise.com" }), /approved/);
  await assert.rejects(
    sendVerifiedEmail({ ...message, headers: { From: "fake@bakery.com" } }, "key", sender),
    /header/,
  );
  ok = false;
  await assert.rejects(workerSender("alice"), /503/);
});

test("SES creates an Easy DKIM identity, requires custom MAIL FROM and retains partial send results", async (t) => {
  const original = process.env;
  process.env = {
    ...original,
    EMAIL_PROVIDER: "ses",
    AWS_SES_REGION: "us-west-2",
    AWS_SES_CONFIGURATION_SET: "events",
  };
  t.after(() => {
    process.env = original;
  });
  const dkim = {
    Tokens: ["a", "b", "c"],
    SigningHostedZone: "dkim.example.org",
    SigningEnabled: true,
    Status: "SUCCESS",
  };
  let created = false;
  let mailFrom: any;
  let sends = 0;
  t.mock.method(SESv2Client.prototype, "send", async (command: any) => {
    switch (command.constructor.name) {
      case "GetEmailIdentityCommand":
        if (!created) throw Object.assign(new Error(), { name: "NotFoundException" });
        return { DkimAttributes: dkim, MailFromAttributes: mailFrom, VerifiedForSendingStatus: true };
      case "CreateEmailIdentityCommand":
        created = true;
        return { DkimAttributes: dkim };
      case "PutEmailIdentityMailFromAttributesCommand":
        mailFrom = command.input;
        return {};
      case "SendEmailCommand": {
        const input = command.input;
        assert.equal(input.ConfigurationSetName, "events");
        assert.equal(input.FromEmailAddress, '"Bakery, Inc." <news@bakery.com>');
        assert.equal(input.Content.Simple.Attachments[0].RawContent.toString(), "Hi");
        assert.equal(input.Content.Simple.Headers[0].Name, "List-Unsubscribe");
        assert.deepEqual(input.ReplyToAddresses, ["staff@example.org"]);
        if (++sends === 2) throw new Error("rejected");
        return { MessageId: "ses-id" };
      }
      default:
        throw new Error("Unexpected SES command");
    }
  });
  const backend = mailBackend();
  const setup = await backend.inspect("bakery.com");
  assert.equal(setup.ready, false);
  assert.equal(setup.records.length, 5);
  assert.equal(setup.records[0].value, "a.dkim.example.org");
  assert.equal(setup.records.at(-1)?.value, "feedback-smtp.us-west-2.amazonses.com");
  assert.equal(mailFrom.BehaviorOnMxFailure, "REJECT_MESSAGE");
  assert.equal(mailFrom.MailFromDomain, "bounce.bakery.com");
  mailFrom.MailFromDomainStatus = "SUCCESS";
  assert.ok((await backend.inspect("bakery.com", setup.id)).ready);
  const mail = {
    ...message,
    attachments: [{ filename: "note.txt", content: "SGk=" }],
    headers: { "List-Unsubscribe": "<https://example.org>" },
  };
  const results = await sendVerifiedBatch([mail, mail], "batch", {
    scope: backend.scope,
    address: "news@bakery.com",
  });
  assert.deepEqual(results, [{ id: "ses-id" }, { id: "", error: "rejected" }]);
  assert.equal(sends, 2);
});
