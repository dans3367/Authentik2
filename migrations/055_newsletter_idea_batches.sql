CREATE TABLE IF NOT EXISTS newsletter_idea_batches (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id varchar NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES better_auth_user(id) ON DELETE CASCADE,
  shop_id varchar REFERENCES shops(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('newsletter', 'promotion')),
  ideas jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS newsletter_idea_batches_history_idx
  ON newsletter_idea_batches (tenant_id, user_id, shop_id, kind, id);
