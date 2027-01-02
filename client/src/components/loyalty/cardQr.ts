import { useEffect, useState } from "react";
import { loyaltyLanHost } from "@/lib/apiConfig";
import { checkoutPattern } from "@shared/loyalty";
import QRCode from "qrcode";

export function cardLink(id: string) {
  const origin = import.meta.env?.VITE_LOYALTY_CARD_ORIGIN || window.location.origin;
  const url = new URL("/rewards/" + id, origin);
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) url.hostname = loyaltyLanHost;
  return url.href;
}

// A checkout QR only identifies the same temporary code as manual entry.
// Include the program so a nearby shop's card cannot match by accident.
export function checkoutPayload(programId: string, code: string) {
  return `loyalty:v1:${programId}:${code}`;
}

export function readCheckoutCode(programId: string, value: string) {
  const prefix = checkoutPayload(programId, "");
  const code = value.slice(prefix.length);
  return value.startsWith(prefix) && checkoutPattern.test(code) ? code : null;
}

export function useQrImage(value: string, width: number) {
  const [qr, setQr] = useState<{ value: string; image: string }>();
  useEffect(() => {
    if (!value) return;
    let current = true;
    QRCode.toDataURL(value, { width, margin: 4, errorCorrectionLevel: "M" })
      .then(image => { if (current) setQr({ value, image }); })
      .catch(() => { if (current) setQr({ value, image: "error" }); });
    return () => { current = false; };
  }, [value, width]);
  return qr?.value === value ? qr.image : "";
}
