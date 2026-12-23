import { lottiePacks } from './packs';

/** Keep the original SVG IDs so existing form layouts keep their artwork. */
export const travelStickers = [
  'plane',
  'suitcase',
  'passport',
  'camera',
  'globe',
  'compass',
  'airballoon',
  'island',
  'scooter',
  'ramen',
] as const;

export const formStickers = [...travelStickers, ...lottiePacks.flatMap(pack => pack.stickers)];
const validIds = new Set(formStickers);

export type FormSticker = (typeof formStickers)[number];

/** A sticker on a form. x and y place its center, in percent of the form card's width and height, and can lie
 *  outside the card. The size is a percentage of the card's width. So a layout holds at every page width. */
export interface PlacedSticker {
  id: FormSticker;
  x: number;
  y: number;
  size: number;
}

export const maxStickers = 10;
export const stickerSize = { min: 6, max: 60, initial: 16 };

// Free corners and edges come first, clear of the questions.
const spots = [[95, 4], [5, 4], [95, 100], [5, 100], [72, 0], [28, 0], [103, 50], [-3, 50], [72, 100], [28, 100]];

export function placeSticker(id: FormSticker, others: readonly PlacedSticker[]): PlacedSticker {
  const [x, y] = spots.find(([x, y]) => !others.some(other => Math.abs(other.x - x) < 8 && Math.abs(other.y - y) < 8)) ?? spots[0];
  return { id, x, y, size: stickerSize.initial };
}

function parseSticker(value: unknown): PlacedSticker | undefined {
  if (!value || typeof value !== 'object') return;
  const { id, x, y, size } = value as PlacedSticker;
  const within = (v: number, low: number, high: number) => Number.isFinite(v) && v >= low && v <= high;
  // The page can be several times wider than the card.
  if (validIds.has(id) && within(x, -500, 600) && within(y, -300, 400) && within(size, stickerSize.min, stickerSize.max)) {
    return { id, x, y, size };
  }
}

/** Reads the stickers of a theme. The first version kept a single one, by name, in the corner. */
export function parseStickers(theme: { stickers?: unknown; sticker?: unknown }): PlacedSticker[] {
  if (Array.isArray(theme.stickers)) {
    return theme.stickers.slice(0, maxStickers).flatMap(value => parseSticker(value) ?? []);
  }
  const single = travelStickers.find(sticker => sticker === theme.sticker);
  return single ? [placeSticker(single, [])] : [];
}

// Older themes can be plain IDs, which never have a sticker.
export function savedFormStickers(theme?: string | null): PlacedSticker[] {
  if (!theme) return [];
  try {
    return parseStickers(JSON.parse(theme) ?? {});
  } catch {
    return [];
  }
}
