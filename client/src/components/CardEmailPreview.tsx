import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Expand, Monitor, Smartphone } from "lucide-react";
import { renderCardEmail, type CardEmail } from "@shared/cardEmail";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// Scale the desktop viewport itself on phones. Merely shrinking the iframe
// to fit the dialog would trigger the mobile media query in both modes.
function EmailViewport({ html, mobile }: { html: string; mobile: boolean }) {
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

export function CardEmailPreview({ card }: { card: CardEmail }) {
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer" });
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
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
      <DialogContent className="gc-dialog cd-email-dialog" dir="ltr">
        <div className="cd-email-header">
          <DialogTitle>{t("emailPreview")}</DialogTitle>
          <DialogDescription className="sr-only">{t("previewDescription")}</DialogDescription>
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
          </div>
        </div>
        {open && <EmailViewport html={renderCardEmail(card)} mobile={mobile} />}
      </DialogContent>
    </Dialog>
  );
}
