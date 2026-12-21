-- 'light' limits a plan to contacts, birthdays and yearly contact (see shared/planFeatures.ts).
ALTER TABLE "subscription_plans"
ADD COLUMN IF NOT EXISTS "feature_set" text NOT NULL DEFAULT 'full';

-- One email a customer receives on the same day every year.
CREATE TABLE IF NOT EXISTS "yearly_contact_emails" (
  "id" varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" varchar NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "contact_id" varchar NOT NULL REFERENCES "email_contacts"("id") ON DELETE CASCADE,
  "created_by" varchar,
  "subject" text NOT NULL,
  "html" text NOT NULL,
  "month" integer NOT NULL,
  "day" integer NOT NULL,
  "time" text NOT NULL,
  "timezone" text NOT NULL,
  "next_send_at" timestamp NOT NULL,
  "last_sent_at" timestamp,
  "last_error" text,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "yearly_contact_emails_next_send_at_idx" ON "yearly_contact_emails" ("next_send_at");
CREATE INDEX IF NOT EXISTS "yearly_contact_emails_contact_id_idx" ON "yearly_contact_emails" ("contact_id");
