import { validateScheduledContactEmail } from "./validateScheduledContactEmail";
import { addEmailUnsubscribe } from "../../shared/emailFrame";
import { customerBackend } from "../../shared/mail/backend";
import { workerSender } from "../../shared/mail/workerSender";
import { task, logger } from "@trigger.dev/sdk/v3";
import { sendVerifiedEmail } from "../../shared/resendDelivery";
import { z } from "zod";
import { createHmac } from "crypto";
import { wrapCustomerEmail } from "./emailWrapper";
import { birthdayRequestEmail } from "../../shared/customerEmails";
import { DB_RETRY_CONFIG, dbConnectionCatchError } from "./retryStrategy";

// Schema for birthday request email payload
const requestBdayEmailPayloadSchema = z.object({
  tenantId: z.string(),
  contactId: z.string(),
  emailTrackingId: z.string(),
  contactEmail: z.string().email(),
  contactFirstName: z.string().nullable().optional(),
  contactLastName: z.string().nullable().optional(),
  tenantName: z.string().nullable().optional(),
  unsubscribeUrl: z.string().url().optional(),
  profileUpdateUrl: z
    .string()
    .url()
    .refine(
      (val) => {
        try {
          const protocol = new URL(val).protocol;
          return protocol === "http:" || protocol === "https:";
        } catch {
          return false;
        }
      },
      {
        message: "profileUpdateUrl must be a valid http(s) URL",
      }
    ),
});

export type RequestBdayEmailPayload = z.infer<typeof requestBdayEmailPayloadSchema>;

/**
 * Send a birthday request email to a contact
 * Asks the customer to provide their birthday for special offers
 */
export const requestBdayEmailTask = task({
  id: "request-bday-email",
  maxDuration: 60,
  retry: DB_RETRY_CONFIG,
  catchError: dbConnectionCatchError,
  run: async (payload: RequestBdayEmailPayload, { ctx }) => {
    try {
      const data = requestBdayEmailPayloadSchema.parse(payload);

      const apiUrl = process.env.API_URL || 'http://localhost:5002';
      const secret = process.env.INTERNAL_SERVICE_SECRET;

      const signInternal = (body: object): { timestamp: number; signature: string } => {
        if (!secret) {
          throw new Error('INTERNAL_SERVICE_SECRET is not configured');
        }
        const timestamp = Date.now();
        const signaturePayload = `${timestamp}.${JSON.stringify(body)}`;
        const signature = createHmac('sha256', secret).update(signaturePayload).digest('hex');
        return { timestamp, signature };
      };

      const sender = await workerSender(data.tenantId);
      const updateEmailSendStatus = async (update: { providerMessageId?: string; status: 'sent' | 'failed' | 'suppressed' }) => {
        if (!secret) {
          logger.warn('INTERNAL_SERVICE_SECRET not configured, skipping email_sends reconciliation');
          return;
        }

        const body = {
          emailTrackingId: data.emailTrackingId,
          senderEmail: sender.address ?? undefined,
          provider: customerBackend().name,
          providerMessageId: update.providerMessageId,
          status: update.status,
        };

        const { timestamp, signature } = signInternal(body);
        const response = await fetch(`${apiUrl}/api/internal/update-email-send`, {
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
          logger.warn('Failed to update email send status', {
            status: response.status,
            emailTrackingId: data.emailTrackingId,
          });
        }
      };

      const logEmailFailureActivity = async (errorMessage: string) => {
        if (!secret) {
          logger.warn('INTERNAL_SERVICE_SECRET not configured, skipping failure activity logging');
          return;
        }

        const webhookId = `trigger-bday-invite-failed-${data.emailTrackingId}`;
        const body = {
          tenantId: data.tenantId,
          contactId: data.contactId,
          activityType: 'failed',
          activityData: {
            type: 'birthday_invitation',
            emailTrackingId: data.emailTrackingId,
            error: errorMessage,
          },
          occurredAt: new Date().toISOString(),
          webhookId,
        };

        const { timestamp, signature } = signInternal(body);
        const response = await fetch(`${apiUrl}/api/internal/email-activity`, {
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
          logger.warn('Failed to log email failure activity', {
            status: response.status,
            emailTrackingId: data.emailTrackingId,
          });
        }
      };

      const validation = await validateScheduledContactEmail({
        tenantId: data.tenantId, contactId: data.contactId, to: data.contactEmail,
        emailTrackingId: data.emailTrackingId, category: 'birthdays',
      });
      if (!validation.allowed) {
        await updateEmailSendStatus({ status: 'suppressed' });
        return { success: false, blocked: true, reason: validation.reason };
      }

      const contactName = data.contactFirstName
        ? `${data.contactFirstName}${data.contactLastName ? ` ${data.contactLastName}` : ""}`
        : "Valued Customer";

      const subject = `Help us celebrate your special day!`;

      const content = await wrapCustomerEmail(data.tenantId, birthdayRequestEmail({
        contactName,
        tenantName: data.tenantName || "The Team",
        profileUpdateUrl: data.profileUpdateUrl,
      }));

      logger.info("Sending birthday request email", {
        contactId: data.contactId,
        contactEmail: data.contactEmail,
        tenantId: data.tenantId,
      });

      const { data: emailData, error } = await sendVerifiedEmail({
        from: sender.address,
        to: data.contactEmail,
        subject,
        ...content,
        ...(data.unsubscribeUrl && {
          html: addEmailUnsubscribe(content.html, data.unsubscribeUrl),
          text: content.text + '\n\nUnsubscribe: ' + data.unsubscribeUrl,
          headers: { 'List-Unsubscribe': `<${data.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        }),
        tags: [
          { name: "type", value: "birthday_request" },
          { name: "contactId", value: data.contactId },
          { name: "tenantId", value: data.tenantId },
        ],
      }, ctx.run.id, sender);

      if (error) {
        logger.error("Failed to send birthday request email", { error });

        await updateEmailSendStatus({
          providerMessageId: `${customerBackend().name}_error:${data.emailTrackingId}`,
          status: 'failed',
        });
        await logEmailFailureActivity(error.message);

        return {
          success: false,
          contactId: data.contactId,
          contactEmail: data.contactEmail,
          tenantId: data.tenantId,
          error: error.message,
        };
      }

      logger.info("Birthday request email sent successfully", {
        emailId: emailData?.id,
        contactId: data.contactId,
        contactEmail: data.contactEmail,
      });

      if (emailData?.id) {
        await updateEmailSendStatus({
          providerMessageId: emailData.id,
          status: 'sent',
        });
      }

      return {
        success: true,
        emailId: emailData?.id,
        contactId: data.contactId,
        contactEmail: data.contactEmail,
        tenantId: data.tenantId,
        sentAt: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      logger.error("Exception sending birthday request email", { error: errorMessage });

      try {
        const parsed = requestBdayEmailPayloadSchema.safeParse(payload);
        if (parsed.success) {
          const apiUrl = process.env.API_URL || 'http://localhost:5002';
          const secret = process.env.INTERNAL_SERVICE_SECRET;
          if (secret) {
            const body = {
              emailTrackingId: parsed.data.emailTrackingId,
              status: 'failed',
            };
            const timestamp = Date.now();
            const signaturePayload = `${timestamp}.${JSON.stringify(body)}`;
            const signature = createHmac('sha256', secret).update(signaturePayload).digest('hex');
            await fetch(`${apiUrl}/api/internal/update-email-send`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-internal-service': 'trigger.dev',
                'x-internal-timestamp': timestamp.toString(),
                'x-internal-signature': signature,
              },
              body: JSON.stringify(body),
            }).catch(() => undefined);

            const webhookId = `trigger-bday-invite-failed-${parsed.data.emailTrackingId}`;
            const activityBody = {
              tenantId: parsed.data.tenantId,
              contactId: parsed.data.contactId,
              activityType: 'failed',
              activityData: {
                type: 'birthday_invitation',
                emailTrackingId: parsed.data.emailTrackingId,
                error: errorMessage,
              },
              occurredAt: new Date().toISOString(),
              webhookId,
            };
            const activityTimestamp = Date.now();
            const activitySigPayload = `${activityTimestamp}.${JSON.stringify(activityBody)}`;
            const activitySignature = createHmac('sha256', secret).update(activitySigPayload).digest('hex');
            await fetch(`${apiUrl}/api/internal/email-activity`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-internal-service': 'trigger.dev',
                'x-internal-timestamp': activityTimestamp.toString(),
                'x-internal-signature': activitySignature,
              },
              body: JSON.stringify(activityBody),
            }).catch(() => undefined);
          }
        }
      } catch {
        // ignore reconciliation errors
      }

      return {
        success: false,
        contactId: payload?.contactId,
        contactEmail: payload?.contactEmail,
        tenantId: payload?.tenantId,
        error: errorMessage,
      };
    }
  },
});
