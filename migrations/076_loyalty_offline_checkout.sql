-- A single-use, stamp-only pass can coexist with the short-lived redemption code.
ALTER TABLE loyalty_members
  ADD COLUMN IF NOT EXISTS offline_code text,
  ADD COLUMN IF NOT EXISTS offline_expires timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS loyalty_offline_idx ON loyalty_members(program_id, offline_code);
