import { HeadObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { R2_CONFIG, r2Client, uploadToR2 } from "../../config/r2";

const publishing = new Map<string, Promise<void>>();

// Search previews stay at the provider. Publish only selected photos, once per tenant.
async function publish(tenantId: string, source: string, path: string) {
  try {
    await r2Client.send(new HeadObjectCommand({ Bucket: R2_CONFIG.bucketName, Key: path }));
    return;
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error;
  }

  const image = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(10_000) });
  if (!image.ok || !image.body || !image.headers.get("content-type")?.startsWith("image/")) {
    throw new Error("Stock photo unavailable");
  }
  const chunks: Uint8Array[] = [];
  const reader = image.body.getReader();
  let size = 0;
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
  const jpeg = await sharp(Buffer.concat(chunks), { limitInputPixels: 16_000_000 })
    .rotate().resize({ width: 1280, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  await uploadToR2(tenantId, path, jpeg, "image/jpeg");
}

function publishOnce(tenantId: string, source: string, path: string) {
  const pending = publishing.get(path);
  if (pending) return pending;
  const task = publish(tenantId, source, path).finally(() => publishing.delete(path));
  publishing.set(path, task);
  return task;
}

export function stockPhoto(tenantId: string, provider: "unsplash" | "pixabay", id: string, source: string) {
  if (!/^[\w-]{1,64}$/.test(id) || !R2_CONFIG.isConfigured) throw new Error("Invalid stock photo or storage");
  const path = `newsletter-stock/${tenantId}/${provider}/${id}.jpg`;
  return {
    url: `${R2_CONFIG.publicUrl}/${path}`,
    prepare: () => publishOnce(tenantId, source, path),
  };
}
