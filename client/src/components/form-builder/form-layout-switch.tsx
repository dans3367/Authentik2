import { List, ListOrdered } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { stepTransitions, wizardTypes, type LayoutSettings, type StepTransition, type WizardType } from '@shared/formLayout';

export function FormLayoutSwitch({ settings, onChange, disabled, hint }: {
  settings: LayoutSettings;
  onChange: (changes: LayoutSettings) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const { t } = useTranslation();
  const { layout = 'traditional', wizardType = 'buttons', stepTransition = 'none' } = settings;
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
      {layout === 'wizard' && (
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
      )}
    </div>
  );
}
