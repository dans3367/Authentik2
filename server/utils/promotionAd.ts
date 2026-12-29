import sharp from "sharp";
import type { Offer } from "../../shared/newsletterV3";

export type Ad = { name: string; price?: string };

// The writer supplies a visual brief. Take the actual lettering from the author,
// even if the model rewrites the price or rearranges image slots.
export function adForImage(attrs: Record<string, string>, prompt: string, offer?: Offer): Ad | undefined {
  if (offer) {
    const index = Number(attrs["data-item"] ?? (offer.items.length === 1 ? 1 : 0)) - 1;
    const item = offer.items[index];
    if (item) return { name: item.name, price: item.price };
    return;
  }
  const name = attrs["data-name"]?.trim();
  if (!name || name.length > 120 || !prompt.includes(name)) return;
  const price = attrs["data-price"]?.trim();
  // Don't accept a partial price such as "$12" from "$129.99".
  const exact = price && price.length <= 60 && new RegExp(
    `(?<![\\p{L}\\p{N}.,])${price.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}]|[.,]\\d)`, "u",
  ).test(prompt);
  return { name, price: exact ? price : undefined };
}

// Sharp uses Pango markup. Keep the author's words literal and fit even long
// names and currency strings without cropping or changing the amount.
async function lettering(value: string, color: string, size: number, width: number, height: number) {
  const text = value.replace(/\s+/g, " ").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const label: sharp.CreateText = {
    text: `<span foreground="${color}">${text}</span>`, rgba: true,
    font: `sans bold ${size}`, width, wrap: "word-char",
  };
  // Reflow long labels at a smaller font size so they use the full width.
  const original = sharp({ text: label });
  const fitted = (await original.metadata()).height > height ? sharp({ text: { ...label, height } }) : original;
  return fitted.png().toBuffer({ resolveWithObject: true });
}

export async function renderPromotionAd(scene: sharp.Sharp, ad: Ad, format: "jpeg" | "png") {
  const price = ad.price && await lettering(ad.price, "#151722", 74, 360, 112);
  const badgeWidth = price ? price.info.width + 76 : 0;
  const badgeHeight = price ? price.info.height + 56 : 0;
  const title = await lettering(ad.name, "white", 92, 1080 - badgeWidth - (price ? 40 : 0), 202);
  const center = 840 - Math.ceil(Math.max(title.info.height, badgeHeight) / 2);
  const layers: sharp.OverlayOptions[] = [
    { input: Buffer.from(`<svg width="1200" height="900" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="shade" x2="0" y2="1">
        <stop offset="0" stop-color="#090b18" stop-opacity="0"/>
        <stop offset=".6" stop-color="#090b18" stop-opacity=".76"/>
        <stop offset="1" stop-color="#090b18" stop-opacity=".96"/>
      </linearGradient></defs>
      <rect y="350" width="1200" height="550" fill="url(#shade)"/>
      <rect x="${1140 - badgeWidth}" y="${center - badgeHeight / 2}" width="${badgeWidth}" height="${badgeHeight}" rx="${badgeHeight / 2}" fill="white"/>
    </svg>`) },
    { input: title.data, left: 60, top: center - Math.floor(title.info.height / 2) },
  ];
  if (price) layers.push({ input: price.data, left: 1140 - badgeWidth + 38, top: center - Math.floor(price.info.height / 2) });
  const composed = scene.resize(1200, 900).composite(layers);
  return format === "png" ? composed.png().toBuffer() : composed.jpeg({ quality: 90 }).toBuffer();
}
