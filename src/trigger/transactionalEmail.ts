import { accountAppName } from "../../shared/taskyEmail";
import { task, logger } from "@trigger.dev/sdk/v3";
import { z } from "zod";
import { createHash } from "crypto";
import { EMAIL_RETRY_CONFIG, emailSendCatchError } from "./retryStrategy";
import { sendAccountEmail } from "./accountEmail";
import {
  passwordResetEmailHtml, passwordResetEmailText, verificationEmailHtml, verificationEmailText,
  welcomeEmailHtml, welcomeEmailText,
} from "../../shared/accountEmails";

function hashEmail(email: string): string {
  return createHash("sha256").update(email.toLowerCase().trim()).digest("hex").slice(0, 16);
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  const visibleLocal = local.length > 2 ? local.slice(0, 2) : local.slice(0, 1);
  return `${visibleLocal}***@${domain}`;
}

/**
 * Schema for transactional email payloads.
 * Supports: verification, welcome, and generic transactional emails.
 */
const transactionalEmailSchema = z.object({
  type: z.enum(["verification", "welcome", "password-reset"]),
  recipientEmail: z.string().email(),
  recipientName: z.string().nullable().optional(),
  /** Required for verification emails */
  verificationToken: z.string().optional(),
  /** Required for password-reset emails */
  resetToken: z.string().optional(),
  /** Base URL of the application (for building links) */
  baseUrl: z.string().optional(),
  /** Application name for branding */
  appName: z.string().optional(),
});

export type TransactionalEmailPayload = z.infer<typeof transactionalEmailSchema>;

/**
 * Send account verification, welcome, and password reset messages via Resend.
 */
export const sendTransactionalEmailTask = task({
  id: "send-transactional-email",
  maxDuration: 60,
  retry: EMAIL_RETRY_CONFIG,
  catchError: emailSendCatchError,
  run: async (payload: TransactionalEmailPayload, { ctx }) => {
    const data = transactionalEmailSchema.parse(payload);

    const baseUrl = data.baseUrl || process.env.BASE_URL || "http://localhost:5002";
    const appName = data.appName || accountAppName();
    const displayName = data.recipientName ? ` ${data.recipientName}` : "";

    const recipientHash = hashEmail(data.recipientEmail);

    logger.info("Sending transactional email via Resend", {
      type: data.type,
      recipientHash,
    });

    let subject: string;
    let htmlContent: string;
    let textContent: string;

    switch (data.type) {
      case "verification": {
        if (!data.verificationToken) {
          throw new Error("verificationToken is required for verification emails");
        }

        const verificationUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(data.verificationToken)}`;

        subject = `Welcome to ${appName} - Please verify your email`;
        htmlContent = verificationEmailHtml(displayName, verificationUrl, appName);
        textContent = verificationEmailText(displayName, verificationUrl, appName);

        logger.info("Verification URL generated", { recipientHash, verificationUrl: verificationUrl.replace(/([?&]token=)[^&]+/, "$1[REDACTED]") });
        break;
      }

      case "welcome": {
        subject = `Welcome to ${appName}! Your account is now verified`;
        htmlContent = welcomeEmailHtml(displayName, baseUrl, appName);
        textContent = welcomeEmailText(displayName, baseUrl, appName);
        break;
      }

      case "password-reset": {
        if (!data.resetToken) {
          throw new Error("resetToken is required for password-reset emails");
        }

        const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(data.resetToken)}`;

        subject = `Reset your ${appName} password`;
        htmlContent = passwordResetEmailHtml(displayName, resetUrl, appName);
        textContent = passwordResetEmailText(displayName, resetUrl, appName);

        logger.info("Password reset URL generated", { recipientHash, resetUrl: resetUrl.replace(/([?&]token=)[^&]+/, "$1[REDACTED]") });
        break;
      }

      default:
        throw new Error(`Unknown transactional email type: ${data.type}`);
    }

    const messageId = await sendAccountEmail(ctx.run.id, {
      senderName: appName,
      to: data.recipientEmail,
      subject,
      html: htmlContent,
      text: textContent,
      tags: [{ name: "type", value: `transactional-${data.type}` }],
    });

    logger.info("Transactional email sent via Resend", {
      type: data.type,
      messageId,
      to: maskEmail(data.recipientEmail),
    });

    return {
      success: true,
      type: data.type,
      messageId,
      to: data.recipientEmail,
      sentAt: new Date().toISOString(),
    };
  },
});
