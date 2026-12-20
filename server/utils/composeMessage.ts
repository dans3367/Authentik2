import { replaceEmailPlaceholders, type EmailContactInfo } from "./emailPlaceholders";

export type ComposeEnvelope = {
  subject: string;
  content: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  companyName: string;
  phone?: string | null;
  address?: string | null;
  operatingHours?: string | null;
  tags: string[];
};

function businessFields(message: ComposeEnvelope, unsubscribeUrl?: string) {
  let officeHours = "";
  if (message.operatingHours) {
    try {
      const hours = JSON.parse(message.operatingHours);
      officeHours = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
        .flatMap((day) => {
          const entry = hours?.[day.toLowerCase()];
          if (!entry || entry.closed || !entry.open || !entry.close) return [];
          return [`${day.slice(0, 3)} ${entry.open}–${entry.close}`];
        })
        .join(", ");
    } catch {
      officeHours = message.operatingHours;
    }
  }
  return { phone: message.phone, address: message.address, officeHours, unsubscribeUrl };
}

export function composeSubject(message: ComposeEnvelope, contact: EmailContactInfo) {
  return (
    replaceEmailPlaceholders(message.subject, contact, message.companyName, false, businessFields(message))
      .replace(/[\r\n]+/g, " ")
      .trim() || message.fromName
  );
}

export function renderComposeMessage(
  message: ComposeEnvelope,
  contact: EmailContactInfo,
  unsubscribeUrl?: string,
) {
  const body = replaceEmailPlaceholders(
    message.content,
    contact,
    message.companyName,
    true,
    businessFields(message, unsubscribeUrl),
  );
  const footer = unsubscribeUrl
    ? `<a href="${unsubscribeUrl}">Unsubscribe</a> · <a href="${unsubscribeUrl}">Update preferences</a>`
    : "Test email · Unsubscribe links are added to live campaigns.";
  return {
    subject: composeSubject(message, contact),
    html: `<div style="max-width:640px;margin:auto;line-height:1.7;font-family:Arial,sans-serif">${body}<div style="margin-top:24px;border-top:1px solid #ddd;padding-top:16px;font-size:13px">${footer}</div></div>`,
    from: `"${message.fromName.replace(/["\\]/g, "\\$&")}" <${message.fromEmail}>`,
    replyTo: message.replyTo || undefined,
    headers: unsubscribeUrl
      ? {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        }
      : undefined,
    metadata: Object.fromEntries(message.tags.map((tag, i) => [`tag_${i + 1}`, tag])),
  };
}
