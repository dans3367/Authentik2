import { createHmac } from "node:crypto";
import { sesTenantName } from "./sesTenants";
import type { DeliverySender } from "./types";

// Resolve after scheduled waits. Never take authority from message tags,
// arbitrary metadata, or a caller-supplied callback URL.
export async function workerSender(tenantId: string): Promise<DeliverySender> {
  const secret = process.env.INTERNAL_SERVICE_SECRET;
  if (!secret || !tenantId) throw new Error("Missing sender lookup configuration");
  const body = JSON.stringify({ tenantId, action: "delivery-sender" });
  const timestamp = String(Date.now());
  const response = await fetch(
    new URL("/api/internal/delivery-sender", process.env.API_URL || "http://localhost:5002"),
    {
      method: "POST",
      body,
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        "x-internal-service": "trigger.dev",
        "x-internal-timestamp": timestamp,
        "x-internal-signature": createHmac("sha256", secret)
          .update(timestamp + "." + body)
          .digest("hex"),
      },
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!response.ok) throw new Error("Sender lookup failed (" + response.status + ")");
  const sender = await response.json();
  if (![sender?.scope, sender?.address, sender?.fromName, sender?.replyTo].every(
    value => typeof value === "string" && value.trim() && !/[\x00-\x1f\x7f]/.test(value),
  )) throw new Error("Invalid sender lookup");
  if (sender.scope.startsWith("ses:") && sender.tenantName !== sesTenantName(tenantId))
    throw new Error("Customer sender does not match the requested account");
  return sender;
}
