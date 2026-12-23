import { useEffect, useRef, type CSSProperties } from 'react';
import { travelStickers, type FormSticker, type PlacedSticker } from './catalog';

const svgIds = new Set<string>(travelStickers);

const visibility = new WeakMap<Element, (visible: boolean) => void>();
let observer: IntersectionObserver | undefined;

/** One observer for the library. Only visible stickers load their animation and listen for motion changes. */
export function StickerArt({ id, play = true, className = 'tf-sticker-art' }: {
  id: FormSticker;
  play?: boolean;
  className?: string;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const playing = useRef(play);
  const player = useRef<{ play: (value: boolean) => void; destroy: () => void } | undefined>(undefined);

  useEffect(() => {
    playing.current = play;
    player.current?.play(play);
  }, [play]);

  useEffect(() => {
    if (svgIds.has(id)) return;
    const container = host.current!;
    observer ??= new IntersectionObserver(entries => {
      for (const entry of entries) visibility.get(entry.target)?.(entry.isIntersecting);
    });

    let visible = false;
    const unload = () => {
      visible = false;
      player.current?.destroy();
      player.current = undefined;
    };
    visibility.set(container, inView => {
      if (!inView) return unload();
      visible = true;
      import('./player').then(player => player.loadSticker(id)).then(mount => {
        if (!visible || player.current) return;
        player.current = mount(container);
        player.current.play(playing.current);
      }).catch(error => console.warn('Unable to load form sticker', id, error));
    });
    observer.observe(container);
    return () => {
      observer?.unobserve(container);
      visibility.delete(container);
      unload();
    };
  }, [id]);

  return <span ref={host} aria-hidden className={`${className} tf-sticker-${id}`} />;
}

export const stickerPlace = ({ x, y, size }: PlacedSticker) =>
  ({ '--tf-x': x, '--tf-y': y, '--tf-sticker': size }) as CSSProperties;

/** Goes last inside the form's card, so the card's own first-child rules still apply.
 *  The page around the card needs the tf-sticker-page class. */
export function FormStickers({ stickers }: { stickers?: PlacedSticker[] }) {
  return stickers?.map((sticker, index) => (
    <span key={index} aria-hidden className="tf-sticker" style={stickerPlace(sticker)}>
      <StickerArt id={sticker.id} />
    </span>
  ));
}
