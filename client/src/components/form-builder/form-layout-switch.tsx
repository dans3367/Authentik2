import { List, ListOrdered } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { stepTransitions, type LayoutSettings, type StepTransition } from '@shared/formLayout';

export function FormLayoutSwitch({ settings, onChange, disabled, hint }: {
  settings: LayoutSettings;
  onChange: (changes: LayoutSettings) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const { t } = useTranslation();
  const { layout = 'traditional', stepTransition = 'none' } = settings;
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
        <label className="mt-4 block text-[13px] font-bold">
          {t('formBuilder.layout.transition.label')}
          <select className="mt-2 block w-full px-3 py-2" value={stepTransition} disabled={disabled}
            onChange={event => onChange({ stepTransition: event.target.value as StepTransition })}>
            {stepTransitions.map(value => (
              <option key={value} value={value}>{t(`formBuilder.layout.transition.${value}`)}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
