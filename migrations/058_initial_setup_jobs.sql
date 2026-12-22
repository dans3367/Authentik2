-- Only explicit requests from the newsletter library enqueue work.
CREATE TABLE IF NOT EXISTS initial_setup_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id varchar NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  brief jsonb,
  attempts integer NOT NULL DEFAULT 0,
  run_after timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS initial_setup_jobs_due_idx ON initial_setup_jobs (run_after);

-- Previous local builds queued jobs at onboarding. Never run those without an explicit request.
ALTER TABLE initial_setup_jobs
  ADD COLUMN IF NOT EXISTS requested_by text REFERENCES better_auth_user(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS shop_id varchar REFERENCES shops(id) ON DELETE CASCADE;
