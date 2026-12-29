import { randomUUID } from "node:crypto";
import { eq, and, inArray, ne } from "drizzle-orm";
import { parse } from "tldts";
import { z } from "zod";
import { db } from "../db";
import { companies, emailSenders } from "../../shared/schema";
import { sesTenantName, SendingPaused } from "../../shared/mail/sesTenants";
import { aliasDomain as platform, customerBackend } from "../../shared/mail/backend";
import { checkDomain } from "../../shared/mail/dns";
import { getAccountEmailIdentity } from "../utils/emailBranding";
import { formatEmailSender } from "../../shared/customerEmailSender";
import { composeAddress } from "../../shared/emailCompose";
import type { DeliveryRoute, DeliverySender, DomainSetup, SenderSettings } from "../../shared/mail/types";

export class SenderError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

export const senderAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("default") }),
  z.object({ action: z.literal("alias"), local: z.string().trim().toLowerCase() }),
  z.object({ action: z.literal("setup"), address: z.string().trim().max(254).email().toLowerCase() }),
  z.object({ action: z.literal("check") }),
  z.object({ action: z.literal("activate") }),
  z.object({ action: z.literal("disconnect") }),
]);

const localPart = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
const reserved = new Set([
  "admin",
  "administrator",
  "abuse",
  "billing",
  "contact",
  "hello",
  "help",
  "info",
  "mail",
  "mailerdaemon",
  "marketing",
  "noreply",
  "notifications",
  "offers",
  "greetings",
  "postmaster",
  "privacy",
  "root",
  "sales",
  "security",
  "support",
  "team",
  "webmaster",
  "zendwise",
]);

export function aliasAddress(local: string) {
  const email = local + "@" + platform();
  const canonical = local.replace(/[._-]/g, "");
  if (!localPart.test(local) || local.length > 64 || email.length > 254)
    throw new SenderError("Use 1–64 letters or digits, separated by single dots, underscores or hyphens.");
  if (
    reserved.has(canonical) ||
    [
      process.env.EMAIL_FROM,
      process.env.FROM_EMAIL,
      process.env.ADMIN_NOTIFICATION_EMAIL || "dan@zendwise.com",
      process.env.ADMIN_EMAIL,
      process.env.EMAIL_RESERVED_ALIASES,
    ].some((value) =>
      value
        ?.toLowerCase()
        .split(/[,\s<>]+/)
        .some((item) => item === local || item === email),
    )
  )
    throw new SenderError("That address is reserved. Try a different name.");
  return email;
}

// Suggestions and availability checks never claim an address. The unique
// constraint on email_senders.alias arbitrates simultaneous saves.
async function takenAliases(tenantId: string, addresses: string[]) {
  const rows = await db
    .select({ alias: emailSenders.alias })
    .from(emailSenders)
    .where(and(ne(emailSenders.tenantId, tenantId), inArray(emailSenders.alias, addresses)));
  return new Set(rows.map((row) => row.alias));
}

export async function aliasAvailability(tenantId: string, local: string) {
  try {
    const address = aliasAddress(local.trim().toLowerCase());
    if (!(await takenAliases(tenantId, [address])).has(address)) return { available: true };
    return { available: false, message: "That address is taken. Try another name." };
  } catch (error) {
    if (error instanceof SenderError) return { available: false, message: error.message };
    throw error;
  }
}

export async function suggestAlias(tenantId: string, preferredBase?: string) {
  const [company] = preferredBase ? [] : await db
    .select({ name: companies.name })
    .from(companies)
    .where(eq(companies.tenantId, tenantId))
    .limit(1);
  const base =
    preferredBase || company?.name
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "business";
  const candidates = new Map<string, string>();
  // Check the natural name, short numbered alternatives and a fallback for
  // popular names in one indexed query, respecting the mailbox length limit.
  const suffixes = ["", ...Array.from({ length: 20 }, (_, i) => String(i + 1)), randomUUID().slice(0, 8)];
  for (const suffix of suffixes) {
    const local = base.slice(0, 64 - suffix.length) + suffix;
    try {
      candidates.set(aliasAddress(local), local);
    } catch (error) {
      if (!(error instanceof SenderError)) throw error;
    }
  }
  const taken = await takenAliases(tenantId, [...candidates.keys()]);
  for (const [address, local] of candidates) if (!taken.has(address)) return local;
  return "";
}

export function domainSetup(address: string): DomainSetup {
  const [local, domain] = address.split("@");
  const parsed = parse(domain, { allowPrivateDomains: true });
  if (
    !localPart.test(local) ||
    local.length > 64 ||
    !parsed.domain ||
    !parsed.isIcann ||
    parsed.hostname !== domain ||
    domain.length > 205 ||
    ["zendwise.com", platform()].some(
      (d) => domain === d || domain.endsWith("." + d) || d.endsWith("." + domain),
    )
  ) {
    throw new SenderError("Enter an address on a public domain you control, such as news@bakery.com.");
  }
  return {
    domain,
    address,
    scope: customerBackend().scope,
    ready: false,
    records: [
      {
        purpose: "Ownership",
        type: "TXT",
        name: "_zendwise." + domain,
        value: "zendwise-verification=" + randomUUID(),
      },
    ],
  };
}

type Row = typeof emailSenders.$inferSelect;
function settings(row?: Row): SenderSettings {
  const backend = customerBackend();
  const setup = row?.setup || null;
  return {
    platform: platform(),
    provider: backend.name,
    alias: row?.alias || null,
    mode: row?.mode || "default",
    setup:
      setup && setup.scope !== backend.scope
        ? {
            ...setup,
            scope: backend.scope,
            ready: false,
            identity: undefined,
            providerStatus: undefined,
            records: [setup.records[0]],
            checkedAt: undefined,
          }
        : setup,
  };
}

async function read(tenantId: string) {
  const [row] = await db.select().from(emailSenders).where(eq(emailSenders.tenantId, tenantId));
  return row;
}

export async function getSender(tenantId: string) {
  const row = await read(tenantId);
  const state = settings(row);
  if (row?.sesTenant) state.paused = await customerBackend().tenantPaused?.(tenantId);
  return state;
}

// Compare revisions after DNS and provider calls so a slow check cannot undo a
// disconnect, activate a replaced address or overwrite another administrator.
async function save(row: Row, next: SenderSettings, provision: boolean) {
  try {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(emailSenders)
        .set({
          alias: next.alias,
          mode: next.mode,
          setup: next.setup,
          revision: randomUUID(),
          claimedDomain: next.setup?.identity ? next.setup.domain : null,
        })
        .where(and(eq(emailSenders.tenantId, row.tenantId), eq(emailSenders.revision, row.revision)))
        .returning();
      if (!updated) throw new SenderError("Settings changed. Refresh and try again.", 409);
      // Hold the unique claim while associating the identity. A losing claim
      // must never grant a second SES tenant access to the same business domain.
      const backend = customerBackend();
      if (row.claimedDomain && !next.setup && row.setup?.scope === backend.scope && row.sesTenant)
        await backend.releaseDomain?.(row.tenantId, row.claimedDomain);
      if (provision && backend.ensureTenant) {
        const domain = next.mode === "domain" ? next.setup!.domain : platform();
        const sesTenant = await backend.ensureTenant(row.tenantId, domain);
        await tx.update(emailSenders).set({ sesTenant }).where(eq(emailSenders.tenantId, row.tenantId));
      }
      return settings(updated);
    });
  } catch (error: any) {
    if (error instanceof SendingPaused) throw new SenderError(error.message, 409);
    if ((error.cause?.code || error.code) === "23505")
      throw new SenderError("This address or domain is already in use.", 409);
    throw error;
  }
}

export async function updateSender(tenantId: string, action: z.infer<typeof senderAction>) {
  await db.insert(emailSenders).values({ tenantId }).onConflictDoNothing();
  const row = await read(tenantId);
  const next = settings(row);
  switch (action.action) {
    case "default":
      next.mode = "default";
      break;
    case "alias":
      next.alias = aliasAddress(action.local);
      next.mode = "alias";
      break;
    case "setup": {
      const draft = domainSetup(action.address);
      if (next.setup && next.setup.domain !== draft.domain)
        throw new SenderError("Disconnect your current domain before connecting another one.");
      if (next.mode === "domain" && next.setup?.address !== draft.address)
        throw new SenderError("Switch to a Zendwise address before changing your active business address.");
      next.setup = next.setup ? { ...next.setup, address: draft.address } : draft;
      break;
    }
    case "activate":
    case "check":
      if (!next.setup) throw new SenderError("Set up a domain first.");
      next.setup = await checkDomain(next.setup, customerBackend());
      if (action.action === "activate" && next.setup.ready) next.mode = "domain";
      break;
    case "disconnect":
      if (next.mode === "domain") next.mode = "default";
      next.setup = null;
      break;
  }
  const activate = action.action === "activate" && !!next.setup?.ready;
  return save(
    row,
    next,
    activate ||
      action.action === "alias" ||
      action.action === "default" ||
      (action.action === "disconnect" && row.mode === "domain"),
  );
}

// Opening the composer must not create a billable tenant.
export async function customerFromAddress(tenantId: string) {
  const state = settings(await read(tenantId));
  if (state.mode === "domain") return state.setup?.address;
  if (state.mode === "alias") return state.alias;
  return state.provider === "ses" ? "noreply@" + state.platform : null;
}

const refreshing = new Map<string, Promise<SenderSettings>>();
export async function deliveryRoute(tenantId: string): Promise<DeliveryRoute> {
  if (!tenantId) throw new SenderError("Missing tenant");
  const backend = customerBackend();
  const { scope } = backend;
  let row = await read(tenantId);
  if (backend.ensureTenant && !row?.sesTenant && (!row || row.mode === "default")) {
    // Existing accounts can send with the shared default before choosing a
    // vanity alias. Never reset a sender selected by another concurrent request.
    await db.insert(emailSenders).values({ tenantId }).onConflictDoNothing();
    row = await read(tenantId);
    if (row.mode === "default" && !row.sesTenant) {
      try {
        await save(row, settings(row), true);
      } catch (error) {
        if (!(error instanceof SenderError && error.status === 409)) throw error;
        const current = await read(tenantId);
        if (!current?.sesTenant) throw error;
      }
      row = await read(tenantId);
    }
  }
  const tenantName = backend.ensureTenant ? row?.sesTenant : undefined;
  if (backend.ensureTenant && tenantName !== sesTenantName(tenantId))
    throw new SenderError("Reconnect the customer sender before sending.", 409);
  const routing = { scope, tenantName: tenantName || undefined };
  let state = settings(row);
  const checkedAt = Date.parse(state.setup?.checkedAt || "") || 0;
  if (state.mode === "domain" && state.setup?.ready && Date.now() - checkedAt > 12 * 3600_000) {
    let pending = refreshing.get(tenantId);
    if (!pending) {
      pending = updateSender(tenantId, { action: "check" }).finally(() => refreshing.delete(tenantId));
      refreshing.set(tenantId, pending);
    }
    state = await pending;
  }
  if (state.mode === "domain") {
    if (!state.setup?.ready || state.setup.scope !== scope)
      throw new SenderError("Check your sending domain before sending.", 409);
    return { address: state.setup.address, ...routing };
  }
  if (state.mode === "alias") {
    if (!state.alias || aliasAddress(state.alias.split("@")[0]) !== state.alias)
      throw new SenderError("Update the sender alias before sending.", 409);
    return { address: state.alias, ...routing };
  }
  return { address: tenantName ? "noreply@" + platform() : null, ...routing };
}

function defaultFromAddress() {
  const from = process.env.EMAIL_FROM || "admin@zendwise.com";
  return composeAddress.parse(from.match(/<([^<>]+)>/)?.[1] || from);
}

async function requireIdentity(tenantId: string) {
  const account = await getAccountEmailIdentity(tenantId);
  if (!account?.fromName) throw new SenderError("Finish account setup before sending email.", 409);
  return account;
}

// Read-only snapshot for previews, card content and pending history. Delivery
// rechecks the active domain, provider and account after any scheduled wait.
export async function getCustomerEmailSender(tenantId: string) {
  const account = await requireIdentity(tenantId);
  const email = (await customerFromAddress(tenantId)) ?? defaultFromAddress();
  return { ...account, ...formatEmailSender(account.fromName, email) };
}

// Keep personal details used to render the message out of the worker response.
export async function accountForDelivery(tenantId: string) {
  const account = await requireIdentity(tenantId);
  const route = await deliveryRoute(tenantId);
  const sender: DeliverySender = {
    ...route,
    address: route.address ?? defaultFromAddress(),
    fromName: account.fromName,
    replyTo: account.replyTo,
  };
  return { account, sender };
}

export async function deliverySender(tenantId: string) {
  return (await accountForDelivery(tenantId)).sender;
}
