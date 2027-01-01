-- 'auto', 'transparent' or a #rrggbb color.
ALTER TABLE user_availability
  ADD COLUMN IF NOT EXISTS booking_logo_background text NOT NULL DEFAULT 'auto';
