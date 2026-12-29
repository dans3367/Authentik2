/**
 * The platform's own account emails, shared by the Trigger.dev task and the
 * server's direct senders. `displayName` is empty or starts with a space.
 */
import { renderPlatformEmail } from "./platformEmail";
import {
  escapeHtml, renderTaskyEmail, taskyButton, taskyCard, taskyDetails, taskyGap, taskyLabel,
  taskyLinkFallback, taskyNote, taskySteps, type TaskyEmailOptions,
} from "./taskyEmail";

function verificationTemplate(displayName: string, verificationUrl: string, appName: string): TaskyEmailOptions {
  const app = escapeHtml(appName);
  return {
    appName,
    baseUrl: verificationUrl,
    title: "Verify your email",
    preheader: `Confirm your ${appName} email address within 24 hours.`,
    tone: "blue",
    eyebrow: `Welcome to ${appName}`,
    heading: "Verify your email",
    intro: `Hi${escapeHtml(displayName)}, open the link below and select <strong>Verify my email</strong> to finish setting up your ${app} account.`,
    body: [
      taskyButton("Continue to verification", verificationUrl),
      taskyGap(20),
      taskyNote("yellow", "This link expires in 24 hours.", "If it expires, open it again to request a new link."),
      taskyLinkFallback(verificationUrl),
    ].join("\n"),
    signoff: `Welcome aboard,<br><strong style="color:#14151c;">The ${app} Team</strong>`,
    footer: "Didn't create an account? You can safely ignore this email.",
  };
}

export function verificationEmailHtml(displayName: string, verificationUrl: string, appName: string): string {
  return renderTaskyEmail(verificationTemplate(displayName, verificationUrl, appName));
}

export function verificationEmail(displayName: string, verificationUrl: string, appName: string) {
  return renderPlatformEmail(verificationTemplate(displayName, verificationUrl, appName), verificationEmailText(displayName, verificationUrl, appName));
}

export function verificationEmailText(displayName: string, verificationUrl: string, appName: string): string {
  return [
    `Welcome to ${appName}`,
    "",
    `Hi${displayName},`,
    "",
    `Open this link and select “Verify my email” to finish setting up your ${appName} account.`,
    "",
    verificationUrl,
    "",
    `This link expires in 24 hours. If it expires, open it again to request a new link.`,
    "",
    `Didn't create an account? You can safely ignore this email.`,
    "",
    `Welcome aboard,`,
    `The ${appName} Team`,
  ].join("\n");
}

function welcomeTemplate(displayName: string, baseUrl: string, appName: string): TaskyEmailOptions {
  const app = escapeHtml(appName);
  return {
    appName,
    baseUrl,
    title: `Welcome to ${appName}`,
    preheader: `Your account is verified. Here's how to get going with ${appName}.`,
    tone: "green",
    eyebrow: "Account verified",
    heading: `You're all set${displayName ? `,${displayName}` : ""}`,
    intro: `Welcome to ${app}. Here’s how to get your first newsletter ready.`,
    body: [
      taskySteps([
        { tone: "lilac", title: "Compose your first newsletter", text: "Pick a template and add your own text and images." },
        { tone: "peach", title: "Import your subscribers", text: "Upload a CSV of contacts who signed up to hear from you." },
        { tone: "blue", title: "Verify your sending domain", text: "Follow the DNS instructions to confirm you own the domain." },
      ]),
      taskyButton(`Open ${appName}`, baseUrl),
    ].join("\n"),
    signoff: `Welcome aboard,<br><strong style="color:#14151c;">The ${app} Team</strong>`,
    footer: `You're receiving this because you just joined ${app}.`,
  };
}

export function welcomeEmailHtml(displayName: string, baseUrl: string, appName: string): string {
  return renderTaskyEmail(welcomeTemplate(displayName, baseUrl, appName));
}

export function welcomeEmail(displayName: string, baseUrl: string, appName: string) {
  return renderPlatformEmail(welcomeTemplate(displayName, baseUrl, appName), welcomeEmailText(displayName, baseUrl, appName));
}

export function welcomeEmailText(displayName: string, baseUrl: string, appName: string): string {
  return [
    `You're all set${displayName ? `,${displayName}` : ""}`,
    "",
    `Welcome to ${appName}. Here’s how to get your first newsletter ready.`,
    "",
    `1. Compose your first newsletter`,
    `   Pick a template and add your own text and images.`,
    `2. Import your subscribers`,
    `   Upload a CSV of contacts who signed up to hear from you.`,
    `3. Verify your sending domain`,
    `   Follow the DNS instructions to confirm you own the domain.`,
    "",
    `Open ${appName}: ${baseUrl}`,
    "",
    `Welcome aboard,`,
    `The ${appName} Team`,
  ].join("\n");
}

function passwordResetTemplate(displayName: string, resetUrl: string, appName: string): TaskyEmailOptions {
  const app = escapeHtml(appName);
  return {
    appName,
    baseUrl: resetUrl,
    title: "Reset your password",
    preheader: `Choose a new password for your ${appName} account. This link expires in 1 hour.`,
    tone: "lilac",
    eyebrow: "Account security",
    heading: "Reset your password",
    intro: `Hi${escapeHtml(displayName)}, we received a request to reset your ${app} password. Choose a new one below.`,
    body: [
      taskyButton("Choose a new password", resetUrl),
      taskyGap(20),
      taskyNote("yellow", "This link expires in 1 hour.", "Didn't ask for this? Ignore this email and your password stays the same."),
      taskyLinkFallback(resetUrl),
    ].join("\n"),
    signoff: `<strong style="color:#14151c;">The ${app} Team</strong>`,
    footer: "For your security, never share this link with anyone.",
  };
}

export function passwordResetEmailHtml(displayName: string, resetUrl: string, appName: string): string {
  return renderTaskyEmail(passwordResetTemplate(displayName, resetUrl, appName));
}

export function passwordResetEmail(displayName: string, resetUrl: string, appName: string) {
  return renderPlatformEmail(passwordResetTemplate(displayName, resetUrl, appName), passwordResetEmailText(displayName, resetUrl, appName));
}

export function passwordResetEmailText(displayName: string, resetUrl: string, appName: string): string {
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

/** `previewHtml` is the campaign's own markup and is inserted as-is. */
function approvalTemplate(approveUrl: string, appName: string, subject?: string, previewHtml?: string): TaskyEmailOptions {
  return {
    appName,
    baseUrl: approveUrl,
    title: "Approval requested",
    preheader: "An email campaign is waiting for your approval.",
    tone: "peach",
    eyebrow: "Approval required",
    heading: "A campaign needs your approval",
    intro: `Your ${escapeHtml(appName)} campaign can’t be sent until you review and approve it.`,
    body: [
      subject ? taskyDetails([{ label: "Subject", value: subject }]) : "",
      previewHtml ? taskyCard(`${taskyLabel("Campaign preview")}<div style="max-height:200px;overflow-y:auto;">${previewHtml}</div>`) : "",
      taskyGap(),
      taskyButton("Approve email", approveUrl),
      taskyGap(20),
      taskyNote("yellow", "This link expires in 7 days."),
      taskyLinkFallback(approveUrl),
    ].join("\n"),
    footer: "You're receiving this because you're a campaign reviewer for your organization.",
  };
}

export function approvalEmailHtml(approveUrl: string, appName: string, subject?: string, previewHtml?: string): string {
  return renderTaskyEmail(approvalTemplate(approveUrl, appName, subject, previewHtml));
}

export function approvalEmail(approveUrl: string, appName: string, subject?: string, previewHtml?: string) {
  return renderPlatformEmail(approvalTemplate(approveUrl, appName, subject, previewHtml), approvalEmailText(approveUrl, appName, subject));
}

function approvalEmailText(approveUrl: string, appName: string, subject?: string): string {
  return [
    `A campaign needs your approval in ${appName}.`,
    subject && `Subject: ${subject}`,
    "Review the campaign before approving it. It cannot be sent until you approve it.",
    `Approve email: ${approveUrl}`,
    "This link expires in 7 days.",
    "You're receiving this because you're a campaign reviewer for your organization.",
  ].filter(Boolean).join("\n\n");
}
