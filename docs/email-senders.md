# Outgoing email senders

Open **Management → Email Sender** at `/management?tab=sender`. Owners and administrators manage one sender for the account, shared across shops. Contact email, campaigns, newsletter previews and sends, scheduled messages, appointment messages, cards, offers and form promotions use that sender. Sign-in, account and internal notifications keep their platform addresses. Messages keep their display names and existing Reply-To values. This feature does not host mailboxes or forward replies.

## Rollout

1. Apply [061_email_senders.sql](../migrations/061_email_senders.sql) to the application database before upgrading the API. The table starts empty. Accounts without a selection keep their previous senders.
2. Install from the updated lockfiles in the project root and `formserver`. Use the same `EMAIL_PROVIDER` on the API, Trigger.dev and form server. The default is `resend`. Set `API_URL` on workers and the form server to the HTTPS origin of Express and share `INTERNAL_SERVICE_SECRET` with Express. Keep all credentials server-side.
3. Choose `EMAIL_ALIAS_DOMAIN` (default `zendwise.com`). Prefer a dedicated sending subdomain if staff already have inboxes at the root. Reserve existing names via `EMAIL_RESERVED_ALIASES` before letting users claim aliases. Separate local parts with commas. Built-in addresses and common service names are already protected.
4. Verify the platform domain and any distinct alias domain with the selected provider before opening traffic. Existing account messages use zendwise.com. If using other configured From addresses, verify those domains as well. Deploy Express first, then update Trigger.dev and the form server together. Old deployed jobs may still run their previous code.
5. Test a custom sender with **Compose → Send test** to a controlled inbox. Inspect From, Reply-To, authentication results and delivery events. Test account mail separately.

### Platform domain setup

Run the following from the repository root with the intended provider credentials. This operator command can create an identity, initiate verification and configure SES MAIL FROM. It only accepts the configured platform domains. It prints the required host names, priorities, values and DNS results. Publish those records at the authoritative DNS host, then repeat until it exits successfully. For a separate alias domain, run it again with that domain.

```sh
node --env-file=.env --import tsx scripts/setup-email-domain.ts zendwise.com
```

**Resend** uses `RESEND_API_KEY` to send. Ensure the key can send on all configured domains. For the API and setup command, use a full-access `RESEND_DOMAIN_API_KEY` in the same account, or a full-access `RESEND_API_KEY`. The adapter [lists](https://resend.com/docs/api-reference/domains/list-domains), [creates](https://resend.com/docs/api-reference/domains/create-domain), [reads](https://resend.com/docs/api-reference/domains/get-domain) and [verifies](https://resend.com/docs/api-reference/domains/verify-domain) domains. Confirm that the plan supports the required number of domains. Configure delivery events at `/api/webhooks/resend` with `RESEND_WEBHOOK_SECRET`.

**Amazon SES** uses `EMAIL_PROVIDER=ses` and `AWS_SES_REGION` (or `AWS_REGION`). Use the SDK credential chain or the dedicated `AWS_SES_ACCESS_KEY_ID` and `AWS_SES_SECRET_ACCESS_KEY` pair. Use the same AWS account and region throughout. Grant senders `ses:SendEmail`. The API and setup command also need `ses:GetEmailIdentity`, `ses:CreateEmailIdentity` and `ses:PutEmailIdentityMailFromAttributes`. The API health check uses `ses:GetAccount`. Confirm production access and sending quotas in this region. Configure `AWS_SES_CONFIGURATION_SET` for delivery events and route the SNS topic to `/api/webhooks/ses`. Set `SES_SNS_TOPIC_ARNS` on Express to the allowed topic ARNs.

The adapter uses [Easy DKIM](https://docs.aws.amazon.com/ses/latest/dg/creating-identities.html) and [custom MAIL FROM](https://docs.aws.amazon.com/ses/latest/dg/mail-from.html) at `bounce.<domain>`. Reserve that subdomain for bounces. The adapter sets the MX failure behavior to reject and refuses to overwrite a different existing MAIL FROM domain. It reads the DKIM signing zone from [GetEmailIdentity](https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_GetEmailIdentity.html). SES sends personalized messages individually and records partial batch failures. SES lacks Resend-style send idempotency keys. SDK retries are disabled for SES. Investigate ambiguous timeouts before replaying a job.

## Customer setup and troubleshooting

- A shared alias such as `bakeryshop.store1@zendwise.com` can be activated immediately. It stays reserved while the account switches modes. Choosing another alias releases the previous name.
- Enter a business address, publish the unique ownership TXT record and select **Check DNS and MX**. A pending draft leaves the current sender in place. Anyone may start a draft, but creating or reusing a provider identity requires publishing the account's challenge. Keep the proof record published.
- Add the displayed DKIM, SPF and return-path MX records, then recheck. The DNS host may automatically append the zone suffix. Use one SPF policy and one MX with the displayed priority on the dedicated return path. Avoid replacing inbox MX records. Existing incoming servers are shown separately, with DNS address lookups for the first ten. DNS cannot prove that a particular mailbox exists or receives mail.
- Choose **Use verified domain** after the checks pass. Activation requires a fresh DNS check and provider approval. A mismatched record, duplicate SPF policy, wrong priority or pending provider blocks activation. Active domains are rechecked on the first send after 12 hours. A failed verification pauses that sender. Recheck after fixing DNS or select an alias or **Use defaults**.
- **Disconnect domain** removes the local authorization. A disconnected active domain reverts to defaults. DNS and provider identities are retained to avoid disrupting other uses. Remove the obsolete ownership TXT record. Operators should review unused provider identities before deleting them.
- To switch providers or SES regions, prepare the new platform identities first. Move active customers to aliases during the transition, change the deployment settings together, then recheck each customer domain and publish the new records. Verification cannot transfer between providers or SES regions. For a change of provider account under the same name, disconnect and reconnect customer domains. There is no automatic provider failover.

## Extending the backend

Implement `MailBackend` in `shared/mail`, extend the provider type, register the adapter in `backend.ts`, and supply server configuration, health checks and UI naming. Return full DNS host names and a stable scope identifying where verification applies. Implement optional verification and batching only where supported. All send paths must go through the validated delivery entry points in `shared/resendDelivery.ts`. Worker lookups use the signed internal API and must never take the tenant or sender from user-supplied metadata.

Run `npm run check` and `node --import tsx --test tests/email-sender.test.ts tests/email-sender.browser.ts tests/resend-delivery.test.ts`. The sender tests use isolated PostgreSQL, mocked provider and DNS responses, and local headless Chromium.
