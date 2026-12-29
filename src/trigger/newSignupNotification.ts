import { renderPlatformEmail } from "../../shared/platformEmail";
import { task, logger } from "@trigger.dev/sdk/v3";
import { z } from "zod";
import { EMAIL_RETRY_CONFIG, emailSendCatchError } from "./retryStrategy";
import { sendAccountEmail } from "./accountEmail";
import {
  TASKY, TASKY_TONES, escapeHtml, accountAppName, type TaskyEmailOptions, taskyButton, taskyCard, taskyDetails, taskyLabel,
} from "../../shared/taskyEmail";

// ─── Schema ──────────────────────────────────────────────────────────────────

const newSignupNotificationSchema = z.object({
  userName: z.string(),
  userEmail: z.string().email(),
  tenantName: z.string(),
  tenantSlug: z.string(),
  planName: z.string(),
  planPrice: z.string(),
  billingCycle: z.enum(["monthly", "yearly"]),
  signupDate: z.string(),
  /** Optional extras */
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  tenantId: z.string().optional(),
  userId: z.string().optional(),
  isFreePlan: z.boolean().optional(),
});

export type NewSignupNotificationPayload = z.infer<typeof newSignupNotificationSchema>;

// ─── Task ────────────────────────────────────────────────────────────────────

export const sendNewSignupNotificationTask = task({
  id: "send-new-signup-notification",
  maxDuration: 60,
  retry: EMAIL_RETRY_CONFIG,
  catchError: emailSendCatchError,
  run: async (payload: NewSignupNotificationPayload, { ctx }) => {
    const data = newSignupNotificationSchema.parse(payload);

    const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || "dan@zendwise.com";
    const appName = accountAppName();
    const baseUrl = process.env.BASE_URL || "https://web.zendwise.work";

    const signupDate = new Date(data.signupDate).toLocaleString("en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Chicago",
    });

    logger.info("Sending new signup admin notification", {
      userEmail: data.userEmail,
      planName: data.planName,
      tenantName: data.tenantName,
    });

    const subject = `🎉 New Signup: ${data.userName} joined ${appName} (${data.planName})`;

    const template = buildTemplate(data, appName, baseUrl, signupDate, adminEmail);
    const textContent = buildPlainText(data, appName, baseUrl, signupDate);

    const messageId = await sendAccountEmail(ctx.run.id, {
      senderName: `${appName} Notifications`,
      to: adminEmail,
      subject,
      ...renderPlatformEmail(template, textContent),
      tags: [
        { name: "type", value: "admin-new-signup-notification" },
        { name: "plan", value: data.planName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 256) || "unknown" },
      ],
    });

    logger.info("New signup notification sent", {
      messageId,
      to: adminEmail,
      userEmail: data.userEmail,
    });

    return {
      success: true,
      messageId,
      to: adminEmail,
      sentAt: new Date().toISOString(),
    };
  },
});

// ─── HTML Builder ────────────────────────────────────────────────────────────

function buildTemplate(
  data: NewSignupNotificationPayload,
  appName: string,
  baseUrl: string,
  signupDate: string,
  adminEmail: string,
): TaskyEmailOptions {
  const priceLabel = data.isFreePlan
    ? "Free"
    : `$${data.planPrice}/${data.billingCycle === "yearly" ? "yr" : "mo"}`;
  const fullName = data.firstName ? `${data.firstName}${data.lastName ? " " + data.lastName : ""}` : null;

  const planAndTenant = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
  <tr>
    <td width="50%" valign="top" style="padding-right:6px;">
      ${taskyCard(`${taskyLabel("Plan", TASKY_TONES.green.ink)}
        <p style="margin:0;font-size:17px;font-weight:700;color:${TASKY.ink};">${escapeHtml(data.planName)}</p>
        <p style="margin:4px 0 0 0;font-size:13px;font-weight:600;color:${TASKY_TONES.green.ink};">${escapeHtml(priceLabel)}</p>`, { tone: "green" })}
    </td>
    <td width="50%" valign="top" style="padding-left:6px;">
      ${taskyCard(`${taskyLabel("Tenant", TASKY_TONES.blue.ink)}
        <p style="margin:0;font-size:17px;font-weight:700;color:${TASKY.ink};">${escapeHtml(data.tenantName)}</p>
        <p style="margin:4px 0 0 0;font-size:12px;font-family:ui-monospace,Menlo,monospace;color:${TASKY_TONES.blue.ink};">${escapeHtml(data.tenantSlug)}</p>`, { tone: "blue" })}
    </td>
  </tr>
</table>`;

  return {
    baseUrl,
    appName,
    title: "New signup",
    preheader: `${data.userName} just joined on the ${data.planName} plan.`,
    tone: "peach",
    eyebrow: `New signup · ${signupDate}`,
    heading: `${data.userName} joined ${appName}`,
    intro: `<a href="mailto:${escapeHtml(data.userEmail)}" style="color:${TASKY.ink};font-weight:600;">${escapeHtml(data.userEmail)}</a>`,
    body: [
      planAndTenant,
      taskyDetails([
        fullName ? { label: "Name", value: fullName } : null,
        { label: "Billing cycle", value: data.billingCycle === "yearly" ? "Annual" : "Monthly" },
        data.tenantId ? { label: "Tenant ID", value: data.tenantId, mono: true } : null,
        data.userId ? { label: "User ID", value: data.userId, mono: true } : null,
      ]),
      `<div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>`,
      taskyButton("Open admin dashboard", baseUrl),
    ].join("\n"),
    footer: `Sent to ${escapeHtml(adminEmail)} because a new user signed up on ${escapeHtml(appName)}.`,
  };
}

// ─── Plain Text Builder ──────────────────────────────────────────────────────

function buildPlainText(
  data: NewSignupNotificationPayload,
  appName: string,
  baseUrl: string,
  signupDate: string,
): string {
  const priceLabel = data.isFreePlan
    ? "Free"
    : `$${data.planPrice}/${data.billingCycle === "yearly" ? "yr" : "mo"}`;

  return [
    `🎉 NEW SIGNUP — ${appName}`,
    "",
    `User: ${data.userName}`,
    `Email: ${data.userEmail}`,
    data.firstName ? `Name: ${data.firstName}${data.lastName ? " " + data.lastName : ""}` : null,
    "",
    `── PLAN ──`,
    `Plan: ${data.planName}`,
    `Price: ${priceLabel}`,
    `Billing: ${data.billingCycle === "yearly" ? "Annual" : "Monthly"}`,
    "",
    `── TENANT ──`,
    `Tenant: ${data.tenantName}`,
    `Slug: ${data.tenantSlug}`,
    data.tenantId ? `Tenant ID: ${data.tenantId}` : null,
    data.userId ? `User ID: ${data.userId}` : null,
    "",
    `Date: ${signupDate}`,
    "",
    `Dashboard: ${baseUrl}`,
  ].filter(Boolean).join("\n");
}

