import { useState, useCallback } from 'react';
import { FormElement, FormElementType, FormBuilderState, WizardState, FormSettings } from '@/types/form-builder';
import { nanoid } from 'nanoid';
import { formSteps } from '@shared/formLayout';

export type FieldTarget = 'end' | 'new-step' | { elementId: string; position: 'top' | 'bottom' };

// Anchor the drop to a field, not a flat index. The bottom of one step and
// the top of the next have the same index but belong to different steps.
function placeField(fields: FormElement[], field: FormElement, target: FieldTarget | 'remove', wizard: boolean) {
  if (typeof target === 'object' && target.elementId === field.id) return fields;

  const steps = (wizard ? formSteps(fields) : [fields])
    .map(step => step.filter(item => item.id !== field.id));
  if (target === 'new-step') {
    steps.push([field]);
  } else if (target === 'end') {
    steps[steps.length - 1].push(field);
  } else if (target !== 'remove') {
    const step = steps.find(group => group.some(item => item.id === target.elementId));
    if (!step) return fields;
    const index = step.findIndex(item => item.id === target.elementId);
    step.splice(index + (target.position === 'bottom' ? 1 : 0), 0, field);
  }

  // Empty steps disappear and a new first field inherits the step boundary.
  if (!wizard) return steps.flat();
  return steps.flatMap(step => step.map((item, index) => (
    item.joinPrevious === (index > 0) ? item : { ...item, joinPrevious: index > 0 }
  )));
}

const defaultSettings: FormSettings = {
  actionUrl: '/api/submit-form',
  method: 'POST',
};

export function useFormBuilder(
  initialTitle?: string,
  initialElements: FormElement[] = [],
  initialSettings?: WizardState['formData']['settings'],
  initialTags: string[] = [],
) {
  const [state, setState] = useState<FormBuilderState>(() => ({
    formTitle: initialTitle || 'Untitled Form',
    elements: ensureUniqueFieldNames(initialElements),
    selectedElementId: null,
    settings: defaultSettings,
    previewMode: false,
  }));

  const [formSettings, setFormSettings] = useState<NonNullable<WizardState['formData']['settings']>>({
    description: '',
    showProgressBar: false,
    allowSaveProgress: false,
    showFormTitle: true,
    ...initialSettings,
  });

  const [formTags, setFormTags] = useState<string[]>(initialTags);

  const wizard = formSettings.layout === 'wizard';
  const addElement = useCallback((type: FormElementType, target?: FieldTarget) => {
    const newElement: FormElement = {
      id: nanoid(),
      type,
      label: getDefaultLabel(type),
      labelTranslations: {},
      placeholder: getDefaultPlaceholder(type),
      helpText: '',
      name: generateFieldName(type),
      required: false,
      validation: {},
      styling: {
        width: 'full',
        size: 'medium',
      },
      options: type === 'select' || type === 'radio' || type === 'checkbox' ? ['Option 1', 'Option 2'] : undefined,
      rateVariant: type === 'rate-scale' ? 'numbers' : undefined,
      booleanVariant: type === 'boolean-switch' ? 'yes-no' : undefined,
      dateTimeVariant: type === 'datetime-picker' ? 'date-only' : undefined,
      numberVariant: type === 'number-input' ? 'number' : undefined,
      labelSize: type === 'label' ? 'body' : undefined,
      labelSubtext: type === 'label' ? '' : undefined,
    };

    setState(prev => {
      const destination = target ?? (prev.selectedElementId
        ? { elementId: prev.selectedElementId, position: 'bottom' } as const
        : 'end');
      return {
        ...prev,
        elements: placeField(prev.elements, newElement, destination, wizard),
        selectedElementId: newElement.id,
      };
    });
  }, [wizard]);

  const updateElement = useCallback((id: string, updates: Partial<FormElement>) => {
    // For field names, don't normalize during typing - let users type freely
    setState(prev => ({
      ...prev,
      elements: prev.elements.map(el => 
        el.id === id ? { ...el, ...updates } : el
      ),
    }));
  }, []);

  const removeElement = useCallback((id: string) => {
    setState(prev => {
      const field = prev.elements.find(el => el.id === id);
      if (!field) return prev;
      return {
        ...prev,
        elements: placeField(prev.elements, field, 'remove', wizard),
        selectedElementId: prev.selectedElementId === id ? null : prev.selectedElementId,
      };
    });
  }, [wizard]);

  const moveElement = useCallback((id: string, target: FieldTarget) => {
    setState(prev => {
      const field = prev.elements.find(el => el.id === id);
      if (!field) return prev;
      return { ...prev, elements: placeField(prev.elements, field, target, wizard), selectedElementId: id };
    });
  }, [wizard]);

  const selectElement = useCallback((id: string | null) => {
    setState(prev => ({ ...prev, selectedElementId: id }));
  }, []);

  const updateFormTitle = useCallback((title: string) => {
    setState(prev => ({ ...prev, formTitle: title }));
  }, []);

  const updateSettings = useCallback((settings: Partial<FormSettings>) => {
    setState(prev => ({ 
      ...prev, 
      settings: { ...prev.settings, ...settings }
    }));
  }, []);

  const togglePreview = useCallback(() => {
    setState(prev => ({ ...prev, previewMode: !prev.previewMode }));
  }, []);

  const resetFormData = useCallback((title: string, elements: FormElement[]) => {
    // Ensure all field names follow the formatting rules
    const normalizedElements = ensureUniqueFieldNames(elements);
    
    setState(prev => ({
      ...prev,
      formTitle: title,
      elements: normalizedElements,
      selectedElementId: null
    }));
  }, []);

  const exportForm = useCallback(() => {
    // Ensure all field names are properly formatted before export
    const normalizedElements = ensureUniqueFieldNames(state.elements);
    
    const formConfig = {
      title: state.formTitle,
      elements: normalizedElements,
      settings: state.settings,
    };
    
    const dataStr = JSON.stringify(formConfig, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `${state.formTitle.toLowerCase().replace(/\s+/g, '-')}-form.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  }, [state]);

  const updateFormTags = useCallback((tags: string[]) => {
    setFormTags(tags);
  }, []);

  return {
    ...state,
    formSettings,
    formTags,
    addElement,
    updateElement,
    removeElement,
    moveElement,
    selectElement,
    updateFormTitle,
    updateSettings,
    updateFormSettings: setFormSettings,
    updateFormTags,
    togglePreview,
    resetFormData,
    exportForm,
  };
}

function getDefaultLabel(type: FormElementType): string {
  const labels: Record<FormElementType, string> = {
    'text-input': 'Text Field',
    'email-input': 'Email Address',
    'number-input': 'Number',
    'textarea': 'Text Area',
    'select': 'Select Option',
    'checkbox': 'Checkbox',
    'radio': 'Radio Button',
    'image': 'Image',
    'rate-scale': 'How did we do?',
    'boolean-switch': 'Yes or No?',
    'datetime-picker': 'Select Date',
    'full-name': 'Full Name',
    'label': 'Section Title',
    'spacer': 'Spacer',
  };
  return labels[type];
}

function getDefaultPlaceholder(type: FormElementType): string {
  const placeholders: Record<FormElementType, string> = {
    'text-input': 'Enter text...',
    'email-input': 'you@example.com',
    'number-input': 'Enter number...',
    'textarea': 'Enter description...',
    'select': 'Choose an option',
    'checkbox': '',
    'radio': '',
    'image': '',
    'rate-scale': '',
    'boolean-switch': '',
    'datetime-picker': 'Select date...',
    'full-name': 'Enter your full name',
    'label': '',
    'spacer': '',
  };
  return placeholders[type];
}

function generateFieldName(type: FormElementType): string {
  const timestamp = Date.now().toString(36);
  // Convert type to valid field name format (a-z, 0-9, and hyphens only)
  const normalizedType = type.replace(/[^a-z0-9-]/g, '');
  return `${normalizedType}-${timestamp}`;
}

function validateFieldName(name: string): boolean {
  // Must start with a letter, then allow letters, numbers, and hyphens
  const validPattern = /^[a-z][a-z0-9-]*$/;
  return validPattern.test(name) && name.length > 0;
}

function normalizeFieldName(input: string): string {
  if (!input || input.trim() === '') return 'field-name';
  
  // Since we're already filtering at input level, just ensure proper format
  let normalized = input
    .replace(/[^a-z0-9-]/g, '') // Only allow lowercase letters, numbers, and hyphens
    .replace(/--+/g, '-') // Replace multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
  
  // Ensure it starts with a letter
  if (normalized && /^[^a-z]/.test(normalized)) {
    normalized = 'field-' + normalized;
  }
  
  // Return normalized result or fallback
  return normalized || 'field-name';
}

function ensureUniqueFieldNames(elements: FormElement[]): FormElement[] {
  const usedNames = new Set<string>();
  
  return elements.map((element) => {
    let normalizedName = normalizeFieldName(element.name);
    
    // Ensure uniqueness by adding suffix if needed
    let counter = 1;
    let finalName = normalizedName;
    while (usedNames.has(finalName)) {
      finalName = `${normalizedName}-${counter}`;
      counter++;
    }
    
    usedNames.add(finalName);
    return { ...element, name: finalName };
  });
}

// Export utility functions for field name validation
export { validateFieldName, normalizeFieldName, ensureUniqueFieldNames };
