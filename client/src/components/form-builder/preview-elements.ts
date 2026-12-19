import type { FormElement } from '@/types/form-builder';
import { isFormStyle } from '@shared/form-themes';

// Extended type for preview elements that includes buttons and spacer
export type PreviewFormElement = FormElement | {
  id: string;
  type: 'submit-button' | 'reset-button' | 'spacer';
  label: string;
  name: string;
  required: boolean;
  styling?: {
    width: 'full' | 'half' | 'third';
    size: 'small' | 'medium' | 'large';
  };
};

export function previewElements(
  fields: FormElement[],
  themeId: string,
  labels = { submit: 'Submit', reset: 'Reset' },
): PreviewFormElement[] {
  const elements: PreviewFormElement[] = [...fields];
  // The illustrated themes set action spacing on the form itself.
  if (!isFormStyle(themeId)) {
    elements.push({ id: 'auto-spacer', type: 'spacer', label: '', name: 'spacer', required: false });
  }
  elements.push(
    { id: 'auto-submit', type: 'submit-button', label: labels.submit, name: 'submit', required: false },
    { id: 'auto-reset', type: 'reset-button', label: labels.reset, name: 'reset', required: false },
  );
  return elements;
}
