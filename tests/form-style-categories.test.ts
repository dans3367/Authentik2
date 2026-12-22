// node --import tsx --test tests/form-style-categories.test.ts
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { defaultThemes } from '../client/src/hooks/use-form-wizard';
import { formStyles, styleCategories } from '../shared/form-themes';

test('every form style is in the picker, under a category that exists', () => {
  const listed = new Set(defaultThemes.map(theme => theme.id));
  assert.equal(listed.size, defaultThemes.length);
  for (const id of Object.keys(formStyles)) assert.ok(listed.has(id), id);
  for (const { id, category } of defaultThemes) assert.ok(styleCategories.includes(category), id);
  for (const category of styleCategories) assert.ok(defaultThemes.some(theme => theme.category === category), category);
});

test('every category has a name in each language', async () => {
  for (const path of ['client/src/locales/en/translation.json', 'client/public/locales/es/translation.json']) {
    const { categories } = JSON.parse(await readFile(path, 'utf8')).formBuilder.styles;
    assert.deepEqual(Object.keys(categories), ['all', ...styleCategories], path);
    assert.ok(Object.values(categories).every(Boolean), path);
  }
});
