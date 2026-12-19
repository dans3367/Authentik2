import { useEffect, useRef } from "react";

// Keep autosaving while editing, but let an explicit discard restore the draft
// that was present when this card was opened.
export function useCardDesignerDraft(open: boolean, key: string, draft: string) {
  const previous = useRef<{ key: string; value: string | null } | null>(null);

  useEffect(() => {
    if (!open) {
      previous.current = null;
      return;
    }
    try {
      if (previous.current?.key !== key) {
        previous.current = { key, value: localStorage.getItem(key) };
      }
      localStorage.setItem(key, draft);
    } catch {
      // Storage is optional. Editing and saving still work without it.
    }
  }, [open, key, draft]);

  return () => {
    const original = previous.current;
    if (original?.key !== key) return;
    try {
      if (original.value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, original.value);
    } catch {
      // The browser may block local storage.
    }
  };
}
