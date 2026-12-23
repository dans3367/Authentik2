// node --import tsx --test tests/form-style-categories.test.ts
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { defaultThemes } from '../client/src/hooks/use-form-wizard';
import { defaultPhotoIcon, formStickers, formStyles, parsePhotoIcon, parseSticker, savedFormSticker, photoIcons, photoStyleIds, publicFormTheme, styleCategories } from '../shared/form-themes';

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

test('photo icons have a mask and a translated name, and only override an existing symbol', async () => {
  const css = await readFile('shared/form-themes/photos/icons.css', 'utf8');
  const masks = Array.from(css.matchAll(/\.tf-icon-([\w-]+) \{ --tf-mark: url\(/g), match => match[1]);
  assert.deepEqual(new Set(masks), photoIcons);
  for (const path of ['client/src/locales/en/translation.json', 'client/public/locales/es/translation.json']) {
    const { names } = JSON.parse(await readFile(path, 'utf8')).formBuilder.iconPicker;
    assert.deepEqual(new Set(Object.keys(names)), photoIcons, path);
    assert.ok(Object.values(names).every(Boolean), path);
  }
  for (const id of photoStyleIds) {
    const original = defaultPhotoIcon(id);
    assert.ok(original, id);
    const other = original === 'key' ? 'star' : 'key';
    assert.equal(parsePhotoIcon(id, original), undefined);
    assert.equal(parsePhotoIcon(id, other), other);
    assert.ok(publicFormTheme(id, other).card.includes('tf-icon-' + other));
    for (const invalid of [null, ['key'], 'unknown', 'key tf-dark', '__proto__']) {
      assert.deepEqual(publicFormTheme(id, invalid), publicFormTheme(id));
    }
  }
  assert.equal(parsePhotoIcon('modern', 'key'), undefined);
  assert.equal(parsePhotoIcon('toString', 'star'), undefined);
  assert.deepEqual(publicFormTheme('modern', 'key'), publicFormTheme('modern'));
});

test('stickers are animated, respect reduced motion and have a translated name', async () => {
  const css = await readFile('shared/form-themes/stickers/styles.css', 'utf8');
  const drawn = Array.from(css.matchAll(/\.tf-sticker-([\w-]+) \{ background: url\("\.\/\1\.svg"\)/g), match => match[1]);
  assert.deepEqual(drawn, [...formStickers]);
  for (const id of formStickers) {
    const svg = await readFile(`shared/form-themes/stickers/${id}.svg`, 'utf8');
    assert.match(svg, /@keyframes/, id);
    assert.match(svg, /prefers-reduced-motion: reduce/, id);
  }
  for (const path of ['client/src/locales/en/translation.json', 'client/public/locales/es/translation.json']) {
    const { names } = JSON.parse(await readFile(path, 'utf8')).formBuilder.stickerPicker;
    assert.deepEqual(Object.keys(names), [...formStickers], path);
    assert.ok(Object.values(names).every(Boolean), path);
  }
});

test('only known stickers are read from a saved theme', () => {
  assert.equal(savedFormSticker(JSON.stringify({ id: 'minimal', sticker: 'plane' })), 'plane');
  for (const invalid of [undefined, null, ['plane'], 'unknown', 'plane tf-dark', '__proto__']) {
    assert.equal(parseSticker(invalid), undefined);
    assert.equal(savedFormSticker(JSON.stringify({ id: 'minimal', sticker: invalid })), undefined);
  }
  for (const theme of [undefined, null, '', 'minimal', 'null', '"minimal"']) assert.equal(savedFormSticker(theme), undefined);
});
