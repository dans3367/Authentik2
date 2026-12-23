import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Scaling, X } from 'lucide-react';
import { stickerSize, type PlacedSticker } from '@shared/form-themes';
import { stickerPlace } from '@shared/form-themes/stickers/sticker';

interface Gesture {
  index: number;
  kind: 'move' | 'size';
  startX: number;
  startY: number;
  start: PlacedSticker;
  card: DOMRect;
  page: DOMRect;
}

// A sticker larger than the space between the limits stays centered.
const clamp = (value: number, low: number, high: number) => low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value));
const round = (value: number) => Math.round(value * 10) / 10;

/** Keeps the whole sticker on the page around the form. */
function keepOnPage(sticker: PlacedSticker, card: DOMRect, page: DOMRect): PlacedSticker {
  const size = clamp(sticker.size, stickerSize.min, stickerSize.max);
  const half = size / 2;
  // The size is relative to the width, and y to the height.
  const halfY = half * card.width / card.height;
  const percent = (edge: number, origin: number, length: number) => (edge - origin) / length * 100;
  return {
    ...sticker,
    size: round(size),
    x: round(clamp(sticker.x, percent(page.left, card.left, card.width) + half, percent(page.right, card.left, card.width) - half)),
    y: round(clamp(sticker.y, percent(page.top, card.top, card.height) + halfY, percent(page.bottom, card.top, card.height) - halfY)),
  };
}

function measure(target: Element) {
  const card = target.closest('.tf-sticker')!.parentElement!;
  return { card: card.getBoundingClientRect(), page: card.closest('.tf-sticker-page')!.getBoundingClientRect() };
}

/** The stickers on the form preview, which can be dragged, resized and removed. */
export function StickerEditor({ stickers, onChange }: { stickers: PlacedSticker[]; onChange: (stickers: PlacedSticker[]) => void }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.stickerPicker' });
  const [selected, setSelected] = useState<number>();
  const gesture = useRef<Gesture | null>(null);
  // The wizard saves a draft on every change, so report a drag only once it ends.
  const [draft, setDraft] = useState<{ index: number; sticker: PlacedSticker }>();
  const count = useRef(stickers.length);

  useEffect(() => {
    // Offer the handles of a sticker that was just added.
    if (stickers.length > count.current) setSelected(stickers.length - 1);
    count.current = stickers.length;
  }, [stickers.length]);

  const update = (index: number, sticker: PlacedSticker) => onChange(stickers.map((old, i) => i === index ? sticker : old));
  const remove = (index: number) => {
    setSelected(undefined);
    onChange(stickers.filter((_, i) => i !== index));
  };

  const begin = (event: PointerEvent<HTMLElement>, index: number, kind: Gesture['kind']) => {
    if (event.button !== 0 || gesture.current) return;
    event.preventDefault();
    // Safari does not focus a button on click.
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelected(index);
    gesture.current = { index, kind, startX: event.clientX, startY: event.clientY, start: stickers[index], ...measure(event.currentTarget) };
  };
  const track = (event: PointerEvent) => {
    const active = gesture.current;
    if (!active) return;
    const { start, card, page, startX, startY } = active;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (!draft && Math.hypot(dx, dy) < 3) return;
    let next: PlacedSticker;
    if (active.kind === 'move') {
      next = { ...start, x: start.x + dx / card.width * 100, y: start.y + dy / card.height * 100 };
    } else {
      // The handle sits on a corner and the center stays put, so both axes count twice.
      next = { ...start, size: start.size + (dx + dy) / card.width * 100 };
    }
    setDraft({ index: active.index, sticker: keepOnPage(next, card, page) });
  };
  const end = (event: PointerEvent) => {
    if (!gesture.current) return;
    gesture.current = null;
    if (draft && event.type === 'pointerup') update(draft.index, draft.sticker);
    setDraft(undefined);
  };
  const pointers = { onPointerMove: track, onPointerUp: end, onPointerCancel: end };

  const nudge = (event: KeyboardEvent<HTMLElement>, index: number, kind: Gesture['kind']) => {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      return remove(index);
    }
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key] ?? [0, 0];
    if (!dx && !dy) return;
    event.preventDefault();
    const { card, page } = measure(event.currentTarget);
    const step = event.shiftKey ? 5 : 1;
    const old = stickers[index];
    update(index, keepOnPage(kind === 'move'
      ? { ...old, x: old.x + dx * step, y: old.y + dy * step * card.width / card.height }
      : { ...old, size: old.size + (dx - dy) * step }, card, page));
  };

  return stickers.map((saved, index) => {
    const sticker = draft?.index === index ? draft.sticker : saved;
    const name = t(`names.${sticker.id}`);
    return (
      <div key={index} role="group" aria-label={name} className="tf-sticker fw-sticker" data-selected={selected === index} style={stickerPlace(sticker)}
        onFocus={() => setSelected(index)}
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setSelected(current => current === index ? undefined : current);
        }}>
        <button type="button" className="fw-sticker-move" aria-label={t('move', { name })}
          onPointerDown={event => begin(event, index, 'move')} {...pointers} onKeyDown={event => nudge(event, index, 'move')}>
          <span className={`tf-sticker-art tf-sticker-${sticker.id}`} />
        </button>
        {selected === index && (
          <>
            <span role="slider" tabIndex={0} className="fw-sticker-size" aria-label={t('resize', { name })}
              aria-valuemin={stickerSize.min} aria-valuemax={stickerSize.max} aria-valuenow={sticker.size}
              onPointerDown={event => begin(event, index, 'size')} {...pointers} onKeyDown={event => nudge(event, index, 'size')}>
              <Scaling aria-hidden size={12} />
            </span>
            <button type="button" className="fw-sticker-remove" aria-label={t('remove', { name })} onClick={() => remove(index)}>
              <X aria-hidden size={13} />
            </button>
          </>
        )}
      </div>
    );
  });
}
