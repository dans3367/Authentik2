-- The Classic (Puck) newsletter editor was retired. Editor v1 is the new default.
-- The app already reads a stored 'classic' as v1, so this only tidies the data.
ALTER TABLE blog_design ALTER COLUMN newsletter_editor_type SET DEFAULT 'v1';
UPDATE blog_design
SET newsletter_editor_type = 'v1'
WHERE newsletter_editor_type IS NULL OR newsletter_editor_type = 'classic';
