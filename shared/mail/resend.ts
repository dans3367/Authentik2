import { Resend, type CreateEmailOptions, type GetDomainResponseSuccess } from "resend";
import type { DnsRecord, MailBackend } from "./types";

function client(apiKey = process.env.RESEND_API_KEY) {
  if (!apiKey) throw new Error("Email delivery requires RESEND_API_KEY");
  return new Resend(apiKey);
}

// Use the paginated REST endpoint so a lost create response or a reconnect
// can recover an existing identity without deleting it or rotating DKIM.
async function request<T>(path: string, body?: object): Promise<T> {
  const key = process.env.RESEND_DOMAIN_API_KEY || process.env.RESEND_API_KEY;
  if (!key) throw new Error("Missing Resend domain credentials");
  const response = await fetch("https://api.resend.com/domains" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Resend domain request failed (" + response.status + ")");
  return response.json();
}

async function findOrCreate(name: string) {
  let after = "";
  do {
    const page = await request<{ data: { id: string; name: string }[]; has_more: boolean }>(
      "?limit=100" + (after ? "&after=" + encodeURIComponent(after) : ""),
    );
    const existing = page.data.find((item) => item.name.toLowerCase() === name);
    if (existing) return request<GetDomainResponseSuccess>("/" + existing.id);
    after = page.has_more ? page.data.at(-1)?.id || "" : "";
  } while (after);
  return request<GetDomainResponseSuccess>("", { name });
}

// The API may return full names, or names relative to the DNS zone
// (send.shop for shop.example.com). Avoid repeating a subdomain.
function absoluteHost(host: string, domain: string) {
  if (!host || host === "@" || host === domain) throw new Error("Unexpected root sending record");
  if (host.endsWith("." + domain)) return host;
  const labels = domain.split(".");
  for (let n = labels.length - 2; n > 0; n--) {
    if (host.endsWith("." + labels.slice(0, n).join("."))) {
      return host + "." + labels.slice(n).join(".");
    }
  }
  return host + "." + domain;
}

export const resend: MailBackend = {
  name: "resend",
  scope: "resend",
  async inspect(domain, id) {
    const result = id ? await request<GetDomainResponseSuccess>("/" + id) : await findOrCreate(domain);
    if (result.name.toLowerCase() !== domain || !result.id) throw new Error("Wrong Resend domain");
    const records: DnsRecord[] = result.records
      .filter((r) => r.record === "DKIM" || r.record === "SPF")
      .map((r) => {
        const host = r.name.toLowerCase().replace(/\.$/, "");
        const name = absoluteHost(host, domain);
        return {
          name,
          type: r.type,
          value: r.value.replace(/^"(.*)"$/, "$1"),
          purpose: r.type === "MX" ? "Return path" : r.record,
          ...(r.type === "MX" && { priority: r.priority ?? 10 }),
        };
      });
    const sending = (result as { capabilities?: { sending?: string } }).capabilities?.sending;
    return {
      id: result.id,
      records,
      status: result.status,
      ready: result.status === "verified" && sending !== "disabled",
    };
  },
  async verify(id) {
    await request("/" + id + "/verify", {});
  },
  async send(message, idempotencyKey, apiKey) {
    const api = client(apiKey);
    const { attachments, replyTo, ...fields } = message;
    // Resend 4.8 serializes inline IDs as inline_content_id. Use the documented
    // content_id field for embedded images while retaining SDK retries' key.
    const result = attachments?.some(file => file.contentId)
      ? await api.post<{ id: string }>("/emails", {
          ...fields,
          reply_to: replyTo,
          attachments: attachments.map(({ filename, content, contentType, contentId }) => ({
            filename,
            content: Buffer.isBuffer(content) ? content.toString("base64") : content,
            content_type: contentType,
            content_id: contentId,
          })),
        }, { idempotencyKey })
      : await api.emails.send(message as CreateEmailOptions, { idempotencyKey });
    if (!result.error && !result.data?.id) throw new Error("Resend returned no email ID");
    return result;
  },
  async batch(messages, idempotencyKey) {
    const { data, error } = await client().batch.send(messages as CreateEmailOptions[], { idempotencyKey });
    if (error) throw new Error(error.message);
    if (data?.data?.length !== messages.length || data.data.some((item) => !item?.id)) {
      throw new Error("Resend returned incomplete batch message IDs");
    }
    return data.data;
  },
};
