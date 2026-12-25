import assert from 'node:assert/strict';
import test from 'node:test';
import { formRows, formSteps, isSplitRow } from '../shared/formLayout';

test('wizard steps keep display content and questions in author order', () => {
  const title = { type: 'label' };
  const email = { type: 'email-input', joinPrevious: true };
  const image = { type: 'image' };
  const rating = { type: 'rate-scale' };
  const comment = { type: 'textarea', joinPrevious: true };
  const footer = { type: 'label' };
  const fields = [title, email, image, rating, comment, footer];
  assert.deepEqual(formSteps(fields), [[title, email], [image, rating, comment, footer]]);
  assert.deepEqual(formSteps([title, image, footer]), [[title, image, footer]]);
  assert.deepEqual(formSteps([]), [[]]);
  assert.deepEqual(formSteps([comment, email, rating]), [[comment, email], [rating]]);
});

test('placed headings and images can end a step or start the next one', () => {
  const name = { type: 'text-input', joinPrevious: false };
  const image = { type: 'image', joinPrevious: true };
  const title = { type: 'label', joinPrevious: false };
  const email = { type: 'email-input', joinPrevious: true };
  assert.deepEqual(formSteps([name, image, title]), [[name, image], [title]]);
  assert.deepEqual(formSteps([name, image, title, email]), [[name, image], [title, email]]);
});

test('paired and compact rows cannot span a wizard step boundary', () => {
  const pair = [{ type: 'text-input', rowLayout: 'left' }, { type: 'email-input', rowLayout: 'right' }] as const;
  assert.deepEqual(formSteps([...pair]).flatMap(step => formRows(step, true)), [[pair[0]], [pair[1]]]);
  const joined = [pair[0], { ...pair[1], joinPrevious: true }];
  assert.deepEqual(formSteps(joined).flatMap(step => formRows(step)), [joined]);
});

test('half-width fields pair with a neighbor and keep their width alone', () => {
  const half = (type = 'text-input') => ({ type, rowLayout: 'half' as const });
  const full = { type: 'text-input' };
  const shape = (fields: Parameters<typeof formRows>[0], compact = false) =>
    formRows(fields, compact).map(row => [row.length, isSplitRow(row)]);

  assert.deepEqual(shape([half(), half(), half(), full]), [[2, true], [1, true], [1, false]]);
  assert.deepEqual(shape([half(), full, half()]), [[1, true], [1, false], [1, true]]);
  // Wide fields only share a row when the author asks for it.
  assert.deepEqual(shape([half('full-name'), half('rate-scale')]), [[2, true]]);
  assert.deepEqual(shape([half(), { type: 'label' }, half()]), [[1, true], [1, false], [1, true]]);
  // A half never takes a field out of an explicit pair.
  const pair = [{ type: 'text-input', rowLayout: 'left' as const }, { type: 'text-input', rowLayout: 'right' as const }];
  assert.deepEqual(shape([half(), ...pair]), [[1, true], [2, true]]);
});

test('compact mode pairs every field except those set to a full row', () => {
  const field = { type: 'text-input' };
  const half = { ...field, rowLayout: 'half' as const };
  const full = { ...field, rowLayout: 'full' as const };
  assert.deepEqual(formRows([field, half, half, field, full, field], true).map(row => row.length), [2, 2, 1, 1]);
  assert.equal(isSplitRow([field]), false);
});
