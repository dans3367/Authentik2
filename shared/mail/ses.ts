import {
  type GetEmailIdentityCommandOutput,
  SESv2Client,
  CreateEmailIdentityCommand,
  GetEmailIdentityCommand,
  PutEmailIdentityMailFromAttributesCommand,
  SendEmailCommand,
} from "@aws-sdk/client-sesv2";
import type { MailBackend, DnsRecord } from "./types";

const addresses = (value?: string | string[]) => (typeof value === "string" ? [value] : value);
const body = (value?: string) => (value ? { Data: value, Charset: "UTF-8" } : undefined);

// SES requires MIME encoded words for non-ASCII display names. Split only at
// Unicode character boundaries so each encoded word stays within 75 bytes.
function sesFrom(from: string) {
  const start = from.lastIndexOf("<");
  if (start < 0 || !/[^\x00-\x7f]/.test(from)) return from;
  const name = from
    .slice(0, start)
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .replace(/\\(["\\])/g, "$1");
  const chunks = [""];
  for (const char of name) {
    if (Buffer.byteLength(chunks[chunks.length - 1] + char) > 45) chunks.push("");
    chunks[chunks.length - 1] += char;
  }
  return (
    chunks.map((chunk) => "=?UTF-8?B?" + Buffer.from(chunk).toString("base64") + "?=").join(" ") +
    " " +
    from.slice(start)
  );
}

export function sesBackend(region: string, client: Pick<SESv2Client, "send">): MailBackend {
  return {
    name: "ses",
    scope: "ses:" + region,
    async inspect(domain, id) {
      const input = { EmailIdentity: domain };
      const mailFrom = "bounce." + domain;
      let identity: GetEmailIdentityCommandOutput;
      try {
        identity = await client.send(new GetEmailIdentityCommand(input));
      } catch (error) {
        if (id || !(error instanceof Error) || error.name !== "NotFoundException") throw error;
        identity = await client.send(new CreateEmailIdentityCommand(input));
      }
      const dkim = identity.DkimAttributes;
      if (dkim?.Tokens?.length !== 3) throw new Error("SES requires Easy DKIM");
      const mail = identity.MailFromAttributes;
      if (mail?.MailFromDomain && mail.MailFromDomain !== mailFrom) {
        throw new Error("SES identity already uses a different MAIL FROM domain");
      }
      if (!mail?.MailFromDomain || mail.BehaviorOnMxFailure !== "REJECT_MESSAGE") {
        await client.send(
          new PutEmailIdentityMailFromAttributesCommand({
            ...input,
            MailFromDomain: mailFrom,
            BehaviorOnMxFailure: "REJECT_MESSAGE",
          }),
        );
      }
      const records: DnsRecord[] = dkim.Tokens.map((token) => ({
        type: "CNAME",
        purpose: "DKIM",
        name: token + "._domainkey." + domain,
        value: token + "." + (dkim.SigningHostedZone || "dkim.amazonses.com"),
      }));
      records.push(
        { type: "TXT", purpose: "SPF", name: mailFrom, value: "v=spf1 include:amazonses.com ~all" },
        {
          type: "MX",
          purpose: "Return path",
          name: mailFrom,
          priority: 10,
          value: "feedback-smtp." + region + ".amazonses.com",
        },
      );
      const ready =
        !!identity.VerifiedForSendingStatus &&
        !!dkim.SigningEnabled &&
        dkim.Status === "SUCCESS" &&
        mail?.MailFromDomainStatus === "SUCCESS";
      return {
        id: domain,
        records,
        ready,
        status: ready
          ? "verified"
          : "DKIM " + dkim.Status + " · MAIL FROM " + (mail?.MailFromDomainStatus || "PENDING"),
      };
    },
    async send(message) {
      const result = await client.send(
        new SendEmailCommand({
          FromEmailAddress: sesFrom(message.from),
          Destination: {
            ToAddresses: addresses(message.to),
            CcAddresses: addresses(message.cc),
            BccAddresses: addresses(message.bcc),
          },
          ReplyToAddresses: addresses(message.replyTo),
          ConfigurationSetName: process.env.AWS_SES_CONFIGURATION_SET || undefined,
          EmailTags: message.tags?.map((tag) => ({ Name: tag.name, Value: tag.value })),
          Content: {
            Simple: {
              Subject: body(message.subject),
              Body: { Html: body(message.html), Text: body(message.text) },
              Headers: Object.entries(message.headers || {}).map(([Name, Value]) => ({ Name, Value })),
              Attachments: message.attachments?.map((file) => ({
                FileName: file.filename,
                ContentType: file.contentType,
                ContentDisposition: "ATTACHMENT",
                RawContent: typeof file.content === "string" ? Buffer.from(file.content, "base64") : file.content,
              })),
            },
          },
        }),
      );
      if (!result.MessageId) throw new Error("SES returned no email ID");
      return { data: { id: result.MessageId }, error: null };
    },
  };
}

export function sesClient(region = process.env.AWS_SES_REGION || process.env.AWS_REGION) {
  const accessKeyId = process.env.AWS_SES_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SES_SECRET_ACCESS_KEY;
  if (!!accessKeyId !== !!secretAccessKey) throw new Error("Incomplete SES credentials");
  return new SESv2Client({
    region,
    maxAttempts: 1,
    credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
  });
}

let cached: MailBackend | undefined;
export function ses() {
  const region = process.env.AWS_SES_REGION || process.env.AWS_REGION;
  if (!region) throw new Error("Email delivery requires AWS_SES_REGION");
  if (cached?.scope !== "ses:" + region) {
    // SES SendEmail has no idempotency key. Avoid replaying an ambiguous send.
    cached = sesBackend(region, sesClient(region));
  }
  return cached;
}
