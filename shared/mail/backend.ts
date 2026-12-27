import { resend } from "./resend";
import { ses } from "./ses";
import type { MailBackend } from "./types";

function backend(provider: string, region?: string): MailBackend {
  switch (provider) {
    case "resend":
      return resend;
    case "ses":
      return ses(region);
    default:
      throw new Error("Unsupported email provider");
  }
}

// Product notifications retain the existing transport. Never fall back to it
// for a customer whose identity or SES tenant isn't authorized to send.
export function mailBackend() {
  return backend(process.env.EMAIL_PROVIDER || "resend");
}

export function customerBackend() {
  return backend(
    process.env.CUSTOMER_EMAIL_PROVIDER || "ses",
    process.env.AWS_SES_CUSTOMER_REGION || "us-east-1",
  );
}

export function aliasDomain() {
  return (process.env.EMAIL_ALIAS_DOMAIN || "fly1.zendwise.com").trim().toLowerCase();
}
