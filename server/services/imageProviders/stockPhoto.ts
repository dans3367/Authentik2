import { HeadObjectCommand } from "@aws-sdk/client-s3";
import type { ImageCandidate } from "./index";
import sharp from "sharp";
import { R2_CONFIG, r2Client, uploadToR2 } from "../../config/r2";

export async function downloadPhoto({ provider, url: source }: ImageCandidate) {
  const valid = provider === "pexels" ? source.startsWith("https://images.pexels.com/photos/")
    : /^https:\/\/(?:pixabay\.com\/get\/|cdn\.pixabay\.com\/photo\/)/.test(source);
  if (!valid) throw new Error("Unexpected stock photo host");
  const image = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!image.ok || !image.body || !image.headers.get("content-type")?.startsWith("image/")) {
    throw new Error("Stock photo unavailable");
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = image.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > R2_CONFIG.maxFileSize) {
      await reader.cancel();
      throw new Error("Stock photo too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

// Bound both dimensions, strip metadata, and reduce unusually dense photos
// further. Only the final JPEG counts against the tenant's quota.
export async function emailJpeg(input: Buffer) {
  for (const [size, quality] of [[1200, 80], [960, 74], [720, 68], [540, 60]]) {
    const jpeg = await sharp(input, { limitInputPixels: 32_000_000 }).rotate()
      .resize(size, size, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality, mozjpeg: true }).toBuffer();
    if (jpeg.byteLength <= 300_000) return jpeg;
  }
  throw new Error("Photo exceeds email size limit");
}

const publishing = new Map<string, Promise<void>>();

async function publish(tenantId: string, load: () => Promise<Buffer>, path: string) {
  try {
    await r2Client.send(new HeadObjectCommand({ Bucket: R2_CONFIG.bucketName, Key: path }));
    return;
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error;
  }
  await uploadToR2(tenantId, path, await emailJpeg(await load()), "image/jpeg");
}

export function hostedPhoto(tenantId: string, path: string, load: () => Promise<Buffer>) {
  if (!R2_CONFIG.isConfigured || !/^[\w-]+$/.test(tenantId) || !path.startsWith(`newsletter-stock/${tenantId}/`)) {
    throw new Error("Invalid photo storage");
  }
  return {
    url: `${R2_CONFIG.publicUrl}/${path}`,
    prepare() {
      const pending = publishing.get(path);
      if (pending) return pending;
      const task = publish(tenantId, load, path).finally(() => publishing.delete(path));
      publishing.set(path, task);
      return task;
    },
  };
}

export function stockPhoto(tenantId: string, photo: ImageCandidate) {
  const { id, provider } = photo;
  if (!/^[1-9]\d{0,14}$/.test(id)) throw new Error("Invalid photo id");
  return hostedPhoto(tenantId, `newsletter-stock/${tenantId}/${provider}/${id}.jpg`, () => downloadPhoto(photo));
}
