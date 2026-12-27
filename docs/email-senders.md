# Outgoing email senders

Owners and administrators can open **Management → Email Sender** at `/management?tab=sender` or choose **Email Sender** from the account menu. The page uses the authenticated `/api/email/sender` API. One account setting applies to every shop. Earlier browser-only previews have no effect.

## New account onboarding

The **Email** step appears between **Business** and **Review**. Zendwise suggests an available address based on the company name, adding a suffix if the name is taken or reserved. Editing the suggestion checks availability. **Use this address** claims it immediately. **Skip for now** keeps the current sender and makes no changes.

Choose **Your domain** to enter a business address and follow the DNS instructions. **Finish later** saves the pending setup for **Management → Email Sender**. The current sender stays in use until the user selects **Use verified domain** and verification succeeds. These settings apply to outgoing customer mail and do not create an inbox.

## Provider plan

| Mail | Example From address | Route |
| --- | --- | --- |
| Sign-in, password resets, account and internal notifications | `noreply@zendwise.com` | Existing product provider, Resend by default |
| Customer mail before choosing a sender | `noreply@fly1.zendwise.com` | Amazon SES |
| Customer mail using a Zendwise alias | `bakeryshop.store1@fly1.zendwise.com` | Amazon SES |
| Customer mail using a verified business domain | `offers@bakeryshop.com` | Amazon SES |

Contact messages, campaigns, newsletters, scheduled sends, appointment reminders, cards and form promotions use the customer route. The app preserves the display name and existing Reply-To. Customers choose an address. Only operators configure transports. A customer send that fails verification or tenant authorization cannot fall back to the product route.

The [backend selector](../shared/mail/backend.ts) keeps these routes independent. SES provides usage-based sending and tenant controls. Review [SES pricing](https://aws.amazon.com/ses/pricing/) for volume, data and tenant costs and [Resend pricing](https://resend.com/pricing?product=transactional) for product traffic.

### Amazon SES tenant management

- **Provisioning.** On alias selection, domain activation or the first default customer send, Express provisions a tenant named `zw-` followed by a stable digest of the immutable Zendwise account ID. It persists the name in `email_senders.ses_tenant`. The API holds the unique address or domain claim during association. Repeated provisioning reuses the same SES tenant.
- **Access.** Each tenant uses the customer configuration set and the identities needed by its account. Zendwise enforces alias uniqueness on the shared domain. Custom identities require proof of ownership. Disconnecting a business domain removes its tenant association and local authorization. The identity and public DNS remain intact.
- **Workers.** Trigger.dev and the form server retrieve the sender through the signed internal API. Workers check the tenant name against the job account. Every customer delivery carries `TenantName` and the reserved `zw_tenant` tag. SES checks the tenant and associated resources at send time.
- **Reputation.** New tenants use [SES Standard reputation enforcement](https://docs.aws.amazon.com/ses/latest/dg/tenants.html) and tenant-scoped bounce and complaint suppression. SES can pause a sender independently. Check the SES **Tenants** page for findings, investigate consent and list quality, and reinstate only after remediation. Review failed jobs before replay. Aliases share domain reputation, so monitor the shared identity as well.
- **Operations.** The application shows paused status on loading sender settings. Monitor SES and CloudWatch for service-level limits and alerts. The integration test tenant `zw-preflight` has the shared identity and configuration set for AWS mailbox simulator checks. It has no customer account mapping.

## Customer setup and troubleshooting

1. **Zendwise address.** Enter an available name such as `bakeryshop.store1` and select **Use this address**. The verified shared domain needs no customer DNS changes. An alias stays reserved when switching modes. A replacement alias releases the old name.
2. **Your domain.** Enter a business address and select **Set up domain**. Publish the unique ownership TXT value at the authoritative DNS host. Keep it published. Select **Check DNS and MX**. A pending setup leaves the current sender in place.
3. **Authenticate sending.** After ownership matches, add all three [Easy DKIM](https://docs.aws.amazon.com/ses/latest/dg/creating-identities.html) CNAME records, the SPF TXT and the [custom MAIL FROM](https://docs.aws.amazon.com/ses/latest/dg/mail-from.html) MX at `bounce.<domain>`. Use one SPF policy and one MX at priority 10 on that dedicated return path. Enter host names relative to the zone if the DNS host appends it automatically. Disable CNAME proxying.
4. **Preserve incoming mail.** Keep existing inbox MX records. The dashboard lists incoming servers separately and checks address resolution for the first ten. These checks cannot confirm mailbox delivery. This service handles outgoing mail and bounces. It does not create inboxes or forward replies.
5. **Use verified domain.** Recheck until all records match and SES approves the identity. Activation performs a fresh check. A mismatched record, conflicting SPF, incorrect return-path MX or pending verification blocks activation. Active domains are rechecked on the first send after 12 hours. If verification fails, repair DNS or switch to a Zendwise address.
6. **Disconnect.** Confirm the action, then remove the unused ownership TXT record. Disconnecting an active domain returns the account to the shared default. Review other provider records before removing them.

## Deployment

**AWS resources are configured in us-east-1. The SNS HTTPS subscription is intentionally deferred until deployment.** The existing Ohio settings, product delivery route, previous configuration sets and delivery queue are independent.

1. Apply [061_email_senders.sql](../migrations/061_email_senders.sql) and [062_ses_tenant.sql](../migrations/062_ses_tenant.sql) in order. Both are additive and have been applied locally.
2. Set the following on Express, Trigger.dev and the form server. Preserve the product `EMAIL_PROVIDER` and Resend credentials. Reserve any additional alias names in `EMAIL_RESERVED_ALIASES`, separated by commas.

   ```dotenv
   CUSTOMER_EMAIL_PROVIDER=ses
   EMAIL_ALIAS_DOMAIN=fly1.zendwise.com
   AWS_SES_CUSTOMER_REGION=us-east-1
   AWS_SES_CUSTOMER_CONFIGURATION_SET=zendwise-customers
   ```

3. Supply server-side AWS credentials via the SDK chain or the dedicated `AWS_SES_ACCESS_KEY_ID` and `AWS_SES_SECRET_ACCESS_KEY` pair. Express needs the [onboarding permissions](./customer-ses-policy.json). Replace the account placeholder when using the reference policy. Workers need only its SendEmail statement. Configure `API_URL` on workers and the form server to the HTTPS Express origin and share `INTERNAL_SERVICE_SECRET` with Express.
4. Set `SES_CUSTOMER_SNS_TOPIC_ARN` on Express to the ARN of **zendwise-customer-events** in the same account and region. Preserve additional authorized topics in `SES_SNS_TOPIC_ARNS`. Run the read-only preflight from the project root.

   ```sh
   node --env-file=.env --import tsx scripts/check-customer-ses.ts
   ```

5. Deploy the API and dashboard, then update Trigger.dev and the form server together. Check older scheduled runs for pinned code. Before accepting traffic, subscribe the SNS topic to `https://<express-origin>/api/webhooks/ses` with raw delivery off. Verify the subscription is confirmed. **zendwise-events** publishes sends, rejects, deliveries, hard bounces, complaints, opens and clicks. Events emitted before subscription are unavailable to the webhook.
6. Test with the [AWS mailbox simulator](https://docs.aws.amazon.com/ses/latest/dg/send-an-email-from-console.html). Verify tenant attribution and delivery events through the deployed endpoint, then check a controlled custom domain end to end. Check product mail separately. Verify the current account quota before ramping up. SES has no send idempotency key, so reconcile uncertain delivery outcomes before replaying jobs.
7. Review the shared domain's DMARC warning with the DNS administrator. The verified alias identity uses SES's default return path. Leave the existing `send.zendwise.com` MX and SPF unchanged. The mutating `scripts/setup-email-domain.ts` is for intentional operator-led identity setup and can change MAIL FROM.

## Extending the backend

Implement `MailBackend` in `shared/mail`, register it in `backend.ts`, and supply server configuration and health checks. Return complete DNS hosts and a stable verification scope. Route all sends through `shared/resendDelivery.ts`. Keep credentials and tenant authorization outside user-controlled metadata. Changing providers, AWS accounts or regions requires reprovisioning identities and potentially publishing new DNS records. Coordinate cutover across the API and all workers. There is no automatic provider failover.

Run `npm run check` and `node --import tsx --test tests/email-sender.test.ts tests/email-sender.browser.ts tests/resend-delivery.test.ts tests/sns-verify.test.ts`. The tests use isolated PostgreSQL, mocked AWS and DNS responses, and headless Chromium.
