# Email tracking operations

PostgreSQL owns the newsletter library. Convex stores sends, provider events, recipient engagement and live counters. The library refreshes active campaign counters every 15 seconds while visible, including campaigns sent within the past day. The live feed uses 50-event pages. Older campaign summaries come from SQL with a single fetch for missing history. Express enforces session permissions on every browser read.

## Local development

Run `npm run dev` on the laptop. The API reads the shared development tracking settings from `.env` and the development-only archive credential from the ignored `server/.env.local`. The latter is loaded only when the API starts in development mode. Keep that credential out of the client and task worker. The local scheduler starts automatically. Leave `CONVEX_EVENT_RETENTION_DAYS` unset on Convex to keep automatic deletion disabled.

## Rollout

1. Confirm the intended Convex deployment in the dashboard and check the Express and Trigger.dev URLs against it. Local development and production have separate data. Check that PostgreSQL has the three existing `convex_newsletter_*` tables and their unique constraints from migration 0051. No additional SQL schema changes are required.
2. Keep the same `CONVEX_TRACKING_SECRET` on the API, worker and Convex. Set a **different** random `CONVEX_ARCHIVE_SECRET` of at least 32 characters on Convex and Express only to enable historical sync. The archive key grants access across tenants. Keep both credentials out of client builds.
3. Release Convex functions and indexes, then deploy the Trigger.dev tasks (including `retry-email-tracking`), Express and the client together. Older clients using the retired list mirror or requesting all campaign stats need a refresh. The old mirror table remains untouched.
4. Run the internal `emailTracking:backfillEngagement` mutation once with `{}` in the intended Convex dashboard. It schedules successive 100-send pages. It is safe to restart. The contact view can include up to 500 unprocessed historical sends per address during backfill. Larger histories need the backfill to finish.
5. Enable the existing scheduled-job leader in production through Redis or `RUN_SCHEDULED_JOBS=true` on one API worker. Verify a test send, its provider delivery, an open and the corresponding SQL rows before enabling retention. Use one signed webhook destination per provider. SES/SNS goes through Express.
6. Optional cleanup uses `CONVEX_EVENT_RETENTION_DAYS` on Convex. An unset value or an integer below 30 disables deletion. Only acknowledged newsletter opens, clicks and reactions older than the configured window are eligible. Their raw detail remains in SQL and drops out of Convex activity feeds. Send records, engagement summaries, one-time delivery markers and individual email data remain in Convex. Removing the setting stops future pruning.

## Recovery and monitoring

- New send batches contain at most 25 recipients. A failed status write gets bounded transport retries and then a tracking-only Trigger.dev job. Check failed recovery tasks before retrying a campaign. Replaying a tracking job cannot send email.
- A webhook needs a provider message ID and a matching recipient. Supplied tenant, campaign, group and recipient tags must agree. Unknown matches retry after 1, 5, 15, 60, 300 and 900 seconds. Inspect `unmatchedWebhooks` after exhaustion. Once the correct send exists, replay with the internal `emailTracking:replayWebhook` mutation and the row's `id`. Missing provider IDs are ignored. Do not assign events by address alone.
- Check Convex Insights for conflicts and monitor the age of the oldest `pendingStats` record. The first item schedules a one-second delay. Each drain processes at most 250 items and schedules the next page. If a job failed, inspect the campaign, then invoke `emailTracking:flushStats` with its `campaignId`. A completed campaign keeps its sender totals while late provider failures and engagement accumulate.
- The archive worker runs every minute, with up to 20 batches of 100 rows per table. It acknowledges after SQL commit. Updated sends and counters become eligible again. A missing SQL owner leaves `archived=false` for investigation and prevents pruning. Never point an archive worker at another environment's deployment.
- The engagement backfill does not repair campaign totals. For historical reconciliation, snapshot Convex and the corresponding SQL tables first. Confirm tenant, campaign, recipient and provider identity before crediting a send. Events flagged `excluded` are retained for audit and omitted from reporting and archival. Legacy imports use the original creation and occurrence times. A completed sender record establishes acceptance only. Delivery requires separate confirmation.

## Local verification

Run the following with a Convex local backend binary. Set `TEST_POSTGRES_BIN` to a PostgreSQL binary directory to exercise private socket archival and a lost receipt. Omit it for Convex alone. The harness creates temporary databases, generates temporary credentials, and sends synthetic webhook payloads over loopback. It does not send email.

```sh
CONVEX_LOCAL_BACKEND=/path/to/convex-local-backend \
TEST_POSTGRES_BIN=/path/to/postgres/bin \
CAMPAIGNS=4 RECIPIENTS=500 node --import tsx tests/tracking-load.ts
```

The reported elapsed time covers tracking through counter verification. Archive execution and local setup are excluded. Results depend on the machine and do not establish production capacity.
