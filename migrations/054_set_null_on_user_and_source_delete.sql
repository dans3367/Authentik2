-- These references had no ON DELETE action, so Postgres refused to delete a team member who
-- had added a contact or reviewed a newsletter or campaign, and refused to delete a
-- newsletter, campaign or tenant recorded as the source of a bounce.
-- Keep the rows and clear the reference instead.
BEGIN;

ALTER TABLE email_contacts
  DROP CONSTRAINT IF EXISTS email_contacts_added_by_user_id_better_auth_user_id_fk,
  ADD CONSTRAINT email_contacts_added_by_user_id_better_auth_user_id_fk
    FOREIGN KEY (added_by_user_id) REFERENCES better_auth_user(id) ON DELETE SET NULL;

ALTER TABLE newsletters
  DROP CONSTRAINT IF EXISTS newsletters_reviewer_id_better_auth_user_id_fk,
  ADD CONSTRAINT newsletters_reviewer_id_better_auth_user_id_fk
    FOREIGN KEY (reviewer_id) REFERENCES better_auth_user(id) ON DELETE SET NULL;

ALTER TABLE campaigns
  DROP CONSTRAINT IF EXISTS campaigns_reviewer_id_better_auth_user_id_fk,
  ADD CONSTRAINT campaigns_reviewer_id_better_auth_user_id_fk
    FOREIGN KEY (reviewer_id) REFERENCES better_auth_user(id) ON DELETE SET NULL;

ALTER TABLE bounced_emails
  DROP CONSTRAINT IF EXISTS bounced_emails_source_tenant_id_tenants_id_fk,
  ADD CONSTRAINT bounced_emails_source_tenant_id_tenants_id_fk
    FOREIGN KEY (source_tenant_id) REFERENCES tenants(id) ON DELETE SET NULL,
  DROP CONSTRAINT IF EXISTS bounced_emails_source_newsletter_id_newsletters_id_fk,
  ADD CONSTRAINT bounced_emails_source_newsletter_id_newsletters_id_fk
    FOREIGN KEY (source_newsletter_id) REFERENCES newsletters(id) ON DELETE SET NULL,
  DROP CONSTRAINT IF EXISTS bounced_emails_source_campaign_id_campaigns_id_fk,
  ADD CONSTRAINT bounced_emails_source_campaign_id_campaigns_id_fk
    FOREIGN KEY (source_campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL;

COMMIT;
