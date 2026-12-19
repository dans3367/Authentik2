import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { CARD_COVER_PIXELS, CARD_COVER_QUALITY, defaultThemeImages } from "@shared/cardEmail";
import { cardEmailImageKey, R2_CONFIG, r2Client, uploadToR2 } from "../config/r2";

export async function resizeCardCover(input: Buffer, png: boolean) {
  const image = sharp(input, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize(CARD_COVER_PIXELS, CARD_COVER_PIXELS, { fit: "inside", withoutEnlargement: true });
  // Preserve transparent artwork and keep the email compatible with older clients.
  return png
    ? image.png({ palette: true, compressionLevel: 9 }).toBuffer()
    : image.jpeg({ quality: CARD_COVER_QUALITY, mozjpeg: true }).toBuffer();
}

async function prepareCopy(key: string, emailKey: string): Promise<string> {
  const bucket = R2_CONFIG.bucketName;
  try {
    await r2Client.send(new HeadObjectCommand({ Bucket: bucket, Key: emailKey }));
    return `${R2_CONFIG.publicUrl}/${emailKey}`;
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error;
  }

  const { Body, ContentLength } = await r2Client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!Body || !ContentLength || ContentLength > R2_CONFIG.maxFileSize) {
    if (Body && "destroy" in Body) Body.destroy();
    throw new Error("Invalid card image size");
  }
  const original = Buffer.from(await Body.transformToByteArray());
  const png = /\.png$/i.test(emailKey);
  const resized = await resizeCardCover(original, png);
  if (resized.length >= original.length && !/\.webp$/i.test(key)) return `${R2_CONFIG.publicUrl}/${key}`;
  return uploadToR2(emailKey, resized, png ? "image/png" : "image/jpeg");
}

const pending = new Map<string, Promise<string>>();

// Only the three bundled JPEGs may be read from disk. Each deployment can
// reuse the same immutable objects across all tenants without fetching stock URLs.
async function publishArtwork(path: string) {
  const key = "birthday-covers/v1/" + path.split("/").pop();
  try {
    await r2Client.send(new HeadObjectCommand({ Bucket: R2_CONFIG.bucketName, Key: key }));
    return `${R2_CONFIG.publicUrl}/${key}`;
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error;
  }
  const root = process.env.NODE_ENV === "production" ? "dist/public" : "client/public";
  return uploadToR2(key, await readFile(join(root, path)), "image/jpeg");
}

export async function emailCoverUrl(src: string, tenantId: string): Promise<string> {
  if (Object.values(defaultThemeImages).includes(src)) {
    const app = process.env.APP_URL;
    const fallback = app?.startsWith("https://") ? new URL(src, app).href : "";
    if (!R2_CONFIG.isConfigured) return fallback;
    const existing = pending.get(src);
    if (existing) return existing;
    const url = publishArtwork(src).catch((error) => {
      pending.delete(src);
      console.warn("[Card email] Birthday artwork unavailable", error.name);
      return fallback;
    });
    pending.set(src, url);
    return url;
  }
  // Only read this tenant's uploads through the storage client. Never fetch
  // arbitrary URLs supplied by the designer or a test request.
  const prefix = `${R2_CONFIG.publicUrl}/card-images/${tenantId}/`;
  if (!R2_CONFIG.isConfigured || !src.startsWith(prefix)) return src;
  const key = src.slice(R2_CONFIG.publicUrl.length + 1).split(/[?#]/, 1)[0];
  const emailKey = cardEmailImageKey(key);
  if (!emailKey) return src;
  const existing = pending.get(key);
  if (existing) return existing;

  const copy = prepareCopy(key, emailKey)
    .catch((error) => {
      console.warn("[Card email] Using original cover after image optimization failed", error.name);
      return src;
    })
    .finally(() => pending.delete(key));
  pending.set(key, copy);
  return copy;
}
