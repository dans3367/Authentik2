import { task, logger } from "@trigger.dev/sdk/v3";
import { sendVerifiedEmail } from "../../shared/resendDelivery";
import { z } from "zod";
import { EMAIL_RETRY_CONFIG, emailSendCatchError } from "./retryStrategy";
import {
  TASKY, TASKY_TONES, escapeHtml, renderTaskyEmail, taskyButton, taskyCard, taskyDetails, taskyLabel, taskyNote,
  type TaskyTone,
} from "../../shared/taskyEmail";

// ─── Schema ──────────────────────────────────────────────────────────────────

const subscriptionEventSchema = z.object({
  eventType: z.enum(["payment_succeeded", "payment_failed", "subscription_cancelled", "subscription_updated"]),
  ownerEmail: z.string().email(),
  ownerName: z.string().nullable().optional(),
  companyName: z.string().nullable().optional(),
  planName: z.string(),
  planPrice: z.string().optional(),
  billingCycle: z.enum(["monthly", "yearly"]).optional(),
  /** For payment events */
  invoiceAmount: z.string().optional(),
  invoiceUrl: z.string().optional(),
  /** For subscription_updated — what changed */
  previousStatus: z.string().optional(),
  newStatus: z.string().optional(),
  cancelAtPeriodEnd: z.boolean().optional(),
  /** Period info */
  periodEnd: z.string().optional(),
});

export type SubscriptionEventPayload = z.infer<typeof subscriptionEventSchema>;

// ─── Task ────────────────────────────────────────────────────────────────────

export const sendSubscriptionEventNotificationTask = task({
  id: "send-subscription-event-notification",
  maxDuration: 60,
  retry: EMAIL_RETRY_CONFIG,
  catchError: emailSendCatchError,
  run: async (payload: SubscriptionEventPayload, { ctx }) => {
    const data = subscriptionEventSchema.parse(payload);

    logger.info("Sending subscription event notification", {
      eventType: data.eventType,
      ownerEmail: data.ownerEmail,
      planName: data.planName,
    });

    const displayName = data.ownerName ? ` ${data.ownerName}` : "";
    const appName = process.env.APP_NAME || "Zendwise";
    const baseURL = process.env.BASE_URL || process.env.FRONTEND_URL || "https://web.zendwise.work";

    const periodEndFormatted = data.periodEnd
      ? new Date(data.periodEnd).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
      : null;

    const config = getEventConfig(data);
    const fullHtml = buildHtml(data, config, displayName, appName, baseURL, periodEndFormatted);
    const plainText = buildPlainText(data, config, displayName, appName, baseURL, periodEndFormatted);
    const fromEmail = process.env.EMAIL_FROM || "admin@zendwise.com";

    try {
      const { data: emailData, error: sendError } = await sendVerifiedEmail({
        from: fromEmail,
        to: data.ownerEmail,
        subject: config.subject,
        html: fullHtml,
        text: plainText,
        tags: [
          { name: "type", value: "subscription-event" },
          { name: "eventType", value: data.eventType },
        ],
      }, ctx.run.id);

      if (sendError) {
        logger.error("Failed to send via Resend", { error: sendError });
        return { success: false, ownerEmail: data.ownerEmail, eventType: data.eventType, error: sendError.message || String(sendError) };
      }

      logger.info("Subscription event notification sent", { emailId: emailData?.id, eventType: data.eventType });
      return { success: true, emailId: emailData?.id, ownerEmail: data.ownerEmail, eventType: data.eventType, sentAt: new Date().toISOString() };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      logger.error("Exception sending subscription event notification", { error: errorMessage });
      return { success: false, ownerEmail: data.ownerEmail, eventType: data.eventType, error: errorMessage };
    }
  },
});

// ─── Event Configuration ─────────────────────────────────────────────────────

interface EventConfig {
  subject: string;
  icon: string;
  title: string;
  tone: TaskyTone;
  /** Heading after "Hi <name>, " */
  headline: string;
  bodyText: string;
  statusLabel: string;
  ctaText: string;
  ctaUrl: string;
}

function getEventConfig(data: SubscriptionEventPayload): EventConfig {
  const baseURL = process.env.BASE_URL || process.env.FRONTEND_URL || "https://web.zendwise.work";
  const planName = data.planName;

  switch (data.eventType) {
    case "payment_succeeded":
      return {
        subject: `Payment Received - ${planName} Plan`,
        icon: "&#9989;",
        title: "Payment Successful",
        tone: "green",
        headline: "your payment went through",
        bodyText: "Your payment has been successfully processed. Your subscription remains active and all features are available.",
        statusLabel: "Active",
        ctaText: "View Billing History",
        ctaUrl: `${baseURL}/subscribe`,
      };
    case "payment_failed":
      return {
        subject: `Action Required: Payment Failed - ${planName} Plan`,
        icon: "&#9888;&#65039;",
        title: "Payment Failed",
        tone: "pink",
        headline: "your payment didn't go through",
        bodyText: "We were unable to process your latest payment. Please update your payment method to avoid any interruption to your service. Your account has been marked as past due.",
        statusLabel: "Past Due",
        ctaText: "Update Payment Method",
        ctaUrl: `${baseURL}/subscribe`,
      };
    case "subscription_cancelled":
      return {
        subject: `Subscription Cancelled - ${planName} Plan`,
        icon: "&#128075;",
        title: "Subscription Cancelled",
        tone: "lilac",
        headline: data.cancelAtPeriodEnd ? "your subscription is set to end" : "your subscription is cancelled",
        bodyText: data.cancelAtPeriodEnd
          ? "Your subscription has been set to cancel at the end of the current billing period. You'll continue to have access to all features until then."
          : "Your subscription has been cancelled. You may lose access to premium features.",
        statusLabel: "Cancelled",
        ctaText: "Reactivate Subscription",
        ctaUrl: `${baseURL}/subscribe`,
      };
    case "subscription_updated":
      return {
        subject: `Subscription Updated - ${planName} Plan`,
        icon: "&#128260;",
        title: "Subscription Updated",
        tone: "blue",
        headline: "your subscription was updated",
        bodyText: "Your subscription details have been updated. Please review the changes below.",
        statusLabel: data.newStatus || "Updated",
        ctaText: "View Subscription",
        ctaUrl: `${baseURL}/subscribe`,
      };
  }
}

// ─── HTML Builder ────────────────────────────────────────────────────────────

function buildHtml(
  data: SubscriptionEventPayload,
  config: EventConfig,
  displayName: string,
  appName: string,
  baseURL: string,
  periodEnd: string | null,
): string {
  const isPayment = data.eventType === "payment_succeeded" || data.eventType === "payment_failed";
  const toneInk = TASKY_TONES[config.tone].ink;

  // Amount card for payment events, status chip for everything
  const amountCard = isPayment && data.invoiceAmount
    ? taskyCard(`<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
        <td valign="bottom">
          ${taskyLabel("Amount")}
          <p style="margin:0;font-size:30px;font-weight:700;letter-spacing:-0.03em;color:${TASKY.ink};">$${escapeHtml(data.invoiceAmount)}</p>
        </td>
        <td valign="bottom" align="right">
          ${taskyLabel("Plan")}
          <p style="margin:0;font-size:15px;font-weight:600;color:${TASKY.ink};">${escapeHtml(data.planName)}</p>
          ${data.billingCycle ? `<p style="margin:2px 0 0 0;font-size:13px;color:${TASKY.muted};">${escapeHtml(data.billingCycle)}</p>` : ""}
        </td>
      </tr></table>`)
    : "";

  const statusChip = `<span style="display:inline-block;padding:4px 12px;border-radius:99px;background-color:${TASKY_TONES[config.tone].bg};color:${toneInk};font-size:13px;font-weight:700;">${escapeHtml(config.statusLabel)}</span>`;

  const details = taskyDetails([
    { label: "Account status", value: statusChip, html: true },
    !isPayment || !data.invoiceAmount ? { label: "Plan", value: data.planName } : null,
    periodEnd ? { label: data.eventType === "subscription_cancelled" ? "Access until" : "Next billing", value: periodEnd } : null,
  ]);

  let note = "";
  if (data.eventType === "payment_failed") {
    note = taskyNote("pink", "Action required", "Update your payment method soon to avoid any interruption. If payment keeps failing, your subscription may be suspended.");
  } else if (data.eventType === "subscription_cancelled") {
    note = taskyNote("lilac", "Changed your mind?", "You can reactivate any time from your account settings. We'll be here when you're ready.");
  }

  const invoiceLink = data.eventType === "payment_succeeded" && data.invoiceUrl
    ? `<p style="margin:16px 0 0 0;text-align:center;font-size:14px;"><a href="${escapeHtml(data.invoiceUrl)}" target="_blank" style="color:${TASKY.ink};font-weight:600;text-decoration:underline;">View invoice</a></p>`
    : "";

  return renderTaskyEmail({
    appName,
    title: config.title,
    preheader: config.bodyText,
    tone: config.tone,
    icon: config.icon,
    eyebrow: config.title,
    heading: `Hi${displayName}, ${config.headline}`,
    intro: escapeHtml(config.bodyText),
    body: [
      amountCard,
      details,
      note,
      `<div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>`,
      taskyButton(config.ctaText, config.ctaUrl),
      invoiceLink,
    ].join("\n"),
    signoff: `Questions? Just reply to this email.<br><strong style="color:${TASKY.ink};">The ${escapeHtml(appName)} Team</strong>`,
    footer: `You're receiving this because you own a ${escapeHtml(appName)} account.`,
  });
}

// ─── Plain Text Builder ──────────────────────────────────────────────────────

function buildPlainText(
  data: SubscriptionEventPayload,
  config: EventConfig,
  displayName: string,
  appName: string,
  baseURL: string,
  periodEnd: string | null,
): string {
  const lines: string[] = [
    config.title.toUpperCase(),
    "",
    `Hi${displayName}!`,
    "",
    config.bodyText,
    "",
    `── DETAILS ──`,
    `Plan: ${data.planName}`,
    `Status: ${config.statusLabel}`,
  ];

  if (data.invoiceAmount) {
    lines.push(`Amount: $${data.invoiceAmount}`);
  }
  if (data.billingCycle) {
    lines.push(`Billing Cycle: ${data.billingCycle}`);
  }
  if (periodEnd) {
    lines.push(`${data.eventType === "subscription_cancelled" ? "Access Until" : "Next Billing"}: ${periodEnd}`);
  }
  if (data.invoiceUrl) {
    lines.push("", `View Invoice: ${data.invoiceUrl}`);
  }

  lines.push(
    "",
    `${config.ctaText}: ${config.ctaUrl}`,
    "",
    `Thank you for being a ${appName} customer!`,
    `The ${appName} Team`,
  );

  return lines.join("\n");
}

