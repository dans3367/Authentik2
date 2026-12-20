const addresses = {
  account: "noreply@zendwise.com",
  greeting: "greetings@zendwise.com",
  offer: "offers@zendwise.com",
} as const;

export function customerEmailSender(kind: keyof typeof addresses, businessName: string) {
  const email = addresses[kind];
  // Keep the address fixed even when a business name contains mailbox punctuation.
  const name = businessName.replace(/[\x00-\x1f\x7f<>]/g, " ").replace(/\s+/g, " ").trim() || "Zendwise";
  const quoted = name.replace(/["\\]/g, "\\$&");
  return { email, name, from: `"${quoted}" <${email}>` };
}

// A card with an embedded promotion belongs to the offers stream.
export function birthdayCardSender(businessName: string, embeddedOffer?: string | null) {
  return customerEmailSender(embeddedOffer ? "offer" : "greeting", businessName);
}
