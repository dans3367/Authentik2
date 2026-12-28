import { randomUUID } from 'node:crypto';
import type { TransactionSql } from 'postgres';
import type { Response } from 'express';

const GB = 1_000_000_000;
const folders = ['avatars', 'card-images', 'form-headers', 'newsletter-images',
  'newsletter-logos', 'newsletter-assets', 'newsletter-stock'];

export function tenantImagePrefixes(tenantId: string) {
  if (!/^[\w-]+$/.test(tenantId)) throw new Error('Invalid image tenant');
  return folders.map(folder => `${folder}/${tenantId}/`);
}

export function legacyAvatarOwner(key: string) {
  // Before WebP optimization the uploader kept the original file extension.
  return /^avatars\/([\w-]+)-[a-f0-9]{16}\.(?:webp|png|jpe?g)$/i.exec(key)?.[1];
}

export class ImageQuotaError extends Error {
  constructor(readonly usedBytes: number, readonly limitBytes: number, readonly requestedBytes?: number) {
    super(`This upload would exceed your team's ${limitBytes / GB} GB image storage limit. Delete images or upgrade your plan.`);
  }

  respond(res: Response) {
    return res.status(413).json({ success: false, code: 'IMAGE_STORAGE_LIMIT', message: this.message,
      error: this.message, usedBytes: this.usedBytes, limitBytes: this.limitBytes, requestedBytes: this.requestedBytes });
  }
}

type ImageObject = { key: string; bytes: number };
type Inventory = (tenantId: string, users: string[]) => AsyncIterable<ImageObject[]>;

async function limitBytes(tx: TransactionSql, tenantId: string) {
  const [row] = await tx`
    SELECT l.max_storage_gb, p.name, p.storage_limit
    FROM tenants t
    LEFT JOIN tenant_limits l ON l.tenant_id = t.id AND l.is_active
      AND (l.expires_at IS NULL OR l.expires_at > now())
    LEFT JOIN subscriptions s ON s.tenant_id = t.id
      AND (s.status = 'active' OR (s.status = 'trialing' AND s.trial_end > now()))
    LEFT JOIN subscription_plans p ON p.id = s.plan_id
    WHERE t.id = ${tenantId} ORDER BY s.created_at DESC LIMIT 1`;
  if (!row) throw new Error('Unknown image tenant');
  // Mirror the Free fallback for onboarding and unassigned accounts.
  const gb = row.max_storage_gb ?? (row.name ? row.storage_limit : 5);
  return gb === null ? null : gb * GB;
}

// A single row lock serializes accounting across workers. R2 PUTs run outside
// the transaction. While one is pending we charge the larger of old/new sizes.
async function locked<T>(tenantId: string, action: (tx: TransactionSql) => Promise<T>) {
  const { imagePool } = await import('../db');
  return imagePool.begin(async tx => {
    await tx`INSERT INTO tenant_image_inventory (tenant_id) VALUES (${tenantId}) ON CONFLICT DO NOTHING`;
    await tx`SELECT tenant_id FROM tenant_image_inventory WHERE tenant_id = ${tenantId} FOR UPDATE`;
    return action(tx);
  });
}

async function refresh(tx: TransactionSql, tenantId: string, inventory: Inventory) {
  // Recover abandoned reservations after a crash. Never rescan over a live
  // request. Ordinary writes use only the ledger, even for large buckets.
  const [state] = await tx`
    SELECT scanned_at IS NULL OR scanned_at < now() - interval '1 day' AS due,
      EXISTS (SELECT FROM tenant_image_objects WHERE tenant_id = ${tenantId}
        AND reserved_at < now() - interval '5 minutes') AS abandoned,
      EXISTS (SELECT FROM tenant_image_objects WHERE tenant_id = ${tenantId}
        AND reserved_at >= now() - interval '5 minutes') AS busy
    FROM tenant_image_inventory WHERE tenant_id = ${tenantId}`;
  if (state.busy || (!state.due && !state.abandoned)) return;
  const users = await tx`SELECT id FROM better_auth_user WHERE tenant_id = ${tenantId}`;
  await tx`DELETE FROM tenant_image_objects WHERE tenant_id = ${tenantId}`;
  for await (const page of inventory(tenantId, users.map(row => row.id))) {
    if (!page.length) continue;
    const rows = page.map(({ key, bytes }) => ({ tenant_id: tenantId, object_key: key, bytes }));
    await tx`INSERT INTO tenant_image_objects ${tx(rows)}`;
  }
  await tx`UPDATE tenant_image_inventory SET scanned_at = clock_timestamp() WHERE tenant_id = ${tenantId}`;
}

async function usage(tx: TransactionSql, tenantId: string) {
  const [row] = await tx`SELECT coalesce(sum(bytes), 0) AS bytes, count(*) AS objects
    FROM tenant_image_objects WHERE tenant_id = ${tenantId}`;
  const usedBytes = Number(row.bytes);
  const limit = await limitBytes(tx, tenantId);
  return { usedBytes, objectCount: Number(row.objects), limitBytes: limit,
    remainingBytes: limit === null ? null : Math.max(0, limit - usedBytes) };
}

function imageUsage(tenantId: string, inventory: Inventory) {
  return locked(tenantId, async tx => {
    await refresh(tx, tenantId, inventory);
    return usage(tx, tenantId);
  });
}

export const imageStorage = {
  usage: imageUsage,
  async mutate(tenantId: string, key: string, bytes: number | null, inventory: Inventory, write: () => Promise<void>) {
    const token = randomUUID();
    await locked(tenantId, async tx => {
      await refresh(tx, tenantId, inventory);
      const [previous] = await tx`SELECT bytes, reservation FROM tenant_image_objects
        WHERE tenant_id = ${tenantId} AND object_key = ${key}`;
      if (previous?.reservation) throw new Error('Image update already in progress');
      const oldBytes = Number(previous?.bytes ?? 0);
      const growth = (bytes ?? 0) - oldBytes;
      if (growth > 0) {
        const { usedBytes, limitBytes } = await usage(tx, tenantId);
        if (limitBytes !== null && usedBytes + growth > limitBytes) {
          throw new ImageQuotaError(usedBytes, limitBytes, growth);
        }
      }
      await tx`INSERT INTO tenant_image_objects (tenant_id, object_key, bytes, reservation, reserved_at)
        VALUES (${tenantId}, ${key}, ${Math.max(oldBytes, bytes ?? 0)}, ${token}, clock_timestamp())
        ON CONFLICT (tenant_id, object_key) DO UPDATE SET bytes = excluded.bytes,
          reservation = excluded.reservation, reserved_at = excluded.reserved_at`;
    });

    let completed = false;
    try {
      await write();
      completed = true;
    } finally {
      await locked(tenantId, async tx => {
        if (!completed) {
          // A timeout can mean R2 committed but the reply was lost. Keep the
          // reservation conservatively and require inventory before more growth.
          await tx`UPDATE tenant_image_inventory SET scanned_at = NULL WHERE tenant_id = ${tenantId}`;
          await tx`UPDATE tenant_image_objects SET reserved_at = NULL, reservation = NULL
            WHERE tenant_id = ${tenantId} AND object_key = ${key} AND reservation = ${token}`;
        } else if (bytes === null) {
          await tx`DELETE FROM tenant_image_objects WHERE tenant_id = ${tenantId}
            AND object_key = ${key} AND reservation = ${token}`;
        } else {
          await tx`UPDATE tenant_image_objects SET bytes = ${bytes}, reservation = NULL, reserved_at = NULL
            WHERE tenant_id = ${tenantId} AND object_key = ${key} AND reservation = ${token}`;
        }
      });
    }
  },
};
