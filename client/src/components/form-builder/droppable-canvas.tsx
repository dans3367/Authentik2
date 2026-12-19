import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { FormElement, FormElementType } from '@/types/form-builder';
import { FormElementRenderer } from './form-element-renderer';
import { SortableFormElement } from './sortable-form-element';
import { DropInsertionIndicator } from './drop-insertion-indicator';
import { useTranslation } from 'react-i18next';

// End drop zone component for adding elements at the end of the list
function EndDropZone({ elementCount }: { elementCount: number }) {
  const { setNodeRef, isOver } = useDroppable({
    id: 'insert-end',
    data: {
      elementId: 'end',
      position: 'bottom',
      isInsertionPoint: true,
      insertIndex: elementCount,
    },
  });

  return (
    <div ref={setNodeRef} className={`relative transition-all duration-150 mt-1 ${isOver ? 'h-8' : 'h-4'}`}>
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className={`w-full h-0.5 rounded-full transition-all duration-150 ${
            isOver ? 'bg-violet-500 h-1' : 'bg-transparent'
          }`}
        />
      </div>
      {isOver && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 bg-violet-500 rounded-full flex items-center justify-center shadow-md">
          <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
              clipRule="evenodd"
            />
          </svg>
        </div>
      )}
    </div>
  );
}

interface DroppableCanvasProps {
  elements: FormElement[];
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onRemoveElement?: (id: string) => void;
  onUpdateElement: (id: string, updates: Partial<FormElement>) => void;
  formTitle: string;
  previewMode: boolean;
  draggedType: FormElementType | null;
  isDragging?: boolean;
  onMoveElement?: (fromIndex: number, toIndex: number) => void;
  showMoveIndicators?: boolean;
  moveDirection?: 'up' | 'down' | null;
  moveFromIndex?: number;
}

export function DroppableCanvas({
  elements,
  selectedElementId,
  onSelectElement,
  onRemoveElement,
  onUpdateElement,
  formTitle,
  previewMode,
  draggedType,
  isDragging = false,
  onMoveElement,
  showMoveIndicators = false,
  moveDirection = null,
  moveFromIndex = -1,
}: DroppableCanvasProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: 'form-canvas',
  });
  const { t } = useTranslation();
  const isMobile = window.innerWidth < 1024; // lg breakpoint

  if (previewMode) {
    return (
      <div className="fw-quick-preview">
        <h3>{formTitle}</h3>
        <div className="space-y-6">
          {elements.map((element) => (
            <FormElementRenderer
              key={element.id}
              element={element}
              isSelected={false}
              onSelect={() => {}}
              onRemove={() => {}}
              previewMode={true}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div ref={setNodeRef} className="fw-drop" data-dragging={isDragging} data-over={isOver}>
      {elements.length === 0 ? (
        <div className="fw-empty">
          <h3>{t('formBuilder.canvas.heroTitle')}</h3>
          <p className="hidden lg:block">{t('formBuilder.canvas.heroSubtitleDesktop')}</p>
          <p className="lg:hidden">{t('formBuilder.canvas.heroSubtitleMobile')}</p>
        </div>
      ) : (
        <SortableContext items={elements.map((el) => el.id)} strategy={verticalListSortingStrategy}>
          <div className={onRemoveElement ? 'pl-8' : undefined}>
            {/* First element drop zone */}
            {isDragging && elements.length > 0 && (
              <DropInsertionIndicator
                id="insert-first"
                position="top"
                elementId={elements[0].id}
                isVisible={true}
              />
            )}

            {elements.map((element, index) => {
              const isMovingElement = showMoveIndicators && moveFromIndex === index;
              const showMoveIndicatorAbove =
                showMoveIndicators && moveDirection === 'up' && moveFromIndex === index + 1;
              const showMoveIndicatorBelow =
                showMoveIndicators && moveDirection === 'down' && moveFromIndex === index - 1;

              return (
                <div key={element.id} className="relative group">
                  {/* Move indicator above */}
                  {showMoveIndicatorAbove && (
                    <div className="h-6 flex items-center justify-center mb-2">
                      <div className="w-full h-1 bg-gradient-to-r from-violet-500 via-purple-500 to-pink-500 rounded-full shadow-lg shadow-purple-500/30 animate-pulse" />
                    </div>
                  )}

                  <div
                    className={`animate-slide-up relative ${isMovingElement ? 'opacity-50' : ''}`}
                    style={{
                      animationDelay: `${index * 50}ms`,
                      zIndex: selectedElementId === element.id ? 200 : 10,
                    }}
                  >
                    <SortableFormElement
                      element={element}
                      isSelected={selectedElementId === element.id}
                      onSelect={onSelectElement}
                      onRemove={onRemoveElement}
                      onUpdate={onUpdateElement}
                      isGlobalDragging={isDragging}
                      showDropIndicators={!isMobile && isDragging}
                      elementIndex={index}
                    />
                  </div>

                  {/* Move indicator below */}
                  {showMoveIndicatorBelow && (
                    <div className="h-6 flex items-center justify-center mt-2">
                      <div className="w-full h-1 bg-gradient-to-r from-violet-500 via-purple-500 to-pink-500 rounded-full shadow-lg shadow-purple-500/30 animate-pulse" />
                    </div>
                  )}
                </div>
              );
            })}

            {/* End of list drop zone - always visible when dragging */}
            {isDragging && elements.length > 0 && <EndDropZone elementCount={elements.length} />}
          </div>
        </SortableContext>
      )}
    </div>
  );
}
