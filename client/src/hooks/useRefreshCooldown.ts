import { useEffect, useReducer } from "react";
import { useTranslation } from "react-i18next";

export const REFRESH_COOLDOWN_MS = 10_000;

// Kept outside React so leaving a page and coming back doesn't reset the cooldown.
const readyAt = new Map<string, number>();

/**
 * Limits a manual refresh button to one run per cooldown, counted from the click.
 * Buttons that reload the same data should share a key.
 */
export function useRefreshCooldown(key: string, onRefresh: () => unknown) {
  const { t } = useTranslation();
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const until = readyAt.get(key) ?? 0;
  const coolingDown = until > Date.now();

  useEffect(() => {
    if (!coolingDown) return;
    const timer = setTimeout(() => {
      readyAt.delete(key);
      rerender();
    }, until - Date.now());
    return () => clearTimeout(timer);
  }, [key, until, coolingDown]);

  const refresh = () => {
    if ((readyAt.get(key) ?? 0) > Date.now()) return;
    readyAt.set(key, Date.now() + REFRESH_COOLDOWN_MS);
    rerender();
    void onRefresh();
  };

  return {
    refresh,
    coolingDown,
    /** Tooltip explaining why the button is disabled; undefined when it is ready. */
    cooldownTitle: coolingDown ? t("common.refreshCooldown") : undefined,
  };
}
