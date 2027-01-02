CREATE TABLE IF NOT EXISTS loyalty_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id varchar NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
  reward text NOT NULL,
  goal integer NOT NULL CHECK (goal BETWEEN 1 AND 30),
  theme text NOT NULL,
  active boolean NOT NULL,
  version integer NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS loyalty_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES loyalty_programs(id) ON DELETE CASCADE,
  email text NOT NULL,
  password_hash text,
  session_hash text,
  session_expires timestamptz,
  checkout_code text,
  checkout_expires timestamptz,
  stamps integer NOT NULL DEFAULT 0 CHECK (stamps >= 0),
  rewards integer NOT NULL DEFAULT 0 CHECK (rewards >= 0),
  redeemed integer NOT NULL DEFAULT 0 CHECK (redeemed >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS loyalty_email_idx ON loyalty_members(program_id, email);
CREATE UNIQUE INDEX IF NOT EXISTS loyalty_checkout_idx ON loyalty_members(program_id, checkout_code);
CREATE UNIQUE INDEX IF NOT EXISTS loyalty_session_idx ON loyalty_members(session_hash);

CREATE TABLE IF NOT EXISTS loyalty_challenges (
  program_id uuid NOT NULL REFERENCES loyalty_programs(id) ON DELETE CASCADE,
  email_hash text NOT NULL,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires timestamptz NOT NULL,
  PRIMARY KEY (program_id, email_hash)
);
CREATE INDEX IF NOT EXISTS loyalty_expiry_idx ON loyalty_challenges(expires);

CREATE TABLE IF NOT EXISTS loyalty_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES loyalty_members(id) ON DELETE CASCADE,
  staff_id text REFERENCES better_auth_user(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (action IN ('stamp', 'redeem')),
  goal integer NOT NULL,
  reward text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS loyalty_member_events_idx ON loyalty_events(member_id);
