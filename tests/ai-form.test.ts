import assert from 'node:assert/strict';
import test from 'node:test';
import { formElements, formDraftSchema, formGenerationSchema, formPromptLimit, type FormDraft } from '../shared/aiForm';
import { formRows, formSteps } from '../shared/formLayout';
import { generateFormDraft, prepareFormDraft } from '../server/utils/aiForm';

const draft: FormDraft = {
  title: 'Workshop',
  description: 'Reserve a seat',
  showProgressBar: true,
  compactMode: true,
  fields: [
    { type: 'full-name', label: 'Name', required: true },
    { type: 'radio', label: 'Session', required: true, options: ['Morning', 'Afternoon'] },
  ],
};

test('generation and revision accept only bounded, editable form content', () => {
  const request = { category: 'intake', prompt: 'Add a phone number', current: draft };
  assert.deepEqual(formGenerationSchema.parse(request), request);
  for (const prompt of ['   ', 'x'.repeat(formPromptLimit + 1)]) {
    assert.equal(formGenerationSchema.safeParse({ ...request, prompt }).success, false);
  }
  for (const fields of [[], Array(41).fill(draft.fields[0]),
    [{ type: 'image', label: 'Remote', required: false }],
    [{ ...draft.fields[1], options: ['Same', 'Same'] }],
    [{ ...draft.fields[1], options: [] }],
    [{ ...draft.fields[0], label: '<script>' }],
  ]) {
    assert.equal(formGenerationSchema.safeParse({ ...request, current: { ...draft, fields } }).success, false);
  }
  assert.deepEqual(formDraftSchema.parse({
    ...draft, theme: 'other', promotionEnabled: true, fields: draft.fields.map(f => ({ ...f, name: 'submit', id: 'a' })),
  }), draft);
});

test('AI drafts discard standalone heading markers without changing questions or real headings', () => {
  const heading = { type: 'label', label: 'Contact details', labelSize: 'h2', required: false } as const;
  const name = { type: 'full-name', label: 'Full Name', required: true } as const;
  const question = { type: 'text-input', label: 'H2', required: false } as const;
  const input = { ...draft, fields: [
    { ...heading, label: 'h2' }, name, { ...heading, label: ' H2 ' }, heading, question,
  ] };
  const clean = formDraftSchema.parse(input);
  assert.deepEqual(clean.fields, [name, heading, question]);
  assert.deepEqual(formGenerationSchema.parse({ prompt: 'Add a field', category: 'intake', current: input }).current, clean);
  assert.equal(formDraftSchema.safeParse({ ...draft, fields: [{ ...heading, label: 'h2' }] }).success, false);
});

test('intake and survey drafts preserve ordered fields and always include email', () => {
  const intake = prepareFormDraft(draft, 'intake', 'es');
  assert.deepEqual(intake.fields, [...draft.fields, { type: 'email-input', label: 'Correo electrónico', required: false }]);
  assert.deepEqual(prepareFormDraft(intake, 'survey', 'es'), intake);
});

test('email signup keeps only a required email and disables unsupported layout settings', () => {
  const email = { type: 'email-input', label: 'Work email', required: false } as const;
  const result = prepareFormDraft({ ...draft, fields: [...draft.fields, email] }, 'email-signup', 'en');
  assert.deepEqual(result, { ...draft, fields: [{ ...email, required: true }], showProgressBar: false, compactMode: false });
});

test('an explicit row can interrupt compact mode, and pairs work without compact mode', () => {
  const field = { type: 'text-input', label: 'Field', required: false } as const;
  const fields = [
    field, field,
    { ...field, rowLayout: 'full' as const },
    { ...field, rowLayout: 'left' as const },
    { ...field, rowLayout: 'right' as const },
    field,
  ];
  assert.deepEqual(formRows(fields, true).map(row => row.length), [2, 1, 2, 1]);
  assert.deepEqual(formRows(fields).map(row => row.length), [1, 1, 1, 2, 1]);
  assert.deepEqual(formRows(fields).flat(), fields);
  const parsed = formDraftSchema.parse({ ...draft, fields });
  assert.deepEqual(parsed.fields, fields);
  assert.throws(() => formDraftSchema.parse({ ...draft, fields: [{ ...field, rowLayout: 'third' }] }));
});

test('splitting a row leaves its old partner full width without shifting subsequent pairs', () => {
  const field = { type: 'text-input', label: 'City', required: true } as const;
  const result = prepareFormDraft({ ...draft, fields: [
    { ...field, rowLayout: 'left' },
    { ...field, rowLayout: 'full', label: 'Street' },
    { ...field, rowLayout: 'left', label: 'State' },
    { ...field, rowLayout: 'right', label: 'Zip' },
  ] }, 'intake', 'en');
  assert.equal(result.fields[0].rowLayout, 'full');
  assert.deepEqual(formRows(result.fields, true).map(row => row.map(f => f.label)),
    [['City'], ['Street'], ['State', 'Zip'], ['Email']]);
});

test('the editor controls the layout and the model supplies typed step groups', () => {
  const input = { prompt: 'Keep name and session together', category: 'survey', layout: 'wizard' };
  const grouped = { ...draft, fields: draft.fields.map(f => ({ ...f, joinPrevious: true })) };
  assert.deepEqual(formGenerationSchema.parse({ ...input, current: grouped }), { ...input, current: grouped });
  assert.throws(() => formGenerationSchema.parse({ ...input, layout: 'unknown' }));
  assert.throws(() => formDraftSchema.parse({ ...draft, fields: [{ ...draft.fields[0], joinPrevious: 'yes' }] }));
  assert.deepEqual(formDraftSchema.parse({ ...draft, layout: 'wizard' }), draft);
  const wizard = prepareFormDraft(grouped, 'survey', 'en', 'wizard');
  assert.equal(wizard.fields[0].joinPrevious, undefined);
  assert.deepEqual(formSteps(formElements(wizard)).map(step => step.map(f => f.label)), [['Name', 'Session'], ['Email']]);
  assert.deepEqual(prepareFormDraft(grouped, 'survey', 'en', 'traditional'), prepareFormDraft(draft, 'survey', 'en'));
  const signup = prepareFormDraft(wizard, 'email-signup', 'en', 'wizard');
  assert.deepEqual(signup.fields, [{ type: 'email-input', label: 'Email', required: true }]);
  assert.equal(signup.showProgressBar, false);
});

test('wizard generation and revisions preserve headings and complete two-column rows', async t => {
  const key = process.env.VITE_AI_GATEWAY_API_KEY;
  process.env.VITE_AI_GATEWAY_API_KEY = 'test';
  t.after(() => {
    if (key === undefined) delete process.env.VITE_AI_GATEWAY_API_KEY;
    else process.env.VITE_AI_GATEWAY_API_KEY = key;
  });
  const modelDraft = {
    ...draft,
    fields: [
      { type: 'label', label: 'h2', required: false },
      { type: 'email-input', label: 'Email', required: true },
      { type: 'label', label: 'Address', labelSize: 'h2', required: false, joinPrevious: true },
      { type: 'text-input', label: 'City', required: true, rowLayout: 'left' },
      { type: 'text-input', label: 'Zip', required: true, rowLayout: 'right' },
      { type: 'text-input', label: 'State', required: true, joinPrevious: true },
    ],
  };
  const calls: any[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    return Response.json({
      content: [{ type: 'text', text: JSON.stringify(modelDraft) }],
      usage: { inputTokens: 50, outputTokens: 120, totalTokens: 170 }, finishReason: 'stop',
    });
  });
  const request = { prompt: 'Collect contact details', category: 'intake', layout: 'wizard' } as const;
  const result = await generateFormDraft(request, 'en');
  assert.match(calls[0].prompt[0].content, /step-by-step wizard/);
  assert.match(calls[0].prompt[0].content, /"labelSize":\s*"h2"/);
  assert.match(JSON.stringify(calls[0].responseFormat.schema), /joinPrevious/);
  assert.equal(result.fields[1].joinPrevious, undefined);
  assert.equal(result.fields[1].labelSize, 'h2');
  const steps = formSteps(formElements(result));
  assert.deepEqual(steps.map(step => formRows(step).map(row => row.map(f => f.label))),
    [[['Email']], [['Address'], ['City', 'Zip'], ['State']]]);
  const revision = await generateFormDraft({ ...request, current: result, prompt: 'Keep these steps' }, 'en');
  assert.deepEqual(JSON.parse(calls[1].prompt[1].content[0].text).current, result);
  assert.deepEqual(revision, result);
  await generateFormDraft({ ...request, layout: 'traditional' }, 'en');
  assert.match(calls[2].prompt[0].content, /single page/);
});
