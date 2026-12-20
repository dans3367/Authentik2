import { task, logger } from "@trigger.dev/sdk/v3";
import { z } from "zod";
import { createHash } from "crypto";
import { EMAIL_RETRY_CONFIG, emailSendCatchError } from "./retryStrategy";
import { sendAccountEmail } from "./accountEmail";
import {
  escapeHtml, renderTaskyEmail, taskyButton, taskyLinkFallback, taskyNote, taskySteps,
} from "../../shared/taskyEmail";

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
    const appName = data.appName || process.env.APP_NAME || "Zendwise";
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
        htmlContent = buildVerificationEmailHtml(displayName, verificationUrl, appName);
        textContent = buildVerificationEmailText(displayName, verificationUrl, appName);

        logger.info("Verification URL generated", { recipientHash, verificationUrl: verificationUrl.replace(/([?&]token=)[^&]+/, "$1[REDACTED]") });
        break;
      }

      case "welcome": {
        subject = `Welcome to ${appName}! Your account is now verified`;
        htmlContent = buildWelcomeEmailHtml(displayName, baseUrl, appName);
        textContent = buildWelcomeEmailText(displayName, baseUrl, appName);
        break;
      }

      case "password-reset": {
        if (!data.resetToken) {
          throw new Error("resetToken is required for password-reset emails");
        }

        const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(data.resetToken)}`;

        subject = `Reset your ${appName} password`;
        htmlContent = buildPasswordResetEmailHtml(displayName, resetUrl, appName);
        textContent = buildPasswordResetEmailText(displayName, resetUrl, appName);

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

// ─── HTML Template Generators ────────────────────────────────────────────────

function buildVerificationEmailHtml(displayName: string, verificationUrl: string, appName: string): string {
  const app = escapeHtml(appName);
  return renderTaskyEmail({
    appName,
    title: "Verify your email",
    preheader: `One click and your ${appName} account is ready.`,
    tone: "blue",
    icon: "&#9993;&#65039;",
    eyebrow: "Almost there",
    heading: `Hi${displayName}, confirm your email`,
    intro: `Thanks for signing up for ${app}. Verify your address to finish setting up your account.`,
    body: [
      taskyButton("Verify email address", verificationUrl),
      `<div style="height:20px;line-height:20px;font-size:0;">&nbsp;</div>`,
      taskyNote("yellow", "This link expires in 24 hours.", "If it runs out, sign in and request a new one."),
      taskyLinkFallback(verificationUrl),
    ].join("\n"),
    signoff: `Welcome aboard,<br><strong style="color:#14151c;">The ${app} Team</strong>`,
    footer: "Didn't create an account? You can safely ignore this email.",
  });
}

function buildVerificationEmailText(displayName: string, verificationUrl: string, appName: string): string {
  return [
    `Hi${displayName}, confirm your email`,
    "",
    `Thanks for signing up for ${appName}. Verify your address to finish setting up your account:`,
    "",
    verificationUrl,
    "",
    `This link expires in 24 hours.`,
    "",
    `Didn't create an account? You can safely ignore this email.`,
    "",
    `Welcome aboard,`,
    `The ${appName} Team`,
  ].join("\n");
}

function buildWelcomeEmailHtml(displayName: string, baseUrl: string, appName: string): string {
  const app = escapeHtml(appName);
  return renderTaskyEmail({
    appName,
    title: `Welcome to ${appName}`,
    preheader: `Your account is verified. Here's how to get going with ${appName}.`,
    tone: "green",
    icon: "&#127881;",
    eyebrow: "Account verified",
    heading: `You're all set${displayName ? `,${displayName}` : ""}`,
    intro: `Your ${app} account is verified and ready. Three quick steps to get your first newsletter out the door:`,
    body: [
      taskySteps([
        { tone: "lilac", title: "Compose your first newsletter", text: "Open the editor and draft something your readers will look forward to." },
        { tone: "peach", title: "Import your subscribers", text: "Bring your list in from a CSV or another provider. We tidy it up for you." },
        { tone: "blue", title: "Verify your sending domain", text: "A ten-minute setup that keeps your emails out of spam folders." },
      ]),
      taskyButton(`Open ${appName}`, baseUrl),
    ].join("\n"),
    signoff: `Questions? Just reply to this email, a real person reads every one.<br><strong style="color:#14151c;">The ${app} Team</strong>`,
    footer: `You're receiving this because you just joined ${app}.`,
  });
}

function buildWelcomeEmailText(displayName: string, baseUrl: string, appName: string): string {
  return [
    `You're all set${displayName ? `,${displayName}` : ""}`,
    "",
    `Your ${appName} account is verified and ready. Three quick steps to get your first newsletter out the door:`,
    "",
    `1. Compose your first newsletter`,
    `   Open the editor and draft something your readers will look forward to.`,
    `2. Import your subscribers`,
    `   Bring your list in from a CSV or another provider. We tidy it up for you.`,
    `3. Verify your sending domain`,
    `   A ten-minute setup that keeps your emails out of spam folders.`,
    "",
    `Open ${appName}: ${baseUrl}`,
    "",
    `Questions? Just reply to this email, a real person reads every one.`,
    `The ${appName} Team`,
  ].join("\n");
}

function buildPasswordResetEmailHtml(displayName: string, resetUrl: string, appName: string): string {
  const app = escapeHtml(appName);
  return renderTaskyEmail({
    appName,
    title: "Reset your password",
    preheader: `Choose a new password for your ${appName} account. This link expires in 1 hour.`,
    tone: "lilac",
    icon: "&#128273;",
    eyebrow: "Password reset",
    heading: "Reset your password",
    intro: `Hi${escapeHtml(displayName)}, we received a request to reset your ${app} password. Choose a new one below.`,
    body: [
      taskyButton("Choose a new password", resetUrl),
      `<div style="height:20px;line-height:20px;font-size:0;">&nbsp;</div>`,
      taskyNote("yellow", "This link expires in 1 hour.", "Didn't ask for this? Ignore this email and your password stays the same."),
      taskyLinkFallback(resetUrl),
    ].join("\n"),
    signoff: `<strong style="color:#14151c;">The ${app} Team</strong>`,
    footer: "For your security, never share this link with anyone.",
  });
}

function buildPasswordResetEmailText(displayName: string, resetUrl: string, appName: string): string {
  return [
    `Hi${displayName},`,
    "",
    `We received a request to reset your ${appName} password. Choose a new one here:`,
    resetUrl,
    "",
    `This link expires in 1 hour.`,
    "",
    `Didn't ask for this? Ignore this email and your password stays the same.`,
    "",
    `The ${appName} Team`,
  ].join("\n");
}
