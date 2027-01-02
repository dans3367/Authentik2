import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { loyaltyTermsVersion, type Program } from "@shared/loyalty";

export function LoyaltyTerms({ business, program }: { business: string; program: Program }) {
  const { t } = useTranslation(undefined, { keyPrefix: "loyalty" });
  return <Dialog.Root>
    <Dialog.Trigger type="button">{t("termsTitle")}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="ly-install-backdrop"/>
      <Dialog.Content className="ly-install-guide ly-terms">
        <Dialog.Close type="button" className="ly-install-close" aria-label={t("closeTerms")}><X size={20}/></Dialog.Close>
        <Dialog.Title>{t("termsTitle")}</Dialog.Title>
        <Dialog.Description>{business} · {t("termsVersion", { version: loyaltyTermsVersion })}</Dialog.Description>
        <h3>{t("termsCard")}</h3>
        <p>{t("termsEarn", { business, reward: program.reward, count: program.goal })}</p>
        <p>{t("termsAccess")}</p>
        <h3>{t("termsOffers")}</h3>
        <p>{t("termsOfferRules", { business })}</p>
        <h3>{t("termsEmail")}</h3>
        <p>{t("termsReceipts", { business })}</p>
        <p>{t("termsMarketing", { business })}</p>
        <p>{t("termsHelp", { business })}</p>
        <Dialog.Close type="button" className="ly-install-done">{t("doneGuide")}</Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
