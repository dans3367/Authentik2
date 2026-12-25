/** Generated drafts always describe complete pairs. */
export const rowLayouts = ['full', 'left', 'right'] as const;
/** Authors set one field at a time, so "half" doesn't depend on a partner. */
export type RowLayout = typeof rowLayouts[number] | 'half';

interface LayoutField {
  type: string;
  rowLayout?: RowLayout;
}

const standalone = new Set(['submit-button', 'reset-button', 'label', 'spacer', 'image']);
const wide = new Set(['full-name', 'rate-scale']);

// Explicit pairs take priority over compact mode. Never let a missing partner
// shift the next pair or move a field past another one. Compact mode treats
// every field without its own setting as a half, except the wide ones.
export function formRows<T extends LayoutField>(fields: T[], compact = false): T[][] {
  const rows: T[][] = [];
  const half = (field: T) => field.rowLayout === 'half'
    || (compact && !field.rowLayout && !wide.has(field.type));
  for (let i = 0; i < fields.length; i++) {
    const first = fields[i];
    const second = fields[i + 1];
    if (second && !standalone.has(first.type) && !standalone.has(second.type)) {
      const pair = first.rowLayout === 'left' && second.rowLayout === 'right';
      if (pair || (half(first) && half(second))) {
        rows.push([first, second]);
        i++;
        continue;
      }
    }
    rows.push([first]);
  }
  return rows;
}

/** A half-width field keeps its width when it has no neighbor to share the row. */
export function isSplitRow(row: LayoutField[]) {
  return row.length === 2 || row[0].rowLayout === 'half';
}

export const formLayouts = ['traditional', 'wizard'] as const;
export type FormLayout = typeof formLayouts[number];

export const wizardTypes = ['buttons', 'arrows', 'numbers', 'dots'] as const;
export type WizardType = typeof wizardTypes[number];

export const stepTransitions = ['none', 'fade', 'slide-horizontal', 'slide-vertical', 'zoom'] as const;
export type StepTransition = typeof stepTransitions[number];

export interface LayoutSettings {
  layout?: FormLayout;
  wizardType?: WizardType;
  stepTransition?: StepTransition;
}

export interface StepField {
  type: string;
  joinPrevious?: boolean;
}

export function isQuestion(field: StepField) {
  return !standalone.has(field.type);
}

/** Explicit placement applies to every field, including headings and images.
 * In older forms and generated drafts, unmarked display content introduces
 * the next question or stays on the last step if there is no next question. */
export function formSteps<T extends StepField>(fields: T[]): T[][] {
  const steps: T[][] = [];
  let start = 0;
  for (const [index, field] of fields.entries()) {
    if (!isQuestion(field) && field.joinPrevious === undefined) continue;
    if (!steps.length || !field.joinPrevious) steps.push([]);
    steps[steps.length - 1].push(...fields.slice(start, index + 1));
    start = index + 1;
  }
  if (!steps.length) return [fields];
  steps[steps.length - 1].push(...fields.slice(start));
  return steps;
}

export function formProgress(fields: (StepField & { id: string })[], values: Record<string, unknown>) {
  const inputs = fields.flatMap(field => {
    if (!isQuestion(field)) return [];
    if (field.type === 'full-name') return [values[`${field.id}_first`], values[`${field.id}_last`]];
    return [values[field.id]];
  });
  const filled = inputs.filter(value => Array.isArray(value) ? value.length : value !== '' && value != null).length;
  return inputs.length ? Math.round(100 * filled / inputs.length) : 0;
}
