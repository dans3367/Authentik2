import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Camera, ImagePlus } from "lucide-react";
import jsQR from "jsqr";
import { readCheckoutCode } from "./cardQr";

// Decode entirely on this device. Bound the canvas size even for large phone photos.
function decode(source: HTMLVideoElement | ImageBitmap, canvas: HTMLCanvasElement, limit: number) {
  const [w, h] = source instanceof HTMLVideoElement
    ? [source.videoWidth, source.videoHeight] : [source.width, source.height];
  const scale = Math.min(1, limit / Math.max(w, h));
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  return jsQR(pixels.data, width, height, { inversionAttempts: "dontInvert" })?.data;
}

export default function CardScanner({ programId, onCode, onCancel }: {
  programId: string;
  onCode: (code: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "loyalty" });
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState(!!navigator.mediaDevices?.getUserMedia);
  const [notice, setNotice] = useState(camera ? "aim" : "cameraUnavailable");
  const [photo, setPhoto] = useState<File>();
  const accept = useEffectEvent((value: string) => {
    const code = readCheckoutCode(programId, value);
    if (code) onCode(code);
    else setNotice("wrongQr");
    return !!code;
  });

  useEffect(() => {
    if (!camera) return;
    const preview = video.current!;
    const canvas = document.createElement("canvas");
    let stream: MediaStream | undefined;
    let timer: number;
    let closed = false;
    function stop() {
      closed = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      if (preview.srcObject === stream) preview.srcObject = null;
    }
    function unavailable() {
      if (closed) return;
      stop();
      setCamera(false);
      setNotice("cameraUnavailable");
    }
    function scan() {
      if (closed) return;
      try {
        if (preview.readyState >= 2 && preview.videoWidth) {
          const value = decode(preview, canvas, 800);
          if (value && accept(value)) return stop();
        }
        timer = window.setTimeout(scan, 180);
      } catch { unavailable(); }
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (closed) return stop();
        stream.getVideoTracks()[0]?.addEventListener("ended", unavailable, { once: true });
        preview.srcObject = stream;
        await preview.play();
        scan();
      } catch { unavailable(); }
    }
    void start();
    const hide = () => { if (document.hidden) unavailable(); };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, [camera]);

  useEffect(() => {
    if (!photo) return;
    let cancelled = false;
    Promise.resolve().then(() => createImageBitmap(photo)).then(bitmap => {
      try {
        if (cancelled) return;
        const value = decode(bitmap, document.createElement("canvas"), 1600);
        if (value) accept(value);
        else setNotice("noQr");
      } finally { bitmap.close(); }
    }).catch(() => { if (!cancelled) setNotice("noQr"); });
    return () => { cancelled = true; };
  }, [photo]);

  return <div className="ly-scanner">
    {camera && <video ref={video} aria-label={t("scan")} muted playsInline autoPlay/>}
    <p role="status">{t(notice)}</p>
    <div className="nl-actions">
      <label className="nl-btn">
        <ImagePlus size={17}/>{t("photo")}
        <input className="sr-only" type="file" accept="image/*" capture="environment" onChange={event => {
          const file = event.target.files?.[0];
          if (!file) return;
          event.target.value = "";
          setCamera(false);
          setNotice("loading");
          setPhoto(file);
        }}/>
      </label>
      {!camera && !!navigator.mediaDevices?.getUserMedia && <button className="nl-btn" onClick={() => {
        setPhoto(undefined);
        setNotice("aim");
        setCamera(true);
      }}><Camera size={17}/>{t("retry")}</button>}
      <button className="nl-btn" onClick={onCancel}>{t("cancel")}</button>
    </div>
  </div>;
}
