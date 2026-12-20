import { Resend, type CreateEmailOptions } from "resend";

// All outbound paths use the same verified Resend domain, including queued
// jobs and the standalone form server. External addresses belong in Reply-To.
function validateMessage(message: CreateEmailOptions) {
  const from = message.from.trim();
  // Accept one bare mailbox or one display name with a bracketed mailbox.
  const named = /^(?:"(?:[^"\\]|\\.)*"\s*|[^"<>@,;:]+)<([^<>]+)>$/.exec(from);
  if (/[\x00-\x1f\x7f]/.test(message.from) ||
      !/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@zendwise\.com$/i.test(named?.[1] ?? from)) {
    throw new Error("Email must use a single @zendwise.com sender");
  }
  for (const [name, value] of Object.entries(message.headers ?? {})) {
    if (!/^[a-z0-9-]+$/i.test(name) || /[\r\n]/.test(value) ||
        /^(from|sender|return-path|dkim-signature|resent-from|resent-sender)$/i.test(name)) {
      throw new Error("Invalid or reserved email header");
    }
  }
}

function client(apiKey = process.env.RESEND_API_KEY) {
  if (!apiKey) throw new Error("Email delivery requires RESEND_API_KEY");
  return new Resend(apiKey);
}

export async function sendVerifiedEmail(message: CreateEmailOptions, idempotencyKey?: string, apiKey?: string) {
  validateMessage(message);
  const result = await client(apiKey).emails.send(message, { idempotencyKey });
  if (!result.error && !result.data?.id) throw new Error("Resend returned no email ID");
  return result;
}

export async function sendVerifiedBatch(messages: CreateEmailOptions[], idempotencyKey: string) {
  messages.forEach(validateMessage);
  const { data, error } = await client().batch.send(messages, { idempotencyKey });
  if (error) throw new Error(error.message);
  if (data?.data?.length !== messages.length || data.data.some(item => !item?.id)) {
    throw new Error("Resend returned incomplete batch message IDs");
  }
  return data.data;
}
