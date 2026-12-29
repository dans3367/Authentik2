import { readFile } from "node:fs/promises";
import { Resolver } from "node:dns/promises";
import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { SESv2Client } from "@aws-sdk/client-sesv2";
import { checkRecord } from "../shared/mail/dns";
import { resend } from "../shared/mail/resend";
import { customerBackend } from "../shared/mail/backend";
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
    CUSTOMER_EMAIL_PROVIDER: "resend",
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
  await memory.exec(await readFile("migrations/062_ses_tenant.sql", "utf8"));
  const pg = drizzle(memory);
  const { db } = await import("../server/db");
  for (const method of ["select", "insert", "update", "transaction"] as const)
    t.mock.method(db, method, pg[method].bind(pg));
  const { updateSender, getSender, deliveryRoute, senderAction, suggestAlias, aliasAvailability } =
    await import("../server/services/senderSettings");
  const update = (body: object, id = "alice") => updateSender(id, senderAction.parse(body));
  await memory.exec(`
    CREATE TABLE companies (tenant_id varchar, name text);
    INSERT INTO companies VALUES ('alice', 'Sarah’s Bákery!'), ('bob', 'Warehouse');
  `);
  assert.equal(await suggestAlias("alice"), "sarahsbakery");
  assert.equal(await suggestAlias("bob"), "warehouse1");
  assert.equal((await aliasAvailability("bob", "admin")).available, false);
  assert.equal((await aliasAvailability("bob", "Bakery..Store")).available, false);
  assert.equal((await aliasAvailability("bob", "sarahsbakery")).available, true);
  assert.equal((await memory.query("SELECT * FROM email_senders")).rows.length, 0);
  await update({action:"alias", local:"sarahsbakery"});
  await memory.exec("UPDATE companies SET name = 'Sarahs Bakery' WHERE tenant_id = 'bob'");
  assert.equal(await suggestAlias("bob"), "sarahsbakery1");
  assert.equal((await aliasAvailability("bob", "SarahsBakery")).available, false);
  assert.equal((await aliasAvailability("alice", "SarahsBakery")).available, true);
  await memory.exec("UPDATE companies SET name = repeat('A', 120) WHERE tenant_id = 'bob'");
  assert.equal(await suggestAlias("bob"), "a".repeat(64));
  await memory.exec("UPDATE companies SET name = 'パン店' WHERE tenant_id = 'bob'");
  assert.equal(await suggestAlias("bob"), "business");
  assert.equal((await deliveryRoute("bob")).address, null);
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
  assert.equal((await deliveryRoute("alice")).address, draft.address);
  assert.equal((await deliveryRoute("bob")).address, null);
  process.env.CUSTOMER_EMAIL_PROVIDER = "ses";
  process.env.AWS_SES_CUSTOMER_REGION = "us-west-2";
  await assert.rejects(deliveryRoute("alice"), /Reconnect/);
  process.env.CUSTOMER_EMAIL_PROVIDER = "resend";
  owner = bob.records[0].value;
  await assert.rejects(update({ action: "activate" }, "bob"), /already in use/);
  // Expire a previously approved domain. The send itself must notice lost ownership.
  await memory.exec("UPDATE email_senders SET setup = setup - 'checkedAt' WHERE tenant_id = 'alice'");
  await assert.rejects(deliveryRoute("alice"), /sending domain/);
  assert.equal((await getSender("alice")).setup?.ready, false);
  await update({ action: "disconnect" });
  assert.equal((await getSender("alice")).setup, null);
  assert.equal((await deliveryRoute("alice")).address, null);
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

test("signed worker lookup overrides stale account headers and rejects forged headers", async (t) => {
  const original = process.env;
  process.env = {
    ...original,
    CUSTOMER_EMAIL_PROVIDER: "resend",
    INTERNAL_SERVICE_SECRET: "test",
    API_URL: "https://internal.example.org",
  };
  t.after(() => {
    process.env = original;
  });
  const { verifyInternalSignature } = await import("../server/middleware/internal-service-auth");
  let ok = true;
  let replyTo = "staff@example.org";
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
    return ok
      ? Response.json({ scope: "resend", address: "news@bakery.com", fromName: "Bakery, Inc.", replyTo })
      : new Response("", { status: 503 });
  });
  const sender = await workerSender("alice");
  t.mock.method(resend, "send", async (payload) => {
    assert.equal(payload.from, '"Bakery, Inc." <news@bakery.com>');
    assert.equal(payload.replyTo, message.replyTo);
    return { data: { id: "message-id" }, error: null };
  });
  await sendVerifiedEmail({ ...message, from: "forged@example.org", replyTo: "wrong@example.org" }, "key", sender);
  await assert.rejects(
    sendVerifiedEmail({ ...message, headers: { "RePlY-To": "fake@bakery.com" } }, "key", sender),
    /header/,
  );
  await assert.rejects(sendVerifiedEmail(message, "key", { ...sender, scope: "ses:us-west-2" }), /mismatch/);
  await assert.rejects(sendVerifiedEmail({ ...message, from: "other-shop@zendwise.com" }), /approved/);
  await assert.rejects(
    sendVerifiedEmail({ ...message, headers: { From: "fake@bakery.com" } }, "key", sender),
    /header/,
  );
  replyTo = "";
  await assert.rejects(workerSender("alice"), /Invalid sender lookup/);
  ok = false;
  await assert.rejects(workerSender("alice"), /503/);
});

test("SES creates an Easy DKIM identity, requires custom MAIL FROM and retains partial send results", async (t) => {
  const original = process.env;
  process.env = {
    ...original,
    CUSTOMER_EMAIL_PROVIDER: "ses",
    AWS_SES_CUSTOMER_REGION: "us-west-2",
    AWS_SES_CUSTOMER_CONFIGURATION_SET: "events",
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
  const backend = customerBackend();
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
  const results = await sendVerifiedBatch([{ ...mail, from: "admin@zendwise.com", replyTo: "bad@example.org" }, mail], "batch", {
    scope: backend.scope,
    tenantName: "zw-test",
    fromName: "Bakery, Inc.",
    replyTo: "staff@example.org",
    address: "news@bakery.com",
  });
  assert.deepEqual(results, [{ id: "ses-id" }, { id: "", error: "rejected" }]);
  assert.equal(sends, 2);
  const { dbConnectionCatchError } = await import("../src/trigger/retryStrategy");
  const timeout = t.mock.method(SESv2Client.prototype, "send", async () => {
    throw Object.assign(new Error("timeout"), { code: "ETIMEDOUT" });
  });
  await assert.rejects(
    sendVerifiedEmail(mail, "uncertain", {
      scope: backend.scope,
      tenantName: "zw-test",
      fromName: "Bakery, Inc.",
      replyTo: "staff@example.org",
      address: "news@bakery.com",
    }),
    { name: "UncertainSesDelivery" },
  );
  assert.equal(timeout.mock.callCount(), 1);
  assert.deepEqual(
    await dbConnectionCatchError({
      error: Object.assign(new Error("timeout"), { name: "UncertainSesDelivery" }),
      ctx: { run: { id: "run" }, attempt: { number: 1 } },
    }),
    { skipRetrying: true },
  );
});

test("SES customer onboarding keeps product mail separate, enforces tenant isolation and revokes access", async (t) => {
  const original = process.env;
  process.env = {
    ...original,
    DATABASE_URL: "postgres://localhost/unused",
    EMAIL_PROVIDER: "resend",
    CUSTOMER_EMAIL_PROVIDER: "ses",
    AWS_SES_CUSTOMER_REGION: "us-east-1",
    AWS_SES_CUSTOMER_CONFIGURATION_SET: "zendwise-customers",
    EMAIL_ALIAS_DOMAIN: "fly1.zendwise.com",
    AWS_SES_REGION: "us-east-2",
  };
  t.after(() => {
    process.env = original;
  });
  const memory = new PGlite();
  t.after(() => memory.close());
  await memory.exec(
    "CREATE TABLE tenants (id varchar primary key); INSERT INTO tenants VALUES ('one'), ('two');",
  );
  for (const name of ["061_email_senders", "062_ses_tenant", "062_ses_tenant"])
    await memory.exec(await readFile("migrations/" + name + ".sql", "utf8"));
  const pg = drizzle(memory);
  const { db } = await import("../server/db");
  for (const method of ["select", "insert", "update", "transaction"] as const)
    t.mock.method(db, method, pg[method].bind(pg));
  await memory.exec(`
    CREATE TABLE better_auth_user (id text, tenant_id text, name text, email text);
    INSERT INTO better_auth_user VALUES ('a','one','Sam Owner','sam@example.org'), ('b','two','Ava Agent','ava@example.org');
    CREATE TABLE companies (tenant_id text, owner_id text, name text, account_type text, reply_to_email text, phone text, address text);
    INSERT INTO companies VALUES ('one','a','Bakery, Inc.','business','staff@example.org',null,null),
      ('two','b','Old name','individual','inbox@example.org',null,null);
  `);
  const { updateSender, getSender, deliverySender, getCustomerEmailSender } = await import("../server/services/senderSettings");
  const { sesTenantName } = await import("../shared/mail/sesTenants");
  const bindings = new Map<string, Set<string>>();
  const disabled = new Set<string>();
  const sent: string[] = [];
  const arn = "arn:aws:ses:us-east-1:123456789012:";
  t.mock.method(SESv2Client.prototype, "send", async (command: any) => {
    const { TenantName, ResourceArn, EmailIdentity, FromEmailAddress, ConfigurationSetName, EmailTags } =
      command.input;
    const tenant = {
      TenantArn: arn + "tenant/" + TenantName + "/id",
      SendingStatus: disabled.has(TenantName) ? "DISABLED" : "ENABLED",
    };
    switch (command.constructor.name) {
      case "CreateTenantCommand":
        if (bindings.has(TenantName)) throw Object.assign(new Error(), { name: "AlreadyExistsException" });
        assert.equal(command.input.SuppressionAttributes.SuppressionScope, "TENANT");
        bindings.set(TenantName, new Set());
        return tenant;
      case "GetTenantCommand":
        return { Tenant: tenant };
      case "ListTenantResourcesCommand":
        return { TenantResources: [...bindings.get(TenantName)!].map((ResourceArn) => ({ ResourceArn })) };
      case "GetEmailIdentityCommand":
        return {
          VerifiedForSendingStatus: true,
          DkimAttributes: { SigningEnabled: true, Status: "SUCCESS", Tokens: ["a", "b", "c"] },
          MailFromAttributes: {
            MailFromDomain: "bounce." + EmailIdentity,
            MailFromDomainStatus: "SUCCESS",
            BehaviorOnMxFailure: "REJECT_MESSAGE",
          },
        };
      case "CreateTenantResourceAssociationCommand":
        bindings.get(TenantName)!.add(ResourceArn);
        return {};
      case "DeleteTenantResourceAssociationCommand":
        bindings.get(TenantName)!.delete(ResourceArn);
        return {};
      case "SendEmailCommand":
        if (disabled.has(TenantName)) throw new Error("Tenant disabled");
        assert.equal(ConfigurationSetName, "zendwise-customers");
        assert.ok(bindings.get(TenantName)?.has(arn + "configuration-set/" + ConfigurationSetName));
        assert.ok(
          bindings.get(TenantName)?.has(arn + "identity/" + FromEmailAddress.split("@")[1].replace(">", "")),
        );
        assert.deepEqual(
          EmailTags.filter((t: any) => t.Name === "zw_tenant"),
          [{ Name: "zw_tenant", Value: TenantName }],
        );
        if (TenantName === sesTenantName("two")) {
          assert.equal(FromEmailAddress, '"Ava Agent" <noreply@fly1.zendwise.com>');
          assert.deepEqual(command.input.ReplyToAddresses, ["inbox@example.org"]);
        }
        sent.push(TenantName);
        return { MessageId: "ses-id" };
      default:
        throw Error(command.constructor.name);
    }
  });
  const product = t.mock.method(resend, "send", async (mail: any) => {
    assert.equal(mail.from, message.from);
    return { data: { id: "product" }, error: null };
  });
  const alias = { action: "alias" as const, local: "bakeryshop.store1" };
  await updateSender("one", alias);
  await assert.rejects(updateSender("two", alias), /already in use/);
  const one = await deliverySender("one");
  const two = await deliverySender("two");
  assert.equal(one.fromName, "Bakery, Inc.");
  assert.equal(one.replyTo, "staff@example.org");
  assert.equal(two.fromName, "Ava Agent");
  assert.equal(two.replyTo, "inbox@example.org");
  assert.equal((await getCustomerEmailSender("one")).from, '"Bakery, Inc." <' + one.address + '>');
  assert.equal(one.address, "bakeryshop.store1@fly1.zendwise.com");
  assert.equal(two.address, "noreply@fly1.zendwise.com");
  assert.equal(one.tenantName, sesTenantName("one"));
  assert.notEqual(one.tenantName, two.tenantName);
  process.env.INTERNAL_SERVICE_SECRET = "test";
  t.mock.method(globalThis, "fetch", async () => Response.json(one));
  assert.deepEqual(await workerSender("one"), one);
  await assert.rejects(workerSender("two"), /requested account/);
  await assert.rejects(sendVerifiedEmail(message, "bad", { ...one, tenantName: undefined }), /Missing SES/);
  await sendVerifiedEmail({ ...message, tags: [{ name: "zw_tenant", value: "forged" }] }, "one", one);
  const draft = await updateSender("one", { action: "setup", address: "news@bakery.com" });
  const proof = draft.setup!.records[0].value;
  t.mock.method(Resolver.prototype, "resolveTxt", async (host: string) => [
    [host.startsWith("_zendwise") ? proof : "v=spf1 include:amazonses.com ~all"],
  ]);
  t.mock.method(Resolver.prototype, "resolveCname", async (host: string) => [
    host[0] + ".dkim.amazonses.com",
  ]);
  t.mock.method(Resolver.prototype, "resolveMx", async (host: string) =>
    host.startsWith("bounce.") ? [{ priority: 10, exchange: "feedback-smtp.us-east-1.amazonses.com" }] : [],
  );
  await updateSender("one", { action: "activate" });
  const custom = await deliverySender("one");
  assert.equal(custom.address, "news@bakery.com");
  assert.equal(custom.tenantName, one.tenantName);
  await sendVerifiedEmail(message, "domain", custom);
  assert.equal(bindings.get(two.tenantName!)?.has(arn + "identity/bakery.com"), false);
  await updateSender("one", { action: "disconnect" });
  assert.equal(bindings.get(one.tenantName!)?.has(arn + "identity/bakery.com"), false);
  disabled.add(one.tenantName!);
  assert.equal((await getSender("one")).paused, true);
  await assert.rejects(updateSender("one", alias), /paused/);
  await assert.rejects(sendVerifiedEmail(message, "queued", one), /disabled/);
  assert.equal(product.mock.callCount(), 0);
  // A missing Resend registration must not disable the SES customer transport.
  const { EmailProviderManager } = await import("../server/providers/providerManager");
  const manager = new EmailProviderManager();
  const result = await manager.sendEmail({ ...message, to: [message.to], tenantId: "two" }, "resend-primary");
  assert.equal(result.providerId, "ses-primary");
  assert.equal(result.success, true);
  await sendVerifiedEmail(message, "product");
  assert.deepEqual(sent, [one.tenantName, one.tenantName, two.tenantName]);
  assert.equal(product.mock.callCount(), 1);
});
