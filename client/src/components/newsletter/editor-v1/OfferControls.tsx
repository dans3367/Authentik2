import { useTranslation } from "react-i18next";
import { offerStyle, type Props } from "@shared/newsletterV1";
import { promotionType } from "@shared/promotionTypeTheme";
import { PromotionPicker } from "@/components/promotions/PromotionPicker";
import { PromotionStylePicker } from "@/components/promotions/PromotionStylePicker";

export function OfferControls({ value: p, change }: { value: Props; change: (patch: Props) => void }) {
  const { t } = useTranslation();
  return <>
    <PromotionPicker className="ev-upload ev-offer-picker" current={p.offer}
      addLabel={t("promotionsPage.builder.chooseTemplate")}
      onBlock={offer => change({ offer })}
      onRemove={() => change({ offer: undefined })} />
    <fieldset>
      <legend>{t("promotionsPage.styles.label")}</legend>
      <PromotionStylePicker type={promotionType(p.offer?.type)} value={{ template: offerStyle(p) }}
        templateColors={p.templateColors}
        onChange={({ template }) => change({ offerStyle: template })} />
    </fieldset>
    {!p.offer && <fieldset>
      <legend>{t("promotionsPage.builder.customOffer")}</legend>
      <label className="ev-field">{t("promotionsPage.builder.headline")}
        <input value={p.text ?? ""} maxLength={20000} placeholder={t("promotionsPage.builder.sampleTitle")}
          onChange={e => change({ text: e.target.value })} />
      </label>
      <label className="ev-field">{t("promotionsPage.builder.message")}
        <textarea rows={3} value={p.detail ?? ""} maxLength={20000} onChange={e => change({ detail: e.target.value })} />
      </label>
      <label className="ev-field">{t("promotionsPage.builder.offerCode")}
        <input value={p.offerCode ?? ""} maxLength={120} onChange={e => change({ offerCode: e.target.value })} />
      </label>
    </fieldset>}
  </>;
}
