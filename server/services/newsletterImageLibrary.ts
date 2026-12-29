import { GetObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";
import { nanoid } from "nanoid";
import { deleteFromR2, R2_CONFIG, r2Client, uploadToR2 } from "../config/r2";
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

export function saveGeneratedImage(scope: ImageLibraryScope, image: Buffer, format: "jpeg" | "png" | "webp" = "jpeg") {
  // R2 lists keys in ascending order. Reverse the time component for newest first.
  const time = String(Number.MAX_SAFE_INTEGER - Date.now()).padStart(16, "0");
  const extension = format === "jpeg" ? "jpg" : format;
  return uploadToR2(scope.tenantId, `${prefix(scope)}${time}-${nanoid()}.${extension}`, image, `image/${format}`);
}

const generatedFile = /^\d{16}-[\w-]+\.(jpg|png|webp)$/;

// The client supplies only a filename. Always rebuild the owner path from the session.
function generatedKey(scope: ImageLibraryScope, name: string) {
  if (!generatedFile.test(name) || name.length > 100) return;
  return prefix(scope) + name;
}

export async function deleteGeneratedImage(scope: ImageLibraryScope, name: string) {
  const key = generatedKey(scope, name);
  if (!key) return false;
  await deleteFromR2(scope.tenantId, key);
  return true;
}

export async function downloadGeneratedImage(scope: ImageLibraryScope, name: string) {
  const key = generatedKey(scope, name);
  if (!key) return;
  const { Body } = await r2Client.send(new GetObjectCommand({
    Bucket: R2_CONFIG.bucketName, Key: key,
  }));
  if (!Body) return;
  const extension = name.split(".").pop()!;
  return {
    data: Buffer.from(await Body.transformToByteArray()),
    extension,
    contentType: extension === "jpg" ? "image/jpeg" : `image/${extension}`,
  };
}

export async function listGeneratedImages(scope: ImageLibraryScope, cursor?: string) {
  if (!R2_CONFIG.isConfigured || !process.env.R2_PUBLIC_URL) throw new Error("Missing image storage");
  const path = prefix(scope);
  const page = await r2Client.send(new ListObjectsV2Command({
    Bucket: R2_CONFIG.bucketName, Prefix: path, MaxKeys: 18, ContinuationToken: cursor,
  }));
  const images = (page.Contents ?? []).flatMap(({ Key, LastModified }) => {
    if (!Key?.startsWith(path) || !generatedFile.test(Key.slice(path.length))) return [];
    return [{ src: `${R2_CONFIG.publicUrl}/${Key}`, createdAt: LastModified?.toISOString() }];
  });
  return { images, nextCursor: page.NextContinuationToken };
}
