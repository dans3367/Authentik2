import type { ReactNode } from 'react';
import { FormElement, FormElementType, WizardState } from '@/types/form-builder';
import { FormLanguage, getFormTranslations } from '@/utils/form-translations';
import { DroppableCanvas } from './droppable-canvas';
import { useTranslation } from 'react-i18next';

interface FormCanvasProps {
  formTitle: string;
  settings: NonNullable<WizardState['formData']['settings']>;
  elements: FormElement[];
  selectedElementId: string | null;
  draggedType: FormElementType | null;
  onSelectElement: (id: string | null) => void;
  onRemoveElement?: (id: string) => void;
  onUpdateElement: (id: string, updates: Partial<FormElement>) => void;
  onEditHeading: () => void;
  isDragging?: boolean;
  onMoveElement?: (fromIndex: number, toIndex: number) => void;
  /** Shown between the last field and the submit button. */
  children?: ReactNode;
}

/** The form laid out as a sheet, so arranging fields looks like the result. */
export function FormCanvas({
  formTitle,
  settings,
  elements,
  selectedElementId,
  draggedType,
  onSelectElement,
  onRemoveElement,
  onUpdateElement,
  onEditHeading,
  isDragging = false,
  onMoveElement,
  children,
}: FormCanvasProps) {
  const { t } = useTranslation();
  return (
    <section
      className="fw-desk"
      aria-label={t('formBuilder.properties.fields', 'Fields')}
      onClick={() => onSelectElement(null)}
    >
      <div className="fw-sheet">
        {settings.showFormTitle !== false && (
          <button
            type="button"
            className="fw-sheet-head"
            title={t('formBuilder.canvas.editHeading', 'Edit title and description')}
            onClick={(event) => {
              event.stopPropagation();
              onEditHeading();
            }}
          >
            <span>{formTitle || t('formBuilder.properties.formTitlePlaceholder')}</span>
            {settings.description && <span>{settings.description}</span>}
          </button>
        )}
        <DroppableCanvas
          wizard={settings.layout === 'wizard'}
          compactMode={settings.compactMode}
          elements={elements}
          selectedElementId={selectedElementId}
          onSelectElement={onSelectElement}
          onRemoveElement={onRemoveElement}
          onUpdateElement={onUpdateElement}
          draggedType={draggedType}
          isDragging={isDragging}
          onMoveElement={onMoveElement}
        />
        {children}
        {elements.length > 0 && (
          <div className="fw-submit" aria-hidden>
            {getFormTranslations((settings.language || 'en') as FormLanguage).submit}
          </div>
        )}
      </div>
    </section>
  );
}
