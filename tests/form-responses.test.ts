import assert from 'node:assert/strict';
import test from 'node:test';
import { readAnswers, respondent, summarizeAnswers } from '../shared/formResponses';

const fields = [
  { id: 'intro', type: 'label', label: 'Welcome' },
  { id: 'who', type: 'full-name', label: 'Your name' },
  { id: 'mail', type: 'email-input', label: 'Email' },
  { id: 'likes', type: 'checkbox', label: 'Likes', options: ['Tea ', 'Coffee'] },
  { id: 'agree', type: 'checkbox', label: 'Agree' },
  { id: 'stars', type: 'rate-scale', label: 'Rating', validation: { min: 1, max: 5 } },
  { id: 'age', type: 'number-input', label: 'Age' },
  { id: 'phone', type: 'number-input', label: 'Phone', numberVariant: 'phone' },
];
const ana = JSON.stringify({
  who: '', mail: 'ana@example.com', who_first: 'Ana', who_last: 'Ruiz', likes: ['Tea ', 'Other'],
  agree: false, stars: 5, age: '30', phone: '555', old: 'kept', blank: '',
});

test('answers follow the form, join names and keep removed questions', () => {
  const answers = readAnswers(fields, ana);
  assert.deepEqual(answers.map(({ id }) => id), ['who', 'mail', 'likes', 'agree', 'stars', 'age', 'phone', 'old']);
  assert.equal(answers[0].value, 'Ana Ruiz');
  assert.equal(answers[3].value, false);
  assert.equal(answers.at(-1)?.extra, true);
  assert.deepEqual(respondent(answers), { name: 'Ana Ruiz', email: 'ana@example.com' });
});

test('Google sign-ups fill in the form questions', () => {
  const google = JSON.stringify({ email: 'g@example.com', firstName: 'Gia', lastName: 'Li', source: 'google_signin' });
  const answers = readAnswers(fields, google);
  assert.equal(answers[0].value, 'Gia Li');
  assert.equal(answers[1].value, 'g@example.com');
  assert.deepEqual(respondent(readAnswers([], google)), { name: 'Gia Li', email: 'g@example.com' });
});

test('unreadable submissions stay visible', () => {
  assert.equal(readAnswers([], 'broken')[0].value, 'broken');
  assert.deepEqual(respondent(readAnswers([], '{}')), { name: undefined, email: undefined });
});

test('the summary counts choices, ratings and numbers, and skips blanks', () => {
  const summary = summarizeAnswers(fields);
  summary.add(ana);
  summary.add(JSON.stringify({ likes: ['Tea'], agree: true, stars: 2, age: '50' }));
  summary.add(JSON.stringify({ likes: [], agree: '', stars: '', age: '' }));
  const { analyzed, questions } = summary.result();
  const find = (id: string) => questions.find(question => question.id === id)!;
  assert.equal(analyzed, 3);
  assert.deepEqual(find('likes').counts, [
    { value: 'Tea', count: 2 }, { value: 'Coffee', count: 0 }, { value: 'Other', count: 1 },
  ]);
  assert.deepEqual(find('agree').counts, [{ value: 'true', count: 1 }, { value: 'false', count: 1 }]);
  assert.equal(find('stars').average, 3.5);
  assert.equal(find('stars').counts?.length, 5);
  assert.deepEqual([find('age').average, find('age').min, find('age').max], [40, 30, 50]);
  assert.equal(find('phone').kind, 'text');
  assert.equal(find('mail').answered, 1);
});
