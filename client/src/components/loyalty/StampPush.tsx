import { useEffect, useState } from "react";
import { BellRing, Check, Monitor, Smartphone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { browserAlertsEnabled, setBrowserAlerts } from "./browserAlerts";
import { apiRequest } from "@/lib/queryClient";

const path = "/api/loyalty/push";
type State = "checking" | "ready" | "enabled" | "blocked" | "install" | "https" | "unsupported" | "localReady" | "local" | "failed" | "saveFailed";
type Device = { registration: ServiceWorkerRegistration; publicKey: string | null; subscription: PushSubscription | null };

type Browser = Navigator & {
  userAgentData?: { mobile: boolean };
  standalone?: boolean;
  brave?: { isBrave(): Promise<boolean> };
};

function platform() {
  const { userAgent, userAgentData, maxTouchPoints, platform } = navigator as Browser;
  const ios = /iPhone|iPad|iPod/i.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1);
  // A narrow desktop window or touchscreen laptop is still a desktop browser.
  const phone = /iPhone|iPod|Windows Phone|Android.*Mobile/i.test(userAgent) || userAgentData?.mobile === true;
  return { ios, phone };
}

function requirements(): State {
  if (!window.isSecureContext) return "https";
  if (platform().ios && !(navigator as Browser).standalone &&
      !matchMedia("(display-mode: standalone)").matches) return "install";
  if (!("serviceWorker" in navigator && "Notification" in window && "showNotification" in ServiceWorkerRegistration.prototype)) return "unsupported";
  return Notification.permission === "denied" ? "blocked" : "checking";
}

// /loyalty is outside /loyalty/. serviceWorker.ready waits for a worker
// controlling the current document and may never resolve on the cards page.
async function stampRegistration() {
  const registration = await navigator.serviceWorker.register("/stamp-push.js", { scope: "/loyalty/" });
  if (registration.active) return registration;
  const worker = registration.installing ?? registration.waiting;
  if (!worker) throw new Error("Missing stamp service worker");
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => finish(false), 12000);
    function finish(ok: boolean) {
      window.clearTimeout(timer);
      worker!.removeEventListener("statechange", check);
      if (ok) resolve();
      else reject(new Error("Stamp worker could not activate"));
    }
    function check() {
      if (worker!.state === "activated") finish(true);
      else if (worker!.state === "redundant") finish(false);
    }
    worker.addEventListener("statechange", check);
    check();
  });
  return registration;
}

// The server supplies these links on direct visits. Also handle navigation within the app.
function installLinks() {
  const links = [["manifest", "/stamp-requests.webmanifest"], ["apple-touch-icon", "/images/staff-180.png"]];
  const nodes = links.map(([rel, href]) => {
    const link = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"][href="${href}"]`)
      ?? document.createElement("link");
    link.rel = rel;
    link.href = href;
    document.head.append(link);
    return link;
  });
  return () => nodes.forEach(link => link.remove());
}

export function StampPush({ scope, board = false }: { scope: string; board?: boolean }) {
  const { t } = useTranslation(undefined, { keyPrefix: "loyalty.push" });
  const { phone, ios } = platform();
  const [brave, setBrave] = useState(false);
  const [state, setState] = useState<State>(requirements);
  const [device, setDevice] = useState<Device>();
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (board || ios) return installLinks();
  }, [board, ios]);
  useEffect(() => {
    void (navigator as Browser).brave?.isBrave().then(setBrave).catch(() => {});
  }, []);
  useEffect(() => {
    function refresh() {
      if (document.visibilityState === "visible" && !busy) setRetry(value => value + 1);
    }
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [busy]);
  useEffect(() => {
    let disposed = false;
    async function check() {
      const initial = requirements();
      setState(initial);
      if (initial !== "checking") return;
      const registration = await stampRegistration();
      const subscription = await registration.pushManager?.getSubscription().catch(() => null) ?? null;
      const response = await apiRequest("POST", path + "/status", { endpoint: subscription?.endpoint });
      const { enabled, publicKey } = await response.json();
      if (disposed) return;
      const key = registration.pushManager ? publicKey : null;
      setDevice({ registration, subscription, publicKey: key });
      if (enabled && subscription && Notification.permission === "granted") {
        if (browserAlertsEnabled(scope)) setBrowserAlerts(scope, false);
        setState("enabled");
      } else setState(browserAlertsEnabled(scope) ? "local" : key ? "ready" : "localReady");
    }
    void check().catch(() => { if (!disposed) setState("failed"); });
    return () => { disposed = true; };
  }, [retry, scope]);

  async function toggle(enable: boolean) {
    if (!device || busy) return;
    setBusy(true);
    try {
      let { subscription, publicKey, registration } = device;
      if (!enable) {
        if (state === "enabled" && subscription) {
          await apiRequest("DELETE", path, { endpoint: subscription.endpoint });
          await subscription.unsubscribe();
          setDevice({ ...device, subscription: null });
        }
        setBrowserAlerts(scope, false);
        setState(publicKey ? "ready" : "localReady");
        return;
      }
      // Start permission requests from the user's click, including on iOS.
      const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      if (permission !== "granted") {
        if (permission === "denied") setState("blocked");
        return;
      }
      if (publicKey) {
        const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
        const current = subscription?.options.applicationServerKey;
        if (current && new Uint8Array(current).join() !== key.join()) {
          await subscription!.unsubscribe();
          subscription = null;
        }
        try {
          subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        } catch {
          // Brave can grant site permission while its background push service is off.
          if (Notification.permission !== "granted") return setState("blocked");
        }
        if (subscription) {
          setDevice({ ...device, subscription });
          try {
            await apiRequest("PUT", path, subscription.toJSON());
          } catch { return setState("saveFailed"); }
          if (browserAlertsEnabled(scope)) setBrowserAlerts(scope, false);
          setState("enabled");
          return;
        }
      }
      setBrowserAlerts(scope, true);
      setState("local");
    } catch {
      setState(Notification.permission === "denied" ? "blocked" : "failed");
    } finally { setBusy(false); }
  }

  const enabled = state === "enabled" || state === "local";
  const Icon = enabled ? Check : phone ? Smartphone : Monitor;
  const canEnable = state === "ready" || state === "localReady";
  return <section className="lr-push">
    <span className="lr-avatar" aria-hidden="true"><Icon size={20}/></span>
    <div>
      <h2>{t(phone ? "phoneTitle" : "browserTitle")}</h2>
      <p role="status">{t(state)}</p>
      {state === "local" && brave && !phone && device?.publicKey && <p>{t("brave")}</p>}
    </div>
    <div className="nl-actions">
      {state === "local" && device?.publicKey && <button className="nl-btn" disabled={busy} onClick={() => toggle(true)}>{t("retryPush")}</button>}
      {(enabled || canEnable) && <button className="nl-btn" disabled={busy} onClick={() => toggle(!enabled)}>
        {!enabled && <BellRing size={16}/>}{t(enabled ? "disable" : "enable")}
      </button>}
      {(state === "failed" || state === "blocked" || state === "saveFailed") &&
        <button className="nl-btn" disabled={busy} onClick={() => setRetry(value => value + 1)}>{t("retry")}</button>}
    </div>
  </section>;
}
