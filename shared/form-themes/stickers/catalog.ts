/** The animated travel stickers, in the order the picker shows them. */
export const formStickers = [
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

export type FormSticker = (typeof formStickers)[number];

export function parseSticker(value: unknown): FormSticker | undefined {
  return formStickers.find(sticker => sticker === value);
}

// Older themes can be plain IDs, which never have a sticker.
export function savedFormSticker(theme?: string | null): FormSticker | undefined {
  if (!theme) return;
  try {
    return parseSticker(JSON.parse(theme)?.sticker);
  } catch {
    return;
  }
}
