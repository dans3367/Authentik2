import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { r2Client, R2_CONFIG } from '../server/config/r2';
import { imageStorage, ImageQuotaError } from '../server/services/imageStorage';
import { searchStockPhotos, selectNewsletterPhoto } from '../server/services/imageProviders/photoSearch';
import { prepareStockImages, StockImageError } from '../server/utils/newsletterImageRehost';
import { restoreStockPhotos } from '../client/src/components/newsletter/restoreStockPhotos';
import { configurePhotos, pexelsPhoto } from './stockFixtures';

function pixabayPhoto(id: number) {
  return { id, user: 'Artist', user_id: 7, largeImageURL: `https://pixabay.com/get/${id}.jpg`, tags: 'tea' };
}

test('combined search ranks both providers, scopes identical IDs, paginates and tolerates either outage', async t => {
  configurePhotos(t, 'combined-key', true);
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    const url = new URL(input);
    const primary = url.hostname === 'api.pexels.com';
    const query = url.searchParams.get(primary ? 'query' : 'q');
    requests.push(url.hostname);
    assert.equal(url.searchParams.get('per_page'), '9');
    if (query === 'no primary' && primary) return new Response('', { status: 429 });
    if (query === 'no secondary' && !primary) throw new Error('offline');
    const id = Number(url.searchParams.get('page'));
    return primary
      ? Response.json({ photos: [pexelsPhoto(id), pexelsPhoto(3)], total_results: 10 })
      : Response.json({ hits: [pixabayPhoto(id), pixabayPhoto(4)], totalHits: 25 });
  });
  const first = await searchStockPhotos('Tea leaves');
  assert.deepEqual(first.results.map(p => p.id), ['pexels:1', 'pixabay:1', 'pexels:3', 'pixabay:4']);
  assert.equal(first.totalPages, 3);
  assert.doesNotMatch(JSON.stringify(first), /combined-key|api\.pexels/);
  assert.deepEqual(await searchStockPhotos(' tea   leaves '), first);
  assert.equal(requests.length, 2);
  assert.equal((await searchStockPhotos('Tea leaves', 2)).results[1].id, 'pixabay:2');
  assert.deepEqual((await searchStockPhotos('no secondary')).results.map(p => p.id), ['pexels:1', 'pexels:3']);
  assert.deepEqual((await searchStockPhotos('no primary')).results.map(p => p.id), ['pixabay:1', 'pixabay:4']);
  assert.deepEqual(await searchStockPhotos('Tea leaves'), first);
  // A cached result remains selectable during the cooldown without another API call.
  t.mock.method(r2Client, 'send', async () => ({}));
  assert.equal((await selectNewsletterPhoto(first.results[0].id, 'team')).url,
    'https://stock.example.org/newsletter-stock/team/pexels/1.jpg');
  assert.equal(requests.length, 8);
});

test('only selected photos are downloaded, optimized and charged once per tenant, even during concurrent picks', async t => {
  configurePhotos(t, 'choose-key', true);
  const original = await sharp({ create: { width: 1800, height: 900, channels: 3, background: 'orange' } })
    .withMetadata().png().toBuffer();
  let downloads = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(init.redirect, 'error');
    if (url.startsWith('https://api.pexels.com/')) return Response.json({ photos: [pexelsPhoto(9)], total_results: 1 });
    if (url.startsWith('https://pixabay.com/api/')) return Response.json({ hits: [pixabayPhoto(9)] });
    assert.equal(url, pixabayPhoto(9).largeImageURL);
    downloads++;
    return new Response(original, { headers: { 'content-type': 'image/png' } });
  });
  const objects = new Map<string, Buffer>();
  const charged: number[] = [];
  t.mock.method(imageStorage, 'mutate', async (tenant: string, key: string, size: number, _: unknown, save: () => Promise<void>) => {
    assert.equal(key, `newsletter-stock/${tenant}/pixabay/9.jpg`);
    if (tenant === 'full') throw new ImageQuotaError(5e9, 5e9, size);
    charged.push(size);
    return save();
  });
  t.mock.method(r2Client, 'send', async ({ constructor, input }: any) => {
    if (constructor.name === 'HeadObjectCommand') {
      if (!objects.has(input.Key)) throw { $metadata: { httpStatusCode: 404 } };
    } else {
      assert.equal(input.ContentType, 'image/jpeg');
      objects.set(input.Key, input.Body);
    }
    return {};
  });
  const { results } = await searchStockPhotos('tea');
  assert.equal(downloads, 0);
  const pick = (tenant: string) => selectNewsletterPhoto(results[1].id, tenant);
  const [a, b] = await Promise.all([pick('one'), pick('one')]);
  assert.deepEqual(a, b);
  assert.deepEqual(await pick('one'), a);
  assert.notEqual((await pick('two')).url, a.url);
  assert.equal(downloads, 2);
  assert.equal(a.url, 'https://stock.example.org/newsletter-stock/one/pixabay/9.jpg');
  assert.equal(a.attribution.profileUrl, 'https://pixabay.com/users/Artist-7/');
  const jpeg = objects.get('newsletter-stock/one/pixabay/9.jpg')!;
  const meta = await sharp(jpeg).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height, meta.exif], ['jpeg', 1200, 600, undefined]);
  assert.ok(jpeg.length <= 300_000);
  assert.deepEqual(charged, [jpeg.length, jpeg.length]);
  await assert.rejects(pick('full'), ImageQuotaError);
  assert.equal(objects.size, 2);
});

test('delivery blocks stock hotlinks and cross-tenant copies, and publishes bundled photos before sending', async t => {
  configurePhotos(t, 'delivery');
  const owned = R2_CONFIG.publicUrl + '/newsletter-stock/one/pexels/7.jpg';
  for (const html of ['<img src=https://images.pexels.com/photos/test.jpg>',
    '<img srcset="https://cdn.pixabay.com/photo/a.jpg 2x">',
    '<img src="https://images&#46;pexels.com/photos/test.jpg">',
    '<table background="//pixabay.com/get/a.jpg"></table>',
    '<div style="background-image:url(https://images.unsplash.com/old)"></div>',
    `<img src="${owned}">`]) {
    await assert.rejects(prepareStockImages(html, 'two'), StockImageError);
  }
  const html = `<a href="https://www.pexels.com/@studio"><img src="${owned}"></a>`;
  assert.equal(await prepareStockImages(html, 'one'), html);
  const template = '<img src="https://app.example.org/images/newsletter-themes/basic.webp">';
  t.mock.method(r2Client, 'send', async ({ constructor }: any) => {
    if (constructor.name === 'HeadObjectCommand') throw { $metadata: { httpStatusCode: 404 } };
    throw new Error('R2 unavailable');
  });
  t.mock.method(imageStorage, 'mutate', async (...args: Parameters<typeof imageStorage.mutate>) => args[4]());
  await assert.rejects(prepareStockImages(template, 'one'), StockImageError);
  t.mock.method(r2Client, 'send', async () => ({}));
  assert.equal(await prepareStockImages(template, 'one'),
    '<img src="https://stock.example.org/newsletter-stock/one/templates/newsletter-basic.jpg">');
});

test('retired photos remain replaceable in old drafts without allowing placeholder delivery', async () => {
  const url = 'https://images.unsplash.com/photo-old';
  const credit = { name: 'Studio', profileUrl: 'https://unsplash.com/@studio' };
  const html = `<p>Keep me</p><img alt="My original" src="${url}">`;
  const restored = restoreStockPhotos(JSON.stringify({ editor: 'v3', html }), '');
  assert.ok(restored.needsPhotos);
  assert.match(restored.parsed.html, /Keep me.*My original.*replace-stock-photo\.svg/);
  await assert.rejects(prepareStockImages(restored.parsed.html, 'one'), StockImageError);
  const manual = restoreStockPhotos(JSON.stringify({ editor: 'v1',
    elements: { image: { props: { src: url, photoCredit: credit } } } }), '');
  assert.ok(manual.needsPhotos);
  assert.equal(manual.parsed.elements.image.props.photoCredit, undefined);
  const structured = restoreStockPhotos(JSON.stringify({ editor: 'v2', photos: [{ src: url, credit }] }), '');
  assert.deepEqual(structured.parsed.photos, []);
});
