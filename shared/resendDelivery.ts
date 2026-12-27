// Keep the existing entry point for jobs, account mail and the form server.
// Only an authenticated sender lookup may override an application's From address.
import { customerBackend, mailBackend } from "./mail/backend";
import type { DeliverySender, Mail, MailBackend } from "./mail/types";

function prepareMessage(message: Mail, backend: MailBackend, sender?: DeliverySender): Mail {
  const from = message.from.trim();
  const named = /^(?:"(?:[^"\\]|\\.)*"\s*|[^"<>@,;:]+)<([^<>]+)>$/.exec(from);
  const mailbox = named?.[1] ?? from;
  const address = sender?.address ?? mailbox;
  const configured = [process.env.EMAIL_FROM, process.env.FROM_EMAIL].some(
    (value) => (value?.match(/<([^<>]+)>/)?.[1] || value)?.toLowerCase() === mailbox.toLowerCase(),
  );
  if (sender && sender.scope !== backend.scope) throw new Error("Email provider mismatch");
  if (sender && backend.name === "ses" && (!sender.address || !sender.tenantName))
    throw new Error("Missing SES customer sender or tenant");
  if (
    /[\x00-\x1f\x7f]/.test(message.from) ||
    /[\x00-\x1f\x7f]/.test(address) ||
    !/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@[a-z0-9.-]+$/i.test(mailbox) ||
    !/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@[a-z0-9.-]+$/i.test(address) ||
    (!sender?.address && !configured && !/^(admin|noreply|offers|greetings)@zendwise\.com$/i.test(mailbox))
  ) {
    throw new Error("Email must use a single approved @zendwise.com sender or verified address");
  }
  for (const [name, value] of Object.entries(message.headers ?? {})) {
    if (
      !/^[a-z0-9-]+$/i.test(name) ||
      /[\r\n]/.test(value) ||
      /^(from|sender|return-path|dkim-signature|resent-from|resent-sender)$/i.test(name)
    ) {
      throw new Error("Invalid or reserved email header");
    }
  }
  return { ...message, from: named ? from.slice(0, from.lastIndexOf("<")) + "<" + address + ">" : address };
}

export async function sendVerifiedEmail(
  message: Mail,
  key?: string,
  sender?: DeliverySender,
  apiKey?: string,
) {
  const backend = sender ? customerBackend() : mailBackend();
  return backend.send(prepareMessage(message, backend, sender), key, apiKey, sender?.tenantName);
}

export async function sendVerifiedBatch(messages: Mail[], key: string, sender?: DeliverySender) {
  const backend = sender ? customerBackend() : mailBackend();
  const prepared = messages.map((message) => prepareMessage(message, backend, sender));
  if (backend.batch) return backend.batch(prepared, key);
  // Personalized SES sends must retain individual outcomes after a partial failure.
  const results: { id: string; error?: string }[] = [];
  for (const [i, message] of prepared.entries()) {
    try {
      const result = await backend.send(message, key + "/" + i, undefined, sender?.tenantName);
      if (result.error) throw new Error(result.error.message);
      results.push(result.data);
    } catch (error) {
      results.push({ id: "", error: error instanceof Error ? error.message : "Delivery failed" });
    }
  }
  return results;
}
