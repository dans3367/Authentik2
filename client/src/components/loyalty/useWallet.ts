import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { checkoutPattern, programSettings, type OfflinePass, type Wallet } from "@shared/loyalty";

type SavedCard = Pick<Wallet, "program" | "business"> & { offlinePass: OfflinePass };
const storageKey = (id: string) => "loyalty-pass:" + id;

// Never persist the sign-in details, full wallet, visit history or redemption code.
function readPass(id: string): SavedCard | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(id)) || "null");
    if (saved?.program?.id === id && programSettings.safeParse(saved.program).success &&
      typeof saved.business === "string" && typeof saved.offlinePass?.code === "string" &&
      saved.offlinePass.code.startsWith("0") && checkoutPattern.test(saved.offlinePass.code) && Number.isFinite(saved.offlinePass.expiresAt) &&
      saved.offlinePass.expiresAt > Date.now()) return saved;
  } catch { /* Private browsing may disable storage. */ }
  return null;
}

function savePass(id: string, wallet: Wallet | null) {
  try {
    const offlinePass = wallet?.member?.offlinePass;
    if (!wallet || !offlinePass || offlinePass.expiresAt <= Date.now()) return localStorage.removeItem(storageKey(id));
    localStorage.setItem(storageKey(id), JSON.stringify({ business: wallet.business, program: wallet.program, offlinePass }));
  } catch { /* The open card can still work in memory. */ }
}

export function useWallet(id: string, url: string, showing: string) {
  const [online, setOnline] = useState(navigator.onLine);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => { setOnline(navigator.onLine); setNow(Date.now()); };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("pageshow", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("pageshow", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const query = useQuery<Wallet | null>({
    queryKey: ["wallet", id], enabled: online, networkMode: "always", gcTime: 0, staleTime: 0, retry: false,
    refetchOnWindowFocus: true, refetchOnReconnect: true,
    refetchInterval: query => {
      const card = query.state.data?.member;
      if (query.state.status === "error") return 10000;
      if (card?.request?.status === "pending") return 3000;
      if (card?.code || showing) return 4000;
      return card?.request || (card && !card.offlinePass) ? 60000 : false;
    },
    queryFn: async ({ signal }) => {
      const res = await fetch(url, { credentials: "include", signal });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error();
      const wallet: Wallet = await res.json();
      const card = wallet.member;
      if (card && !card.offlinePass && card.request?.status !== "pending") {
        // Prepare a single-use pass before the device loses service. A failed
        // reservation must not prevent online checkout or signing in.
        try {
          const pass = await fetch(url + "/checkout", {
            method: "POST", credentials: "include", signal, headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ offline: true }),
          });
          if (pass.ok) card.offlinePass = await pass.json();
        } catch { signal.throwIfAborted(); }
      }
      return wallet;
    },
  });

  const { data, dataUpdatedAt, refetch } = query;
  const offline = !online || query.error instanceof TypeError;
  const saved = offline && data === undefined ? readPass(id) : null;
  const member = data?.member;
  const pass = member?.offlinePass ?? saved?.offlinePass;
  const expiresAt = pass?.expiresAt;
  useEffect(() => {
    if (data !== undefined) savePass(id, data);
  }, [id, data]);
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setTimeout(() => {
      setNow(Date.now());
      if (!readPass(id)) savePass(id, null);
      if (navigator.onLine) void refetch();
    }, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [id, expiresAt, refetch]);

  useEffect(() => {
    if (!showing) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [showing]);
  const current = Math.max(now, Date.now());
  const offlinePass = pass && pass.expiresAt > current ? pass : null;
  const seconds = member?.code ? Math.max(0, member.seconds - Math.floor((current - dataUpdatedAt) / 1000)) : 0;
  const code = showing === offlinePass?.code ? showing : showing === member?.code && seconds > 0 ? showing : "";
  return { ...query, offline, saved, offlinePass, seconds, code };
}
