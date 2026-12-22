import { useState, useEffect } from 'react';
import {
  DndContext,
  DragEndEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragOverlay,
  DragStartEvent,
  pointerWithin,
  rectIntersection,
  closestCenter,
  CollisionDetection,
} from '@dnd-kit/core';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { MousePointerClick, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFormBuilder } from '@/hooks/use-form-builder';
import { ComponentPalette } from '@/components/form-builder/component-palette';
import { FormCanvas } from '@/components/form-builder/form-canvas';
import { PropertiesPanel } from '@/components/form-builder/properties-panel';
import { FormProperties, FormFollowUp } from '@/components/form-builder/form-properties';

import { FormElementType, FormCategory, WizardState, FormElement } from '@/types/form-builder';

interface BuildStepProps {
  onDataChange: (
    title: string,
    elements: FormElement[],
    settings?: WizardState['formData']['settings'],
    tags?: string[],
    category?: FormCategory,
  ) => void;
  initialTitle?: string;
  initialElements?: FormElement[];
  initialSettings?: WizardState['formData']['settings'];
  initialTags?: string[];
  initialCategory?: FormCategory;
  isEditMode?: boolean;
}

export function BuildStep({
  onDataChange,
  initialTitle,
  initialElements,
  initialSettings,
  initialTags,
  initialCategory = 'intake',
  isEditMode = false,
}: BuildStepProps) {
  const {
    formTitle,
    elements,
    selectedElementId,
    addElement,
    addElementAtIndex,
    updateElement,
    removeElement,
    moveElement,
    selectElement,
    updateFormTitle,
    resetFormData,
    formSettings,
    updateFormSettings,
    formTags,
    updateFormTags,
  } = useFormBuilder(initialTitle, initialElements, initialSettings, initialTags);

  const { t } = useTranslation();
  const [inspectorTab, setInspectorTab] = useState('form');
  const [showMobileAdd, setShowMobileAdd] = useState(false);
  const [showMobileProperties, setShowMobileProperties] = useState(false);
  const [formCategory, setFormCategory] = useState<FormCategory>(initialCategory);
  const isEmailSignup = formCategory === 'email-signup';
  const [draggedType, setDraggedType] = useState<FormElementType | null>(null);
  const [draggedElementId, setDraggedElementId] = useState<string | null>(null);
  const [isDraggingElement, setIsDraggingElement] = useState(false);

  // Configure drag and drop sensors - distance 8 prevents accidental drags on click
  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: { distance: 8 },
  });
  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: { delay: 200, tolerance: 8 },
  });
  const sensors = useSensors(mouseSensor, touchSensor);

  // Custom collision detection: prioritize insertion points near pointer, then canvas
  const customCollisionDetection: CollisionDetection = (args) => {
    const { droppableContainers, pointerCoordinates, active } = args;

    if (!pointerCoordinates) {
      return closestCenter(args);
    }

    const isDraggingExistingElement = !active.data.current?.isNew;

    // Filter to only insertion points
    const insertionPoints = droppableContainers.filter((container) => container.data.current?.isInsertionPoint);

    // Get the form canvas bounds
    const formCanvas = droppableContainers.find((c) => c.id === 'form-canvas');
    const canvasRect = formCanvas?.rect.current;

    if (insertionPoints.length > 0 && canvasRect) {
      // Only activate insertion points when pointer is reasonably near the canvas
      const isNearCanvas =
        pointerCoordinates.x >= canvasRect.left - 150 &&
        pointerCoordinates.x <= canvasRect.right + 150 &&
        pointerCoordinates.y >= canvasRect.top - 50 &&
        pointerCoordinates.y <= canvasRect.bottom + 50;

      if (isNearCanvas) {
        let closestInsertionPoint: (typeof insertionPoints)[0] | null = null;
        let closestDistance = Infinity;

        for (const container of insertionPoints) {
          if (!container.rect.current) continue;

          // Skip insertion points adjacent to the dragged element
          if (isDraggingExistingElement) {
            const insertionElementId = container.data.current?.elementId;
            if (insertionElementId === active.id) continue;
          }

          const rect = container.rect.current;
          // In a paired row both insertion targets share a vertical position.
          if (rect.width < canvasRect.width * 0.75 &&
              (pointerCoordinates.x < rect.left || pointerCoordinates.x > rect.right)) continue;
          const centerY = rect.top + rect.height / 2;
          const distanceY = Math.abs(pointerCoordinates.y - centerY);

          if (distanceY < closestDistance) {
            closestDistance = distanceY;
            closestInsertionPoint = container;
          }
        }

        // Tighter threshold - 120px is enough for comfortable targeting
        if (closestInsertionPoint && closestDistance < 120) {
          return [{ id: closestInsertionPoint.id, data: { droppableContainer: closestInsertionPoint } }];
        }
      }
    }

    // Fall back to pointer-within for the canvas itself
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) {
      return pointerCollisions;
    }

    // Fall back to rect intersection
    const rectCollisions = rectIntersection(args);
    if (rectCollisions.length > 0) {
      return rectCollisions;
    }

    return closestCenter(args);
  };

  const selectedElement = elements.find((el) => el.id === selectedElementId) || null;

  useEffect(() => {
    onDataChange(formTitle, elements, formSettings, formTags, formCategory);
  }, [formTitle, elements, formSettings, formTags, formCategory, onDataChange]);

  // The inspector follows the selection. Below the lg breakpoint fields open in a dialog instead.
  useEffect(() => {
    if (!selectedElementId) setInspectorTab((tab) => (tab === 'field' ? 'form' : tab));
    else if (window.innerWidth >= 1024) setInspectorTab('field');
  }, [selectedElementId]);

  const handleEditHeading = () => {
    selectElement(null);
    setInspectorTab('form');
    requestAnimationFrame(() => document.getElementById('form-title')?.focus());
  };

  // Drag handlers
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    setIsDraggingElement(true);
    if (active.data.current?.isNew) {
      const type = active.id.toString().replace('palette-', '') as FormElementType;
      setDraggedType(type);
      setDraggedElementId(null);
    } else {
      // Reordering an existing element
      setDraggedType(null);
      setDraggedElementId(active.id.toString());
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setDraggedType(null);
    setDraggedElementId(null);
    setIsDraggingElement(false);

    if (!over) return;

    // Block all drag-and-drop in email-signup mode
    if (isEmailSignup) return;

    // Handle dropping new component from palette
    if (active.data.current?.isNew) {
      const type = active.id.toString().replace('palette-', '') as FormElementType;

      // Check if dropping on an insertion point
      if (over.data.current?.isInsertionPoint) {
        const { elementId, position, insertIndex } = over.data.current;

        // Handle special drop zones (insert-first and insert-end)
        if (over.id === 'insert-first') {
          addElementAtIndex(type, 0);
          return;
        }

        if (over.id === 'insert-end') {
          addElement(type);
          return;
        }

        // Handle insertion between elements
        const targetIndex = elements.findIndex((el) => el.id === elementId);
        if (targetIndex !== -1) {
          const idx = position === 'top' ? targetIndex : targetIndex + 1;
          addElementAtIndex(type, idx);
          return;
        }
      }

      // Default: add to end of form
      if (over.id === 'form-canvas') {
        addElement(type);
      }
    } else {
      // Handle reordering existing elements
      const oldIndex = elements.findIndex((el) => el.id === active.id);
      if (oldIndex === -1) return;

      // Check if dropping on an insertion point
      if (over.data.current?.isInsertionPoint) {
        const { elementId, position } = over.data.current;

        // Handle special drop zones
        if (over.id === 'insert-first') {
          if (oldIndex !== 0) {
            moveElement(oldIndex, 0);
          }
          return;
        }

        if (over.id === 'insert-end') {
          const lastIndex = elements.length - 1;
          if (oldIndex !== lastIndex) {
            moveElement(oldIndex, lastIndex);
          }
          return;
        }

        // Handle insertion between elements
        const targetIndex = elements.findIndex((el) => el.id === elementId);
        if (targetIndex !== -1) {
          let newIndex = position === 'top' ? targetIndex : targetIndex + 1;
          // Adjust for the element being moved
          if (oldIndex < newIndex) {
            newIndex--;
          }
          if (oldIndex !== newIndex) {
            moveElement(oldIndex, newIndex);
          }
        }
        return;
      }

      // Direct drop on another element (fallback)
      if (active.id !== over.id) {
        const newIndex = elements.findIndex((el) => el.id === over.id);
        if (newIndex !== -1) {
          moveElement(oldIndex, newIndex);
        }
      }
    }
  };

  const handleDragCancel = () => {
    setDraggedType(null);
    setDraggedElementId(null);
    setIsDraggingElement(false);
  };

  const handleAddElement = (type: FormElementType) => {
    if (isEmailSignup) return; // Block adding elements in email-signup mode
    addElement(type);
  };

  // Handle category change - auto-populate email field for email-signup
  const handleCategoryChange = (newCategory: FormCategory) => {
    setFormCategory(newCategory);
    if (newCategory === 'email-signup') {
      // Email signup always has one email field.
      resetFormData(formTitle || 'Email Signup', []);
      addElement('email-input');
      selectElement(null);

      // Force disable compactMode and showProgressBar as they are hidden in this mode
      updateFormSettings((prev) => ({ ...prev, compactMode: false, showProgressBar: false }));
    }
  };

  const handleDeselectElement = () => {
    selectElement(null);
    setShowMobileProperties(false);
  };

  const handleSelectElement = (id: string | null) => {
    selectElement(id);
    setShowMobileProperties(!!id && window.innerWidth < 1024);
  };

  const fieldProperties = selectedElement && (
    <PropertiesPanel
      key={selectedElement.id}
      selectedElement={selectedElement}
      onUpdateElement={updateElement}
      onDeselectElement={handleDeselectElement}
    />
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={customCollisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="fw-build" data-signup={isEmailSignup}>
        {!isEmailSignup && !showMobileAdd && (
          <div className="fw-side fw-panel hidden lg:block">
            <ComponentPalette onAddElement={handleAddElement} />
          </div>
        )}
        <FormCanvas
          formTitle={formTitle}
          settings={formSettings}
          elements={elements}
          selectedElementId={selectedElementId}
          draggedType={draggedType}
          onSelectElement={handleSelectElement}
          onRemoveElement={isEmailSignup ? undefined : removeElement}
          onUpdateElement={updateElement}
          onEditHeading={handleEditHeading}
          isDragging={isDraggingElement}
          onMoveElement={moveElement}
        >
          {!isEmailSignup && (
            <button className="fw-add lg:hidden" onClick={() => setShowMobileAdd(true)}>
              <Plus size={18} /> {t('formBuilder.canvas.addField', 'Add a field')}
            </button>
          )}
        </FormCanvas>
        <Tabs.Root className="fw-side fw-panel fw-inspector" value={inspectorTab} onValueChange={setInspectorTab}>
          <Tabs.List className="fw-tabs">
            <Tabs.Trigger value="form">{t('formBuilder.inspector.form', 'Form')}</Tabs.Trigger>
            <Tabs.Trigger value="field" className="hidden lg:block">
              {t('formBuilder.inspector.field', 'Field')}
            </Tabs.Trigger>
            <Tabs.Trigger value="after">{t('formBuilder.inspector.after', 'After submit')}</Tabs.Trigger>
          </Tabs.List>
          {/* Panels stay mounted so switching tabs does not reload tags, templates or promotions. */}
          <Tabs.Content value="form" forceMount>
            <FormProperties
              formTitle={formTitle}
              onUpdateFormTitle={updateFormTitle}
              elements={elements}
              settings={formSettings}
              tags={formTags}
              onUpdateTags={updateFormTags}
              category={formCategory}
              onUpdateCategory={handleCategoryChange}
              onUpdateSettings={updateFormSettings}
              onClearForm={isEditMode ? undefined : () => resetFormData('', [])}
              hideClearButton={isEditMode}
            />
          </Tabs.Content>
          <Tabs.Content value="field">
            {(!showMobileProperties && fieldProperties) || (
              <div className="fw-none">
                <MousePointerClick size={22} />
                {t('formBuilder.inspector.empty', 'Select a field on the form to edit it.')}
              </div>
            )}
          </Tabs.Content>
          <Tabs.Content value="after" forceMount>
            <FormFollowUp category={formCategory} settings={formSettings} onUpdateSettings={updateFormSettings} />
          </Tabs.Content>
        </Tabs.Root>
        <Dialog
          open={showMobileAdd || (showMobileProperties && !!selectedElement)}
          onOpenChange={(open) => {
            if (!open) {
              setShowMobileAdd(false);
              if (showMobileProperties) handleDeselectElement();
            }
          }}
        >
          <DialogContent className="fw-mobile" aria-describedby={undefined}>
            <DialogTitle className="sr-only">{showMobileAdd ? 'Add Component' : 'Edit Component'}</DialogTitle>
            {showMobileAdd ? (
              <ComponentPalette
                onAddElement={(type) => {
                  handleAddElement(type);
                  setShowMobileAdd(false);
                }}
              />
            ) : (
              fieldProperties
            )}
          </DialogContent>
        </Dialog>

        {/* Drag Overlay - shows ghost for both new palette items and reordering */}
        <DragOverlay dropAnimation={{ duration: 200, easing: 'ease' }}>
          {draggedType && (
            <div className="px-4 py-3 bg-white dark:bg-neutral-800 border-2 border-[var(--nl-ink)] rounded-2xl shadow-lg opacity-95 pointer-events-none max-w-xs">
              <div className="flex items-center space-x-2.5">
                <div className="w-7 h-7 bg-[var(--lilac)] rounded-md flex items-center justify-center">
                  <svg className="w-3.5 h-3.5 text-[var(--nl-ink)]" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div className="text-sm font-medium text-stone-700 dark:text-stone-200">
                  {draggedType
                    .split('-')
                    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                    .join(' ')}
                </div>
              </div>
            </div>
          )}
          {draggedElementId &&
            (() => {
              const el = elements.find((e) => e.id === draggedElementId);
              if (!el) return null;
              return (
                <div className="px-4 py-3 bg-white dark:bg-neutral-800 border-2 border-[var(--nl-ink)] rounded-2xl shadow-lg opacity-95 pointer-events-none max-w-md">
                  <div className="text-sm font-medium text-stone-700 dark:text-stone-200 truncate">
                    {el.label ||
                      el.type
                        .split('-')
                        .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
                        .join(' ')}
                  </div>
                </div>
              );
            })()}
        </DragOverlay>
      </div>
    </DndContext>
  );
}
