import { workerSender } from "../../shared/mail/workerSender";
import { task, logger } from "@trigger.dev/sdk/v3";
import { sendVerifiedEmail } from "../../shared/resendDelivery";
import { z } from "zod";
import { createHmac } from "crypto";
import { wrapInEmailDesign } from "./emailWrapper";
import { DB_RETRY_CONFIG, dbConnectionCatchError } from "./retryStrategy";

/**
 * Generate HMAC signature for internal service authentication
 */
function generateInternalSignature(payload: object, timestamp: number): string {
    const secret = process.env.INTERNAL_SERVICE_SECRET;
    if (!secret) {
        throw new Error("INTERNAL_SERVICE_SECRET is not configured");
    }
    const signaturePayload = `${timestamp}.${JSON.stringify(payload)}`;
    return createHmac("sha256", secret).update(signaturePayload).digest("hex");
}

/**
 * Log email activity to the server via internal API
 */
async function logEmailActivity(params: {
    tenantId: string;
    contactId: string;
    activityType: string;
    activityData: object;
    webhookId: string;
}): Promise<{ success: boolean; error?: string }> {
    const apiUrl = process.env.API_URL || "http://localhost:5002";
    const timestamp = Date.now();
    const body = {
        tenantId: params.tenantId,
        contactId: params.contactId,
        activityType: params.activityType,
        activityData: params.activityData,
        occurredAt: new Date().toISOString(),
        webhookId: params.webhookId,
    };

    try {
        const signature = generateInternalSignature(body, timestamp);

        const response = await fetch(`${apiUrl}/api/internal/email-activity`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-internal-service": "trigger.dev",
                "x-internal-timestamp": timestamp.toString(),
                "x-internal-signature": signature,
            },
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            const errorMessage = errorData.error || `HTTP ${response.status}`;
            logger.error("Failed to log email activity", {
                status: response.status,
                error: errorMessage,
                contactId: params.contactId,
                activityType: params.activityType,
            });
            return { success: false, error: errorMessage };
        }

        logger.info("Email activity logged successfully", {
            contactId: params.contactId,
            activityType: params.activityType,
        });
        return { success: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        logger.error("Error logging email activity", {
            error: errorMessage,
            contactId: params.contactId,
            activityType: params.activityType,
        });
        return { success: false, error: errorMessage };
    }
}

// Schema for thank-you email payload
const thankYouEmailPayloadSchema = z.object({
    appointmentId: z.string(),
    customerId: z.string(),
    customerEmail: z.string(),
    customerName: z.string(),
    appointmentTitle: z.string(),
    appointmentDate: z.string(),
    appointmentTime: z.string(),
    location: z.string().optional(),
    companyName: z.string().optional(),
    tenantId: z.string(),
    from: z.string().optional(),
    replyTo: z.string().optional(),
});

export type ThankYouEmailPayload = z.infer<typeof thankYouEmailPayloadSchema>;

/**
 * Send a thank-you email when an appointment is marked as completed
 */
export const sendThankYouEmailTask = task({
    id: "send-thank-you-email",
    maxDuration: 60,
    retry: DB_RETRY_CONFIG,
    catchError: dbConnectionCatchError,
    run: async (payload: ThankYouEmailPayload, { ctx }) => {
        const data = thankYouEmailPayloadSchema.parse(payload);

        logger.info("Sending thank-you email", {
            appointmentId: data.appointmentId,
            customerEmail: data.customerEmail,
        });

        const subject = `Thank You for Your Visit${data.companyName ? ` – ${data.companyName}` : ""}`;
        const html = await generateThankYouEmailHtml(data);

        try {
            const { data: emailData, error } = await sendVerifiedEmail({
                from: data.from || process.env.EMAIL_FROM || "admin@zendwise.com",
                to: data.customerEmail,
                subject,
                html,
                replyTo: data.replyTo,
                tags: [
                    { name: "type", value: "thank-you" },
                    { name: "appointmentId", value: data.appointmentId },
                    { name: "tenantId", value: data.tenantId },
                ],
            }, ctx.run.id, await workerSender(data.tenantId));

            if (error) {
                logger.error("Failed to send thank-you email", { error });
                throw new Error(`Failed to send thank-you email: ${error.message}`);
            }

            logger.info("Thank-you email sent successfully", {
                emailId: emailData?.id,
                appointmentId: data.appointmentId,
            });

            // Log email activity to customer's timeline with retry logic
            const webhookId = `trigger-${data.customerId}-sent-${Date.now()}`;
            let activityLogged = false;
            let activityError: string | undefined;

            for (let attempt = 1; attempt <= 3; attempt++) {
                const result = await logEmailActivity({
                    tenantId: data.tenantId,
                    contactId: data.customerId,
                    activityType: "sent",
                    webhookId,
                    activityData: {
                        type: "thank-you",
                        emailId: emailData?.id,
                        appointmentId: data.appointmentId,
                        appointmentTitle: data.appointmentTitle,
                        appointmentDate: data.appointmentDate,
                        appointmentTime: data.appointmentTime,
                        subject,
                        recipient: data.customerEmail,
                        from: data.from || process.env.EMAIL_FROM || "admin@zendwise.com",
                    },
                });

                if (result.success) {
                    activityLogged = true;
                    break;
                }

                activityError = result.error;
                logger.warn(`Email activity logging attempt ${attempt} failed`, {
                    error: activityError,
                    contactId: data.customerId,
                    appointmentId: data.appointmentId,
                });

                if (attempt < 3) {
                    const delayMs = Math.pow(2, attempt - 1) * 1000;
                    await new Promise(resolve => setTimeout(resolve, delayMs));
                }
            }

            if (!activityLogged) {
                logger.error("Failed to log email activity after 3 attempts", {
                    error: activityError,
                    contactId: data.customerId,
                    appointmentId: data.appointmentId,
                    emailId: emailData?.id,
                });
            }

            return {
                success: true,
                emailId: emailData?.id,
                appointmentId: data.appointmentId,
                customerId: data.customerId,
                customerEmail: data.customerEmail,
                sentAt: new Date().toISOString(),
            };
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "Unknown error";
            logger.error("Exception sending thank-you email", { error: errorMessage });
            throw new Error(`Failed to send thank-you email: ${errorMessage}`);
        }
    },
});

/**
 * Helper to escape HTML characters to prevent injection
 */
function escapeHtml(unsafe: string): string {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/**
 * Generate HTML for thank-you email wrapped in the master email design
 */
async function generateThankYouEmailHtml(data: ThankYouEmailPayload): Promise<string> {
    const safeLocation = data.location ? escapeHtml(data.location) : "";

    const safeCompanyName = escapeHtml(data.companyName || "Our Team");
    const safeCustomerName = escapeHtml(data.customerName);
    const safeAppointmentTitle = escapeHtml(data.appointmentTitle);
    const safeAppointmentDate = escapeHtml(data.appointmentDate);
    const safeAppointmentTime = escapeHtml(data.appointmentTime);

    const locationRow = safeLocation
        ? `<tr>
            <td style="padding: 12px 16px;">
              <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
                <td width="36" valign="top" style="padding-right: 12px;">
                  <div style="width: 36px; height: 36px; background-color: #fef3c7; border-radius: 8px; text-align: center; line-height: 36px; font-size: 16px;">&#128205;</div>
                </td>
                <td>
                  <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600;">Location</p>
                  <p style="margin: 4px 0 0 0; font-size: 15px; color: #1e293b; font-weight: 500;">${safeLocation}</p>
                </td>
              </tr></table>
            </td>
          </tr>`
        : "";

    const bodyContent = `
    <div style="padding: 32px 32px 0 32px; text-align: center;">
      <div style="width: 64px; height: 64px; background: linear-gradient(135deg, #10b981, #059669); border-radius: 50%; margin: 0 auto 20px auto; text-align: center; line-height: 64px; font-size: 28px;">&#10003;</div>
      <p style="margin: 0 0 6px 0; color: #10b981; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em;">Visit Complete</p>
      <h2 style="margin: 0 0 8px 0; color: #0f172a; font-size: 24px; font-weight: 700; line-height: 1.3;">Thank You for Your Visit!</h2>
      <p style="margin: 0 0 28px 0; color: #64748b; font-size: 15px; line-height: 1.5;">Hi ${safeCustomerName}, we truly appreciate your time and hope everything went well.</p>
    </div>

    <div style="padding: 0 32px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #f8fafc; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">
        <tr>
          <td style="padding: 16px 16px 8px 16px; background: linear-gradient(135deg, #10b981, #059669); border-radius: 12px 12px 0 0;">
            <p style="margin: 0; font-size: 14px; color: rgba(255,255,255,0.85); font-weight: 600; letter-spacing: 0.02em;">&#128203; Appointment Summary</p>
          </td>
        </tr>
        <tr>
          <td style="padding: 12px 16px; border-bottom: 1px solid #f1f5f9;">
            <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
              <td width="36" valign="top" style="padding-right: 12px;">
                <div style="width: 36px; height: 36px; background-color: #ecfdf5; border-radius: 8px; text-align: center; line-height: 36px; font-size: 16px;">&#128188;</div>
              </td>
              <td>
                <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600;">Service</p>
                <p style="margin: 4px 0 0 0; font-size: 15px; color: #1e293b; font-weight: 500;">${safeAppointmentTitle}</p>
              </td>
            </tr></table>
          </td>
        </tr>
        <tr>
          <td style="padding: 12px 16px; border-bottom: 1px solid #f1f5f9;">
            <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
              <td width="36" valign="top" style="padding-right: 12px;">
                <div style="width: 36px; height: 36px; background-color: #ede9fe; border-radius: 8px; text-align: center; line-height: 36px; font-size: 16px;">&#128197;</div>
              </td>
              <td>
                <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600;">Date</p>
                <p style="margin: 4px 0 0 0; font-size: 15px; color: #1e293b; font-weight: 500;">${safeAppointmentDate}</p>
              </td>
            </tr></table>
          </td>
        </tr>
        <tr>
          <td style="padding: 12px 16px; border-bottom: 1px solid #f1f5f9;">
            <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
              <td width="36" valign="top" style="padding-right: 12px;">
                <div style="width: 36px; height: 36px; background-color: #dbeafe; border-radius: 8px; text-align: center; line-height: 36px; font-size: 16px;">&#128336;</div>
              </td>
              <td>
                <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600;">Time</p>
                <p style="margin: 4px 0 0 0; font-size: 15px; color: #1e293b; font-weight: 500;">${safeAppointmentTime}</p>
              </td>
            </tr></table>
          </td>
        </tr>
        ${locationRow}
      </table>
    </div>

    <div style="padding: 28px 32px 0 32px;">
      <p style="margin: 0 0 16px 0; color: #475569; font-size: 15px; line-height: 1.7;">Your satisfaction is our top priority. If you have any feedback or questions about your visit, we'd love to hear from you.</p>
      <p style="margin: 0 0 16px 0; color: #64748b; font-size: 14px; line-height: 1.5;">We look forward to seeing you again soon!</p>
    </div>

    <div style="padding: 24px 32px 32px 32px;">
      <p style="margin: 0; color: #94a3b8; font-size: 13px; line-height: 1.5;">
        Warm regards,<br/><span style="font-weight: 600; color: #64748b;">${safeCompanyName}</span>
      </p>
    </div>
  `;

    return wrapInEmailDesign(data.tenantId, bodyContent);
}
