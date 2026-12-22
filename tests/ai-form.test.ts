import assert from 'node:assert/strict';
import test from 'node:test';
import { formDraftSchema, formGenerationSchema, formPromptLimit, type FormDraft } from '../shared/aiForm';
import { formRows } from '../shared/formLayout';
import { prepareFormDraft } from '../server/utils/aiForm';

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
