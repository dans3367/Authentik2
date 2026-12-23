// node --import tsx --test tests/form-style-categories.test.ts
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { defaultThemes } from '../client/src/hooks/use-form-wizard';
import { defaultPhotoIcon, formStickers, travelStickers, formStyles, maxStickers, parsePhotoIcon, parseStickers, placeSticker, savedFormStickers, type PlacedSticker, photoIconGroups, photoIcons, photoStyleIds, publicFormTheme, styleCategories } from '../shared/form-themes';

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
  const grouped = Object.values(photoIconGroups).flat();
  assert.equal(grouped.length, photoIcons.size, 'each icon belongs to one group');
  assert.equal(masks.length, photoIcons.size);
  assert.deepEqual(new Set(masks), photoIcons);
  for (const [, path] of css.matchAll(/--tf-mark: url\("(.+?\.svg)"\)/g)) {
    assert.match(await readFile(`shared/form-themes/photos/${path}`, 'utf8'), /<svg .*viewBox=/, path);
  }
  for (const path of ['client/src/locales/en/translation.json', 'client/public/locales/es/translation.json']) {
    const { names, categories } = JSON.parse(await readFile(path, 'utf8')).formBuilder.iconPicker;
    assert.deepEqual(new Set(Object.keys(categories)), new Set(Object.keys(photoIconGroups)), path);
    assert.ok(Object.values(categories).every(Boolean), path);
    assert.deepEqual(new Set(Object.keys(names)), photoIcons, path);
    assert.ok(Object.values(names).every(Boolean), path);
  }
  for (const id of photoStyleIds) {
    const original = defaultPhotoIcon(id);
    assert.ok(original, id);
    const other = original === 'key' ? 'star' : 'key';
    assert.equal(parsePhotoIcon(id, original), undefined);
    assert.equal(parsePhotoIcon(id, 'none'), 'none');
    assert.ok(publicFormTheme(id, 'none').card.includes('tf-icon-none'));
    assert.equal(parsePhotoIcon(id, other), other);
    assert.equal(parsePhotoIcon(id, 'calendar-clock'), 'calendar-clock');
    assert.ok(publicFormTheme(id, other).card.includes('tf-icon-' + other));
    for (const invalid of [null, ['key'], 'unknown', 'key tf-dark', '__proto__']) {
      assert.deepEqual(publicFormTheme(id, invalid), publicFormTheme(id));
    }
  }
  assert.equal(parsePhotoIcon('modern', 'key'), undefined);
  assert.equal(parsePhotoIcon('modern', 'none'), undefined);
  assert.equal(parsePhotoIcon('toString', 'star'), undefined);
  assert.deepEqual(publicFormTheme('modern', 'key'), publicFormTheme('modern'));
});

test('stickers are animated, respect reduced motion and have a translated name', async () => {
  const css = await readFile('shared/form-themes/stickers/styles.css', 'utf8');
  const drawn = Array.from(css.matchAll(/\.tf-sticker-([\w-]+) \{ background: url\("\.\/\1\.svg"\)/g), match => match[1]);
  assert.deepEqual(drawn, [...travelStickers]);
  for (const id of travelStickers) {
    const svg = await readFile(`shared/form-themes/stickers/${id}.svg`, 'utf8');
    assert.match(svg, /@keyframes/, id);
    assert.match(svg, /prefers-reduced-motion: reduce/, id);
  }
  const directory = 'shared/form-themes/stickers/animations';
  const imported = formStickers.slice(travelStickers.length);
  assert.ok(imported.length >= 645);
  assert.equal(new Set(formStickers).size, formStickers.length);
  assert.deepEqual((await readdir(directory)).filter(file => file.endsWith('.json')).sort(), imported.map(id => `${id}.json`).sort());
  for (const id of imported) {
    const animation = JSON.parse(await readFile(`${directory}/${id}.json`, 'utf8'));
    assert.ok(animation.layers.length && animation.op > animation.ip && animation.fr > 0, id);
    const placed = placeSticker(id, []);
    assert.deepEqual(savedFormStickers(JSON.stringify({ stickers: [placed] })), [placed]);
  }
  for (const path of ['client/src/locales/en/translation.json', 'client/public/locales/es/translation.json']) {
    const { names } = JSON.parse(await readFile(path, 'utf8')).formBuilder.stickerPicker;
    assert.deepEqual(Object.keys(names), [...formStickers], path);
    assert.ok(Object.values(names).every(Boolean), path);
  }
});

test('only valid stickers are read from a saved theme', () => {
  const plane = { id: 'plane', x: -40.5, y: 100, size: 20 };
  const read = (stickers: unknown) => savedFormStickers(JSON.stringify({ id: 'minimal', stickers }));
  assert.deepEqual(read([plane, { ...plane, extra: 'x' }]), [plane, plane]);
  for (const invalid of [
    null, 'plane', [plane], {}, { ...plane, id: 'plane tf-dark' }, { ...plane, id: '__proto__' }, { ...plane, x: '5' },
    { ...plane, x: null }, { ...plane, y: 1e6 }, { ...plane, size: 0 }, { ...plane, size: 500 },
  ]) {
    assert.deepEqual(read([invalid, plane]), [plane]);
  }
  assert.equal(read(Array(50).fill(plane)).length, maxStickers);
  for (const theme of [undefined, null, '', 'minimal', 'null', '"minimal"', '{"id":"minimal"}', '{"stickers":"plane"}']) {
    assert.deepEqual(savedFormStickers(theme), []);
  }
  // A theme from before stickers could be moved.
  assert.deepEqual(savedFormStickers('{"id":"minimal","sticker":"plane"}'), [placeSticker('plane', [])]);
});

test('new stickers start in separate places', () => {
  const placed: PlacedSticker[] = [];
  for (const id of formStickers.slice(0, maxStickers)) placed.push(placeSticker(id, placed));
  assert.equal(new Set(placed.map(({ x, y }) => `${x} ${y}`)).size, maxStickers);
  assert.deepEqual(parseStickers({ stickers: placed }), placed);
});
