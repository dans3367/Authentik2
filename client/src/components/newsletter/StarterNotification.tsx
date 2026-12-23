import { starterCounts, type StarterKind, type StarterStatus } from "@shared/starters";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import "./starter-notification.css";

type State = "working" | "done" | "failed";

function TaskyPill({ state, ready, kind }: { kind: StarterKind; state: State; ready: number }) {
  const { t } = useTranslation();
  // Undefined until the first click, so only a toggle animates the size.
  const [compact, setCompact] = useState<boolean>();
  // The compact pill has no room to explain a failure.
  useEffect(() => {
    if (state === "failed") setCompact(value => value && false);
  }, [state]);
  const total = starterCounts[kind];
  const prefix = kind === "form" ? "formsPage.starters" : "newsletter.starters";
  const message = t(`${prefix}.${state}`);
  const working = state === "working";
  const action = t(`newsletter.starters.${compact ? "expand" : "compact"}`);
  return (
    <button type="button" className="tasky-pill" data-state={state} data-compact={compact}
      title={action} onClick={() => setCompact(!compact)}>
      <span className="tasky-portrait" aria-hidden="true">
        <span><img src={state === "done" ? "/images/zippy-clear.webp" : "/images/zippy.webp"} alt="" /></span>
      </span>
      {!compact && <span className="tasky-copy">
        <span className="tasky-name">Tasky</span>
        <span className="tasky-message">
          {working ? message.replace(/…$/, "") : message}
          {working && <span className="tasky-typing" aria-hidden="true"><i/><i/><i/></span>}
        </span>
      </span>}
      <span className="tasky-count" aria-hidden="true">
        <svg viewBox="0 0 52 52" fill="none" strokeWidth="4">
          <circle cx="26" cy="26" r="23" className="tasky-track"/>
          <circle cx="26" cy="26" r="23" pathLength={total} strokeLinecap="round"
            strokeDasharray={`${ready} ${total}`} className="tasky-progress" opacity={ready ? 1 : 0}/>
        </svg>
        <span>{ready}<small>/{total}</small></span>
      </span>
      <span className="sr-only">{compact && `${message} `}{t(`${prefix}.progress`, { ready })}. {action}</span>
    </button>
  );
}

// Keep a single notification for the active library. Only announce completion
// after observing a running batch, never on an ordinary library visit.
export function useStarterNotification(id: string, kind: StarterKind, starters: StarterStatus | null, hasDrafts: boolean) {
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
    toast.custom(() => <TaskyPill state={state} kind={kind} ready={ready ?? starterCounts[kind]}/>, {
      id, className: "tasky-notification", position: "bottom-right",
      duration: active.current ? Infinity : 6000,
    });
  }, [id, kind, ready, failed, hasDrafts]);
}
