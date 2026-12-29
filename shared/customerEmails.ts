/**
 * Transactional emails a tenant sends to its own customers. Each function
 * returns the body only: pass it to wrapInEmailDesign for the tenant's frame.
 */
import {
  TASKY, escapeHtml, taskyButton, taskyButtonPair, taskyCustomerPanel, taskyFacts, taskyGap,
  taskyLinkFallback, taskyNote, taskyParagraph, taskySteps,
} from "./taskyEmail";

interface Appointment {
  customerName: string;
  appointmentTitle: string;
  appointmentDate: string;
  appointmentTime: string;
  duration?: number;
  location?: string;
}

function appointmentFacts(data: Appointment, opts: { service: boolean }): string {
  return taskyFacts([
    opts.service && { icon: "&#128188;", tone: "green", label: "Service", value: data.appointmentTitle },
    { icon: "&#128197;", tone: "lilac", label: "Date", value: data.appointmentDate },
    { icon: "&#128336;", tone: "blue", label: "Time", value: data.appointmentTime },
    data.duration ? { icon: "&#9203;", tone: "pink", label: "Duration", value: `${data.duration} minutes` } : null,
    data.location ? { icon: "&#128205;", tone: "yellow", label: "Location", value: data.location } : null,
  ]);
}

const strong = (text: string) => `<strong style="color:${TASKY.ink};">${escapeHtml(text)}</strong>`;

export function reminderEmailBody(data: Appointment & { content?: string; confirmUrl: string; declineUrl: string }): string {
  return taskyCustomerPanel({
    tone: "lilac",
    eyebrow: "Appointment reminder",
    heading: data.appointmentTitle,
    intro: `Hi ${escapeHtml(data.customerName)}, this is a friendly reminder about your upcoming appointment.`,
    body: [
      appointmentFacts(data, { service: false }),
      data.content ? taskyNote("blue", "A note for you", escapeHtml(data.content).replace(/\r?\n/g, "<br>")) : "",
      taskyGap(),
      taskyParagraph("Can you make it?", { margin: "0 0 12px 0" }),
      taskyButtonPair(
        taskyButton("✓ Confirm", data.confirmUrl, { arrow: false, full: true }),
        taskyButton("✕ Decline", data.declineUrl, { arrow: false, full: true, tone: "pink" }),
      ),
      taskyGap(20),
      taskyParagraph("Need a different time? Contact us to reschedule.", { muted: true, size: 14 }),
      taskyParagraph("Already confirmed by phone? No action is needed.", { muted: true, size: 13 }),
    ].join("\n"),
    signoff: `Best regards,<br>${strong("Your Team")}`,
  });
}

function appointmentBookingUrl(url?: string) {
  return url && /^https?:\/\//i.test(url) ? url : null;
}

export function rescheduleEmailBody(data: Appointment & { status: "cancelled" | "no_show"; bookingUrl?: string }): string {
  const cancelled = data.status === "cancelled";
  // Only http(s) links, so a stored value can't smuggle in javascript:
  const bookingUrl = appointmentBookingUrl(data.bookingUrl);
  return taskyCustomerPanel({
    tone: "peach",
    eyebrow: "Reschedule invitation",
    heading: "We'd love to see you again",
    intro: `Hi ${escapeHtml(data.customerName)}, ${cancelled
      ? "we noticed that your appointment was cancelled."
      : "we're sorry we missed you at your recent appointment."}`,
    body: [
      taskyParagraph(`Here are your original appointment details.`),
      appointmentFacts(data, { service: true }),
      taskyGap(),
      bookingUrl
        ? taskyButton("Book a new appointment", bookingUrl)
        : taskyNote("peach", "Would you like to reschedule?", "Please contact us to schedule a new appointment at your convenience."),
    ].join("\n"),
    signoff: "We look forward to seeing you.",
  });
}

export function thankYouEmailBody(data: Appointment & { companyName?: string }): string {
  return taskyCustomerPanel({
    tone: "green",
    eyebrow: "Visit complete",
    heading: "Thank you for your visit!",
    intro: `Hi ${escapeHtml(data.customerName)}, we truly appreciate your time and hope everything went well.`,
    body: [
      appointmentFacts(data, { service: true }),
      taskyGap(),
      taskyParagraph("How did your visit go? We’d love to hear your feedback."),
      taskyParagraph("We look forward to seeing you again soon!"),
    ].join("\n"),
    signoff: `Warm regards,<br>${strong(data.companyName || "Our Team")}`,
  });
}

export function birthdayRequestEmailBody(data: { contactName: string; tenantName: string; profileUpdateUrl: string }): string {
  return taskyCustomerPanel({
    tone: "pink",
    eyebrow: "Birthday club",
    heading: "When’s your birthday?",
    intro: `Hi ${escapeHtml(data.contactName)}, we'd love to make your birthday extra special. Share the date with us and you'll receive:`,
    body: [
      taskySteps([
        { tone: "peach", marker: "&#127873;", title: "Exclusive birthday offers", text: "Discounts and special promotions, just for you." },
        { tone: "lilac", marker: "&#128140;", title: "Personalized birthday messages", text: "A warm wish from us on the day." },
        { tone: "yellow", marker: "&#127775;", title: "Early access", text: "Be first to see our birthday-themed content." },
      ]),
      taskyButton("Add my birthday", data.profileUpdateUrl),
      taskyGap(20),
      taskyNote("yellow", "This link expires in 30 days.", "Your privacy is important to us. We'll only use your birthday to send you special offers and birthday wishes."),
      taskyLinkFallback(data.profileUpdateUrl),
    ].join("\n"),
    signoff: `Best regards,<br>${strong(data.tenantName)}`,
  });
}

// These are the same appointment details and actions as the HTML above.
// Keep URLs on their own lines so long confirmation tokens remain copyable.
function appointmentText(data: Appointment) {
  return [
    data.appointmentTitle,
    `${data.appointmentDate} at ${data.appointmentTime}`,
    data.duration && `Duration: ${data.duration} minutes`,
    data.location && `Location: ${data.location}`,
  ].filter(Boolean).join("\n");
}

export function reminderEmail(data: Parameters<typeof reminderEmailBody>[0]) {
  return {
    html: reminderEmailBody(data),
    text: [
      `Hi ${data.customerName}, here’s a reminder about your upcoming appointment.`,
      appointmentText(data),
      data.content,
      `Confirm your appointment\n${data.confirmUrl}`,
      `Decline your appointment\n${data.declineUrl}`,
      "Contact us if you need to reschedule. If you already confirmed by phone, no action is needed.",
    ].filter(Boolean).join("\n\n"),
  };
}

export function rescheduleEmail(data: Parameters<typeof rescheduleEmailBody>[0]) {
  const bookingUrl = appointmentBookingUrl(data.bookingUrl);
  return {
    html: rescheduleEmailBody(data),
    text: [
      `Hi ${data.customerName}, ${data.status === "cancelled"
        ? "your appointment was cancelled."
        : "we’re sorry we missed you at your appointment."}`,
      appointmentText(data),
      bookingUrl ? `Book a new appointment\n${bookingUrl}` : "Please contact us to schedule a new appointment.",
      "We look forward to seeing you.",
    ].join("\n\n"),
  };
}

export function thankYouEmail(data: Parameters<typeof thankYouEmailBody>[0]) {
  return {
    html: thankYouEmailBody(data),
    text: [
      `Hi ${data.customerName}, thank you for your visit!`,
      appointmentText(data),
      "How did your visit go? We’d love to hear your feedback.",
      `Warm regards,\n${data.companyName || "Our Team"}`,
    ].join("\n\n"),
  };
}

export function birthdayRequestEmail(data: Parameters<typeof birthdayRequestEmailBody>[0]) {
  return {
    html: birthdayRequestEmailBody(data),
    text: [
      `Hi ${data.contactName}, when’s your birthday?`,
      "Share your birthday for exclusive offers, personalized messages and early access to birthday content.",
      `Add my birthday\n${data.profileUpdateUrl}`,
      "This link expires in 30 days. We’ll only use your birthday to send you special offers and birthday wishes.",
      `Best regards,\n${data.tenantName}`,
    ].join("\n\n"),
  };
}
