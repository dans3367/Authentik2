# Authentik laptop tunnel

- [Dashboard](https://devz.tabrik.app) requires Cloudflare Access and uses the laptop's local API and database.
- [Embed loader](https://apiz.tabrik.app/api/forms/js/embed-v1.js) loads without a Cloudflare login. The public listener serves isolated builds of forms and customer cards, the form loader and their public endpoints. Its root returns 404.
- [Tunnel routes](https://dash.cloudflare.com/57d611b63ef07a730729f77293262252/tunnels/d635c65d-0cbc-4600-885a-13fef5d337be/routes) point to loopback ports 18502 and 18503 respectively.

Keep this Mac awake and online, logged in, and run the main Authentik server on port 5002 as usual. The two user LaunchAgents start the tunnel and its local gateway at login. They do not start the app or database. The Railway environment is independent.

## Live development on apiz.tabrik.app

From the checkout on this Mac, switch the public forms and rewards pages to development with

```sh
node scripts/laptop-tunnel/mode.mjs development
```

Refresh any tabs opened before the switch once. The gateway watches `client/`, `shared/` and the card service worker. Saving an edit rebuilds the public clients in memory. Each changed page reloads automatically, including open embeds, so unsaved form entries can be lost. Visitors with a public link can see changes right away. The API still uses the local server on port 5002. The protected devz dashboard continues serving the installed release.

The selection survives login. A failed edit keeps the last successful preview running. Check `~/Library/Application Support/Authentik/LaptopTunnel/gateway.log` for build errors. A development response includes `X-Tunnel-Mode: development`. Run the command again after moving the checkout or editing the watcher, gateway or Vite configuration.

To stop watching and return apiz to the last installed static release, run

```sh
node scripts/laptop-tunnel/mode.mjs static
```

## Loyalty card QR codes

Set `VITE_LOYALTY_CARD_ORIGIN=https://apiz.tabrik.app` in the laptop's ignored `client/.env.development.local` and set `LOYALTY_CARD_ORIGIN=https://apiz.tabrik.app` in `server/.env.local` for stamp receipt links. Restart the dev server. The local dashboard uses this origin for the customer card link and its QR code, including printed and downloaded copies. The tunnel dashboard build uses the same public card origin.

Reprint older codes that contain the LAN address. The customer link at `https://apiz.tabrik.app/rewards/<program-id>` opens without Cloudflare Access. The gateway allows only the loyalty session cookie on the matching public card API paths. Use test addresses because code requests and approved stamps send real emails. Run `migrations/075_loyalty_guest_visits.sql` before enabling guest visits. Staff use [the protected approval queue](https://devz.tabrik.app/loyalty/requests).

## Offline checkout

Apply `migrations/076_loyalty_offline_checkout.sql` before starting the updated API. Rebuild and restart the gateway to serve the rewards service worker. Opening a signed-in card online saves the public card design and a one-use stamp code for up to 24 hours. The counter must be online. Requesting a visit, using either checkout code or signing out invalidates the pass. Redemption still requires a regular five-minute checkout code.

To test reopening the installed card offline with a simulated pass, run

```sh
TUNNEL_BUILD="$HOME/Library/Application Support/Authentik/LaptopTunnel" \
  node --test tests/laptop-tunnel.test.mjs
```

## Test a remote embed

1. Open the dashboard above, sign in, and open Forms. Use an active test form with embedding enabled.
2. Add the remote page's exact HTTPS origin to **Allowed websites**. Use the scheme and hostname, plus a port if needed. Leave off paths and wildcards.
3. Copy the generated code from **devz**. Keep its integrity attribute and confirm the script points to **apiz**. Paste it into the test page. A restrictive site CSP must allow scripts and frames from https://apiz.tabrik.app.
4. Submissions go to the running local app and can trigger its configured email or automation integrations. Use test data.

## Refresh the dashboard and static release

Changes to form records use the live local backend. The dashboard and the public embed each compile their own copy of the theme catalog. Run this command to update the dashboard and the static builds together. It preserves the selected apiz mode.

```sh
node scripts/laptop-tunnel/build.mjs
```

To check the installed embed against every animated theme in the checkout, run the browser test with the compiled frame. It simulates form data and submissions locally. Without `FORM_EMBED_BUILD`, the test builds a fresh frame from source and cannot detect a stale release.

```sh
FORM_EMBED_BUILD="$HOME/Library/Application Support/Authentik/LaptopTunnel/current/forms" \
  node --import tsx --test tests/form-embed.browser.ts
```

Reload the dashboard and the test page. Each build writes to a new release directory and switches the current symlink after all three builds succeed. The installed gateway and its token live under `~/Library/Application Support/Authentik/LaptopTunnel`. Keep the token private. If the gateway code changes, run the build and restart the gateway.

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
