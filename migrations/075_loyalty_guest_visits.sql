-- The visit capability is independent of the sign-in code and can only
-- submit one request. Preserve its hash on the request for status checks.
ALTER TABLE loyalty_challenges
  ADD COLUMN IF NOT EXISTS visit_hash text,
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS language text,
  ADD COLUMN IF NOT EXISTS marketing boolean NOT NULL DEFAULT false;

ALTER TABLE loyalty_members
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS language text,
  ADD COLUMN IF NOT EXISTS marketing_confirmed_at timestamptz;

ALTER TABLE loyalty_stamp_requests
  ADD COLUMN IF NOT EXISTS visit_hash text,
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS loyalty_visit_hash_idx ON loyalty_stamp_requests(visit_hash);

-- Only new stamp events get a due date. Never mail historical visits.
ALTER TABLE loyalty_events
  ADD COLUMN IF NOT EXISTS stamps_after integer,
  ADD COLUMN IF NOT EXISTS rewards_after integer,
  ADD COLUMN IF NOT EXISTS receipt_due timestamptz,
  ADD COLUMN IF NOT EXISTS receipt_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS receipt_status text;
CREATE INDEX IF NOT EXISTS loyalty_receipts_idx ON loyalty_events(receipt_due) WHERE receipt_due IS NOT NULL;
