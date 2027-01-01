import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, Loader2, Share2 } from "lucide-react";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";

export function AppointmentQRCode({ viewPath, label = "appointment", current = false }: {
  viewPath: string;
  label?: string;
  current?: boolean;
}) {
  const url = new URL(viewPath, window.location.origin).href;
  const [image, setImage] = useState<{ src: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  const [feedback, setFeedback] = useState<"copied" | "manual" | "shareFailed" | null>(null);

  useEffect(() => {
    let disposed = false;
    let src: string | undefined;
    setImage(null);
    setFailed(false);
    setFeedback(null);
    QRCode.toCanvas(url, { width: 1024, margin: 4, errorCorrectionLevel: "M" })
      .then(canvas => canvas.toBlob(blob => {
        if (disposed) return;
        if (!blob) return setFailed(true);
        src = URL.createObjectURL(blob);
        setImage({ src, file: new File([blob], `${label}-qr.png`, { type: "image/png" }) });
      }))
      .catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [url, label]);

  useEffect(() => {
    if (feedback !== "copied") return;
    const timer = setTimeout(() => setFeedback(null), 2000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const files = image ? [image.file] : [];
  const canShareImage = image && navigator.canShare?.({ files });
  async function share() {
    setFeedback(null);
    try {
      await navigator.share(canShareImage ? { files } : { url });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setFeedback("shareFailed");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback("copied");
    } catch {
      setFeedback("manual");
    }
  }

  return (
    <section className="mt-5 space-y-3 border-t pt-5 text-center" aria-label="Share QR code">
      <p className="font-bold">Share this {label}</p>
      <div className="mx-auto grid aspect-square w-52 max-w-full place-items-center rounded-2xl border bg-white text-black">
        {image ? <img className="w-full rounded-2xl" src={image.src} alt={`Scan to view this ${label}`} />
          : failed ? <p role="alert">QR code unavailable. Use the link below.</p>
          : <Loader2 className="animate-spin" aria-label="Generating QR code" />}
      </div>
      <p className="mx-auto max-w-sm text-sm text-muted-foreground">
        Anyone with this code or link can view the {label} details until 24 hours after it ends.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {typeof navigator.share === "function" && (
          <Button type="button" onClick={share}>
            <Share2 /> {canShareImage ? "Share QR code" : "Share link"}
          </Button>
        )}
        {image && (
          <Button asChild variant="outline">
            <a href={image.src} download={image.file.name}><Download /> Download QR</a>
          </Button>
        )}
        <Button type="button" variant="outline" onClick={copy} aria-live="polite">
          {feedback === "copied" ? <><Check /> Copied</> : <><Copy /> Copy link</>}
        </Button>
      </div>
      {feedback === "manual" && (
        <input className="w-full border px-3" aria-label="Copy this link" autoFocus readOnly
          onFocus={event => event.target.select()} value={url} />
      )}
      {feedback === "shareFailed" && <p role="alert">Sharing failed. Try downloading the code or copying the link.</p>}
      {!current && (
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 underline underline-offset-4">
          Open {label} <ExternalLink size={14} />
        </a>
      )}
    </section>
  );
}
