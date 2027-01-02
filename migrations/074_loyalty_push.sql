-- An installation belongs to a single signed-in staff session.
CREATE TABLE IF NOT EXISTS loyalty_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id varchar NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES better_auth_user(id) ON DELETE CASCADE,
  session_id text NOT NULL REFERENCES better_auth_session(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL
);
CREATE INDEX IF NOT EXISTS loyalty_push_tenant_idx ON loyalty_push_subscriptions(tenant_id);
CREATE INDEX IF NOT EXISTS loyalty_push_session_idx ON loyalty_push_subscriptions(session_id);
