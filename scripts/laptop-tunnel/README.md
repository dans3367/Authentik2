# Authentik laptop tunnel

- [Dashboard](https://devz.tabrik.app) requires Cloudflare Access and uses the laptop's local API and database.
- [Embed loader](https://apiz.tabrik.app/api/forms/js/embed-v1.js) loads without a Cloudflare login. The forms listener serves only the isolated form build, the loader, form pages and public form endpoints. Its root returns 404.
- [Tunnel routes](https://dash.cloudflare.com/57d611b63ef07a730729f77293262252/tunnels/d635c65d-0cbc-4600-885a-13fef5d337be/routes) point to loopback ports 18502 and 18503 respectively.

Keep this Mac awake and online, logged in, and run the main Authentik server on port 5002 as usual. The two user LaunchAgents start the tunnel and its local gateway at login. They do not start the app or database. The Railway environment is independent.

## Test a remote embed

1. Open the dashboard above, sign in, and open Forms. Use an active test form with embedding enabled.
2. Add the remote page's exact HTTPS origin to **Allowed websites**. Use the scheme and hostname, plus a port if needed. Leave off paths and wildcards.
3. Copy the generated code from **devz**. Keep its integrity attribute and confirm the script points to **apiz**. Paste it into the test page. A restrictive site CSP must allow scripts and frames from https://apiz.tabrik.app.
4. Submissions go to the running local app and can trigger its configured email or automation integrations. Use test data.

## Refresh after editing

Changes to form records use the live local backend. The dashboard and the public embed each compile their own copy of the theme catalog. Rebuild both together after editing the client or `shared/form-themes`. Updating only the dashboard can leave the embed showing the default theme for newer designs.

```sh
node scripts/laptop-tunnel/build.mjs
```

To check the installed embed against every animated theme in the checkout, run the browser test with the compiled frame. It simulates form data and submissions locally. Without `FORM_EMBED_BUILD`, the test builds a fresh frame from source and cannot detect a stale release.

```sh
FORM_EMBED_BUILD="$HOME/Library/Application Support/Authentik/LaptopTunnel/current/forms" \
  node --import tsx --test tests/form-embed.browser.ts
```

Reload the dashboard and the test page. Each build writes to a new release directory and switches the current symlink after both builds succeed. The installed gateway and its token live under `~/Library/Application Support/Authentik/LaptopTunnel`. Keep the token private. If the gateway code changes, run the build and restart the gateway.

```sh
launchctl kickstart -k "gui/$(id -u)/app.tabrik.authentik.gateway"
```

## Pause and resume

To stop remote access until the next login, unload only the connector. Keep the gateway running for local testing.

```sh
launchctl bootout "gui/$(id -u)/app.tabrik.authentik.cloudflared"
```

Resume it without logging out.

```sh
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/app.tabrik.authentik.cloudflared.plist"
```
