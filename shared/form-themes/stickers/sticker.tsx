import type { CSSProperties } from 'react';
import type { PlacedSticker } from './catalog';

export const stickerPlace = ({ x, y, size }: PlacedSticker) =>
  ({ '--tf-x': x, '--tf-y': y, '--tf-sticker': size }) as CSSProperties;

/** Goes last inside the form's card, so the card's own first-child rules still apply.
 *  The page around the card needs the tf-sticker-page class. */
export function FormStickers({ stickers }: { stickers?: PlacedSticker[] }) {
  return stickers?.map((sticker, index) => (
    <span key={index} aria-hidden className="tf-sticker" style={stickerPlace(sticker)}>
      <span className={`tf-sticker-art tf-sticker-${sticker.id}`} />
    </span>
  ));
}
