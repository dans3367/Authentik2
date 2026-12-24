import { ComponentPaletteItem, FormElementType } from '@/types/form-builder';
import { DraggableComponent, iconMap } from './draggable-component';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';

export const paletteItems: ComponentPaletteItem[] = [
  // Basic Inputs
  {
    type: 'text-input',
    label: 'Text Input',
    description: 'Single line text field',
    icon: 'fas fa-font',
    color: 'var(--blue)',
    category: 'basic',
  },
  {
    type: 'email-input',
    label: 'Email Input',
    description: 'Email address field',
    icon: 'fas fa-envelope',
    color: 'var(--green)',
    category: 'basic',
  },
  {
    type: 'textarea',
    label: 'Textarea',
    description: 'Multi-line text area',
    icon: 'fas fa-align-left',
    color: 'var(--lilac)',
    category: 'basic',
  },
  {
    type: 'number-input',
    label: 'Number Input',
    description: 'Numeric field',
    icon: 'fas fa-hashtag',
    color: 'var(--peach)',
    category: 'basic',
  },
  {
    type: 'full-name',
    label: 'Full Name',
    description: 'First and last name fields',
    icon: 'fas fa-user',
    color: 'var(--green)',
    category: 'basic',
  },
  {
    type: 'image',
    label: 'Image',
    description: 'Square image display',
    icon: 'fas fa-image',
    color: 'var(--lilac)',
    category: 'basic',
  },
  // Selection
  {
    type: 'select',
    label: 'Select Dropdown',
    description: 'Dropdown selection',
    icon: 'fas fa-caret-down',
    color: 'var(--blue)',
    category: 'selection',
  },
  {
    type: 'checkbox',
    label: 'Checkbox',
    description: 'Multiple selection',
    icon: 'fas fa-check-square',
    color: 'var(--green)',
    category: 'selection',
  },
  {
    type: 'radio',
    label: 'Radio Button',
    description: 'Single selection',
    icon: 'fas fa-dot-circle',
    color: 'var(--pink)',
    category: 'selection',
  },
  {
    type: 'rate-scale',
    label: 'Rate Scale',
    description: 'Rating scale 1-10',
    icon: 'fas fa-star',
    color: 'var(--yellow)',
    category: 'selection',
  },
  {
    type: 'boolean-switch',
    label: 'Yes/No Switch',
    description: 'Toggle switch for binary choices',
    icon: 'fas fa-toggle-on',
    color: 'var(--peach)',
    category: 'selection',
  },
  {
    type: 'datetime-picker',
    label: 'Date & Time',
    description: 'Date, time, or datetime input',
    icon: 'fas fa-calendar-alt',
    color: 'var(--blue)',
    category: 'basic',
  },
  {
    type: 'label',
    label: 'Label / Text',
    description: 'Add headings or text to your form',
    icon: 'fas fa-heading',
    color: 'var(--lilac)',
    category: 'basic',
  },
];

// Each category is an expandable group, listed in this order.
const categoryLabels: Record<ComponentPaletteItem['category'], string> = {
  basic: 'Basic Inputs',
  selection: 'Selection',
};

interface ComponentPaletteProps {
  onAddElement: (type: FormElementType) => void;
  pickerTitle?: string;
}

export function ComponentPalette({ onAddElement, pickerTitle }: ComponentPaletteProps) {
  const { t } = useTranslation();
  const categories = Object.keys(categoryLabels) as ComponentPaletteItem['category'][];

  return (
    <aside className="fw-palette">
      <h2 className="fw-heading">{pickerTitle ?? t('formBuilder.palette.header', 'Form Components')}</h2>
      {!pickerTitle && <p>{t('formBuilder.palette.subheader')}</p>}
      {categories.map((category) => {
        const items = paletteItems.filter((item) => item.category === category);

        return (
          <details key={category} className="fw-group" open={category === 'basic'}>
            <summary>
              {t(`formBuilder.palette.categories.${category}`, categoryLabels[category])}
              <ChevronDown size={16} />
            </summary>
            <div className="fw-tiles">
              {items.map((item) => {
                const localizedItem = {
                  ...item,
                  label: t(`formBuilder.palette.${item.type}.label`, item.label),
                  description: t(`formBuilder.palette.${item.type}.description`, item.description),
                } as ComponentPaletteItem;
                if (!pickerTitle) return <DraggableComponent key={item.type} item={localizedItem} onAddElement={onAddElement} />;
                const Icon = iconMap[item.type];
                return (
                  <button type="button" className="fw-item" key={item.type} onClick={() => onAddElement(item.type)}>
                    <Icon size={20} strokeWidth={1.75} />
                    {localizedItem.label}
                  </button>
                );
              })}
            </div>
          </details>
        );
      })}
    </aside>
  );
}
