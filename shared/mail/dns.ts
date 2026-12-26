import { Resolver } from "node:dns/promises";
import type { DnsRecord, DomainSetup, MailBackend } from "./types";

type Dns = Pick<Resolver, "resolveTxt" | "resolveMx" | "resolveCname" | "resolve4" | "resolve6">;
const resolver = new Resolver({ timeout: 3000, tries: 2 });
const host = (value: string) => value.toLowerCase().replace(/\.$/, "");
const missing = (error: unknown) => ["ENODATA", "ENOTFOUND"].includes((error as NodeJS.ErrnoException).code || "");

export async function checkRecord(record: DnsRecord, dns: Dns = resolver): Promise<DnsRecord> {
  let status: DnsRecord["status"];
  try {
    const name = record.name + ".";
    let match: boolean;
    let count: number;
    if (record.type === "MX") {
      const values = await dns.resolveMx(name);
      count = values.length;
      match =
        count === 1 && values[0].priority === record.priority && host(values[0].exchange) === host(record.value);
    } else if (record.type === "CNAME") {
      const values = await dns.resolveCname(name);
      count = values.length;
      match = count === 1 && host(values[0]) === host(record.value);
    } else {
      const values = (await dns.resolveTxt(name)).map((parts) => parts.join(""));
      count = values.length;
      if (record.purpose === "SPF") {
        const spf = values.filter((value) => /^v=spf1(\s|$)/i.test(value));
        const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
        match = spf.length === 1 && normalize(spf[0]) === normalize(record.value);
      } else {
        match = values.includes(record.value) && (record.purpose !== "DKIM" || count === 1);
      }
    }
    status = match ? "matched" : count ? "different" : "missing";
  } catch (error) {
    status = missing(error) ? "missing" : "unavailable";
  }
  return { ...record, status };
}

async function incomingMx(domain: string, dns: Dns) {
  try {
    const servers = (await dns.resolveMx(domain + "."))
      .filter((mx) => host(mx.exchange))
      .sort((a, b) => a.priority - b.priority);
    const exchanges = servers.map((mx) => mx.priority + " " + host(mx.exchange));
    // Test DNS resolution only. Never connect to customer-supplied hosts.
    const results = await Promise.all(
      servers.slice(0, 10).map(async (mx) => {
        const name = host(mx.exchange) + ".";
        const addresses = await Promise.allSettled([dns.resolve4(name), dns.resolve6(name)]);
        return addresses.some((result) => result.status === "fulfilled" && result.value.length)
          ? null
          : host(mx.exchange);
      }),
    );
    return { exchanges, unresolved: results.filter((name): name is string => !!name), unavailable: false };
  } catch (error) {
    return { exchanges: [], unresolved: [], unavailable: !missing(error) };
  }
}

export async function checkProvider(domain: string, backend: MailBackend, id?: string, dns: Dns = resolver) {
  const info = await backend.inspect(domain, id);
  // Never offer an apex MX record, even if the provider supports inbound email.
  if (
    !info.records.some((r) => r.purpose === "DKIM") ||
    !info.records.some((r) => r.type === "MX") ||
    !info.records.some((r) => r.purpose === "SPF") ||
    info.records.some((r) => !r.name.endsWith("." + domain) || !r.value || r.name.length > 253)
  ) {
    throw new Error("Incomplete sending records");
  }
  const records = await Promise.all(info.records.map((record) => checkRecord(record, dns)));
  const matched = records.every((r) => r.status === "matched");
  if (matched && !info.ready && info.status !== "pending") await backend.verify?.(info.id);
  return { identity: info.id, providerStatus: info.status, records, ready: info.ready && matched };
}

export async function checkDomain(
  setup: DomainSetup,
  backend: MailBackend,
  dns: Dns = resolver,
): Promise<DomainSetup> {
  const [ownership, incoming] = await Promise.all([
    checkRecord(setup.records[0], dns),
    incomingMx(setup.domain, dns),
  ]);
  const checkedAt = new Date().toISOString();
  if (ownership.status !== "matched") {
    return {
      ...setup,
      checkedAt,
      incoming,
      ready: false,
      records: [ownership, ...setup.records.slice(1).map((r) => ({ ...r, status: undefined }))],
    };
  }
  const info = await checkProvider(setup.domain, backend, setup.identity, dns);
  return { ...setup, ...info, checkedAt, incoming, records: [ownership, ...info.records] };
}
