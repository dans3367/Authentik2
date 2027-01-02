import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { notifyOpenBrowser } from "./browserAlerts";
import { apiRequest } from "@/lib/queryClient";
import type { RequestBoard } from "@shared/loyalty";

export const stampAlertEndpoint = "/api/loyalty/requests/pending";
const key = (tenantId: string, userId: string) => [stampAlertEndpoint, tenantId, userId];
type Pending = { active: boolean; ids: string[] };

// On the requests page the existing live board drives the badge, including
// immediately after a review. Keep contact details out of the shared cache.
export function useSyncStampBadge(board: RequestBoard | undefined, tenantId?: string, userId?: string) {
  const client = useQueryClient();
  useEffect(() => {
    if (!tenantId || !userId || !board) return;
    const queryKey = key(tenantId, userId);
    void client.cancelQueries({ queryKey });
    client.setQueryData<Pending>(queryKey, {
      active: !!board.program?.active, ids: board.pending.map(request => request.id),
    });
  }, [board, client, tenantId, userId]);
}

function chime(context: AudioContext) {
  const now = context.currentTime;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.16, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
  gain.connect(context.destination);
  const tone = context.createOscillator();
  tone.frequency.value = 880;
  tone.connect(gain);
  tone.start(now);
  tone.stop(now + 0.66);
  tone.onended = () => gain.disconnect();
}

function useStampAlerts(data: Pending | undefined, scope: string) {
  const { t } = useTranslation(undefined, { keyPrefix: "loyalty.push" });
  const ids = data?.ids;
  const [locked, setLocked] = useState(false);
  const previous = useRef<Set<string> | undefined>(undefined);
  const audio = useRef<AudioContext | null>(null);

  function unlock() {
    const context = audio.current;
    if (context && context.state !== "running") void context.resume().catch(() => {});
  }

  useEffect(() => {
    if (!data?.active) return;
    let context: AudioContext;
    try {
      context = new AudioContext();
    } catch { return; } // The badge also works without Web Audio.
    audio.current = context;
    const update = () => setLocked(context.state !== "running");
    context.onstatechange = update;
    update();
    // Safari and other browsers may require a trusted gesture before playback.
    const events = ["pointerdown", "keydown", "touchend"];
    events.forEach(event => window.addEventListener(event, unlock, true));
    return () => {
      events.forEach(event => window.removeEventListener(event, unlock, true));
      context.onstatechange = null;
      void context.close().catch(() => {});
      audio.current = null;
    };
  }, [data?.active]);

  useEffect(() => {
    if (!ids) return;
    const last = previous.current;
    previous.current = new Set(ids);
    if (!last) return; // Existing requests at sign-in are visual only.
    const added = ids.filter(id => !last.has(id));
    if (!added.length || !data?.active) return;
    // Browser notifications must also work before the first audio-unlocking gesture.
    void notifyOpenBrowser(scope, added, ids, t("arrival"), t("review"))
      .catch(() => console.warn("Browser stamp notification unavailable"));
    try {
      const context = audio.current;
      if (context?.state !== "running") return;
      // Coalesce simultaneous arrivals and avoid replaying them in another tab.
      try {
        const storageKey = "loyalty-alert:" + scope;
        const heard = new Set(localStorage.getItem(storageKey)?.split(","));
        if (added.every(id => heard.has(id))) return;
        localStorage.setItem(storageKey, ids.join(","));
      } catch { /* Storage may be disabled. */ }
      chime(context);
    } catch { /* Audio is optional. */ }
  }, [ids, scope, data?.active, t]);
  return { locked, unlock };
}

// Only the bell polls and plays sound. The Loyalty cards button subscribes
// to the same cache, and the requests board supplies its own live updates.
function usePendingStamps(tenantId: string, userId: string, poll: boolean) {
  return useQuery<Pending>({
    queryKey: key(tenantId, userId), enabled: poll, retry: false, staleTime: 0,
    queryFn: async ({ signal }) => (await apiRequest("GET", stampAlertEndpoint, undefined, { signal })).json(),
    refetchOnWindowFocus: true, refetchIntervalInBackground: true,
    refetchInterval: query => query.state.data?.active === false ? 60000 : 4000,
  });
}

export function usePendingStampCount(tenantId?: string, userId?: string) {
  const { data, isError } = usePendingStamps(tenantId ?? "", userId ?? "", false);
  return isError ? 0 : data?.ids?.length ?? 0;
}

export function useStampNotifications(tenantId: string, userId: string, enabled: boolean, onBoard: boolean) {
  const query = usePendingStamps(tenantId, userId, enabled && !onBoard);
  const data = enabled && !query.isError ? query.data : undefined;
  const { locked, unlock } = useStampAlerts(data, tenantId + ":" + userId);
  return {
    count: data?.ids?.length ?? 0,
    active: !!data?.active,
    loading: enabled && query.isLoading,
    error: enabled && !onBoard && query.isError,
    retry: query.refetch,
    enableSound: data?.active && locked ? unlock : undefined,
  };
}
