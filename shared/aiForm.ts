import { nanoid } from 'nanoid';
import { z } from 'zod';
import { formLayouts, rowLayouts } from './formLayout';

export const formPromptLimit = 3000;

const text = (limit: number) => z.string().trim().max(limit).regex(/^[^<>\x00-\x1f]*$/);

const field = z.object({
  type: z.enum([
    'text-input', 'full-name', 'email-input', 'textarea', 'number-input',
    'select', 'radio', 'checkbox', 'boolean-switch', 'datetime-picker', 'rate-scale', 'label',
  ]),
  label: text(200).min(1),
  required: z.boolean(),
  rowLayout: z.enum(rowLayouts).optional(),
  joinPrevious: z.boolean().optional(),
  placeholder: text(160).optional(),
  helpText: text(300).optional(),
  options: z.array(text(120).min(1)).max(30).optional(),
  numberVariant: z.enum(['number', 'phone', 'country-phone', 'currency']).optional(),
  dateTimeVariant: z.enum(['date-only', 'time-only', 'datetime']).optional(),
  rateVariant: z.enum(['numbers', 'stars', 'faces']).optional(),
  ratingMax: z.number().int().min(2).max(10).optional(),
  labelSize: z.enum(['h1', 'h2', 'h3', 'h4', 'body', 'small']).optional(),
}).superRefine(({ type, options }, ctx) => {
  if (type === 'select' || type === 'radio' || type === 'checkbox') {
    const count = new Set(options).size;
    if (count < (type === 'checkbox' ? 1 : 2) || count !== options?.length) {
      ctx.addIssue({ code: 'custom', message: 'Provide unique choices for each selection field.' });
    }
  }
});

// Only editable form content crosses the model boundary. The wizard owns
// field identifiers, styles, shop, category and follow-up actions.
export const formDraftSchema = z.object({
  title: text(120).min(1),
  description: text(600),
  compactMode: z.boolean(),
  showProgressBar: z.boolean(),
  // Some models put a heading size in the visible text instead of labelSize.
  // Only drop bare markers on display labels, never a question or its answers.
  fields: z.array(field).min(1).max(40)
    .transform(fields => fields.filter(item => item.type !== 'label' || !/^h[1-6]$/i.test(item.label)))
    .refine(fields => fields.length > 0, 'Provide at least one field with meaningful text.'),
});

export const formGenerationSchema = z.object({
  prompt: z.string().trim().min(1).max(formPromptLimit),
  category: z.enum(['intake', 'survey', 'email-signup']),
  layout: z.enum(formLayouts).optional(),
  current: formDraftSchema.optional(),
});

export type FormDraft = z.infer<typeof formDraftSchema>;
export type FormGeneration = z.infer<typeof formGenerationSchema>;

export function formElements(draft: FormDraft) {
  return draft.fields.map(({ ratingMax, ...field }, index) => ({
    ...field,
    id: nanoid(),
    name: `${field.type}-${index + 1}`,
    required: field.type !== 'label' && field.required,
    validation: field.type === 'rate-scale'
      ? { min: 1, max: ratingMax ?? (field.rateVariant === 'stars' ? 5 : 10) }
      : {},
    styling: { width: 'full', size: 'medium' } as const,
  }));
}
