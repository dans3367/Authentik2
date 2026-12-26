import { workerSender } from "../../shared/mail/workerSender";
import { task } from "@trigger.dev/sdk/v3";
import { generateInternalSignature } from "../../server/middleware/internal-service-auth";
import { renderComposeMessage, type ComposeEnvelope } from "../../server/utils/composeMessage";
import { sendEmailNow, type EmailPayload } from "./email";

export type ComposeJob = {
  tenantId: string;
  jobId: string;
  message: ComposeEnvelope;
  baseUrl: string;
  attachments: EmailPayload["attachments"];
  ids: string[];
};

type Recipient = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  token: string;
};

async function post(job: ComposeJob, action: "claim" | "finish", data: object) {
  const body = { tenantId: job.tenantId, jobId: job.jobId, ...data };
  const url = new URL(`/api/internal/compose/${action}`, process.env.API_URL || job.baseUrl);
  for (let attempt = 0; ; attempt++) {
    const timestamp = Date.now();
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-service": "trigger.dev",
          "x-internal-timestamp": String(timestamp),
          "x-internal-signature": generateInternalSignature(body, timestamp, process.env.INTERNAL_SERVICE_SECRET),
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`Campaign ${action} failed (${response.status})`);
      return await response.json();
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    }
  }
}

// Carry one copy of the body and attachments, and keep recipient addresses private.
export const composeEmailTask = task({
  id: "send-composed-email",
  maxDuration: 3600,
  run: async (job: ComposeJob) => {
    let sent = 0,
      failed = 0;
    for (let i = 0; i < job.ids.length; i += 25) {
      const ids = job.ids.slice(i, i + 25);
      const sender = await workerSender(job.tenantId);
      // A scheduled campaign can outlive the original alias or custom domain.
      const fallback = process.env.EMAIL_FROM || "admin@zendwise.com";
      const envelope = { ...job.message, fromEmail: sender.address ?? (fallback.match(/<([^<>]+)>/)?.[1] || fallback) };
      const { recipients }: { recipients: Recipient[] } = await post(job, "claim", { ids });
      const results = [];
      for (const recipient of recipients) {
        const url = new URL("/api/email/unsubscribe", job.baseUrl);
        url.searchParams.set("type", "marketing");
        url.searchParams.set("token", recipient.token);
        const message = renderComposeMessage(envelope, recipient, url.href);
        const result = await sendEmailNow(
          {
            ...message,
            to: recipient.email,
            attachments: job.attachments,
            metadata: { type: "campaign", tenantId: job.tenantId, ...message.metadata },
          },
          { sender, updateTrackingStatus: false, idempotencyKey: `compose/${recipient.id}` },
        );
        results.push({
          id: recipient.id,
          success: result.success,
          senderEmail: envelope.fromEmail,
          provider: result.provider,
          providerId: result.emailId,
          error: result.error,
        });
        if (result.success) sent++;
        else failed++;
      }
      await post(job, "finish", { results, last: i + ids.length === job.ids.length });
    }
    return { sent, failed };
  },
});
