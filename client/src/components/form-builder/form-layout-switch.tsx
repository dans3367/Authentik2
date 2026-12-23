import { List, ListOrdered } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { FormLayout } from '@shared/formLayout';

export function FormLayoutSwitch({ layout, onChange, disabled }: {
  layout: FormLayout;
  onChange: (layout: FormLayout) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="fw-types fw-layout" role="group" aria-label={t('formBuilder.layout.label')}>
      {([['traditional', List], ['wizard', ListOrdered]] as const).map(([value, Icon]) => (
        <button key={value} type="button" aria-pressed={layout === value}
          disabled={disabled} onClick={() => onChange(value)}>
          <Icon size={18} />{t(`formBuilder.layout.${value}`)}
        </button>
      ))}
    </div>
  );
}
