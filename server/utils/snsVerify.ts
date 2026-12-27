import { createVerify } from "node:crypto";

/**
 * Amazon SNS message signature verification.
 * https://docs.aws.amazon.com/sns/latest/dg/sns-verify-signature-of-message.html
 *
 * Without this, anyone can POST forged bounce/complaint events to the SES
 * webhook (globally suppressing arbitrary addresses) or make the server fetch
 * an arbitrary SubscribeURL.
 */

const SNS_HOST = /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/;
const CERT_TTL_MS = 60 * 60 * 1000;
const certCache = new Map<string, { pem: string; fetchedAt: number }>();

export function isAwsSnsUrl(raw: unknown, pathSuffix?: string): raw is string {
  if (typeof raw !== "string" || !URL.canParse(raw)) return false;
  const url = new URL(raw);
  return (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    url.port === "" &&
    SNS_HOST.test(url.hostname) &&
    (!pathSuffix || url.pathname.endsWith(pathSuffix))
  );
}

function stringToSign(msg: Record<string, any>): string | null {
  const keys =
    msg.Type === "Notification"
      ? ["Message", "MessageId", "Subject", "Timestamp", "TopicArn", "Type"]
      : msg.Type === "SubscriptionConfirmation" || msg.Type === "UnsubscribeConfirmation"
        ? ["Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"]
        : null;
  if (!keys) return null;
  let out = "";
  for (const key of keys) {
    if (msg[key] === undefined) {
      if (key === "Subject") continue; // Subject is optional on notifications
      return null;
    }
    if (typeof msg[key] !== "string") return null;
    out += `${key}\n${msg[key]}\n`;
  }
  return out;
}

async function getCert(url: string): Promise<string> {
  const hit = certCache.get(url);
  if (hit && Date.now() - hit.fetchedAt < CERT_TTL_MS) return hit.pem;
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`SNS cert fetch failed: ${res.status}`);
  const pem = await res.text();
  if (!pem.includes("BEGIN CERTIFICATE") || pem.length > 16_384) throw new Error("Invalid SNS cert");
  certCache.set(url, { pem, fetchedAt: Date.now() });
  return pem;
}

function allowedTopic(topicArn: unknown): boolean {
  const allow = (process.env.SES_SNS_TOPIC_ARNS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (process.env.SES_CUSTOMER_SNS_TOPIC_ARN) allow.push(process.env.SES_CUSTOMER_SNS_TOPIC_ARN);
  return allow.length === 0 || (typeof topicArn === "string" && allow.includes(topicArn));
}

/** Returns true only for a genuine, AWS-signed SNS message from an allowed topic. */
export async function verifySnsMessage(msg: Record<string, any>): Promise<boolean> {
  if (!msg || typeof msg !== "object") return false;
  if (!allowedTopic(msg.TopicArn)) return false;
  if (!isAwsSnsUrl(msg.SigningCertURL, ".pem")) return false;
  const algorithm = msg.SignatureVersion === "1" ? "RSA-SHA1" : msg.SignatureVersion === "2" ? "RSA-SHA256" : null;
  if (!algorithm || typeof msg.Signature !== "string") return false;
  const payload = stringToSign(msg);
  if (!payload) return false;
  try {
    const pem = await getCert(msg.SigningCertURL);
    return createVerify(algorithm).update(payload, "utf8").verify(pem, msg.Signature, "base64");
  } catch (err) {
    console.error("[SNS] Signature verification error:", err instanceof Error ? err.message : err);
    return false;
  }
}
