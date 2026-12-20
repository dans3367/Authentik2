import { task, logger } from "@trigger.dev/sdk/v3";
import { sendVerifiedEmail } from "../../shared/resendDelivery";
import { z } from "zod";
import { EMAIL_RETRY_CONFIG, emailSendCatchError } from "./retryStrategy";
import {
  TASKY, TASKY_TONES, escapeHtml, renderTaskyEmail, taskyButton, taskyCard, taskyDetails, taskyLabel, taskyNote,
} from "../../shared/taskyEmail";

// ─── Schema ──────────────────────────────────────────────────────────────────

const planFeatureChangeSchema = z.object({
  name: z.string(),
  oldValue: z.union([z.string(), z.number(), z.null()]).optional(),
  newValue: z.union([z.string(), z.number(), z.null()]).optional(),
});

const planChangeNotificationSchema = z.object({
  /** "upgrade" | "downgrade" */
  changeType: z.enum(["upgrade", "downgrade"]),

  /** Account owner info */
  ownerEmail: z.string().email(),
  ownerName: z.string().nullable().optional(),
  companyName: z.string().nullable().optional(),

  /** Plan details */
  previousPlanName: z.string(),
  newPlanName: z.string(),
  previousPrice: z.string(),
  newPrice: z.string(),
  billingCycle: z.enum(["monthly", "yearly"]),

  /** When changes take effect */
  effectiveDate: z.string(),
  /** End of the new billing period */
  periodEndDate: z.string().optional(),

  /** Feature-level changes (optional enrichment) */
  featureChanges: z.array(planFeatureChangeSchema).optional(),

  /** Resources suspended on downgrade */
  suspendedShops: z.number().optional(),
  suspendedUsers: z.number().optional(),

  /** Resources restored on upgrade */
  restoredShops: z.number().optional(),
  restoredUsers: z.number().optional(),
});

export type PlanChangeNotificationPayload = z.infer<typeof planChangeNotificationSchema>;

// ─── Task ────────────────────────────────────────────────────────────────────

/**
 * Send a notification email to the account owner when their subscription
 * plan is upgraded or downgraded. Includes a summary of the changes and
 * when they take effect.
 */
export const sendPlanChangeNotificationTask = task({
  id: "send-plan-change-notification",
  maxDuration: 60,
  retry: EMAIL_RETRY_CONFIG,
  catchError: emailSendCatchError,
  run: async (payload: PlanChangeNotificationPayload, { ctx }) => {
    const data = planChangeNotificationSchema.parse(payload);

    logger.info("Sending plan change notification", {
      changeType: data.changeType,
      ownerEmail: data.ownerEmail,
      previousPlan: data.previousPlanName,
      newPlan: data.newPlanName,
    });

    const isUpgrade = data.changeType === "upgrade";
    const displayName = data.ownerName ? ` ${data.ownerName}` : "";
    const appName = process.env.APP_NAME || "Zendwise";
    const baseURL = process.env.BASE_URL || process.env.FRONTEND_URL || "https://web.zendwise.work";

    const effectiveDate = new Date(data.effectiveDate).toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const periodEnd = data.periodEndDate
      ? new Date(data.periodEndDate).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
      : null;

    const per = data.billingCycle === "yearly" ? "yr" : "mo";
    const headerIcon = isUpgrade ? "🚀" : "📦";
    const subject = isUpgrade
      ? `${headerIcon} Your plan has been upgraded to ${data.newPlanName}`
      : `${headerIcon} Your plan has been changed to ${data.newPlanName}`;
    const fullHtml = buildHtml(data, { isUpgrade, displayName, companyName: data.companyName ?? null, effectiveDate, periodEnd, appName, baseURL, per });

    const plainText = buildPlainText(data, displayName, effectiveDate, periodEnd, appName, baseURL);
    const fromEmail = process.env.EMAIL_FROM || "admin@zendwise.com";

    try {
      const { data: emailData, error: sendError } = await sendVerifiedEmail({
        from: fromEmail,
        to: data.ownerEmail,
        subject,
        html: fullHtml,
        text: plainText,
        tags: [
          { name: "type", value: "plan-change-notification" },
          { name: "changeType", value: data.changeType },
          { name: "newPlan", value: sanitizeTag(data.newPlanName) },
        ],
      }, ctx.run.id);

      if (sendError) {
        logger.error("Failed to send plan change notification via Resend", { error: sendError });
        return {
          success: false,
          ownerEmail: data.ownerEmail,
          changeType: data.changeType,
          error: sendError.message || String(sendError),
        };
      }

      logger.info("Plan change notification sent successfully", {
        emailId: emailData?.id,
        ownerEmail: data.ownerEmail,
        changeType: data.changeType,
        previousPlan: data.previousPlanName,
        newPlan: data.newPlanName,
      });

      return {
        success: true,
        emailId: emailData?.id,
        ownerEmail: data.ownerEmail,
        changeType: data.changeType,
        sentAt: new Date().toISOString(),
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      logger.error("Exception sending plan change notification", { error: errorMessage });
      return {
        success: false,
        ownerEmail: data.ownerEmail,
        changeType: data.changeType,
        error: errorMessage,
      };
    }
  },
});

// ─── Utilities ───────────────────────────────────────────────────────────────

/** Strip any characters not allowed in Resend tag values (ASCII letters, numbers, underscores, dashes). */
function sanitizeTag(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function buildHtml(
  data: PlanChangeNotificationPayload,
  o: { isUpgrade: boolean; displayName: string; companyName: string | null; effectiveDate: string; periodEnd: string | null; appName: string; baseURL: string; per: string },
): string {
  const tone = o.isUpgrade ? "green" : "peach";
  const toneInk = TASKY_TONES[tone].ink;
  const company = o.companyName ? ` for ${escapeHtml(o.companyName)}` : "";

  const planCards = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
  <tr>
    <td width="50%" valign="top" style="padding-right:6px;">
      ${taskyCard(`${taskyLabel("Previous plan")}
        <p style="margin:0;font-size:18px;font-weight:700;color:${TASKY.muted};">${escapeHtml(data.previousPlanName)}</p>
        <p style="margin:4px 0 0 0;font-size:13px;color:${TASKY.faint};">$${escapeHtml(data.previousPrice)}/${o.per}</p>`)}
    </td>
    <td width="50%" valign="top" style="padding-left:6px;">
      ${taskyCard(`${taskyLabel("New plan", toneInk)}
        <p style="margin:0;font-size:18px;font-weight:700;color:${TASKY.ink};">${escapeHtml(data.newPlanName)}</p>
        <p style="margin:4px 0 0 0;font-size:13px;font-weight:600;color:${toneInk};">$${escapeHtml(data.newPrice)}/${o.per}</p>`, { tone })}
    </td>
  </tr>
</table>`;

  let featureTable = "";
  if (data.featureChanges && data.featureChanges.length > 0) {
    const cell = (v: string | number | null | undefined) => (v !== null && v !== undefined ? escapeHtml(String(v)) : "—");
    const th = `padding:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${TASKY.faint};`;
    const td = `padding:9px 0;border-top:1px solid ${TASKY.line};font-size:14px;`;
    const rows = data.featureChanges.map((fc) => `<tr>
        <td style="${td}color:${TASKY.ink};">${escapeHtml(fc.name)}</td>
        <td align="center" style="${td}color:${TASKY.faint};">${cell(fc.oldValue)}</td>
        <td align="center" style="${td}font-weight:700;color:${TASKY.ink};">${cell(fc.newValue)}</td>
      </tr>`).join("");
    featureTable = taskyCard(`<p style="margin:0 0 12px 0;font-size:15px;font-weight:700;color:${TASKY.ink};">What's changing</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr><td style="${th}">Feature</td><td align="center" style="${th}">Before</td><td align="center" style="${th}">After</td></tr>
        ${rows}
      </table>`);
  }

  let resourceNote = "";
  if (o.isUpgrade && (data.restoredShops || data.restoredUsers)) {
    const items: string[] = [];
    if (data.restoredShops) items.push(`${data.restoredShops} shop(s) restored`);
    if (data.restoredUsers) items.push(`${data.restoredUsers} user(s) reactivated`);
    resourceNote = taskyNote("green", "Resources restored", items.join(" · "));
  } else if (!o.isUpgrade && (data.suspendedShops || data.suspendedUsers)) {
    const items: string[] = [];
    if (data.suspendedShops) items.push(`${data.suspendedShops} shop(s) suspended`);
    if (data.suspendedUsers) items.push(`${data.suspendedUsers} user(s) deactivated`);
    resourceNote = taskyNote("yellow", "Resources adjusted", `${items.join(" · ")}. These went over your new plan's limits and are paused until you upgrade again.`);
  }

  return renderTaskyEmail({
    appName: o.appName,
    title: o.isUpgrade ? "Plan upgraded" : "Plan changed",
    preheader: `Your plan${o.companyName ? ` for ${o.companyName}` : ""} is now ${data.newPlanName}, effective ${o.effectiveDate}.`,
    tone,
    icon: o.isUpgrade ? "&#128640;" : "&#128230;",
    eyebrow: o.isUpgrade ? "Plan upgraded" : "Plan changed",
    heading: `Hi${o.displayName}, you're now on ${data.newPlanName}`,
    intro: o.isUpgrade
      ? `Your subscription${company} has been upgraded. Here's what changed.`
      : `Your subscription${company} has been changed. Here's what's different.`,
    body: [
      planCards,
      featureTable,
      resourceNote,
      taskyDetails([
        { label: "Effective", value: o.effectiveDate },
        o.periodEnd ? { label: "Next renewal", value: `${o.periodEnd} (${data.billingCycle})` } : null,
      ]),
      `<div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>`,
      taskyButton("View my subscription", `${o.baseURL}/subscribe`),
    ].join("\n"),
    signoff: `Questions about your plan? Just reply to this email.<br><strong style="color:${TASKY.ink};">The ${escapeHtml(o.appName)} Team</strong>`,
    footer: `You're receiving this because you own a ${escapeHtml(o.appName)} account.`,
  });
}

function buildPlainText(
  data: PlanChangeNotificationPayload,
  displayName: string,
  effectiveDate: string,
  periodEnd: string | null,
  appName: string,
  baseURL: string,
): string {
  const isUpgrade = data.changeType === "upgrade";
  const lines: string[] = [
    isUpgrade ? "🚀 PLAN UPGRADED" : "📦 PLAN CHANGED",
    "",
    `Hi${displayName}!`,
    "",
    isUpgrade
      ? "Great news! Your subscription has been successfully upgraded."
      : "Your subscription plan has been changed.",
    "",
    "── PLAN SUMMARY ──",
    `Previous Plan: ${data.previousPlanName} ($${data.previousPrice}/${data.billingCycle === "yearly" ? "yr" : "mo"})`,
    `New Plan:      ${data.newPlanName} ($${data.newPrice}/${data.billingCycle === "yearly" ? "yr" : "mo"})`,
    "",
    `Effective Date: ${effectiveDate}`,
  ];

  if (periodEnd) {
    lines.push(`Next Billing Date: ${periodEnd}`);
  }

  if (data.featureChanges && data.featureChanges.length > 0) {
    lines.push("", "── WHAT'S CHANGING ──");
    for (const fc of data.featureChanges) {
      lines.push(`• ${fc.name}: ${fc.oldValue ?? "—"} → ${fc.newValue ?? "—"}`);
    }
  }

  if (isUpgrade && (data.restoredShops || data.restoredUsers)) {
    lines.push("", "── RESOURCES RESTORED ──");
    if (data.restoredShops) lines.push(`• ${data.restoredShops} shop(s) restored`);
    if (data.restoredUsers) lines.push(`• ${data.restoredUsers} user(s) reactivated`);
  }

  if (!isUpgrade && (data.suspendedShops || data.suspendedUsers)) {
    lines.push("", "── RESOURCES ADJUSTED ──");
    if (data.suspendedShops) lines.push(`• ${data.suspendedShops} shop(s) suspended`);
    if (data.suspendedUsers) lines.push(`• ${data.suspendedUsers} user(s) deactivated`);
    lines.push("These resources exceeded your new plan's limits. Upgrade to reactivate them.");
  }

  lines.push(
    "",
    `View your subscription: ${baseURL}/subscribe`,
    "",
    `Thank you for being a ${appName} customer!`,
    `The ${appName} Team`,
  );

  return lines.join("\n");
}
