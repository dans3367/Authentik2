-- Age groups that receive their own birthday card. Empty keeps one card for everyone.
ALTER TABLE birthday_settings ADD COLUMN IF NOT EXISTS age_card_groups text[] NOT NULL DEFAULT '{}';
