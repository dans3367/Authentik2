import { mockImageAccounting } from "./mockImageAccounting";
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { R2_CONFIG, r2Client } from '../server/config/r2';
import { FormHeaderError, planFormHeader, prepareFormHeader, prepareFormImage } from '../server/lib/formHeader';
import { defaultHeaderFrame, parseHeaderFrame, photoStyleIds, savedFormBackground, savedFormHeader } from '../shared/form-themes';

const modern = JSON.stringify({ id: 'modern', name: 'Modern' });
const key = 'form-headers/tenant/form.webp';

function mockStorage(t: test.TestContext) {
  mockImageAccounting(t);
  const original = { ...R2_CONFIG };
  t.after(() => { Object.assign(R2_CONFIG, original); });
  Object.assign(R2_CONFIG, { publicUrl: 'https://images.example.org', isConfigured: true });
  const objects = new Map<string, Buffer>();
  const calls: string[] = [];
  t.mock.method(r2Client, 'send', async ({ constructor, input }: any) => {
    calls.push(constructor.name);
    if (constructor.name === 'PutObjectCommand') {
      assert.equal(input.ContentType, 'image/webp');
      assert.equal(input.CacheControl, 'public, no-cache');
      objects.set(input.Key, input.Body);
    } else if (constructor.name === 'DeleteObjectCommand') {
      objects.delete(input.Key);
    } else {
      assert.fail(constructor.name);
    }
  });
  return { objects, calls };
}

test('a gallery photo and an Unsplash replacement share one key and have fresh preview URLs', async t => {
  const { objects, calls } = mockStorage(t);
  const png = await sharp({ create: { width: 3000, height: 900, channels: 3, background: 'navy' } }).png().toBuffer();
  const first = await prepareFormHeader({ dataUrl: 'data:image/png;base64,' + png.toString('base64') }, modern);
  const created = planFormHeader('tenant', 'form', null, modern, first);
  assert.equal(calls.length, 0);
  await created.apply();
  const metadata = await sharp(objects.get(key)).metadata();
  assert.equal(metadata.format, 'webp');
  assert.equal(metadata.width, 1600);
  const originalUrl = savedFormHeader(created.theme)?.url;
  assert.ok(originalUrl?.startsWith('https://images.example.org/' + key + '?v='));

  const oldKey = process.env.UNSPLASH_ACCESS_KEY;
  process.env.UNSPLASH_ACCESS_KEY = 'mock';
  t.after(() => {
    if (oldKey === undefined) delete process.env.UNSPLASH_ACCESS_KEY;
    else process.env.UNSPLASH_ACCESS_KEY = oldKey;
  });
  const urls: string[] = [];
  const jpeg = await sharp(png).negate().jpeg().toBuffer();
  t.mock.method(globalThis, 'fetch', async (url: string | URL) => {
    urls.push(String(url));
    if (String(url).startsWith('https://images.unsplash.com/')) {
      return new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg' } });
    }
    return Response.json({
      id: 'photo-id', urls: { raw: 'https://images.unsplash.com/test' },
      links: { download_location: 'https://api.unsplash.com/photos/photo-id/download' },
      user: { name: 'Test', links: { html: 'https://unsplash.com/@test' } },
    });
  });
  const second = await prepareFormHeader({ photoId: 'photo-id' }, modern);
  assert.equal(urls[0], 'https://api.unsplash.com/photos/photo-id');
  assert.equal(urls[2], 'https://api.unsplash.com/photos/photo-id/download');
  const background = await prepareFormImage({ backgroundImage: { photoId: 'photo-id' } }, '{"id":"sea-glass"}');
  assert.equal((await sharp(background!).metadata()).height, 480);
  const replaced = planFormHeader('tenant', 'form', created.theme, modern, second);
  await replaced.apply();
  assert.deepEqual(calls, ['PutObjectCommand', 'PutObjectCommand']);
  assert.deepEqual([...objects.keys()], [key]);
  assert.notDeepEqual(objects.get(key), first);
  assert.deepEqual(objects.get(key), second);
  assert.notEqual(savedFormHeader(replaced.theme)?.url, originalUrl);

  const edited = planFormHeader('tenant', 'form', replaced.theme, modern, undefined);
  await edited.apply();
  assert.equal(edited.theme, replaced.theme);
  assert.equal(calls.length, 2);
  const reset = planFormHeader('tenant', 'form', edited.theme, modern, null);
  await reset.apply();
  assert.equal(savedFormHeader(reset.theme), undefined);
  assert.equal(objects.size, 0);
});

test('changing style and deleting a form clean up only its own key', async t => {
  const { objects, calls } = mockStorage(t);
  const previous = JSON.stringify({ id: 'modern', headerImageUrl: 'https://images.example.org/form-headers/other/form.webp' });
  objects.set('form-headers/other/form.webp', Buffer.from('unrelated'));
  for (const theme of [JSON.stringify({ id: 'professional' }), null]) {
    objects.set(key, Buffer.from('header'));
    const change = planFormHeader('tenant', 'form', previous, theme, undefined);
    await change.apply();
    assert.equal(change.theme, theme);
    assert.deepEqual([...objects.keys()], ['form-headers/other/form.webp']);
  }
  await planFormHeader('tenant', 'form', 'modern', null, null).apply();
  assert.deepEqual(calls, ['DeleteObjectCommand', 'DeleteObjectCommand']);
});

test('rejects malformed images, arbitrary URLs, oversized uploads and unsupported themes before R2', async t => {
  const { calls } = mockStorage(t);
  for (const source of [
    { photoId: 'https://example.com' }, { url: 'https://example.com' },
    { photoId: 'a', dataUrl: 'b' }, { dataUrl: 'data:image/png;base64,bm90YW5pbWFnZQ==' },
    { dataUrl: 'data:image/jpeg;base64,' + Buffer.alloc(R2_CONFIG.maxFileSize + 1).toString('base64') },
  ]) {
    await assert.rejects(prepareFormHeader(source, modern), FormHeaderError);
  }
  await assert.rejects(prepareFormHeader({ photoId: 'id' }, '{"id":"playful"}'), FormHeaderError);
  assert.deepEqual(calls, []);
});

test('storage failures propagate so the form transaction can roll back', async t => {
  mockStorage(t);
  const previous = JSON.stringify({ id: 'modern', headerImageUrl: 'https://images.example.org/' + key });
  t.mock.method(r2Client, 'send', async () => { throw new Error('unavailable'); });
  for (const change of [Buffer.from('new'), null]) {
    await assert.rejects(planFormHeader('tenant', 'form', previous, modern, change).apply(), /unavailable/);
  }
});

test('framing changes survive ordinary edits without uploading again', async t => {
  const { calls } = mockStorage(t);
  const headerFrame = { x: 12, y: 81.5, zoom: 175, height: 130 };
  const theme = JSON.stringify({ id: 'modern', headerFrame });
  const created = planFormHeader('tenant', 'form', null, theme, Buffer.from('photo'));
  await created.apply();
  const url = savedFormHeader(created.theme)?.url;
  assert.deepEqual(savedFormHeader(created.theme), { url, frame: headerFrame });

  const newFrame = { ...headerFrame, x: 100, height: 75 };
  const adjusted = planFormHeader('tenant', 'form', created.theme, JSON.stringify({ id: 'modern', headerFrame: newFrame }), undefined);
  await adjusted.apply();
  const edited = planFormHeader('tenant', 'form', adjusted.theme, modern, undefined);
  await edited.apply();
  assert.deepEqual(savedFormHeader(edited.theme), { url, frame: newFrame });
  assert.deepEqual(calls, ['PutObjectCommand']);

  const replaced = planFormHeader('tenant', 'form', edited.theme, modern, Buffer.from('replacement'));
  assert.deepEqual(savedFormHeader(replaced.theme)?.frame, defaultHeaderFrame);
  const restored = planFormHeader('tenant', 'form', edited.theme, theme, null);
  assert.equal(JSON.parse(restored.theme!).headerFrame, undefined);
});

test('header framing ignores unsafe or out-of-range values and defaults legacy photos to center', () => {
  const valid = { x: 0, y: 100, zoom: 300, height: 200 };
  assert.deepEqual(parseHeaderFrame({ ...valid, other: 'ignored' }), valid);
  for (const invalid of [{ x: -1 }, { y: 101 }, { zoom: 99 }, { zoom: '120' }, { height: 201 }, { x: NaN }]) {
    assert.equal(parseHeaderFrame({ ...valid, ...invalid }), undefined);
  }
  const legacy = JSON.stringify({ id: 'modern', headerImageUrl: 'https://example.org/photo.webp' });
  assert.deepEqual(savedFormHeader(legacy)?.frame, defaultHeaderFrame);
});

test('photo backgrounds are stored per form and never inherited by a different theme', async t => {
  const { calls, objects } = mockStorage(t);
  const png = await sharp({ create: { width: 1800, height: 1350, channels: 3, background: 'green' } }).png().toBuffer();
  const source = { dataUrl: 'data:image/png;base64,' + png.toString('base64') };
  const frame = { ...defaultHeaderFrame, zoom: 145, x: 24 };
  for (const id of photoStyleIds) {
    const theme = JSON.stringify({ id, backgroundFrame: frame });
    const image = await prepareFormImage({ backgroundImage: source }, theme);
    const created = planFormHeader('tenant', 'form', null, theme, image);
    await created.apply();
    const metadata = await sharp(objects.get(key)).metadata();
    assert.equal(metadata.height, 1200);
    assert.equal(metadata.format, 'webp');
    const saved = savedFormBackground(created.theme)!;
    assert.ok(saved.url.startsWith('https://images.example.org/' + key + '?v='));
    assert.equal(saved.themeId, id);
    assert.deepEqual(saved.frame, frame);
    assert.equal(savedFormHeader(created.theme), undefined);
    const keep = planFormHeader('tenant', 'form', created.theme, JSON.stringify({ id }), undefined);
    await keep.apply();
    assert.deepEqual(savedFormBackground(keep.theme), saved);
    const edited = planFormHeader('tenant', 'form', keep.theme, JSON.stringify({ id, backgroundFrame: defaultHeaderFrame }), undefined);
    await edited.apply();
    assert.deepEqual(savedFormBackground(edited.theme), { ...saved, frame: defaultHeaderFrame });
    const reset = planFormHeader('tenant', 'form', edited.theme, theme, null);
    await reset.apply();
    assert.equal(savedFormBackground(reset.theme), undefined);
    assert.equal(JSON.parse(reset.theme!).backgroundFrame, undefined);
    assert.equal(objects.size, 0);
  }
  assert.equal(calls.length, photoStyleIds.length * 2);
  for (const next of [modern, '{"id":"blue-hour"}', null]) {
    const previous = planFormHeader('tenant', 'form', null, '{"id":"sea-glass"}', png);
    await previous.apply();
    const change = planFormHeader('tenant', 'form', previous.theme, next, undefined);
    await change.apply();
    assert.equal(objects.size, 0);
    assert.equal(change.theme, next);
  }
  await assert.rejects(prepareFormImage({ backgroundImage: source }, modern), FormHeaderError);
  await assert.rejects(prepareFormImage({ headerImage: source, backgroundImage: source }, '{"id":"blue-hour"}'), FormHeaderError);
  await assert.rejects(prepareFormImage({ backgroundImage: { url: 'https://example.org' } }, '{"id":"blue-hour"}'), FormHeaderError);
});
