// Keep the existing entry point for jobs, account mail and the form server.
// Only an authenticated sender lookup may override an application's From address.
import { formatEmailSender } from "./customerEmailSender";
import { composeAddress } from "./emailCompose";
import { customerBackend, mailBackend } from "./mail/backend";
import type { DeliverySender, Mail, MailBackend } from "./mail/types";

function prepareMessage(message: Mail, backend: MailBackend, sender?: DeliverySender): Mail {
  // Jobs queued before a profile change can contain stale headers. Use only
  // the authenticated lookup for all three customer-facing sender fields.
  const from = sender ? formatEmailSender(sender.fromName, sender.address).from : message.from.trim();
  const named = /^(?:"(?:[^"\\]|\\.)*"\s*|[^"<>@,;:]+)<([^<>]+)>$/.exec(from);
  const mailbox = named?.[1] ?? from;
  const configured = [process.env.EMAIL_FROM, process.env.FROM_EMAIL].some(
    (value) => (value?.match(/<([^<>]+)>/)?.[1] || value)?.toLowerCase() === mailbox.toLowerCase(),
  );
  if (sender && sender.scope !== backend.scope) throw new Error("Email provider mismatch");
  if (sender && backend.name === "ses" && (!sender.address || !sender.tenantName))
    throw new Error("Missing SES customer sender or tenant");
  if (
    /[\x00-\x1f\x7f]/.test(sender ? from : message.from) ||
    (sender && (!sender.fromName.trim() || !composeAddress.safeParse(sender.replyTo).success)) ||
    !/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@[a-z0-9.-]+$/i.test(mailbox) ||
    (sender && mailbox !== sender.address) ||
    (!sender?.address && !configured && !/^(admin|noreply|offers|greetings)@zendwise\.com$/i.test(mailbox))
  ) {
    throw new Error("Email must use a single approved @zendwise.com sender or verified address");
  }
  for (const [name, value] of Object.entries(message.headers ?? {})) {
    if (
      !/^[a-z0-9-]+$/i.test(name) ||
      /[\r\n]/.test(value) ||
      /^(from|reply-to|sender|return-path|dkim-signature|resent-from|resent-sender)$/i.test(name)
    ) {
      throw new Error("Invalid or reserved email header");
    }
  }
  return { ...message, from, ...(sender && { replyTo: sender.replyTo }) };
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
