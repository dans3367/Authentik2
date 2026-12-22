import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FormElement } from '@/types/form-builder';
import { FormElementRenderer } from './form-element-renderer';
import { GripVertical } from 'lucide-react';

interface SortableFormElementProps {
  element: FormElement;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
  onRemove?: (id: string) => void;
  onUpdate: (id: string, updates: Partial<FormElement>) => void;
  isGlobalDragging?: boolean;
  showDropIndicators?: boolean;
  elementIndex?: number;
}

export function SortableFormElement({
  element,
  isSelected,
  onSelect,
  onRemove,
  onUpdate,
  isGlobalDragging = false,
  showDropIndicators = false,
  elementIndex = 0,
}: SortableFormElementProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: element.id,
    disabled: !onRemove,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: transition || 'transform 200ms ease',
    opacity: isDragging ? 0.3 : 1,
    zIndex: isDragging ? 100 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} className={`relative group ${isDragging ? 'pointer-events-none' : ''}`}>
      <FormElementRenderer
        element={element}
        isSelected={isSelected}
        onSelect={onSelect}
        onRemove={onRemove}
        onUpdate={onUpdate}
        previewMode={false}
        isDragging={isGlobalDragging || isDragging}
        showDropIndicators={showDropIndicators}
        elementIndex={elementIndex}
        dragHandle={
          onRemove && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="fw-grip"
              aria-label={`Move ${element.label}`}
              onClick={(event) => event.stopPropagation()}
            >
              <GripVertical size={15} />
            </button>
          )
        }
      />
    </div>
  );
}
