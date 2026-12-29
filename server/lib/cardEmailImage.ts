import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { CARD_COVER_WIDTH, coverLayout, defaultPlacement, isAdjusted, type CoverPlacement } from "@shared/cardCover";
import { CARD_COVER_PIXELS, CARD_COVER_QUALITY, bundledCovers } from "@shared/cardEmail";
import { cardEmailImageKey, extractR2KeyFromUrl, R2_CONFIG, r2Client, publishBundledCover, uploadToR2 } from "../config/r2";

export async function resizeCardCover(input: Buffer, png: boolean) {
  const image = sharp(input, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize(CARD_COVER_PIXELS, CARD_COVER_PIXELS, { fit: "inside", withoutEnlargement: true });
  // Preserve transparent artwork and keep the email compatible with older clients.
  return png
    ? image.png({ palette: true, compressionLevel: 9 }).toBuffer()
    : image.jpeg({ quality: CARD_COVER_QUALITY, mozjpeg: true }).toBuffer();
}

// Crop before resizing so even a very tall portrait only needs a small
// output buffer. Fit mode pads the unused space with the card's paper color.
async function cropCover(input: Buffer, placement: CoverPlacement, png: boolean, page = 0) {
  const image = sharp(input, { limitInputPixels: 50_000_000, page }).autoOrient();
  const source = (await image.metadata()).autoOrient;
  const layout = coverLayout(source, placement);
  const density = CARD_COVER_PIXELS / CARD_COVER_WIDTH;
  function axis(length: number, rendered: number, offset: number, output: number) {
    const start = Math.max(0, Math.min(length - 1, Math.round(-offset * length / rendered)));
    const size = Math.min(length - start, Math.max(1, Math.round(output / density * length / rendered)));
    const pixels = Math.min(output, Math.max(1, Math.round(rendered * density)));
    const before = Math.min(output - pixels, Math.max(0, Math.round(offset * density)));
    return { start, size, pixels, before, after: output - pixels - before };
  }
  const x = axis(source.width, layout.width, layout.left, CARD_COVER_PIXELS);
  const y = axis(source.height, layout.height, layout.top, CARD_COVER_PIXELS / 2);
  image.extract({ left: x.start, top: y.start, width: x.size, height: y.size })
    .resize(x.pixels, y.pixels, { fit: "fill" })
    .extend({ left: x.before, right: x.after, top: y.before, bottom: y.after, background: "white" });
  return png ? image.png({ palette: true }).toBuffer()
    : image.jpeg({ quality: CARD_COVER_QUALITY, mozjpeg: true }).toBuffer();
}

// Crop every frame the same way so an adjusted cover keeps moving.
async function cropAnimation(input: Buffer, placement: CoverPlacement) {
  const { pages = 1, delay } = await sharp(input).metadata();
  const frames = [];
  for (let page = 0; page < pages; page++) frames.push(await cropCover(input, placement, true, page));
  return sharp(frames, { join: { animated: true } }).gif({ delay, loop: 0, dither: 0 }).toBuffer();
}

async function readUpload(key: string) {
  const { Body, ContentLength } = await r2Client.send(new GetObjectCommand({ Bucket: R2_CONFIG.bucketName, Key: key }));
  if (!Body || !ContentLength || ContentLength > R2_CONFIG.maxFileSize) {
    if (Body && "destroy" in Body) Body.destroy();
    throw new Error("Invalid card image size");
  }
  return Buffer.from(await Body.transformToByteArray());
}

async function prepareCopy(tenantId: string, key: string, emailKey: string, bundled: boolean, placement: CoverPlacement) {
  try {
    await r2Client.send(new HeadObjectCommand({ Bucket: R2_CONFIG.bucketName, Key: emailKey }));
    return `${R2_CONFIG.publicUrl}/${emailKey}`;
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error;
  }

  const root = process.env.NODE_ENV === "production" ? "dist/public" : "client/public";
  const original = bundled ? await readFile(join(root, key)) : await readUpload(key);
  const png = /\.png$/i.test(emailKey);
  if (isAdjusted(placement)) {
    if (emailKey.endsWith(".gif")) {
      return uploadToR2(tenantId, emailKey, await cropAnimation(original, placement), "image/gif");
    }
    const cropped = await cropCover(original, placement, png);
    return uploadToR2(tenantId, emailKey, cropped, png ? "image/png" : "image/jpeg");
  }
  if (bundled) return publishBundledCover(emailKey, original);
  const resized = await resizeCardCover(original, png);
  if (resized.length >= original.length && !/\.webp$/i.test(key)) return `${R2_CONFIG.publicUrl}/${key}`;
  return uploadToR2(tenantId, emailKey, resized, png ? "image/png" : "image/jpeg");
}

const pending = new Map<string, Promise<string>>();

export async function emailCoverUrl(src: string, tenantId: string, placement = defaultPlacement): Promise<string> {
  // Never fetch designer-supplied URLs. Only read bundled files and this tenant's uploads.
  const bundled = bundledCovers.includes(src);
  const app = process.env.APP_URL;
  const fallback = bundled ? (app?.startsWith("https://") ? new URL(src, app).href : "") : src;
  if (!R2_CONFIG.isConfigured) return fallback;
  const key = bundled ? src : extractR2KeyFromUrl(src);
  if (!key || (!bundled && !key.startsWith(`card-images/${tenantId}/`))) return src;
  let emailKey = bundled ? "birthday-covers/v1/" + src.split("/").pop() : cardEmailImageKey(key);
  if (!emailKey) return fallback;

  // Earlier emails must keep their original crop after the card is edited.
  if (isAdjusted(placement)) {
    const id = createHash("sha256").update(JSON.stringify(placement)).digest("hex").slice(0, 24);
    if (bundled) emailKey = `card-images/${tenantId}/${emailKey}`;
    emailKey += `/crops/${id}.${/\.(png|gif)$/.exec(emailKey)?.[1] ?? "jpg"}`;
  }
  const existing = pending.get(emailKey);
  if (existing) return existing;
  const copy = prepareCopy(tenantId, key, emailKey, bundled, placement)
    .catch((error) => {
      pending.delete(emailKey);
      console.warn("[Card email] Using original cover after image optimization failed", error.name);
      return fallback;
    })
    .finally(() => {
      // Keep only the small, fixed set of default artwork in memory between sends.
      if (!bundled || isAdjusted(placement)) pending.delete(emailKey);
    });
  pending.set(emailKey, copy);
  return copy;
}
