import { resend } from "./resend";
import { ses } from "./ses";
import type { MailBackend } from "./types";

export function mailBackend(): MailBackend {
  switch (process.env.EMAIL_PROVIDER || "resend") {
    case "resend":
      return resend;
    case "ses":
      return ses();
    default:
      throw new Error("Unsupported EMAIL_PROVIDER");
  }
}
