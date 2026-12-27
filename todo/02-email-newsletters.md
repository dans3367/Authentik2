# Email & Newsletters

## Unsubscribe Handling

- [ ] Properly filter users who are unsubbed from email newsletters from receiving them
  - Check unsubscribe status before building recipient list for newsletter sends
  - Respect per-contact and per-list unsubscribe preferences
- [ ] Add consistency to unsubbed emails when being deleted and re-added to the list
  - When a contact is deleted and re-imported, preserve their unsubscribe status
  - Maintain unsubscribe history tied to email address, not just contact record

## Content & Sending

- [x] Add password/2FA confirmation requirement before sending newsletters
  - ~~Add per-tenant toggle in /management section (Owner/Admin only)~~
  - ~~When enabled, require user to enter account password (or verify 2FA TOTP code if 2FA is enabled) before the send is dispatched~~
  - ~~Enforce in the UI at the point of clicking "Send" — show a confirmation modal prompting for credentials~~
  - ~~Server-side enforcement on POST /:id/send: verify credentials before accepting the request, reject with 403 if check fails~~
  - ~~Store setting in a new `newsletter_send_confirmation` column on `tenant_settings` (or a dedicated table) defaulting to `false`~~

- [x] Add basic content moderation to newsletter content
  - ~~Flag or block emails containing prohibited content patterns to being, these would be simple bad words, rasism, adult content, and other related keywords.~~
  - ~~Add review step for first-time senders or flagged content~~
- [ ] Add confirmation to single email sending modal windows
  - Show "Are you sure?" confirmation before sending individual emails
  - Display recipient and subject in confirmation dialog

## Outgoing email senders

Follow the [provider plan](../docs/email-senders.md#provider-plan) before onboarding customers with custom domains.

- [x] Route product mail through the existing provider and customer mail through Amazon SES across the API, workers and form server.
- [x] Verify the shared sending identity (`fly1.zendwise.com`), configuration set, account quotas and SES mailbox simulator delivery.
- [x] Connect the dashboard to live sender settings and provider-issued DNS records. Check the return-path MX separately from existing inbox MX records.
- [ ] Follow the [deployment checklist](../docs/email-senders.md#deployment). Subscribe the SNS topic only after deployment and confirm delivery events for a controlled domain.
- [ ] Review the shared domain's DMARC warning and monitor regional sending quotas.

### Amazon SES tenant management

- [x] Provision [one SES tenant per Zendwise account](../docs/email-senders.md#amazon-ses-tenant-management) and associate permitted identities and the configuration set.
- [x] Enforce sender ownership and include the trusted SES tenant on customer sends, including scheduled jobs.
- [x] Enable tenant-level bounce and complaint suppression and standard automatic pause enforcement.
- [x] Test cross-account restrictions and pause isolation with mocked SES and two database accounts.
- [ ] Configure operational alerts and verify the pause and recovery procedure in staging.

## Newsletter Post-Send

- [ ] FINALIZE what should be gathered after 24hrs have passed of sending a newsletter
  - Define metrics to collect: opens, clicks, bounces, unsubscribes, spam complaints
  - Determine what gets summarized vs stored raw
  - Build scheduled job to aggregate and store final stats after 24hr window
- [ ] Add Welcome emails in form signups via templates
  - Allow associating an email template with a form
  - Auto-send welcome email when a new contact signs up through a form
