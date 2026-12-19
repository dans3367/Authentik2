import type { NewsletterWithUser } from "@shared/schema";
import { addDays, startOfDay, subDays } from "date-fns";

export type LibraryItem = NewsletterWithUser & {
  delivered?: number;
};

export const uniqueOpens = (item: LibraryItem) => item.opens ?? item.uniqueOpenCount ?? 0;
export const sentTime = (item: LibraryItem) => (item.sentAt ? new Date(item.sentAt).getTime() : 0);
export const rate = (value: number | undefined, total: number | undefined) =>
  value != null && total ? value / total : undefined;

export function totals(items: LibraryItem[]) {
  const recipients = items.reduce((sum, n) => sum + (n.recipientCount ?? 0), 0);
  // Older campaigns may predate delivery tracking. Never infer delivery from recipients.
  const delivered =
    items.length && items.every((n) => n.delivered != null)
      ? items.reduce((sum, n) => sum + n.delivered!, 0)
      : undefined;
  const opens = items.reduce((sum, n) => sum + uniqueOpens(n), 0);
  const clicks = items.reduce((sum, n) => sum + (n.clickCount ?? 0), 0);
  return {
    recipients,
    delivered,
    opens,
    clicks,
    deliveryRate: rate(delivered, recipients),
    openRate: rate(opens, delivered),
    clickRate: rate(clicks, delivered),
  };
}

export function report(items: LibraryItem[], days: number, now = new Date()) {
  const end = startOfDay(addDays(now, 1));
  const start = days ? +subDays(end, days) : 0;
  const prior = +subDays(end, 2 * days);
  const sent = items.filter((n) => n.status === "sent").sort((a, b) => sentTime(a) - sentTime(b));
  const current = sent.filter((n) => sentTime(n) >= start && sentTime(n) < +end);
  const previous = sent.filter((n) => sentTime(n) >= prior && sentTime(n) < start);
  return { current, total: totals(current), previous: previous.length ? totals(previous) : undefined };
}

export function deviceFromAgent(agent: unknown) {
  if (typeof agent !== "string" || /proxy|bot|crawler|scanner/i.test(agent)) return "unknown";
  if (/ipad|tablet|kindle|android(?!.*mobile)/i.test(agent)) return "tablet";
  if (/mobile|iphone|ipod|android/i.test(agent)) return "mobile";
  if (/windows|macintosh|linux|cros/i.test(agent)) return "desktop";
  return "unknown";
}

export function reportCSV(items: LibraryItem[], headers: string[]) {
  const rows = items.map((n) => {
    const { recipients, delivered, opens, clicks } = totals([n]);
    return [
      n.title,
      n.subject,
      n.sentAt ? new Date(n.sentAt).toISOString() : "",
      recipients,
      delivered,
      opens,
      clicks,
    ];
  });
  return [headers, ...rows]
    .map((row) =>
      row
        .map((value) => {
          const text = String(value ?? "");
          const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
