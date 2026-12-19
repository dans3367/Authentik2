import { useDraggable } from '@dnd-kit/core';
import { ComponentPaletteItem, FormElementType } from '@/types/form-builder';
import {
  Type,
  Mail,
  FileText,
  Hash,
  ChevronDown,
  CheckSquare,
  Circle,
  GripVertical,
  Image,
  Star,
  User,
  ToggleLeft,
  Calendar,
  TextCursorInput,
} from 'lucide-react';

interface DraggableComponentProps {
  item: ComponentPaletteItem;
  onAddElement: (type: FormElementType) => void;
}

const iconMap = {
  'text-input': Type,
  'email-input': Mail,
  textarea: FileText,
  'number-input': Hash,
  select: ChevronDown,
  checkbox: CheckSquare,
  radio: Circle,
  spacer: GripVertical,
  image: Image,
  'rate-scale': Star,
  'full-name': User,
  'boolean-switch': ToggleLeft,
  'datetime-picker': Calendar,
  label: TextCursorInput,
};

export function DraggableComponent({ item, onAddElement }: DraggableComponentProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${item.type}`,
    data: {
      type: item.type,
      isNew: true,
    },
  });

  const Icon = iconMap[item.type];

  return (
    <button
      type="button"
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className="fw-item"
      data-dragging={isDragging}
      title={item.description}
      onClick={() => !isDragging && onAddElement(item.type)}
    >
      <span className="fw-icon" style={{ background: item.color }}>
        <Icon size={16} />
      </span>
      {item.label}
      <GripVertical size={15} />
    </button>
  );
}
