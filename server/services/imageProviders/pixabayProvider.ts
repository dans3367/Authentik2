import { HeadObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { z } from "zod";
import { R2_CONFIG, r2Client, uploadToR2 } from "../../config/r2";
import { photoSearchCache } from "./photoSearchCache";

const hitSchema = z.object({
  id: z.number().int().positive(),
  user: z.string().trim().min(1).max(160),
  user_id: z.number().int().nonnegative(),
  tags: z.string().optional(),
  largeImageURL: z.string().url().regex(/^https:\/\/(?:pixabay\.com\/get\/|cdn\.pixabay\.com\/photo\/)/),
});
type Hit = z.infer<typeof hitSchema>;
const cachedSearch = photoSearchCache<Hit[]>(24 * 60 * 60_000);
const publishing = new Map<string, Promise<void>>();

// Pixabay search URLs are temporary. Only publish the selected image, using
// its public ID so multiple drafts can reuse the same immutable JPEG.
async function publish(hit: Hit, path: string) {
  try {
    await r2Client.send(new HeadObjectCommand({ Bucket: R2_CONFIG.bucketName, Key: path }));
    return;
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error;
  }

  const image = await fetch(hit.largeImageURL, { redirect: "error", signal: AbortSignal.timeout(10_000) });
  if (!image.ok || !image.body || !image.headers.get("content-type")?.startsWith("image/")) {
    throw new Error("Pixabay photo unavailable");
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
      throw new Error("Pixabay photo too large");
    }
    chunks.push(value);
  }
  const jpeg = await sharp(Buffer.concat(chunks), { limitInputPixels: 16_000_000 })
    .rotate().resize({ width: 1280, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  await uploadToR2(path, jpeg, "image/jpeg");
}

function publishOnce(hit: Hit, path: string) {
  const pending = publishing.get(path);
  if (pending) return pending;
  const task = publish(hit, path).finally(() => publishing.delete(path));
  publishing.set(path, task);
  return task;
}

export async function pixabayPhotoChoices(query: string) {
  const key = process.env.VITE_PIXABAY_KEY?.trim();
  if (!key || !R2_CONFIG.isConfigured || !process.env.R2_PUBLIC_URL) return;
  const hits = await cachedSearch(key, query, async () => {
    const params = new URLSearchParams({
      key, q: query, image_type: "photo", orientation: "horizontal", safesearch: "true", per_page: "12",
    });
    const response = await fetch(`https://pixabay.com/api/?${params}`, {
      redirect: "error", signal: AbortSignal.timeout(10_000),
    });
    // The URL contains the API key. Never log it or forward provider error bodies.
    if (!response.ok) throw new Error("Pixabay search unavailable");
    const data = z.object({ hits: z.array(z.unknown()) }).parse(await response.json());
    return data.hits.flatMap(value => {
      const hit = hitSchema.safeParse(value);
      return hit.success ? [hit.data] : [];
    });
  });

  return hits.map(hit => {
    const path = `newsletter-stock/pixabay/${hit.id}.jpg`;
    return {
      provider: "pixabay" as const,
      url: `${R2_CONFIG.publicUrl.replace(/\/$/, "")}/${path}`,
      alt: hit.tags || query,
      attribution: {
        name: hit.user,
        profileUrl: `https://pixabay.com/users/${encodeURIComponent(hit.user)}-${hit.user_id}/`,
      },
      prepare: () => publishOnce(hit, path),
    };
  });
}
