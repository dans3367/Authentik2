import { Eye, Pencil, ListChecks } from 'lucide-react';
import { FormElement, FormElementType } from '@/types/form-builder';
import { DroppableCanvas } from './droppable-canvas';
import { useTranslation } from 'react-i18next';

interface FormCanvasProps {
  formTitle: string;
  elements: FormElement[];
  selectedElementId: string | null;
  previewMode: boolean;
  draggedType: FormElementType | null;
  onSelectElement: (id: string | null) => void;
  onRemoveElement?: (id: string) => void;
  onUpdateElement: (id: string, updates: Partial<FormElement>) => void;
  onTogglePreview: () => void;
  isDragging?: boolean;
  onMoveElement?: (fromIndex: number, toIndex: number) => void;
}

export function FormCanvas({
  formTitle,
  elements,
  selectedElementId,
  previewMode,
  draggedType,
  onSelectElement,
  onRemoveElement,
  onUpdateElement,
  onTogglePreview,
  isDragging = false,
  onMoveElement,
}: FormCanvasProps) {
  const { t } = useTranslation();
  return (
    <section className="fw-panel fw-canvas">
      <div className="fw-canvas-bar">
        <h2 className="fw-heading">
          <span className="fw-icon">
            <ListChecks size={20} />
          </span>
          {t('formBuilder.properties.fields', 'Fields')}
        </h2>
        <div className="fw-modes">
          <button aria-pressed={!previewMode} onClick={() => previewMode && onTogglePreview()}>
            <Pencil size={14} />
            {t('formBuilder.canvas.buttons.edit', 'Edit')}
          </button>
          <button aria-pressed={previewMode} onClick={() => !previewMode && onTogglePreview()}>
            <Eye size={15} />
            {t('formBuilder.canvas.buttons.preview', 'Preview')}
          </button>
        </div>
      </div>
      <DroppableCanvas
        elements={elements}
        selectedElementId={selectedElementId}
        onSelectElement={onSelectElement}
        onRemoveElement={onRemoveElement}
        onUpdateElement={onUpdateElement}
        formTitle={formTitle}
        previewMode={previewMode}
        draggedType={draggedType}
        isDragging={isDragging}
        onMoveElement={onMoveElement}
      />
    </section>
  );
}
