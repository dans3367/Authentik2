ALTER TABLE user_availability
  ADD COLUMN IF NOT EXISTS booking_logo_style text NOT NULL DEFAULT 'logo',
  ADD COLUMN IF NOT EXISTS booking_logo_size text NOT NULL DEFAULT 'medium';
