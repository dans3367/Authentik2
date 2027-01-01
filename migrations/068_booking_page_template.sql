ALTER TABLE user_availability
  ADD COLUMN IF NOT EXISTS booking_template text NOT NULL DEFAULT 'classic';
