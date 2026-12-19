import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search } from "lucide-react";
import { EMOJI_CATEGORIES, type EmojiCategoryId } from "@/lib/emojiData";

const RECENT_STORAGE_KEY = "rte-recent-emojis";
const MAX_RECENT = 16;

type TabId = EmojiCategoryId | "recent";

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((e) => typeof e === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage can be unavailable (private mode, quota); recents are optional.
  }
}

// Keywords for every emoji, so recents and search results can carry a label.
const KEYWORDS = new Map<string, string>(
  EMOJI_CATEGORIES.flatMap((c) => c.emojis.map(([emoji, keywords]) => [emoji, keywords] as const)),
);

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
}

export function EmojiPicker({ onSelect }: EmojiPickerProps) {
  const { t } = useTranslation();
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<TabId>(() => (readRecent().length > 0 ? "recent" : "smileys"));

  const categoryLabel = (id: TabId) => t(`ecards.editor.emojiCategories.${id}`);

  const trimmed = query.trim().toLowerCase();
  const visible = useMemo<string[]>(() => {
    if (trimmed) {
      const terms = trimmed.split(/\s+/);
      return EMOJI_CATEGORIES.flatMap((c) =>
        c.emojis
          .filter(([, keywords]) => terms.every((term) => keywords.split(" ").some((k) => k.startsWith(term))))
          .map(([emoji]) => emoji),
      );
    }
    if (tab === "recent") return recent;
    return EMOJI_CATEGORIES.find((c) => c.id === tab)?.emojis.map(([emoji]) => emoji) ?? [];
  }, [trimmed, tab, recent]);

  const handleSelect = (emoji: string) => {
    const next = [emoji, ...recent.filter((e) => e !== emoji)].slice(0, MAX_RECENT);
    setRecent(next);
    writeRecent(next);
    onSelect(emoji);
  };

  const tabs: Array<{ id: TabId; icon: string }> = [
    ...(recent.length > 0 ? [{ id: "recent" as const, icon: "🕘" }] : []),
    ...EMOJI_CATEGORIES.map((c) => ({ id: c.id, icon: c.icon })),
  ];

  return (
    <div className="flex flex-col gap-2" data-emoji-picker>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("ecards.editor.emojiSearch")}
          aria-label={t("ecards.editor.emojiSearch")}
          className="h-8 w-full rounded-md border border-gray-600 bg-gray-900 pl-7 pr-2 text-sm text-white placeholder:text-gray-400 focus:border-gray-400 focus:outline-none"
        />
      </div>

      {!trimmed && (
        <div className="flex gap-0.5 border-b border-gray-700 pb-1" role="tablist" aria-label={t("ecards.editor.insertEmoji")}>
          {tabs.map(({ id, icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-label={categoryLabel(id)}
              title={categoryLabel(id)}
              onClick={() => setTab(id)}
              className={`flex h-7 w-7 items-center justify-center rounded text-base leading-none transition-colors hover:bg-gray-700 ${
                tab === id ? "bg-gray-700" : "opacity-70 hover:opacity-100"
              }`}
            >
              {icon}
            </button>
          ))}
        </div>
      )}

      <div className="h-48 overflow-y-auto pr-1" role="tabpanel">
        {!trimmed && (
          <div className="px-1 pb-1 text-[11px] font-medium uppercase tracking-wide text-gray-400">{categoryLabel(tab)}</div>
        )}
        {visible.length === 0 ? (
          <div className="flex h-36 items-center justify-center text-sm text-gray-400">{t("ecards.editor.emojiNoResults")}</div>
        ) : (
          <div className="grid grid-cols-8 gap-0.5">
            {visible.map((emoji) => {
              const label = KEYWORDS.get(emoji)?.split(" ")[0] ?? emoji;
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleSelect(emoji)}
                  aria-label={label}
                  title={label}
                  className="flex h-8 w-8 items-center justify-center rounded text-xl leading-none transition-transform hover:scale-110 hover:bg-gray-700 focus-visible:bg-gray-700 focus-visible:outline-none"
                >
                  {emoji}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
