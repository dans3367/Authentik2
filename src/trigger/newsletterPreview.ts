import { workerSender } from "../../shared/mail/workerSender";
import { customerBackend } from "../../shared/mail/backend";
import { task, logger } from "@trigger.dev/sdk/v3";
import { sendVerifiedEmail } from "../../shared/resendDelivery";
import { z } from "zod";
import { wrapInEmailDesign } from "./emailWrapper";
import { DB_RETRY_CONFIG, dbConnectionCatchError } from "./retryStrategy";

const previewPayloadSchema = z.object({
  to: z.string().email(),
  subject: z.string(),
  html: z.string(),
  wrappedHtml: z.string().optional(),
  tenantId: z.string(),
  requestedBy: z.string().optional(),
});

export type NewsletterPreviewPayload = z.infer<typeof previewPayloadSchema>;

/**
 * Inject the yellow preview banner at the top of the wrapped email HTML.
 */
function injectPreviewBanner(wrappedHtml: string): string {
  const previewBanner = `<!-- Preview Banner -->
      <div style="background-color: #fef3c7; border-bottom: 2px solid #f59e0b; padding: 12px 24px; text-align: center;">
        <span style="color: #92400e; font-size: 13px; font-weight: 600; font-family: Arial, sans-serif;">
          &#9888; This is a preview email — not sent to your subscribers
        </span>
      </div>
      <!-- Hero Header -->`;

  const heroMarker = "<!-- Hero Header -->";

  if (wrappedHtml.includes(heroMarker)) {
    return wrappedHtml.replace(heroMarker, previewBanner);
  }

  // Fallback: inject right after <body> tag
  const bodyMatch = wrappedHtml.match(/<body[^>]*>/i);
  if (bodyMatch) {
    return wrappedHtml.replace(bodyMatch[0], `${bodyMatch[0]}${previewBanner}`);
  }

  return `${previewBanner}${wrappedHtml}`;
}

/**
 * Send a newsletter preview email.
 */
export const sendNewsletterPreviewTask = task({
  id: "send-newsletter-preview",
  maxDuration: 60,
  retry: DB_RETRY_CONFIG,
  catchError: dbConnectionCatchError,
  run: async (payload: NewsletterPreviewPayload, { ctx }) => {
    const data = previewPayloadSchema.parse(payload);

    logger.info("Sending newsletter preview email", {
      to: data.to,
      subject: data.subject,
      tenantId: data.tenantId,
    });

    const wrappedHtml = data.wrappedHtml || await wrapInEmailDesign(data.tenantId, data.html);
    const finalHtml = injectPreviewBanner(wrappedHtml);
    const previewSubject = `[Preview] ${data.subject}`;
    const textContent = data.html.replace(/<[^>]*>/g, "");
    const fromEmail = process.env.EMAIL_FROM || "admin@zendwise.com";
    const emailTrackingId = ctx.run.id;
    const tags = [
      { name: "type", value: "newsletter-preview" },
      { name: "tenantId", value: data.tenantId },
      { name: "trackingId", value: emailTrackingId },
    ];

    const { data: emailData, error } = await sendVerifiedEmail({
      from: fromEmail,
      to: data.to,
      subject: previewSubject,
      html: finalHtml,
      text: textContent,
      tags,
    }, emailTrackingId, await workerSender(data.tenantId));
    if (error) return { success: false, to: data.to, error: error.message };
    return {
      success: true,
      provider: customerBackend().name,
      emailId: emailData.id,
      to: data.to,
      sentAt: new Date().toISOString(),
    };
  },
});
