-- NULL preserves each contact's previous customer engagement setting until
-- they make an independent choice. Existing birthday opt-outs still win.
ALTER TABLE email_contacts ADD COLUMN IF NOT EXISTS pref_birthdays boolean;
