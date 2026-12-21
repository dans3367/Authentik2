-- Existing shops inherit their company's content language until an override is chosen.
ALTER TABLE shops ADD COLUMN IF NOT EXISTS language text;
