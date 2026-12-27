import { List, ListOrdered } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { stepTransitions, wizardTypes, type LayoutSettings, type StepTransition, type WizardType } from '@shared/formLayout';

export function FormLayoutSwitch({ settings, onChange, disabled, hint }: {
  settings: LayoutSettings;
  onChange: (changes: LayoutSettings) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const { t } = useTranslation();
  const { layout = 'traditional' } = settings;
  return (
    <div className="fw-layout-settings">
      <div className="fw-types fw-layout" role="group" aria-label={t('formBuilder.layout.label')}>
        {([['traditional', List], ['wizard', ListOrdered]] as const).map(([value, Icon]) => (
          <button key={value} type="button" aria-pressed={layout === value}
            disabled={disabled} onClick={() => onChange({ layout: value })}>
            <Icon size={18} />{t(`formBuilder.layout.${value}`)}
          </button>
        ))}
      </div>
      {hint && <p>{hint}</p>}
    </div>
  );
}

interface WizardOptionsProps {
  settings: LayoutSettings;
  onChange: (changes: LayoutSettings) => void;
  disabled?: boolean;
}

export function WizardOptions({ settings, onChange, disabled }: WizardOptionsProps) {
  const { t } = useTranslation();
  const { wizardType = 'buttons', stepTransition = 'none' } = settings;
  return (
    <div className="fw-wizard-options">
      <label>
        {t('formBuilder.layout.wizardType.label')}
        <select value={wizardType} disabled={disabled}
          onChange={event => onChange({ wizardType: event.target.value as WizardType })}>
          {wizardTypes.map(value => (
            <option key={value} value={value}>{t(`formBuilder.layout.wizardType.${value}`)}</option>
          ))}
        </select>
      </label>
      <label>
        {t('formBuilder.layout.transition.label')}
        <select value={stepTransition} disabled={disabled}
          onChange={event => onChange({ stepTransition: event.target.value as StepTransition })}>
          {stepTransitions.map(value => (
            <option key={value} value={value}>{t(`formBuilder.layout.transition.${value}`)}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** The same options behind a button, for the toolbar above the preview. */
export function WizardOptionsMenu(props: WizardOptionsProps) {
  const { t } = useTranslation();
  const label = t('formBuilder.layout.wizardOptions');
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={props.disabled}>
          <ListOrdered aria-hidden />
          {label}
        </Button>
      </PopoverTrigger>
      {/* Stay inside the page, which defines the colors the options use. */}
      <PopoverContent usePortal={false} aria-label={label} collisionPadding={12} sideOffset={8}
        className="fw-wizard-menu w-72 max-w-[calc(100vw-24px)] rounded-2xl">
        <WizardOptions {...props} />
      </PopoverContent>
    </Popover>
  );
}
