import { z } from "zod";

const sharedDomain = "zendwise.com";
const localName = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
const reserved = new Set([
  "admin",
  "administrator",
  "support",
  "noreply",
  "abuse",
  "postmaster",
  "security",
  "greetings",
  "offers",
  "zendwise",
]);

export function senderIssue(value: string, custom: boolean) {
  if (!value) return custom ? "Enter a business email address." : "Enter an address name.";
  if (!custom) {
    if (!localName.test(value) || value.length > 64)
      return "Use letters and numbers with single dots, hyphens or underscores between them.";
    if (reserved.has(value.replace(/[._-]/g, ""))) return "This name is reserved. Try another name.";
    return "";
  }
  const [name, domain] = value.split("@");
  if (!z.string().email().max(254).safeParse(value).success || name.length > 64 || !localName.test(name)) {
    return "Enter a full address such as news@bakery.com.";
  }
  return domain === sharedDomain || domain.endsWith("." + sharedDomain)
    ? "Choose the Zendwise address option for this domain."
    : "";
}
