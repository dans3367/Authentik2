-- Existing workspaces keep their business identity. If no reply address was
-- collected, Compose uses the account owner's email.
ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'business'
    CHECK (account_type IN ('business', 'individual')),
  ADD COLUMN IF NOT EXISTS profession text,
  ADD COLUMN IF NOT EXISTS reply_to_email text;
