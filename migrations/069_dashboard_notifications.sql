CREATE TABLE IF NOT EXISTS dashboard_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id varchar NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  kind text NOT NULL,
  appointment_id varchar REFERENCES appointments(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dashboard_notifications_feed_idx
  ON dashboard_notifications (tenant_id, kind, created_at, id);
CREATE UNIQUE INDEX IF NOT EXISTS dashboard_notifications_appointment_idx
  ON dashboard_notifications (appointment_id, kind);

CREATE TABLE IF NOT EXISTS dashboard_notification_reads (
  notification_id uuid NOT NULL REFERENCES dashboard_notifications(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES better_auth_user(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (notification_id, user_id)
);

CREATE INDEX IF NOT EXISTS dashboard_notification_reads_user_idx
  ON dashboard_notification_reads (user_id);
