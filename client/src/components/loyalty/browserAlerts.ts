// Keep the open-site fallback separate from the server's session-bound Web Push
// subscription. A different staff member using this browser must opt in separately.
const preference = (scope: string) => "loyalty-browser-alerts:" + scope;

export function browserAlertsEnabled(scope: string) {
  try {
    return localStorage.getItem(preference(scope)) === "on" && Notification.permission === "granted";
  } catch { return false; }
}

export function setBrowserAlerts(scope: string, enabled: boolean) {
  if (enabled) localStorage.setItem(preference(scope), "on");
  else localStorage.removeItem(preference(scope));
}

export async function notifyOpenBrowser(scope: string, added: string[], pending: string[], title: string, body: string) {
  if (!browserAlertsEnabled(scope)) return;
  const registration = await navigator.serviceWorker.getRegistration("/loyalty/");
  if (!registration?.active || !browserAlertsEnabled(scope)) return;
  const key = preference(scope) + ":seen";
  const seen = new Set(localStorage.getItem(key)?.split(","));
  localStorage.setItem(key, pending.join(","));
  await Promise.all(added.filter(id => !seen.has(id)).map(id => registration.showNotification(title, {
    body, icon: "/images/staff-192.png", tag: "stamp-" + id,
  })));
}
