-- The theme each user's new newsletters start with. Null = no default.
ALTER TABLE better_auth_user ADD COLUMN IF NOT EXISTS default_newsletter_theme text;
