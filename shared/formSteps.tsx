import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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
    wizardType: settings?.wizardType ?? 'buttons',
    stepLabel: spanish ? `Paso ${index + 1} de ${steps.length}` : `Step ${index + 1} of ${steps.length}`,
    transition: settings?.stepTransition ?? 'none',
    showBar: settings?.showProgressBar,
    reset: () => setPosition(0),
    backTo: (step: number) => setPosition(Math.max(0, Math.min(step, index))),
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
    if (from === index || !fields.current) return;
    // Keep keyboard focus at the new questions even when the controls are below the fold.
    fields.current.focus({ preventScroll: true });
    fields.current.scrollIntoView({ block: 'nearest' });
    if (transition === 'none' || !fields.current.animate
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
  return (
    <div ref={fields} className="tf-step-fields" role="group" aria-label={flow.stepLabel} tabIndex={-1}>
      {children}
    </div>
  );
}

function StepStatus({ flow }: { flow: Navigation }) {
  return (
    <div className="tf-step-heading" role="status">
      {flow.stepLabel}
      {flow.showBar && (
        <div className="tf-progress" aria-hidden="true">
          <div style={{ width: `${100 * (flow.index + 1) / flow.steps.length}%` }} />
        </div>
      )}
    </div>
  );
}

function StepMarkers({ flow, busy }: { flow: Navigation; busy?: boolean }) {
  const { steps, index, spanish, wizardType } = flow;
  // Keep the current step in view even for long forms on small screens.
  const start = Math.max(0, Math.min(index - 2, steps.length - 5));
  return (
    <div className="tf-step-markers">
      {steps.slice(start, start + 5).map((_, offset) => {
        const step = start + offset;
        return (
          <button key={step} type="button" aria-label={`${spanish ? 'Paso' : 'Step'} ${step + 1}`}
            aria-current={step === index ? 'step' : undefined}
            disabled={busy || step === index || step > index + 1}
            onClick={event => {
              // Moving ahead must run exactly the same validation as Next.
              if (step > index) event.currentTarget.form?.requestSubmit();
              else flow.backTo(step);
            }}>
            <span>{wizardType === 'numbers' && step + 1}</span>
          </button>
        );
      })}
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
  const { wizardType, index, last, spanish } = flow;
  const arrows = wizardType === 'arrows' || wizardType === 'dots';
  const previous = spanish ? 'Anterior' : 'Previous';
  const next = spanish ? 'Siguiente' : 'Next';
  const markers = (wizardType === 'numbers' || wizardType === 'dots') && flow.steps.length > 1
    ? <StepMarkers flow={flow} busy={busy} /> : null;
  const inlineStatus = wizardType === 'arrows' && !last;
  const inlineDots = wizardType === 'dots' && !last;
  return (
    <div className="tf-step-actions" data-wizard-type={wizardType}>
      {!inlineStatus && <StepStatus flow={flow} />}
      {!inlineDots && markers}
      <div className="tf-step-controls">
        {(index > 0 || (arrows && !last)) && (
          <button type="button" disabled={busy || index === 0} onClick={() => flow.backTo(index - 1)}
            aria-label={previous} className={arrows ? 'tf-step-arrow' : 'tf-step-back'}>
            {arrows ? <ArrowLeft aria-hidden size={22} /> : previous}
          </button>
        )}
        {inlineStatus && <StepStatus flow={flow} />}
        {inlineDots && markers}
        {last ? children : (
          <button type="submit" disabled={busy} aria-label={next} className={arrows ? 'tf-step-arrow' : buttonClass}>
            {arrows ? <ArrowRight aria-hidden size={22} /> : next}
          </button>
        )}
      </div>
    </div>
  );
}
