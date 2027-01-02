import * as Dialog from "@radix-ui/react-dialog";
import { Citrus, Coffee, Flower2, Gift, Leaf, Pointer, Star, Waves, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { visibleStamps, type Balance, type Settings, type StampDetail } from "@shared/loyalty";
import { Illustration } from "@shared/loyaltyArtwork";
import "./stamp-card.css";

type Theme = Settings["theme"];
const stamps = { coffee: Coffee, citrus: Citrus, bloom: Flower2, forest: Leaf, ocean: Waves, midnight: Star };

export function ThemeSample({ theme, sampleRef }: { theme: Theme; sampleRef?: React.Ref<HTMLSpanElement> }) {
  return <span ref={sampleRef} className="lc-sample" data-card={theme}><Illustration theme={theme}/></span>;
}

function StampTime({ value }: { value: string }) {
  const { i18n } = useTranslation();
  return <time dateTime={value}>{new Date(value).toLocaleString(i18n.language, {
    year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
  })}</time>;
}

function StampDetails({ number, detail, theme, business, children }: {
  number: number; detail: StampDetail; theme: Theme; business: string; children: React.ReactNode;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "loyalty" });
  return <Dialog.Root>
    <Dialog.Trigger className="lc-earned" aria-label={t("stampDetails", { number })}>{children}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="ly-install-backdrop"/>
      <Dialog.Content className="ly-install-guide lc-details" data-card={theme}>
        <Dialog.Close className="ly-install-close" aria-label={t("closeStamp")}><X size={20}/></Dialog.Close>
        <div className="lc-earned" aria-hidden="true">{children}</div>
        <Dialog.Title>{t("stampNumber", { number })}</Dialog.Title>
        <Dialog.Description>{business}</Dialog.Description>
        <dl>
          {detail.requestedAt && <div><dt>{t("stampRequested")}</dt><dd><StampTime value={detail.requestedAt}/></dd></div>}
          <div><dt>{t(detail.requestedAt ? "stampApproved" : "stampAdded")}</dt><dd><StampTime value={detail.addedAt}/></dd></div>
        </dl>
        <Dialog.Close className="ly-install-done">{t("doneGuide")}</Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function StampCard({ settings, business, stamps: count, rewards, preview, stampDetails }: {
  settings: Settings; business: string; preview?: boolean; stampDetails?: StampDetail[];
} & Balance) {
  const { t } = useTranslation(undefined, { keyPrefix: "loyalty" });
  const { theme, goal, reward } = settings;
  const Mark = stamps[theme];
  const progress = visibleStamps({ stamps: count, rewards }, goal);
  const columns = Math.min(goal, goal > 15 || goal % 6 === 0 ? 6 : goal % 4 === 0 ? 4 : 5);
  return <article className="lc-card" data-card={theme} aria-label={t("card")}>
    <div className="lc-top">
      <div>
        <div className="lc-business">{business}</div>
        <div className="lc-reward">{reward || t("sample")}</div>
        <div className="lc-target">{t("goal", { count: goal })}</div>
      </div>
      <Illustration theme={theme}/>
    </div>
    {!preview && <>
      <div className="lc-stamps" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: goal }, (_, i) => {
          const icon = i === goal - 1 ? <Gift/> : i < progress ? <Mark/> : i + 1;
          const detail = stampDetails?.[i];
          return i < progress && detail
            ? <StampDetails key={i + detail.addedAt} number={i + 1} detail={detail} theme={theme} business={business}>{icon}</StampDetails>
            : <span key={i} aria-hidden="true" className={i < progress ? "lc-earned" : ""}>{icon}</span>;
        })}
      </div>
      {!!stampDetails?.length && <div className="lc-hint"><Pointer size={15}/>{t("stampHint")}</div>}
      <div className="lc-foot">
        <strong>{t("progress", { count: progress, goal })}</strong>
        <span>{rewards ? t("ready", { count: rewards }) : t("left", { count: goal - progress })}</span>
      </div>
    </>}
  </article>;
}
