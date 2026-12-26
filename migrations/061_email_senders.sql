-- Unproven domains are drafts and cannot reserve a name for a tenant.
CREATE TABLE IF NOT EXISTS email_senders (
  tenant_id varchar PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'default' CHECK (mode IN ('default', 'alias', 'domain')),
  alias text UNIQUE CHECK (alias = lower(alias)),
  claimed_domain text UNIQUE CHECK (claimed_domain = lower(claimed_domain)),
  setup jsonb,
  revision uuid NOT NULL DEFAULT gen_random_uuid()
);
