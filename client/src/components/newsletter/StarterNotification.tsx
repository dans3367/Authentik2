import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import "./starter-notification.css";

type State = "working" | "done" | "failed";

function TaskyPill({ id, state, ready }: { id: string; state: State; ready: number }) {
  const { t } = useTranslation();
  const message = t(`newsletter.starters.${state}`);
  const working = state === "working";
  return (
    <button type="button" className="tasky-pill" data-state={state}
      title={t("newsletter.starters.dismiss")} onClick={() => toast.dismiss(id)}>
      <span className="tasky-portrait" aria-hidden="true">
        <span><img src={state === "done" ? "/images/zippy-clear.webp" : "/images/zippy.webp"} alt="" /></span>
      </span>
      <span className="tasky-copy">
        <span className="tasky-name">Tasky</span>
        <span className="tasky-message">
          {working ? message.replace(/…$/, "") : message}
          {working && <span className="tasky-typing" aria-hidden="true"><i/><i/><i/></span>}
        </span>
      </span>
      <span className="tasky-count" aria-hidden="true">
        <svg viewBox="0 0 52 52" fill="none" strokeWidth="4">
          <circle cx="26" cy="26" r="23" className="tasky-track"/>
          <circle cx="26" cy="26" r="23" pathLength="4" strokeLinecap="round"
            strokeDasharray={`${ready} 4`} className="tasky-progress" opacity={ready ? 1 : 0}/>
        </svg>
        <span>{ready}<small>/4</small></span>
      </span>
      <span className="sr-only">{t("newsletter.starters.progress", { ready })}. {t("newsletter.starters.dismiss")}</span>
    </button>
  );
}

// Keep a single notification for the active library. Only announce completion
// after observing a running batch, never on an ordinary library visit.
export function useStarterNotification(id: string, starters: { ready: number; failed: boolean } | null, hasDrafts: boolean) {
  const active = useRef(false);
  const ready = starters?.ready;
  const failed = starters?.failed;
  useEffect(() => () => {
    active.current = false;
    toast.dismiss(id);
  }, [id]);

  useEffect(() => {
    if (ready === undefined) {
      if (!active.current) return;
      if (!hasDrafts) {
        toast.dismiss(id);
        active.current = false;
        return;
      }
    }
    const state = failed ? "failed" : ready === undefined ? "done" : "working";
    active.current = state === "working";
    toast.custom(() => <TaskyPill id={id} state={state} ready={ready ?? 4}/>, {
      id, className: "tasky-notification", position: "bottom-right",
      duration: active.current ? Infinity : 6000,
    });
  }, [id, ready, failed, hasDrafts]);
}
