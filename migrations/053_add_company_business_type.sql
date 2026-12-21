-- What the business does (e.g. Donut shop), distinct from its legal company_type.
ALTER TABLE companies ADD COLUMN IF NOT EXISTS business_type text;
