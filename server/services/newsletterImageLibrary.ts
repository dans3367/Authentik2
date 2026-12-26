import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";
import { nanoid } from "nanoid";
import { R2_CONFIG, r2Client, uploadToR2 } from "../config/r2";
import type { ShopFilteredRequest } from "../middleware/shop-filter";

export function imageLibraryScope(req: ShopFilteredRequest) {
  return { tenantId: req.user!.tenantId, userId: req.user!.id, shopId: req.shopId ?? null };
}

export type ImageLibraryScope = ReturnType<typeof imageLibraryScope>;

function prefix({ tenantId, userId, shopId }: ImageLibraryScope) {
  // Keep user and shop IDs out of public email URLs. All shops is its own library.
  const owner = createHash("sha256").update(JSON.stringify([userId, shopId])).digest("hex");
  return `newsletter-images/${tenantId}/generated/${owner}/`;
}

export function saveGeneratedImage(scope: ImageLibraryScope, jpeg: Buffer) {
  // R2 lists keys in ascending order. Reverse the time component for newest first.
  const time = String(Number.MAX_SAFE_INTEGER - Date.now()).padStart(16, "0");
  return uploadToR2(`${prefix(scope)}${time}-${nanoid()}.jpg`, jpeg, "image/jpeg");
}

export async function listGeneratedImages(scope: ImageLibraryScope, cursor?: string) {
  if (!R2_CONFIG.isConfigured || !process.env.R2_PUBLIC_URL) throw new Error("Missing image storage");
  const path = prefix(scope);
  const page = await r2Client.send(new ListObjectsV2Command({
    Bucket: R2_CONFIG.bucketName, Prefix: path, MaxKeys: 18, ContinuationToken: cursor,
  }));
  const images = (page.Contents ?? []).flatMap(({ Key, LastModified }) => {
    if (!Key?.startsWith(path) || !/^\d{16}-[\w-]+\.jpg$/.test(Key.slice(path.length))) return [];
    return [{ src: `${R2_CONFIG.publicUrl}/${Key}`, createdAt: LastModified?.toISOString() }];
  });
  return { images, nextCursor: page.NextContinuationToken };
}
