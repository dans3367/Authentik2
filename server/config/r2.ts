import { S3Client, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3'
import { imageStorage, legacyAvatarOwner, tenantImagePrefixes } from '../services/imageStorage'

const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || 'authentik-avatars'
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID
const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, '')
const configured = !!(R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_ACCOUNT_ID && R2_PUBLIC_URL?.startsWith('https://'))

if (!configured) {
  console.warn('Cloudflare R2 credentials or public domain not configured. Image uploads will be disabled.')
}

// Create S3 client configured for Cloudflare R2
export const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID || '',
    secretAccessKey: R2_SECRET_ACCESS_KEY || ''
  }
})

export const R2_CONFIG = {
  bucketName: R2_BUCKET_NAME,
  publicUrl: R2_PUBLIC_URL || `https://${R2_BUCKET_NAME}.r2.cloudflarestorage.com`,
  legacyPublicUrl: process.env.R2_LEGACY_PUBLIC_URL?.trim().replace(/\/+$/, ''),
  maxFileSize: 5 * 1024 * 1024, // 5MB
  allowedMimeTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  isConfigured: configured
}

function checkKey(tenantId: string, key: string) {
  if (!R2_CONFIG.isConfigured) throw new Error('Cloudflare R2 is not configured')
  if (!tenantImagePrefixes(tenantId).some(prefix => key.startsWith(prefix)) ||
      !key.split('/').every(segment => /^[\w.-]+$/.test(segment) && segment !== '.' && segment !== '..')) {
    throw new Error('Invalid tenant image key')
  }
}

// Legacy avatars use a user ID followed by a dash. An exact owner check
// keeps a lookup for "sam" from matching "sam-jones".
function imagePrefixes(tenantId: string, users: string[]) {
  return [...tenantImagePrefixes(tenantId), ...users.map(id => `avatars/${id}-`)]
}

async function* listPages(prefix: string) {
  if (!R2_CONFIG.isConfigured) throw new Error('Cloudflare R2 is not configured')
  let token: string | undefined
  do {
    const page = await r2Client.send(new ListObjectsV2Command({
      Bucket: R2_CONFIG.bucketName, Prefix: prefix, ContinuationToken: token,
    }), { abortSignal: AbortSignal.timeout(30_000) })
    const objects = []
    for (const { Key, Size } of page.Contents ?? []) {
      if (!Key?.startsWith(prefix)) throw new Error('Invalid R2 prefix')
      if (prefix.endsWith('-') && prefix !== `avatars/${legacyAvatarOwner(Key)}-`) continue
      objects.push({ key: Key, bytes: Size })
    }
    yield objects
    token = page.NextContinuationToken
    if (page.IsTruncated && !token) throw new Error('Incomplete R2 inventory')
  } while (token)
}

async function* inventory(tenantId: string, users: string[]) {
  for (const prefix of imagePrefixes(tenantId, users)) {
    for await (const page of listPages(prefix)) {
      yield page.map(({ key, bytes }) => {
        if (bytes == null || !Number.isSafeInteger(bytes) || bytes < 0) throw new Error('Missing R2 object size')
        return { key, bytes }
      })
    }
  }
}

export function tenantImageUsage(tenantId: string) {
  return imageStorage.usage(tenantId, inventory)
}

async function put(key: string, body: Buffer, contentType: string, cacheControl: string) {
  await r2Client.send(new PutObjectCommand({
    Bucket: R2_CONFIG.bucketName, Key: key, Body: body, ContentType: contentType, CacheControl: cacheControl,
  }), { abortSignal: AbortSignal.timeout(60_000) })
}

export async function uploadToR2(tenantId: string, key: string, body: Buffer, contentType: string, cacheControl = 'public, max-age=31536000') {
  checkKey(tenantId, key)
  await imageStorage.mutate(tenantId, key, body.byteLength, inventory, () => put(key, body, contentType, cacheControl))
  return `${R2_CONFIG.publicUrl}/${key}`
}

// Only unmodified built-in artwork is shared. Custom crops are tenant files.
export async function publishBundledCover(key: string, body: Buffer) {
  if (!R2_CONFIG.isConfigured || !/^birthday-covers\/v1\/[\w-]+\.(?:jpg|gif)$/.test(key)) throw new Error('Invalid bundled cover')
  await put(key, body, key.endsWith('.gif') ? 'image/gif' : 'image/jpeg', 'public, max-age=31536000')
  return `${R2_CONFIG.publicUrl}/${key}`
}

export async function deleteFromR2(tenantId: string, key: string) {
  if (legacyAvatarOwner(key)) {
    const { imagePool } = await import('../db')
    const [owner] = await imagePool`SELECT id FROM better_auth_user WHERE tenant_id = ${tenantId} AND id = ${legacyAvatarOwner(key)!}`
    if (!owner) throw new Error('Invalid avatar owner')
  } else checkKey(tenantId, key)
  await imageStorage.mutate(tenantId, key, null, inventory, async () => {
    await r2Client.send(new DeleteObjectCommand({ Bucket: R2_CONFIG.bucketName, Key: key }),
      { abortSignal: AbortSignal.timeout(60_000) })
  })
}

// Card uploads use immutable, random filenames. Keep email copies in the
// same tenant's prefix so replacing an upload or deleting a tenant removes both.
export function cardEmailImageKey(key: string): string | undefined {
  const match = /^(card-images\/[^/]+)\/([\w-]+\.(?:jpe?g|png|webp))$/i.exec(key)
  if (!match) return
  return `${match[1]}/email-v1/${match[2].replace(/\.webp$/i, '.png')}`
}

/**
 * Extract R2 key from a full R2 URL
 * @param url - The full R2 URL (e.g., https://bucket.r2.cloudflarestorage.com/card-images/tenant-id/filename.jpg)
 * @returns The R2 key (e.g., card-images/tenant-id/filename.jpg) or null if not a valid R2 URL
 */
export function extractR2KeyFromUrl(url: string): string | null {
  try {
    if (!url || typeof url !== 'string') {
      return null
    }

    const source = new URL(url)
    for (const origin of [R2_CONFIG.publicUrl, R2_CONFIG.legacyPublicUrl]) {
      if (!origin) continue
      const base = new URL(origin + '/')
      if (source.origin === base.origin && source.pathname.startsWith(base.pathname)) {
        return source.pathname.slice(base.pathname.length) || null
      }
    }

    return null
  } catch (error) {
    console.warn('Failed to extract R2 key from URL:', url, error)
    return null
  }
}

/**
 * Delete an image from R2 using its full URL
 * @param imageUrl - The full R2 URL
 */
export async function deleteImageFromR2(tenantId: string, imageUrl: string) {
  if (!imageUrl || typeof imageUrl !== 'string') {
    console.warn('Invalid image URL provided for deletion:', imageUrl)
    return
  }

  const key = extractR2KeyFromUrl(imageUrl)
  if (!key || !key.startsWith(`card-images/${tenantId}/`)) {
    console.warn('Could not extract R2 key from URL:', imageUrl)
    return
  }

  try {
    await deleteFromR2(tenantId, key)
    const emailKey = cardEmailImageKey(key)
    if (emailKey) {
      await deleteFromR2(tenantId, emailKey)
      const prefix = emailKey + '/crops/'
      for await (const page of listPages(prefix)) {
        for (const crop of page) await deleteFromR2(tenantId, crop.key)
      }
    }
    console.log('📸 [R2 Cleanup] Successfully deleted image:', key)
  } catch (error) {
    console.error('📸 [R2 Cleanup] Failed to delete image:', key, error)
    throw error
  }
}

// Called after the tenant row (and its ledger) has been deleted. Never
// follow arbitrary logo URLs stored in customer-editable fields.
export async function purgeTenantImages(tenantId: string, userIds: string[]) {
  const totals = { deleted: 0, errors: 0 }
  for (const prefix of imagePrefixes(tenantId, userIds)) {
    try {
      for await (const page of listPages(prefix)) {
        if (!page.length) continue
        try {
          const result = await r2Client.send(new DeleteObjectsCommand({
            Bucket: R2_CONFIG.bucketName,
            Delete: { Objects: page.map(({ key }) => ({ Key: key })), Quiet: true },
          }))
          const failed = result.Errors?.length ?? 0
          totals.deleted += page.length - failed
          totals.errors += failed
        } catch (error) {
          totals.errors += page.length
          console.error('[R2 Cleanup] Batch deletion failed', prefix, error)
        }
      }
    } catch (error) {
      totals.errors++
      console.error('[R2 Cleanup] Could not list prefix', prefix, error)
    }
  }
  return totals
}
