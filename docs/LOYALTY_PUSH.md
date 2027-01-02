# Stamp request alerts

## Deployment

1. Apply migrations 072, 073 and 074 in order. Serve the business site over trusted HTTPS. Plain HTTP on a LAN address can display the cards, but mobile browsers require a secure context for Web Push.
2. Generate a stable VAPID key pair once per environment with `npx web-push generate-vapid-keys`. Store `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` in the server's secret configuration. Use a monitored contact such as `mailto:admin@example.org` for the subject. Use the same values across instances. Keep the private key out of the browser and version control.
3. Restart the server. Serve `/stamp-push.js`, `/stamp-requests.webmanifest` and the staff icons from the same origin as the business site. Allow outgoing HTTPS to the supported browser push services. After a VAPID key change, turn notifications off and on again on each device.

## Staff setup

Open **Loyalty cards** or **Stamp requests**. Choose **Enable notifications** and allow the site to send notifications. Repeat on each device. On iOS 16.4 or newer, use Safari's **Share → Add to Home Screen** and open the saved app first. Choose **Turn off** to stop alerts on that browser.

If the browser grants notification permission but cannot subscribe to Web Push, a signed-in staff tab can still show notifications for new requests using the same authorized updates as the badge. Keep a tab open. The browser can pause updates in suspended tabs. This preference is specific to the browser, business and staff member.

For background delivery in desktop Brave, check **Settings → Privacy and security → Use Google services for push messaging**. If you choose to enable it, restart Brave, return to the page and choose **Retry background alerts**. See [Brave's settings guide](https://support.brave.app/hc/en-us/articles/360017989132-How-do-I-change-my-Privacy-Settings). Site notification permission and system notification settings must also allow alerts.

To verify background delivery once the page confirms it is on, close the site and submit a new visit from a separate customer card. A generic notification should appear and open the approval queue when selected. Delivery depends on the browser push service and device settings. Alerts are sent only to signed-in staff with checkout permission. Signing out or letting the session expire stops delivery. After signing in again, enable background notifications for the new session.

The open-site badge and chime work independently of Web Push. The push service worker handles notifications only and does not cache pages or customer data.

See [WebKit’s iOS setup guide](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) and [MDN’s PushManager reference](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe).
