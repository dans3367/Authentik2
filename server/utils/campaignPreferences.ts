/** "advertise" is the retired Advertise section. Its emails now live in, and send as, promotions. */
export function isPromotionEmail(emailType: string | null | undefined) {
  return emailType === "promotion" || emailType === "advertise";
}

/** Promotions use the Marketing preference. Everything else uses the Newsletters one. */
export function acceptsCampaign(
  emailType: string | null,
  contact: { prefMarketing?: boolean | null; prefNewsletters?: boolean | null },
  hasAttachedPromotion = false,
) {
  if (hasAttachedPromotion && !contact.prefMarketing) return false;
  return isPromotionEmail(emailType) ? contact.prefMarketing === true : contact.prefNewsletters !== false;
}
