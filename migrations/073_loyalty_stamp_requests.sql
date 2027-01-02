-- Members without a matching contact can still provide a birthday at checkout.
ALTER TABLE loyalty_members ADD COLUMN IF NOT EXISTS birthday text;

CREATE TABLE IF NOT EXISTS loyalty_stamp_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES loyalty_members(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'declined', 'cancelled', 'expired')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  staff_id text REFERENCES better_auth_user(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS loyalty_one_pending_request
  ON loyalty_stamp_requests(member_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS loyalty_member_requests_idx
  ON loyalty_stamp_requests(member_id, requested_at);
CREATE INDEX IF NOT EXISTS loyalty_recent_reviews_idx
  ON loyalty_stamp_requests(resolved_at);
