// The agreement a sender accepts before a newsletter preview goes to an address
// outside their team. The server logs the version and text with each acceptance,
// so change the version whenever the wording changes.
export const previewSendPermission = {
  version: "2026-12-20",
  text: "I confirm I have permission to send email to these addresses, and that they expect to receive this preview from me.",
} as const;
