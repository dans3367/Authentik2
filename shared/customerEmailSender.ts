// The mailbox must come from the authorized account or platform sender.
export function formatEmailSender(displayName: string, email: string) {
  const name = displayName.replace(/[\x00-\x1f\x7f<>]/g, " ").replace(/\s+/g, " ").trim() || "Zendwise";
  const quoted = name.replace(/["\\]/g, "\\$&");
  return { fromEmail: email, fromName: name, from: `"${quoted}" <${email}>` };
}
