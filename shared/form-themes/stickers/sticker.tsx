import type { FormSticker } from './catalog';

/** Goes last inside the form's card, so the card's own first-child rules still apply. */
export function FormStickerArt({ sticker }: { sticker?: FormSticker }) {
  if (!sticker) return null;
  return <span aria-hidden className={`tf-sticker tf-sticker-${sticker}`} />;
}
