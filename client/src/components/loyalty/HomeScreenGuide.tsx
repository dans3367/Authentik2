import * as Dialog from "@radix-ui/react-dialog";
import { Check, PlusSquare, Share, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Program } from "@shared/loyalty";

export function HomeScreenGuide({ program, business }: { program: Program; business: string }) {
  const { t } = useTranslation(undefined, { keyPrefix: "loyalty" });
  // iPadOS can present a desktop user agent.
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const installed = (navigator as Navigator & { standalone?: boolean }).standalone ||
    window.matchMedia("(display-mode: standalone)").matches;
  if (!ios || installed) return null;

  return <Dialog.Root>
    <Dialog.Trigger className="ly-install"><PlusSquare size={17}/>{t("install")}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="ly-install-backdrop"/>
      <Dialog.Content className="ly-install-guide">
        <Dialog.Close className="ly-install-close" aria-label={t("closeGuide")}><X size={20}/></Dialog.Close>
        <img src={`/api/public/loyalty/icons/${program.theme}/180.png`} alt="" width={64} height={64}/>
        <Dialog.Title>{t("homeScreen")}</Dialog.Title>
        <Dialog.Description>{t("homeIntro", { business })}</Dialog.Description>
        <ol>
          <li><Share/>{t("homeShare")}</li>
          <li><PlusSquare/>{t("homeChoose")}</li>
          <li><Check/>{t("homeAdd")}</li>
        </ol>
        <Dialog.Close className="ly-install-done">{t("doneGuide")}</Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
