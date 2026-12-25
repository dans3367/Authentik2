import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { useTranslation } from "react-i18next";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { publicFormUrl } from "@/lib/formUrl";
import "./form-qr-code.css";

interface FormQRCodeProps {
  formId: string;
  formTitle: string;
}

export function FormQRCode({ formId, formTitle }: FormQRCodeProps) {
  const { t } = useTranslation(undefined, { keyPrefix: "formsPage.qrCode" });
  const formUrl = publicFormUrl(formId);
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"copy" | "copied" | "manual">("copy");
  const link = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let current = true;
    setImage("");
    setFailed(false);
    // Large enough to print, with the four-module quiet zone scanners expect.
    QRCode.toDataURL(formUrl, { width: 1024, margin: 4, errorCorrectionLevel: "M" })
      .then(url => current && setImage(url))
      .catch(error => {
        console.error("Error generating QR code:", error);
        if (current) setFailed(true);
      });
    return () => { current = false; };
  }, [formUrl]);

  useEffect(() => {
    if (copyStatus !== "copied") return;
    const timer = setTimeout(() => setCopyStatus("copy"), 2000);
    return () => clearTimeout(timer);
  }, [copyStatus]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(formUrl);
      setCopyStatus("copied");
    } catch {
      // The clipboard API is missing on plain HTTP; leave the link selected if this fails too.
      link.current?.focus();
      link.current?.select();
      setCopyStatus(document.execCommand("copy") ? "copied" : "manual");
    }
  }

  function download() {
    if (!image) return;
    const anchor = document.createElement("a");
    anchor.download = `${formTitle}-qr-code.png`;
    anchor.href = image;
    anchor.click();
  }

  return (
    <div className="fq">
      <div className="fq-stage">
        <div className="fq-code" aria-busy={!image && !failed}>
          {image && <img src={image} alt={t("alt", { title: formTitle })} />}
          {failed && <p role="alert">{t("error")}</p>}
        </div>
      </div>

      <div className="fq-actions">
        {/* aria-disabled keeps the button focusable when the dialog opens. */}
        <button type="button" className="fq-button fq-primary" aria-disabled={!image} onClick={download}>
          <Download size={17} />
          {t("download")}
        </button>
        <a className="fq-button" href={formUrl} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} />
          {t("open")}
        </a>
      </div>

      <div className="fq-share">
        <label htmlFor={`form-link-${formId}`}>{t("link")}</label>
        <div className="fq-link">
          <input
            id={`form-link-${formId}`}
            ref={link}
            dir="ltr"
            readOnly
            value={formUrl}
            onFocus={event => event.target.select()}
          />
          <button type="button" className="fq-button" aria-live="polite" onClick={copy}>
            {copyStatus === "copied" ? <Check size={16} /> : <Copy size={15} />}
            {t(copyStatus === "copied" ? "copied" : "copy")}
          </button>
        </div>
        {copyStatus === "manual" && <p role="status">{t("manual")}</p>}
      </div>
    </div>
  );
}
