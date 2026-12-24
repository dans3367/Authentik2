import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";

export function campaignDetailPath(emailType?: string | null) {
  // "advertise" is the retired Advertise section, now listed with promotions.
  return emailType === "promotion" || emailType === "advertise" ? "/promotion-campaigns" : "/newsletters";
}

/** The campaign library and editors share workflow strings. Only offer-specific copy differs. */
export function useCampaign() {
  const [path] = useLocation();
  const { t: translate, i18n } = useTranslation();
  const section = path.split("/")[1];
  const isPromotion = section === "promotion-campaigns";
  const emailType = isPromotion ? "promotion" : "newsletter";
  const basePath = isPromotion ? "/promotion-campaigns" : "/newsletter";
  const itemLabel = isPromotion ? "Promotional email" : "Newsletter";
  const t = useCallback((key: string, options?: string | Record<string, unknown>, values?: Record<string, unknown>) => {
    const keys = isPromotion && key.startsWith("newsletter.")
      ? [key.replace(/^newsletter\./, "promotionCampaign."), key]
      : key;
    return translate(keys, typeof options === "string" ? { defaultValue: options, ...values } : options);
  }, [translate, isPromotion]);
  return { t, i18n, isPromotion, emailType, basePath, itemLabel, detailPath: campaignDetailPath(emailType) };
}
