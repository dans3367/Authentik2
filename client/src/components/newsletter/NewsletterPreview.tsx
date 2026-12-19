import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Maximize2, Monitor, Smartphone } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface PreviewProps {
  html: string;
  mobile: boolean;
  setMobile: (mobile: boolean) => void;
  expand?: () => void;
  full?: boolean;
  inDialog?: boolean;
}

export function NewsletterPreview({ html, mobile, setMobile, expand, full, inDialog }: PreviewProps) {
  const { t } = useTranslation();
  const Title = inDialog ? DialogTitle : "h2";
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const target = mobile ? 360 : 600;

  // Keep the email's media queries tied to the chosen device, even in a narrow column.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  const scale = width ? Math.min(1, width / target) : 1;

  return (
    <div className={full ? "nd-preview nd-full" : "nd-preview"}>
      <div className="nd-heading">
        <Title>{t("newsletter.view.emailPreview")}</Title>
        <div className="nl-switch">
          <button
            type="button"
            aria-label={t("newsletter.detail.desktop")}
            aria-pressed={!mobile}
            onClick={() => setMobile(false)}
          >
            <Monitor size={17} />
          </button>
          <button
            type="button"
            aria-label={t("newsletter.detail.mobile")}
            aria-pressed={mobile}
            onClick={() => setMobile(true)}
          >
            <Smartphone size={17} />
          </button>
        </div>
        {expand && (
          <button className="nd-expand" aria-label={t("newsletter.detail.expand")} onClick={expand}>
            <Maximize2 size={16} />
          </button>
        )}
      </div>
      <div className="nd-frame" ref={frame}>
        {html ? (
          <div style={{ width: target * scale }}>
            <iframe
              title={t("newsletter.view.emailPreview")}
              sandbox="allow-same-origin"
              srcDoc={html}
              data-testid="iframe-email-preview"
              style={{
                width: target,
                height: `${100 / scale}%`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }}
            />
          </div>
        ) : (
          <p>{t("newsletter.detail.noContent")}</p>
        )}
      </div>
    </div>
  );
}

export function PreviewDialog({
  open,
  onOpenChange,
  ...preview
}: PreviewProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="nd-dialog" aria-describedby={undefined}>
        <NewsletterPreview {...preview} full inDialog />
      </DialogContent>
    </Dialog>
  );
}
