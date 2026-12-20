import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Monitor, Smartphone } from "lucide-react";
import { AudienceHeader } from "@/components/Audience";
import "@/components/tasky-forms.css";

/**
 * The Tasky (nl-*) page frame: date line and shop selector, a large title with
 * an illustration, the page's actions on the right and an optional intro line.
 * The wrapper maps the Tasky palette onto the shadcn variables (.tasky-vars),
 * so shadcn parts inside the page pick up the same colours.
 */
export function TaskyPage({
  title,
  illustration,
  actions,
  intro,
  className,
  titleTestId,
  children,
}: {
  title: string;
  illustration: ReactNode;
  actions?: ReactNode;
  intro?: ReactNode;
  className?: string;
  titleTestId?: string;
  children: ReactNode;
}) {
  return (
    <div className={`nl-width nl-page tasky-vars ${className ?? ""}`}>
      <AudienceHeader title={title} titleTestId={titleTestId} illustration={illustration}>
        {actions && <div className="nl-actions">{actions}</div>}
      </AudienceHeader>
      {intro && <p className="tasky-intro">{intro}</p>}
      {children}
    </div>
  );
}

export type PreviewDevice = "desktop" | "mobile";

/** The Desktop / Mobile pill switch used in the email preview dialogs. */
export function DeviceSwitch({
  value,
  onChange,
}: {
  value: PreviewDevice;
  onChange: (device: PreviewDevice) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="nl-switch tasky-devices" role="group" aria-label={t("common.devices.device")}>
      <button type="button" aria-pressed={value === "desktop"} onClick={() => onChange("desktop")}>
        <Monitor size={15} />
        {t("common.devices.desktop")}
      </button>
      <button type="button" aria-pressed={value === "mobile"} onClick={() => onChange("mobile")}>
        <Smartphone size={15} />
        {t("common.devices.mobile")}
      </button>
    </div>
  );
}
