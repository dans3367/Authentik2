import { useRef, useState, type PointerEvent, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Check, Crop, Focus, Maximize, Minus, Plus, RotateCcw } from "lucide-react";
import {
  CARD_COVER_HEIGHT, CARD_COVER_WIDTH, MAX_COVER_SCALE, coverLayout, defaultPlacement,
  type CoverPlacement, type Point,
} from "@shared/cardCover";
import { cardCoverStyle } from "@/lib/cardCoverStyle";

type Props = {
  src: string;
  placement: CoverPlacement;
  onChange: (placement: CoverPlacement) => void;
  onError: () => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
};

function gesture(points: Map<number, Point>) {
  const [a, b] = points.values();
  return b ? {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  } : { ...a, distance: 0 };
}

export function BirthdayCoverEditor({ src, placement, onChange, onError, buttonRef }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer" });
  const [source, setSource] = useState<{ width: number; height: number }>();
  const [original, setOriginal] = useState<CoverPlacement>();
  const points = useRef(new Map<number, Point>());
  const start = useRef<{
    rect: DOMRect;
    placement: CoverPlacement;
    gesture: ReturnType<typeof gesture>;
  } | null>(null);
  const current = coverLayout(source ?? { width: 2, height: 1 }, placement);
  const { scale, min, fit } = current;
  const percent = Math.round(scale * 100);

  function update(next: CoverPlacement) {
    if (!source) return;
    const bounded = coverLayout(source, next);
    if (bounded.scale !== placement.scale || bounded.position.x !== placement.position.x || bounded.position.y !== placement.position.y) {
      onChange({ position: bounded.position, scale: bounded.scale });
    }
  }

  function zoom(value: number, anchor = { x: 0, y: 0 }, target = anchor, from: CoverPlacement = current) {
    const next = Math.min(MAX_COVER_SCALE, Math.max(min, value));
    update({
      scale: next,
      position: {
        x: target.x + (from.position.x - anchor.x) * next / from.scale,
        y: target.y + (from.position.y - anchor.y) * next / from.scale,
      },
    });
  }

  function move(x: number, y: number, from?: CoverPlacement) {
    const { position, scale } = from ?? current;
    const next = { x: position.x + x, y: position.y + y };
    // Presets exactly match the frame. On the first drag, enlarge just
    // enough to move the artwork without exposing an empty edge.
    const autoFill = fit === 1 && (scale === 1 || (!from && scale > 1));
    const required = 1 + 2 * Math.max(Math.abs(next.x) / CARD_COVER_WIDTH, Math.abs(next.y) / CARD_COVER_HEIGHT);
    update({ position: next, scale: autoFill ? Math.max(scale, required) : scale });
  }

  function point(event: PointerEvent<HTMLButtonElement>, rect: DOMRect) {
    return {
      x: ((event.clientX - rect.left) / rect.width - 0.5) * CARD_COVER_WIDTH,
      y: ((event.clientY - rect.top) / rect.height - 0.5) * CARD_COVER_HEIGHT,
    };
  }

  function release(event: PointerEvent<HTMLButtonElement>) {
    points.current.delete(event.pointerId);
    start.current = points.current.size && start.current
      ? { rect: start.current.rect, placement: current, gesture: gesture(points.current) }
      : null;
  }

  function finish(cancel: boolean) {
    if (cancel && original) onChange(original);
    points.current.clear();
    start.current = null;
    setOriginal(undefined);
    buttonRef.current?.focus({ preventScroll: true });
  }

  const shortcuts: Record<string, Point> = {
    ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
  };
  return (
    <div className="cd-placement" data-editing={!!original}
      onKeyDown={(event) => {
        if (original && event.key === "Escape") {
          event.preventDefault();
          finish(true);
        }
      }}>
      <button type="button" className="cd-cover cd-adjust" ref={buttonRef}
        aria-label={t("adjustImage")} aria-expanded={!!original} disabled={!source}
        aria-describedby={original ? "cd-adjust-hint" : undefined}
        onClick={() => setOriginal(original ?? placement)}
        onKeyDown={(event) => {
          if (!original) return;
          const delta = shortcuts[event.key];
          if (delta) {
            event.preventDefault();
            const step = event.shiftKey ? 10 : 1;
            move(delta.x * step, delta.y * step);
          } else if (event.key === "+" || event.key === "-") {
            event.preventDefault();
            zoom(scale + (event.key === "+" ? 0.1 : -0.1));
          } else if (event.key === "Enter") {
            event.preventDefault();
            finish(false);
          }
        }}
        onPointerDown={(event) => {
          if (!source || event.button !== 0 || points.current.size >= 2) return;
          if (!original && event.pointerType === "touch") return; // Allow scrolling until tapped.
          setOriginal(original ?? placement);
          event.currentTarget.setPointerCapture(event.pointerId);
          // Keep a fixed frame while the toolbar opens and the card recenters.
          const rect = start.current?.rect ?? event.currentTarget.getBoundingClientRect();
          points.current.set(event.pointerId, point(event, rect));
          start.current = { rect, placement: current, gesture: gesture(points.current) };
        }}
        onPointerMove={(event) => {
          if (!start.current || !points.current.has(event.pointerId)) return;
          const { rect, placement: from, gesture: initial } = start.current;
          points.current.set(event.pointerId, point(event, rect));
          const next = gesture(points.current);
          if (initial.distance) zoom(from.scale * next.distance / initial.distance, initial, next, from);
          else move(next.x - initial.x, next.y - initial.y, from);
        }}
        onLostPointerCapture={release}>
        <img alt={t("cover")} draggable={false} src={src} onError={onError}
          onLoad={({ currentTarget }) => setSource({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })}
          style={source ? cardCoverStyle(source, placement) : undefined} />
        {original ? <i className="cd-crop-grid" /> : <span className="cd-adjust-badge"><Crop />{t("adjustImage")}</span>}
      </button>
      {original && (
        <div className="cd-adjust-tools" role="group" aria-label={t("adjustImage")}>
          <p id="cd-adjust-hint">{t("moveImage")}</p>
          <div>
            <button type="button" aria-label={t("zoomOut")} disabled={scale <= min} onClick={() => zoom(scale - 0.1)}><Minus /></button>
            <input type="range" min={Math.floor(min * 100)} max={MAX_COVER_SCALE * 100} value={percent}
              aria-label={t("imageZoom")} aria-valuetext={percent + "%"}
              onChange={(event) => zoom(event.target.valueAsNumber / 100)} />
            <button type="button" aria-label={t("zoomIn")} disabled={scale >= MAX_COVER_SCALE} onClick={() => zoom(scale + 0.1)}><Plus /></button>
            <output>{percent}%</output>
          </div>
          <div>
            <button type="button" title={t("fitImage")} aria-label={t("fitImage")}
              onClick={() => update({ ...defaultPlacement, scale: fit })}><Maximize /></button>
            <button type="button" title={t("centerImage")} aria-label={t("centerImage")}
              onClick={() => update({ ...defaultPlacement, scale })}><Focus /></button>
            <button type="button" title={t("resetPosition")} aria-label={t("resetPosition")}
              onClick={() => update(defaultPlacement)}><RotateCcw /></button>
            <button type="button" className="cd-adjust-cancel" aria-label={t("cancelPlacement")} onClick={() => finish(true)}>{t("cancel")}</button>
            <button type="button" className="cd-adjust-done" onClick={() => finish(false)}><Check />{t("placementDone")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
