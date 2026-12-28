import { useTranslation } from "react-i18next";
import { Gift, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useOfferLibrary } from "@/hooks/useOfferLibrary";
import { promotionStatus } from "@shared/promotionStatus";
import { readPromotionDesign } from "@shared/promotionTemplates";
import type { CardOffer } from "@shared/cardEmail";

export interface BirthdayOfferSettings {
  promotionId: string | null;
  splitPromotionalEmail: boolean;
}

export interface BirthdayOfferControl extends BirthdayOfferSettings {
  onChange: (value: BirthdayOfferSettings) => void;
}

export function useBirthdayOffers(control?: BirthdayOfferControl) {
  const { data, isLoading, isError, refetch } = useOfferLibrary(!!control);
  const available = control ? (data?.promotions ?? []).filter((item) => promotionStatus(item) === "active") : [];
  const selected = available.find((item) => item.id === control?.promotionId);
  const offer: CardOffer | undefined = selected && {
    ...selected,
    code: selected.promotionalCodes?.length === 1 ? selected.promotionalCodes[0] : undefined,
    termsUrl: data?.tenantSlug && selected.termsContent?.replace(/<[^>]*>/g, "").trim()
      ? window.location.origin + "/p/" + encodeURIComponent(data.tenantSlug) + "/" + encodeURIComponent(selected.id) + "/terms"
      : undefined,
  };
  return { available, offer, isLoading, isError, refetch };
}

export function BirthdayOfferField({ control, library }: {
  control: BirthdayOfferControl;
  library: ReturnType<typeof useBirthdayOffers>;
}) {
  const { t } = useTranslation();
  const { promotionId, splitPromotionalEmail, onChange } = control;
  const { available, offer, isLoading, isError, refetch } = library;
  const placeholder = isLoading ? t("birthdays.promotions.selector.loading")
    : isError ? t("birthdays.promotions.selector.failedToLoad")
    : promotionId ? t("ecards.designer.offerUnavailable")
    : available.length ? t("ecards.designer.chooseOffer") : t("ecards.designer.noOffers");
  return (
    <div className="cd-offer">
      <div className="cd-row">
        <label htmlFor="card-offer">{t("ecards.designer.birthdayOffer")}</label>
        {promotionId && (
          <button type="button" className="cd-reset" onClick={() => onChange({ promotionId: null, splitPromotionalEmail: false })}>
            <X size={14} /> {t("ecards.designer.removeOffer")}
          </button>
        )}
      </div>
      <Select
        value={offer && promotionId ? promotionId : ""}
        disabled={!available.length}
        onValueChange={(id) => onChange({ promotionId: id, splitPromotionalEmail })}
      >
        <SelectTrigger id="card-offer">
          <Gift size={17} />
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="w-[var(--radix-select-trigger-width)]">
          {available.map((item) => (
            <SelectItem key={item.id} value={item.id} textValue={item.title}>
              <span className="break-words">{item.title}</span>
              <span className="ml-2 text-xs opacity-70">{t("promotionsPage.styles." + readPromotionDesign(item.metadata).template)}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p>
        {isError ? <button onClick={() => refetch()}>{t("ecards.designer.retry")}</button>
          : !isLoading && !available.length
            ? <a href="/promotions/create" target="_blank" rel="noreferrer">{t("promotionsPage.builder.title")}</a>
            : t("ecards.designer.offerScope")}
      </p>
      {offer && (
        <label className="cd-offer-split">
          <Switch checked={splitPromotionalEmail}
            onCheckedChange={(split) => onChange({ promotionId, splitPromotionalEmail: split })} />
          {t("ecards.designer.separateOffer")}
        </label>
      )}
    </div>
  );
}
