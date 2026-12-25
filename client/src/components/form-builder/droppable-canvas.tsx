import { Fragment } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { formRows, formSteps, isSplitRow } from '@shared/formLayout';
import { SortableContext, rectSortingStrategy, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { FormElement, FormElementType } from '@/types/form-builder';
import { SortableFormElement } from './sortable-form-element';
import { DropInsertionIndicator } from './drop-insertion-indicator';
import { useTranslation } from 'react-i18next';

function StepDivider({ elementId, label }: { elementId: string; label: string }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `step-start-${elementId}`,
    data: { elementId, position: 'top', isInsertionPoint: true },
  });
  return <div ref={setNodeRef} className="fw-step-divider" data-over={isOver}>{label}</div>;
}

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
  wizard?: boolean;
  compactMode?: boolean;
  elements: FormElement[];
  selectedElementId: string | null;
  onSelectElement: (id: string | null) => void;
  onRemoveElement?: (id: string) => void;
  onUpdateElement: (id: string, updates: Partial<FormElement>) => void;
  draggedType: FormElementType | null;
  isDragging?: boolean;
  showMoveIndicators?: boolean;
  moveDirection?: 'up' | 'down' | null;
  moveFromIndex?: number;
}

export function DroppableCanvas({
  wizard,
  compactMode,
  elements,
  selectedElementId,
  onSelectElement,
  onRemoveElement,
  onUpdateElement,
  draggedType,
  isDragging = false,
  showMoveIndicators = false,
  moveDirection = null,
  moveFromIndex = -1,
}: DroppableCanvasProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: 'form-canvas',
  });
  const { t } = useTranslation();
  const steps = wizard ? formSteps(elements) : [elements];
  const starts = new Map(steps.map((step, index) => [step[0], index + 1]));
  const splitRows = steps.flatMap(step => formRows(step, compactMode)).filter(isSplitRow);
  const halves = new Set(splitRows.flat());
  const rowStarts = new Set(splitRows.map(row => row[0]));
  const isMobile = window.innerWidth < 1024; // lg breakpoint

  return (
    <div ref={setNodeRef} className="fw-drop" data-wizard={wizard} data-dragging={isDragging} data-over={isOver}>
      {elements.length === 0 ? (
        <div className="fw-empty">
          <h3>{t('formBuilder.canvas.heroTitle')}</h3>
          <p className="hidden lg:block">{t('formBuilder.canvas.heroSubtitleDesktop')}</p>
          <p className="lg:hidden">{t('formBuilder.canvas.heroSubtitleMobile')}</p>
        </div>
      ) : (
        <SortableContext items={elements.map((el) => el.id)} strategy={halves.size ? rectSortingStrategy : verticalListSortingStrategy}>
          <div className={halves.size ? 'fw-field-grid' : undefined}>
            {/* First element drop zone */}
            {!wizard && isDragging && elements.length > 0 && (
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
                <Fragment key={element.id}>
                  {wizard && starts.has(element) && (
                    <StepDivider
                      elementId={element.id}
                      label={t('formBuilder.wizard.stepOf', { current: starts.get(element), total: steps.length })}
                    />
                  )}
                  <div className="relative group" data-half={halves.has(element)} data-row-start={rowStarts.has(element)}>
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
                        showDropIndicators={wizard || (!isMobile && isDragging)}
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
                </Fragment>
              );
            })}

            {/* Wizard fields already have stationary insertion points at both ends. */}
            {!wizard && isDragging && elements.length > 0 && <EndDropZone elementCount={elements.length} />}
          </div>
        </SortableContext>
      )}
    </div>
  );
}
