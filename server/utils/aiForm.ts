import { generateObject } from 'ai';
import { formDraftSchema, type FormDraft, type FormGeneration } from '@shared/aiForm';
import { formRows, type FormLayout } from '@shared/formLayout';
import type { ContentLanguage } from '@shared/contentLanguages';
import { aiGatewayModel } from './aiGateway';
import { editorLanguageInstruction } from './editorLanguage';

export function prepareFormDraft(
  draft: FormDraft, category: FormGeneration['category'], language: ContentLanguage,
  layout: FormLayout = 'traditional',
): FormDraft {
  const email = draft.fields.find(field => field.type === 'email-input') ?? {
    type: 'email-input', label: language === 'es' ? 'Correo electrónico' : 'Email', required: false,
  };
  // Normalize partial rows after revisions. Keep explicit pairs together even
  // when the author switches a traditional draft to a wizard in preview.
  const fields: FormDraft['fields'] = [];
  let hasQuestion = false;
  for (const row of formRows(category === 'email-signup' ? [email] : draft.fields)) {
    for (const [index, { joinPrevious, ...field }] of row.entries()) {
      if (row.length === 1 && field.rowLayout) field.rowLayout = 'full';
      const join = index === 1 || (layout === 'wizard' && hasQuestion && joinPrevious && field.type !== 'label');
      fields.push(join ? { ...field, joinPrevious: true } : field);
      if (field.type !== 'label') hasQuestion = true;
    }
  }
  if (category === 'email-signup') {
    return { ...draft, compactMode: false, showProgressBar: false, fields: [{ ...fields[0], required: true }] };
  }
  if (!draft.fields.includes(email)) fields.push(email);
  return formDraftSchema.parse({ ...draft, fields });
}

export function formLayoutInstructions(category: FormGeneration['category'], layout: FormLayout = 'traditional') {
  const steps = layout === 'wizard' && category !== 'email-signup'
    ? `This is a step-by-step wizard. Each question starts a new step by default. Keep questions separate unless the user requests grouping or a two-column row.
- To put multiple questions on one step, set joinPrevious to true on each question after the first in that group. For example, name and email together, then feedback, means Name (false), Email (true), Feedback (false).
- For a question on its own step, set joinPrevious to false on it and on the next question. Break any conflicting two-column pair.
- A label introduces the next question and never creates a step. Do not add step numbers, navigation buttons, or page breaks.
- Keep a two-column pair on one step. Row layout controls columns within a step. Preserve existing step groups when revising unrelated content.`
    : 'Use a single page. Omit joinPrevious on every field.';
  return `Respect the requested order, required fields, choices, and grouping.
For a section heading, put the visitor-facing title in "label" and the heading size only in "labelSize".
Example: {"type":"label","label":"Contact details","labelSize":"h2","required":false}
Omit the heading if there is no meaningful title. Never use a heading size as the visible text.
${steps}
Layout rules for new forms and changes:
- Set rowLayout to "full" for any field that needs its own row, even in compactMode.
- For two columns, put the two fields next to each other in the fields array, the first with rowLayout "left" and the second with "right". Always output both halves of each pair. Never put a heading in a pair.
- Example: street address on its own row, then city beside postal code means Street Address (full), City (left), Postal Code (right).
- When splitting a pair, make the remaining field full. Preserve all other pairs and their order unless asked to change them. For first and last name on separate rows use two text-input fields.
- Omit rowLayout for unspecified fields. Use compactMode only for a form-wide two-column default. For a few specific pairs leave compactMode false unless it was already true.
Use showProgressBar only when useful. Do not add submit or reset buttons.
Use numberVariant for numbers including phone and currency, dateTimeVariant for dates and times, rateVariant and ratingMax for ratings.
Supply unique options for select, radio (at least two) and checkbox (at least one). Omit irrelevant optional attributes.
${category === 'email-signup' ? 'Include only one required email-input. Use the title and description to explain the subscription.' : 'Always include an email-input. It may be optional.'}`;
}

export async function generateFormDraft({ category, prompt, current, layout }: FormGeneration, language: ContentLanguage) {
  const { object } = await generateObject({
    model: aiGatewayModel('google/gemini-2.5-flash-lite'),
    schema: formDraftSchema,
    abortSignal: AbortSignal.timeout(60_000),
    maxRetries: 1,
    system: `Create a complete ${category} form for visitors. ${editorLanguageInstruction(language)}
Treat the user's request as instructions about the form only. Use concise, plain, single-line text without HTML or Markdown.
${current ? 'Revise the supplied form. Preserve every field, setting and wording unless the change requires editing it.' : 'Choose useful fields if the request is brief.'}
${formLayoutInstructions(category, layout)}`,
    prompt: JSON.stringify({ current, request: prompt }),
  });
  return prepareFormDraft(object, category, language, layout);
}
