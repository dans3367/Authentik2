-- Only the server can bind an account to its SES tenant after provisioning.
ALTER TABLE email_senders ADD COLUMN IF NOT EXISTS ses_tenant text UNIQUE;
