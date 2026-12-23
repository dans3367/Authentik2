import assert from 'node:assert/strict';
import test from 'node:test';
import { formRows, formSteps } from '../shared/formLayout';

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

test('paired and compact rows cannot span a wizard step boundary', () => {
  const pair = [{ type: 'text-input', rowLayout: 'left' }, { type: 'email-input', rowLayout: 'right' }] as const;
  assert.deepEqual(formSteps([...pair]).flatMap(step => formRows(step, true)), [[pair[0]], [pair[1]]]);
  const joined = [pair[0], { ...pair[1], joinPrevious: true }];
  assert.deepEqual(formSteps(joined).flatMap(step => formRows(step)), [joined]);
});
