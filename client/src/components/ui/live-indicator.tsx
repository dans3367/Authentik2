import "./live-indicator.css";
import { cn } from "@/lib/utils";

export const LIVE_PAUSED_STORAGE_KEY = "liveStatsCard.paused";

export function readLivePaused() {
  try {
    return localStorage.getItem(LIVE_PAUSED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

interface LiveIndicatorProps {
  paused: boolean;
  /** Diameter in pixels. */
  size?: number;
  className?: string;
}

/** Green pulsing dot while live activity streams in, gray while paused. */
export function LiveIndicator({ paused, size = 12, className }: LiveIndicatorProps) {
  return (
    <span
      className={cn("live-dot", className)}
      data-paused={paused}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <span className="live-dot-pulse" />
      <span className="live-dot-core" />
    </span>
  );
}
