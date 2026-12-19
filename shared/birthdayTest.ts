import { z } from "zod";

export const birthdayTestAddress = z.string().trim().email();

// Suggest a correction without silently changing an intended recipient.
export function suggestedBirthdayAddress(value: string): string | undefined {
  const parsed = birthdayTestAddress.safeParse(value);
  if (!parsed.success) return;
  const [local, domain] = parsed.data.split("@");
  if (/^(?:gmai|gmal|gmial|gamil)\.com$|^gmail\.(?:co|con|cm)$/i.test(domain)) {
    return `${local}@gmail.com`;
  }
}

export type BirthdayTestStatus =
  | "queued" | "sending" | "sent" | "delivered" | "delayed"
  | "failed" | "expired" | "bounced" | "suppressed";
