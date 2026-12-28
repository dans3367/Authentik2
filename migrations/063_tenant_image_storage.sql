-- Existing tenants are inventoried lazily, before the first read or reservation.
CREATE TABLE IF NOT EXISTS tenant_image_inventory (
  tenant_id varchar PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  scanned_at timestamptz
);
CREATE TABLE IF NOT EXISTS tenant_image_objects (
  tenant_id varchar NOT NULL REFERENCES tenant_image_inventory(tenant_id) ON DELETE CASCADE,
  object_key text NOT NULL,
  bytes bigint NOT NULL CHECK (bytes >= 0),
  reservation varchar,
  reserved_at timestamptz,
  PRIMARY KEY (tenant_id, object_key)
);
CREATE INDEX IF NOT EXISTS tenant_image_reservations ON tenant_image_objects (tenant_id, reserved_at)
  WHERE reserved_at IS NOT NULL;
UPDATE subscription_plans
SET storage_limit = CASE lower(name) WHEN 'pro' THEN 100 WHEN 'plus' THEN 25 ELSE 5 END
WHERE lower(name) IN ('light','basic','plus','pro');
