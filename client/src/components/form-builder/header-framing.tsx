import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react';
import { defaultHeaderFrame, type HeaderFrame, type HeaderPhoto } from '@shared/form-themes';
import { FormBackgroundPhoto, FormHeaderPhoto } from '@shared/form-themes/header-photo';

function clamp(value: number) {
  return Math.max(0, Math.min(100, value));
}

export function HeaderFraming({ photo, onChange, background }: {
  background?: boolean;
  photo: HeaderPhoto;
  onChange: (frame: HeaderFrame) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.headerImage' });
  const { frame } = photo;
  const controls: ('zoom' | 'height')[] = background ? ['zoom'] : ['zoom', 'height'];
  const drag = useRef<{
    id: number;
    left: number;
    top: number;
    travelX: number;
    travelY: number;
    start: HeaderFrame;
  } | null>(null);

  return (
    <div className="grid min-w-0 gap-3">
      <div
        role="group"
        aria-label={t('position')}
        tabIndex={0}
        className="touch-none cursor-grab select-none overflow-hidden rounded-xl bg-muted outline-offset-2 active:cursor-grabbing"
        onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary) return;
          const image = event.currentTarget.querySelector('img');
          if (!image?.naturalWidth) return;
          const { width, height } = event.currentTarget.getBoundingClientRect();
          // Drag distances refer to the whole cover-scaled photo, including
          // the parts outside the visible banner.
          const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight) * frame.zoom / 100;
          drag.current = {
            id: event.pointerId, left: event.clientX, top: event.clientY, start: frame,
            travelX: image.naturalWidth * scale - width,
            travelY: image.naturalHeight * scale - height,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          const d = drag.current;
          if (!d || d.id !== event.pointerId) return;
          onChange({
            ...d.start,
            x: d.travelX < 1 ? d.start.x : clamp(d.start.x - (event.clientX - d.left) * 100 / d.travelX),
            y: d.travelY < 1 ? d.start.y : clamp(d.start.y - (event.clientY - d.top) * 100 / d.travelY),
          });
        }}
        onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={event => {
          const step = event.shiftKey ? 10 : 2;
          const dx = event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0;
          const dy = event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0;
          if (!dx && !dy) return;
          event.preventDefault();
          onChange({ ...frame, x: clamp(frame.x + dx), y: clamp(frame.y + dy) });
        }}
      >
        {background ? (
          <div className="relative aspect-[16/10]"><FormBackgroundPhoto photo={photo} /></div>
        ) : <FormHeaderPhoto photo={photo} />}
      </div>
      {controls.map(key => (
        <label key={key} className="grid grid-cols-[6.25rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm font-medium">
          <span>{t(key)}</span>
          <input
            type="range"
            className="h-7 w-full min-w-0 cursor-pointer accent-indigo-600"
            min={key === 'zoom' ? 100 : 75}
            max={key === 'zoom' ? 300 : 200}
            step={1}
            value={frame[key]}
            aria-label={t(key)}
            aria-valuetext={`${frame[key]}%`}
            onChange={event => onChange({ ...frame, [key]: event.target.valueAsNumber })}
          />
          <span className="text-right tabular-nums">{frame[key]}%</span>
        </label>
      ))}
      <button type="button" className="flex w-fit items-center gap-1.5 text-xs font-medium hover:underline" onClick={() => onChange(defaultHeaderFrame)}>
        <RotateCcw className="size-3.5" /> {t('resetFrame')}
      </button>
    </div>
  );
}
