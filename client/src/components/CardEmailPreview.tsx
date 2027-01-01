import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Expand, Monitor, Smartphone } from "lucide-react";
import { renderCardEmail, type CardEmail } from "@shared/cardEmail";
import { isAdjusted, type CoverPlacement } from "@shared/cardCover";
import { cardCoverStyle } from "@/lib/cardCoverStyle";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// Scale the desktop viewport itself on phones. Merely shrinking the iframe
// to fit the dialog would trigger the mobile media query in both modes.
function EmailViewport({ html, mobile, placement }: { html: string; mobile: boolean; placement?: CoverPlacement }) {
  const { t } = useTranslation();
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  const viewport = mobile ? Math.min(375, width || 375) : 760;
  const scale = width ? Math.min(1, width / viewport) : 1;
  return (
    <div className="cd-email-viewport" ref={container}>
      {/* Local covers require a same-origin frame. Keep scripts and forms disabled. */}
      <iframe
        title={t("ecards.designer.emailPreview")}
        srcDoc={html}
        onLoad={({ currentTarget }) => {
          // The send pipeline bakes the crop into a new file. Preview it locally
          // so adjusting an unsaved card never creates an upload.
          if (!placement || !isAdjusted(placement)) return;
          const img = currentTarget.contentDocument?.querySelector<HTMLImageElement>(".cover img");
          if (!img?.naturalWidth) return;
          const frame = img.ownerDocument.createElement("div");
          frame.style.cssText = "position:relative;overflow:hidden;aspect-ratio:2/1;border-radius:20px 20px 0 0";
          img.replaceWith(frame);
          frame.append(img);
          Object.assign(img.style, cardCoverStyle({ width: img.naturalWidth, height: img.naturalHeight }, placement),
            { borderRadius: "0" });
        }}
        sandbox="allow-same-origin"
        style={{
          width: viewport,
          height: `${100 / scale}%`,
          transform: `translateX(-50%) scale(${scale})`,
        }}
      />
    </div>
  );
}

export function CardEmailPreview({ card, separateOffer, placement, children }: {
  card: CardEmail;
  separateOffer?: string;
  placement?: CoverPlacement;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer" });
  const [open, setOpen] = useState(false);
  const [showOffer, setShowOffer] = useState(false);
  const [mobile, setMobile] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setShowOffer(false);
        if (next) setMobile(window.matchMedia("(max-width: 600px)").matches);
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Expand />
          {t("emailPreview")}
        </Button>
      </DialogTrigger>
      <DialogContent className="gc-dialog cd-email-dialog" dir="ltr"
        onEscapeKeyDown={(event) => {
          // Let the recipient field dismiss its suggestions before closing the preview.
          if (event.target instanceof Element && event.target.matches('[role="combobox"][aria-expanded="true"]')) {
            event.preventDefault();
          }
        }}>
        <div className="cd-email-header">
          <DialogTitle>{t("emailPreview")}</DialogTitle>
          <DialogDescription className="sr-only">{t("previewDescription")}</DialogDescription>
          {separateOffer && (
            <div role="group" aria-label={t("separateOffer")}>
              <button aria-pressed={!showOffer} onClick={() => setShowOffer(false)}>{t("birthdayCard")}</button>
              <button aria-pressed={showOffer} onClick={() => setShowOffer(true)}>{t("followUpOffer")}</button>
            </div>
          )}
          <div role="group" aria-label={t("emailPreview")}>
            <button aria-pressed={!mobile} onClick={() => setMobile(false)}>
              <Monitor size={16} />
              {t("desktop")}
            </button>
            <button aria-pressed={mobile} onClick={() => setMobile(true)}>
              <Smartphone size={16} />
              {t("mobile")}
            </button>
          </div>
        </div>
        <div className="cd-envelope">
          <div>
            <b>{t("from")}</b> {card.senderName || card.brandName || "The Team"}
          </div>
          <div>
            <b>{t("to")}</b> {card.recipientName}
            {children && <span className="cd-sample">{t("sample")}</span>}
          </div>
        </div>
        {open && <EmailViewport placement={showOffer ? undefined : placement} html={showOffer && separateOffer ? separateOffer : renderCardEmail(card)} mobile={mobile} />}
        {open && children}
      </DialogContent>
    </Dialog>
  );
}
