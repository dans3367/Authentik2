import { z } from "zod";

export const BLOG_DOMAIN = "zippmail.net";
export const blogTakenMessage = "That blog address is taken. Try another name.";

// Keep platform, sender and DNS infrastructure names out of the customer namespace.
const reserved = new Set([
  "www", "www2", "admin", "api", "app", "auth", "account", "accounts", "billing", "blog",
  "blogs", "cdn", "dashboard", "dev", "docs", "help", "login", "oauth", "preview", "register",
  "secure", "signup", "staging", "static", "status", "support", "test", "zipp", "getzipp", "zippmail",
  "mail", "email", "mx", "pop", "pop3", "imap", "smtp", "webmail", "autoconfig", "autodiscover",
  "postmaster", "abuse", "send", "bounce", "bounces", "links", "track", "tracking", "unsubscribe",
  "ns1", "ns2", "ftp", "mta-sts",
]);

export const blogSubdomainSchema = z.string().trim().toLowerCase()
  .min(1, "Enter a name for your blog.")
  .max(63, "Use 63 characters or fewer.")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use letters, numbers and single hyphens between words.")
  .refine(name => !reserved.has(name), "This name is reserved. Try another name.");

export function suggestBlogName(name: string) {
  return name.normalize("NFKD").toLowerCase().replace(/\p{M}|['’]/gu, "")
    .replace(/[^a-z0-9]+/g, "-").slice(0, 63).replace(/^-|-$/g, "");
}
