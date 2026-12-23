import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { formSteps, type LayoutSettings, type StepField } from './formLayout';

export interface StepSettings extends LayoutSettings {
  language?: string;
  showProgressBar?: boolean;
  compactMode?: boolean;
}

export function useFormSteps<T extends StepField>(
  fields: T[], settings?: StepSettings,
) {
  const wizard = settings?.layout === 'wizard';
  const steps = wizard ? formSteps(fields) : [fields];
  const [position, setPosition] = useState(0);
  const index = Math.min(position, steps.length - 1);
  const last = index === steps.length - 1;
  const spanish = settings?.language === 'es';

  return {
    wizard, steps, index, last, spanish,
    fields: steps[index],
    transition: settings?.stepTransition ?? 'none',
    showBar: settings?.showProgressBar,
    reset: () => setPosition(0),
    previous: () => setPosition(Math.max(0, index - 1)),
    advance() {
      if (!last) setPosition(index + 1);
      return !last;
    },
  };
}

type Navigation = ReturnType<typeof useFormSteps>;

/** Animate the incoming questions without remounting the preview's saved inputs. */
export function StepFields({ flow, children }: { flow: Navigation; children: ReactNode }) {
  const { index, transition, wizard } = flow;
  const fields = useRef<HTMLDivElement>(null);
  const previous = useRef(index);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = index;
    if (from === index || transition === 'none' || !fields.current?.animate
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const direction = index > from ? 1 : -1;
    let transform: string;
    switch (transition) {
      case 'fade': transform = 'none'; break;
      case 'slide-horizontal': transform = `translateX(${direction * 20}px)`; break;
      case 'slide-vertical': transform = `translateY(${direction * 16}px)`; break;
      case 'zoom': transform = 'scale(0.95)'; break;
      default: return;
    }
    const animation = fields.current.animate([
      { opacity: 0, transform },
      { opacity: 1, transform: 'none' },
    ], { duration: 240, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' });
    return () => animation.cancel();
  }, [index, transition]);

  if (!wizard) return <>{children}</>;
  return <div ref={fields} className="tf-step-fields">{children}</div>;
}

export function StepHeader({ flow }: { flow: Navigation }) {
  const { index, steps, spanish, showBar } = flow;
  const heading = useRef<HTMLDivElement>(null);
  const previous = useRef(index);
  useEffect(() => {
    if (previous.current === index) return;
    previous.current = index;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!flow.wizard) return null;
  return (
    <div className="tf-step-heading" ref={heading} tabIndex={-1} role="status">
      {spanish ? `Paso ${index + 1} de ${steps.length}` : `Step ${index + 1} of ${steps.length}`}
      {showBar && (
        <div className="tf-progress" aria-hidden="true">
          <div style={{ width: `${100 * (index + 1) / steps.length}%` }} />
        </div>
      )}
    </div>
  );
}

/** Next is a submit control so Enter follows the same validation as a click. */
export function StepActions({ flow, buttonClass, busy, children }: {
  flow: Navigation;
  buttonClass?: string;
  busy?: boolean;
  children: ReactNode;
}) {
  if (!flow.wizard) return <>{children}</>;
  return (
    <div className="tf-step-actions">
      {flow.index > 0 && (
        <button type="button" disabled={busy} onClick={flow.previous}>
          {flow.spanish ? 'Anterior' : 'Previous'}
        </button>
      )}
      {flow.last ? children : (
        <button type="submit" className={buttonClass}>{flow.spanish ? 'Siguiente' : 'Next'}</button>
      )}
    </div>
  );
}
