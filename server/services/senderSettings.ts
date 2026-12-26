import { randomUUID } from "node:crypto";
import { eq, and } from "drizzle-orm";
import { parse } from "tldts";
import { z } from "zod";
import { db } from "../db";
import { emailSenders } from "../../shared/schema";
import { mailBackend } from "../../shared/mail/backend";
import { checkDomain } from "../../shared/mail/dns";
import type { DeliverySender, DomainSetup, SenderSettings } from "../../shared/mail/types";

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

const platform = () => (process.env.EMAIL_ALIAS_DOMAIN || "zendwise.com").trim().toLowerCase();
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
    ["zendwise.com", platform()].some((d) => domain === d || domain.endsWith("." + d) || d.endsWith("." + domain))
  ) {
    throw new SenderError("Enter an address on a public domain you control, such as news@bakery.com.");
  }
  return {
    domain,
    address,
    scope: mailBackend().scope,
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
  const backend = mailBackend();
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
  return settings(await read(tenantId));
}

// Compare revisions after DNS and provider calls so a slow check cannot undo a
// disconnect, activate a replaced address or overwrite another administrator.
async function save(row: Row, next: SenderSettings) {
  try {
    const [updated] = await db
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
    return settings(updated);
  } catch (error: any) {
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
      next.setup = next.setup ? { ...next.setup, address: draft.address } : draft;
      break;
    }
    case "activate":
    case "check":
      if (!next.setup) throw new SenderError("Set up a domain first.");
      next.setup = await checkDomain(next.setup, mailBackend());
      if (action.action === "activate" && next.setup.ready) next.mode = "domain";
      break;
    case "disconnect":
      if (next.mode === "domain") next.mode = "default";
      next.setup = null;
      break;
  }
  return save(row, next);
}

const refreshing = new Map<string, Promise<SenderSettings>>();
export async function deliverySender(tenantId: string): Promise<DeliverySender> {
  if (!tenantId) throw new SenderError("Missing tenant");
  let state = await getSender(tenantId);
  const scope = mailBackend().scope;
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
    return { address: state.setup.address, scope };
  }
  if (state.mode === "alias") {
    if (!state.alias || aliasAddress(state.alias.split("@")[0]) !== state.alias)
      throw new SenderError("Update the sender alias before sending.", 409);
    return { address: state.alias, scope };
  }
  return { address: null, scope };
}
