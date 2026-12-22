# Role security review

This review covers the application code and a read-only local account audit. Production access, historical exposure and regulatory compliance were outside the verification scope.

## Findings and fixes

| Risk | Previous behavior | Enforcement in this change |
| --- | --- | --- |
| Critical | Alternate user management endpoints could bypass role or status restrictions, including Owner protections. | User changes check tenant, rank, effective permissions and plan. The old tenant repair route and tenant-controlled plan overrides are unavailable. |
| Critical | Direct Convex functions exposed tracking data, bulk exports and writes independently of Express. | Queries, mutations and actions are internal. A server credential protects a limited set of operations. Browser reads pass through Express, which derives the tenant from the session. Bulk exports are excluded. |
| High | Management responses could include authentication secrets and session tokens. | User summaries select display fields. Session listings omit credentials. Review historical access if the earlier handlers were deployed. |
| High | Role changes could remain cached. Permission resolution could restore defaults on failure. | Protected API requests check current membership. Corrupt overrides or failed lookups deny permission. Deactivation revokes the user's sessions. |
| High | Clearing suppression records could affect other tenants. | Suppression operations use tenant ownership. Tests verify that another tenant's records survive. |

## Effective policy

The [role matrix](../shared/rolePermissions.ts) defines the defaults. Roles have independent grants. Rank limits which users someone may manage. Plan, tenant, ownership and operation checks can further restrict a grant.

| Role | Default access and boundaries |
| --- | --- |
| Owner | Can configure permissions, manage subscriptions, export the entire account and schedule or cancel deletion. Generic role changes cannot transfer ownership. |
| Administrator | Can manage Managers and Employees when all their grants are held. Can view billing. Company settings changes require an explicit settings edit grant. |
| Manager | Can view users and manage much of the content. User administration and billing are disabled by default. |
| Employee | Can create contacts and appointments, manage appointment notes, and create and send newsletters. Cannot manage users or send individual emails by default. |

The existing Employee newsletter grant deserves a business decision. If only reviewers should distribute campaigns, remove the send grant in role settings. A user's access to readable data also allows them to copy it regardless of any separate export permission.

## Rollout

1. Run `node --env-file=.env --import tsx scripts/audit-roles.ts` in the intended environment. It reads account counts, ownership and custom policies without writing data. A nonzero exit indicates an issue or execution failure. Review unknown roles, duplicate or missing Owners and invalid grants. Confirm ownership before making account changes. For a malformed policy, an authorized Owner can reset that role to defaults.
2. Set the same randomly generated `CONVEX_TRACKING_SECRET` of at least 32 characters in Convex, Express and the Trigger.dev worker. Keep it out of browser settings. Configure `CONVEX_URL` or the explicit HTTP actions address `CONVEX_SITE_URL`. Without credentials, tracking reads and forwarding are unavailable. Route any direct SNS subscription to the signed Express endpoint `/api/webhooks/ses`.
3. Coordinate deployment of Convex functions, the API, the worker and the web client. Old browser subscriptions will stop working. New clients refresh active tracking views every 15 seconds. Check request volume and delivery statistics in staging. Ensure legacy direct queries and bulk exports are inaccessible.
4. Verify a demotion, deactivation and cross-tenant denial with disposable staging accounts. If sensitive fields were previously returned in production, review access logs, invalidate affected sessions and rotate exposed verification or two-factor credentials.

## Reproducible checks

Run `npm run check`, `admin/node_modules/.bin/tsc -p admin`, `node_modules/.bin/tsc -p convex` and `node --import tsx --test tests/*.test.ts`. Set `TEST_ROLES_DATABASE_URL` to a local PostgreSQL database with the application schema for the signed-session suite in `tests/role-permissions.test.ts`. It uses temporary tables with synthetic accounts and mocks tracking transport. Convex handler tests run locally without a live deployment.

The review followed [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) on least privilege, denying access by default and checking permissions on each request.
