import { and, eq, gt, sql } from "drizzle-orm";
import { generateRequestDetails, sendNotification } from "web-push";
import { z } from "zod";
import { betterAuthSession as sessions, loyaltyPushSubscriptions as devices,
  loyaltyPrograms, loyaltyMembers, loyaltyStampRequests as requests } from "@shared/schema";
import { db } from "../db";
import { getEffectivePermissions, getMembership } from "../middleware/auth-middleware";

// Never let a browser turn the push sender into an arbitrary outbound HTTP client.
const pushEndpoint = z.string().max(2048).url().refine(value => {
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return false;
  const host = url.hostname;
  return host === "fcm.googleapis.com" || host === "updates.push.services.mozilla.com"
    || host === "push.apple.com" || host.endsWith(".push.apple.com") || host.endsWith(".notify.windows.com");
});
export const deviceInput = z.object({ endpoint: pushEndpoint });
export const subscriptionInput = deviceInput.extend({
  keys: z.object({ p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/), auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/) }),
});

function vapid() {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
  if (publicKey && privateKey && subject && /^(mailto:|https:\/\/)/.test(subject)) return { publicKey, privateKey, subject };
}

export function publicPushKey() {
  return vapid()?.publicKey ?? null;
}

export function validSubscription(subscription: z.infer<typeof subscriptionInput>) {
  try {
    // Validate the browser's encryption keys locally before saving them.
    generateRequestDetails(subscription, "validate", { vapidDetails: vapid() });
    return true;
  } catch { return false; }
}

export const pushTransport = { send: sendNotification };

export async function notifyStampRequest(requestId: string) {
  const vapidDetails = vapid();
  if (!vapidDetails) return;
  const rows = await db.select({ device: devices }).from(devices)
    .innerJoin(sessions, and(eq(sessions.id, devices.sessionId), eq(sessions.userId, devices.userId)))
    .innerJoin(loyaltyPrograms, eq(loyaltyPrograms.tenantId, devices.tenantId))
    .innerJoin(loyaltyMembers, eq(loyaltyMembers.programId, loyaltyPrograms.id))
    .innerJoin(requests, eq(requests.memberId, loyaltyMembers.id))
    .where(and(eq(requests.id, requestId), eq(requests.status, "pending"), eq(loyaltyPrograms.active, true),
      gt(sessions.expiresAt, sql`now()`)));
  await Promise.all(rows.map(async ({ device }) => {
    try {
      const { tenantId } = device;
      const member = await getMembership(device.userId);
      if (!member?.isActive || !member.tenantActive || !member.validOwner || member.deletionScheduledAt ||
        member.tenantId !== tenantId || !(await getEffectivePermissions(member.role, tenantId))["loyalty.checkout"]) return;
      const { endpoint, p256dh, auth } = device;
      if (!pushEndpoint.safeParse(endpoint).success) return;
      // Never send customer data or a usable checkout credential to the lock screen.
      await pushTransport.send({ endpoint, keys: { p256dh, auth } },
        JSON.stringify({ requestId, language: member.language === "es" ? "es" : "en" }),
        { vapidDetails, TTL: 120, urgency: "high", timeout: 8000 });
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await db.delete(devices).where(eq(devices.id, device.id));
      } else {
        console.warn("Stamp push delivery failed", status ?? "unavailable");
      }
    }
  }));
}
