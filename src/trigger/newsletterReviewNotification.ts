import { task, logger } from "@trigger.dev/sdk/v3";
import { sendVerifiedEmail } from "../../shared/resendDelivery";
import { z } from "zod";
import { EMAIL_RETRY_CONFIG, emailSendCatchError } from "./retryStrategy";
import {
  renderTaskyEmail, taskyButton, taskyCode, taskyDetails, taskyLinkFallback,
} from "../../shared/taskyEmail";

// Schema for the review notification payload
const reviewNotificationSchema = z.object({
  promotion: z.boolean().optional(),
  newsletterId: z.string(),
  newsletterTitle: z.string(),
  newsletterSubject: z.string(),
  newsletterContent: z.string(), // The HTML content of the newsletter
  tenantId: z.string(),
  // The person who submitted the newsletter
  submitterName: z.string(),
  submitterEmail: z.string(),
  // The designated reviewer
  reviewerEmail: z.string(),
  reviewerName: z.string(),
  // When it was submitted
  submittedAt: z.string(),
  // 6-digit approval code for verification
  approvalCode: z.string().length(6),
});

export type ReviewNotificationPayload = z.infer<typeof reviewNotificationSchema>;

/**
 * Send a notification email to the designated reviewer when a newsletter
 * is submitted for review. Includes a preview of the newsletter content
 * and a direct link to approve or reject.
 */
export const sendReviewNotificationTask = task({
  id: "send-newsletter-review-notification",
  maxDuration: 60,
  retry: EMAIL_RETRY_CONFIG,
  catchError: emailSendCatchError,
  run: async (payload: ReviewNotificationPayload, { ctx }) => {
    const data = reviewNotificationSchema.parse(payload);

    logger.info("Sending newsletter review notification", {
      newsletterId: data.newsletterId,
      reviewerEmail: data.reviewerEmail,
      submitterEmail: data.submitterEmail,
    });

    // Build the review link using the frontend URL from environment
    const baseUrl = process.env.FRONTEND_URL || process.env.BASE_URL || "http://localhost:5173";

    const label = data.promotion ? "Promotion" : "Newsletter";
    const reviewLink = `${baseUrl}/${data.promotion ? "promotion-campaigns" : "newsletters"}/${data.newsletterId}?reviewer=true`;
    const submittedDate = new Date(data.submittedAt).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const appName = process.env.APP_NAME || "Zendwise";
    const fullHtml = renderTaskyEmail({
      appName,
      title: `${label} review request`,
      preheader: `${data.submitterName} sent "${data.newsletterTitle}" for your approval.`,
      tone: "peach",
      icon: "&#128203;",
      eyebrow: "Review requested",
      heading: `Hi ${data.reviewerName}, a ${label.toLowerCase()} needs your approval`,
      intro: "It can't be sent until you review and approve it.",
      body: [
        taskyDetails([
          { label, value: data.newsletterTitle },
          { label: "Subject line", value: data.newsletterSubject },
          { label: "Submitted by", value: `${data.submitterName} (${data.submitterEmail})` },
          { label: "Submitted", value: submittedDate },
        ]),
        taskyCode(data.approvalCode, "Enter this code on the review page to approve and send."),
        `<div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>`,
        taskyButton(`Review ${label.toLowerCase()}`, reviewLink),
        taskyLinkFallback(reviewLink),
      ].join("\n"),
      footer: "You're receiving this because you're a campaign reviewer for your organization.",
    });

    const fromEmail = process.env.EMAIL_FROM || "admin@zendwise.com";
    const subject = `📋 Review Requested: "${data.newsletterTitle}"`;

    try {
      const { data: emailData, error: sendError } = await sendVerifiedEmail({
        from: fromEmail,
        to: data.reviewerEmail,
        subject,
        html: fullHtml,
        text: buildPlainText(data, reviewLink, submittedDate, label),
        tags: [
          { name: "type", value: "review-notification" },
          { name: "newsletterId", value: data.newsletterId },
          { name: "tenantId", value: data.tenantId },
        ],
      }, ctx.run.id);

      if (sendError) {
        logger.error("Failed to send review notification via Resend", { error: sendError });
        return {
          success: false,
          newsletterId: data.newsletterId,
          reviewerEmail: data.reviewerEmail,
          error: sendError.message || String(sendError),
        };
      }

      logger.info("Review notification sent successfully", {
        emailId: emailData?.id,
        reviewerEmail: data.reviewerEmail,
        newsletterId: data.newsletterId,
      });

      return {
        success: true,
        emailId: emailData?.id,
        newsletterId: data.newsletterId,
        reviewerEmail: data.reviewerEmail,
        sentAt: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      logger.error("Exception sending review notification", { error: errorMessage });
      return {
        success: false,
        newsletterId: data.newsletterId,
        reviewerEmail: data.reviewerEmail,
        error: errorMessage,
      };
    }
  },
});


/**
 * Build a plain text fallback for the review notification email
 */
function buildPlainText(
  data: ReviewNotificationPayload,
  reviewLink: string,
  submittedDate: string,
  label: string,
): string {
  return [
    `${label.toUpperCase()} REVIEW REQUESTED`,
    ``,
    `A ${label.toLowerCase()} is waiting for your approval.`,
    ``,
    `${label}: ${data.newsletterTitle}`,
    `Subject Line: ${data.newsletterSubject}`,
    `Submitted By: ${data.submitterName} (${data.submitterEmail})`,
    `Submitted At: ${submittedDate}`,
    ``,
    `YOUR APPROVAL CODE: ${data.approvalCode}`,
    `Enter this code on the review page to approve and send the ${label.toLowerCase()}.`,
    ``,
    `Review & Approve: ${reviewLink}`,
    ``,
    `Click the link above to review the content, then approve or reject it.`,
    ``,
    `---`,
    `You're receiving this because you've been designated as a campaign reviewer.`,
  ].join('\n');
}
