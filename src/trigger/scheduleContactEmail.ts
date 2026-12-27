import { customerBackend } from "../../shared/mail/backend";
import { workerSender } from "../../shared/mail/workerSender";
import { task, wait, logger, retry } from "@trigger.dev/sdk/v3";
import { sendVerifiedEmail } from "../../shared/resendDelivery";
import { z } from "zod";
import { DB_RETRY_CONFIG, dbConnectionCatchError } from "./retryStrategy";

const MAX_SCHEDULE_DELAY_MS = 30 * 24 * 60 * 60 * 1000;

const emailAttachmentSchema = z.object({
  filename: z.string(),
  content: z.string(), // base64 encoded
  contentType: z.string(),
});

const scheduleContactEmailPayloadSchema = z.object({
  to: z.string().email(),
  subject: z.string(),
  html: z.string(),
  text: z.string().optional(),
  from: z.string().optional(),
  replyTo: z.string().optional(),
  // The UTC ISO string at which the email should be sent
  scheduledForUTC: z.string(),
  // Original timezone the user selected (for logging/display)
  timezone: z.string().optional(),
  // Metadata for tracking
  contactId: z.string(),
  tenantId: z.string(),
  scheduledBy: z.string().optional(),
  emailTrackingId: z.string().min(1),
  // Attachments (base64 encoded)
  attachments: z.array(emailAttachmentSchema).optional(),
});

export type ScheduleContactEmailPayload = z.infer<typeof scheduleContactEmailPayloadSchema>;

/**
 * Schedule a B2C contact email for future delivery at a specific time.
 * The scheduledForUTC field must already be converted to UTC by the backend.
 * Uses wait.until to pause until the scheduled time, then resolves the current customer sender.
 */
export const scheduleContactEmailTask = task({
  id: "schedule-contact-email",
  // Allow scheduling up to 30 days out
  maxDuration: 2592000,
  retry: DB_RETRY_CONFIG,
  catchError: dbConnectionCatchError,
  // Only a permanent failure should close the task. A transient provider or
  // validation failure can still succeed on the next Trigger attempt.
  onFailure: async ({ payload, error }: { payload: ScheduleContactEmailPayload; error: unknown }) => {
    if (payload?.emailTrackingId) {
      await finalizeStatus(payload, 'failed', error instanceof Error ? error.message : String(error));
    }
  },
  run: async (payload: ScheduleContactEmailPayload, { ctx }) => {
    const data = scheduleContactEmailPayloadSchema.parse(payload);

    const scheduledDate = new Date(data.scheduledForUTC);
    if (isNaN(scheduledDate.getTime())) {
      throw new Error("Invalid scheduledForUTC date");
    }

    const now = new Date();
    const delayMs = scheduledDate.getTime() - now.getTime();
    if (delayMs > MAX_SCHEDULE_DELAY_MS) {
      throw new Error("Scheduled contact emails must be sent within 30 days");
    }

    logger.info("Schedule contact email task started", {
      to: data.to,
      subject: data.subject,
      scheduledForUTC: data.scheduledForUTC,
      timezone: data.timezone,
      delayMs,
      contactId: data.contactId,
      tenantId: data.tenantId,
    });

    // Wait until the scheduled time
    if (delayMs > 0) {
      logger.info(`Waiting until ${scheduledDate.toISOString()} (${data.timezone || 'UTC'})`, {
        delaySeconds: Math.round(delayMs / 1000),
      });
      await wait.until({ date: scheduledDate });
    } else {
      logger.warn("Scheduled time is in the past or now, sending immediately", {
        scheduledForUTC: data.scheduledForUTC,
        now: now.toISOString(),
      });
    }

    logger.info("Scheduled time reached, validating customer email", {
      to: data.to,
      subject: data.subject,
    });

    const validation = await validateScheduledContactEmail(data);
    if (!validation.allowed) {
      const reason = validation.reason || "suppressed";
      logger.warn("Scheduled contact email blocked by pre-send validation", {
        to: data.to,
        subject: data.subject,
        contactId: data.contactId,
        tenantId: data.tenantId,
        reason,
      });
      await finalizeStatus(data, 'suppressed', reason);
      return {
        success: false,
        blocked: true,
        reason,
        to: data.to,
        subject: data.subject,
        contactId: data.contactId,
        tenantId: data.tenantId,
        blockedAt: new Date().toISOString(),
      };
    }

    const claim = await notifyBackend({ emailTrackingId: data.emailTrackingId, status: 'pending' });
    if (claim?.skipped) {
      logger.info("Scheduled send already finalized", { status: claim.status });
      return { success: claim.status === 'sent' || claim.status === 'delivered', skipped: true };
    }

    const sender = await workerSender(data.tenantId);
    const { data: emailData, error } = await sendVerifiedEmail({
      from: data.from || process.env.EMAIL_FROM || "admin@zendwise.com",
      to: data.to,
      subject: data.subject,
      html: data.html,
      text: data.text,
      replyTo: data.replyTo,
      tags: [
        { name: "type", value: "scheduled-b2c" },
        { name: "contactId", value: data.contactId },
        { name: "tenantId", value: data.tenantId },
      ],
      attachments: data.attachments?.length ? data.attachments : undefined,
    }, ctx.run.id, sender);

    if (error) throw new Error(error.message);

    // The provider accepted this message. Retry only the signed callback, never
    // report a send failure or re-enter the provider call for a tracking error.
    const sentAt = new Date().toISOString();
    const backendSynced = await finalizeStatus(data, 'sent', undefined, emailData.id, sender.address ?? undefined);
    return {
      success: true, backendSynced, emailId: emailData.id, to: data.to, subject: data.subject,
      contactId: data.contactId, tenantId: data.tenantId, sentAt,
    };
  },
});

/**
 * Helper to generate HMAC signature for internal service calls
 */
async function signInternal(body: Record<string, any>, secret: string) {
  const { createHmac } = await import('crypto');
  const timestamp = Date.now();
  const signaturePayload = `${timestamp}.${JSON.stringify(body)}`;
  const signature = createHmac('sha256', secret).update(signaturePayload).digest('hex');
  return { timestamp, signature };
}

async function validateScheduledContactEmail(data: ScheduleContactEmailPayload): Promise<{
  allowed: boolean;
  reason?: string;
}> {
  const apiUrl = process.env.API_URL || 'http://localhost:5002';
  const secret = process.env.INTERNAL_SERVICE_SECRET;

  if (!secret) {
    throw new Error("INTERNAL_SERVICE_SECRET not configured; refusing to send scheduled contact email without pre-send validation");
  }

  const body: Record<string, any> = {
    tenantId: data.tenantId,
    contactId: data.contactId,
    recipientEmail: data.to,
    emailTrackingId: data.emailTrackingId || null,
  };

  const { timestamp, signature } = await signInternal(body, secret);
  const response = await fetch(`${apiUrl}/api/internal/validate-scheduled-contact-email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-service': 'trigger.dev',
      'x-internal-timestamp': timestamp.toString(),
      'x-internal-signature': signature,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Internal API error validating scheduled contact email: ${response.status}`);
  }

  const result = await response.json() as { allowed?: boolean; reason?: string };
  return {
    allowed: result.allowed === true,
    reason: result.reason,
  };
}

type StatusUpdate = {
  emailTrackingId: string;
  status: 'sent' | 'failed' | 'suppressed';
  providerMessageId?: string;
  errorMessage?: string;
  scheduledForUTC: string;
  timezone?: string;
  occurredAt: string;
};

// A prolonged backend outage must never put the original email back in the
// queue. This recovery task carries only tracking data and cannot send mail.
export const retryScheduledEmailStatus = task({
  id: 'retry-scheduled-email-status',
  retry: DB_RETRY_CONFIG,
  catchError: dbConnectionCatchError,
  run: async (body: StatusUpdate) => notifyBackend(body),
});

async function finalizeStatus(
  data: ScheduleContactEmailPayload,
  status: StatusUpdate['status'],
  errorMessage?: string,
  providerMessageId?: string,
  senderEmail?: string,
) {
  const body = {
    emailTrackingId: data.emailTrackingId, status, errorMessage, providerMessageId,
    senderEmail, provider: customerBackend().name,
    scheduledForUTC: data.scheduledForUTC, timezone: data.timezone, occurredAt: new Date().toISOString(),
  };
  try {
    await notifyBackend(body);
    return true;
  } catch (error) {
    logger.warn('Scheduling a status-only retry', { emailTrackingId: body.emailTrackingId, status, error: String(error) });
    try {
      await retryScheduledEmailStatus.trigger(body, { idempotencyKey: `scheduled-status/${body.emailTrackingId}/${status}` });
    } catch (queueError) {
      logger.error('Could not queue scheduled email status', {
        emailTrackingId: body.emailTrackingId, status, providerMessageId, error: String(queueError),
      });
    }
    return false;
  }
}

async function notifyBackend(body: StatusUpdate | { emailTrackingId: string; status: 'pending' }) {
  const apiUrl = process.env.API_URL || 'http://localhost:5002';
  const secret = process.env.INTERNAL_SERVICE_SECRET;
  if (!secret) throw new Error('INTERNAL_SERVICE_SECRET not configured');
  return retry.onThrow(async () => {
    const { timestamp, signature } = await signInternal(body, secret);
    const response = await fetch(`${apiUrl}/api/internal/update-email-send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-service': 'trigger.dev',
        'x-internal-timestamp': timestamp.toString(),
        'x-internal-signature': signature,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      throw new Error(`Internal API error updating email_sends: ${response.status}`);
    }
    return await response.json() as { skipped?: boolean; status?: string };
  }, { maxAttempts: 5, minTimeoutInMs: 1000, maxTimeoutInMs: 30000, factor: 3 });
}
