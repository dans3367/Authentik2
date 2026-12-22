-- Existing public links stay live. An empty list never permits framing.
ALTER TABLE forms
  ADD COLUMN IF NOT EXISTS embed_origins text[] NOT NULL DEFAULT '{}',
  ALTER COLUMN is_embeddable SET DEFAULT false;
