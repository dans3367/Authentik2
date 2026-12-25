-- One list per account, independent of the selected shop and the lifetime of any form.
CREATE TABLE IF NOT EXISTS form_embed_settings (
  tenant_id varchar PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  origins text[] NOT NULL DEFAULT '{}'
);

-- Keep every approved site, including those on temporarily unpublished forms.
-- A rerun must never restore a website an editor has since removed.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'forms' AND column_name = 'embed_origins'
  ) THEN
    INSERT INTO form_embed_settings (tenant_id, origins)
    SELECT f.tenant_id, array_agg(DISTINCT website.origin ORDER BY website.origin)
    FROM forms f
    CROSS JOIN LATERAL unnest(f.embed_origins) AS website(origin)
    WHERE f.is_embeddable IS TRUE
    GROUP BY f.tenant_id
    ON CONFLICT (tenant_id) DO NOTHING;

    ALTER TABLE forms DROP COLUMN embed_origins, DROP COLUMN is_embeddable;
  END IF;
END $$;
