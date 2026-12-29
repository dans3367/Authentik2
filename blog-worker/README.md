# Customer blogs

The `zippmail-blogs` Worker handles `*.zippmail.net/*` through a proxied wildcard A record pointing at `192.0.2.1`. The Worker renders the existing public newsletter templates as HTML. It returns 404 with noindex for unknown names and when the production API is unset. It has no connection to the laptop, authentication endpoints or draft preview routes.

## Connect production

1. Apply [migration 066](../migrations/066_blog_subdomain.sql) to the production database before deploying the app. Existing accounts keep their old URLs. Onboarding reserves a unique label for each new account with newsletters.
2. Deploy the app and verify that the production HTTPS origin serves `GET /api/public/blogs/<name>` and `GET /api/public/blogs/<name>/<issue>`. The origin must be outside the wildcard route and return JSON directly, without redirects.
3. From this directory run `npx wrangler secret put BLOG_API_ORIGIN`. Enter only the HTTPS origin (for example, `https://app.example.org`). This activates the current Worker. No database password or DNS token is required.
4. Check an onboarded account at `https://<name>.zippmail.net/` and a published issue at `https://<name>.zippmail.net/<issue>`. Check that an unclaimed name returns 404. Remove the binding with `npx wrangler secret delete BLOG_API_ORIGIN` to disable all public blogs.

## Development

From the repository root, run `node --import tsx --test tests/blog-address.test.ts`. Set `TEST_SETUP_DATABASE_URL` to a local PostgreSQL development database to include the isolated signup race and published-content tests. Run `npx tsc -p blog-worker` to type-check the Worker.

Run `npx wrangler deploy` from this directory after changing the Worker, shared address rules, or public blog templates and assets. Customer signups and newsletter publication require no DNS updates or redeployments. Reserve any future platform subdomains in [the shared name rules](../shared/blogAddress.ts) and exclude them from the wildcard Worker route before adding proxied services.
