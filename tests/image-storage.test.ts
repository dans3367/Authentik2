import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { deleteFromR2, extractR2KeyFromUrl, purgeTenantImages, R2_CONFIG, r2Client, tenantImageUsage, uploadToR2 } from '../server/config/r2';
import { generateNewsletterImages } from '../server/utils/newsletterImages';
import { rehostNewsletterImages } from '../server/utils/newsletterImageRehost';
import { ImageQuotaError, legacyAvatarOwner } from '../server/services/imageStorage';

function configure(t: test.TestContext) {
  const previous = { ...R2_CONFIG };
  Object.assign(R2_CONFIG, { isConfigured: true, publicUrl: 'https://images.example.org' });
  t.after(() => { Object.assign(R2_CONFIG, previous); });
}

test('legacy avatars retain their exact user owner across original and optimized formats', () => {
  for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
    assert.equal(legacyAvatarOwner('avatars/user-two-0123456789abcdef.' + ext), 'user-two');
  }
  assert.equal(legacyAvatarOwner('avatars/user/other-0123456789abcdef.jpg'), undefined);
  assert.equal(legacyAvatarOwner('avatars/user-0123456789abcdef.jpg.bak'), undefined);
  assert.equal(legacyAvatarOwner('avatars/user-logo.png'), undefined);
});

test('an upload or delete cannot address a sibling tenant or escape its prefix', async t => {
  configure(t);
  for (const key of ['card-images/acme2/a.jpg', 'card-images/acme/../other/a.jpg',
    'card-images/acme/%2e%2e/a.jpg', 'newsletter-stock/pixabay/1.jpg', 'avatars/user.webp']) {
    await assert.rejects(uploadToR2('acme', key, Buffer.from('x'), 'image/jpeg'), /Invalid tenant/);
    await assert.rejects(deleteFromR2('acme', key), /Invalid tenant/);
  }
  assert.equal(extractR2KeyFromUrl('https://images.example.org.evil.com/card-images/acme/a.jpg'), null);
  assert.equal(extractR2KeyFromUrl('https://images.example.org/card-images/acme/a.jpg?v=1'), 'card-images/acme/a.jpg');
});

test('old bucket URLs in newsletter content move to the configured domain without a second upload', async t => {
  configure(t);
  R2_CONFIG.legacyPublicUrl = 'https://old.r2.dev';
  const src = 'https://old.r2.dev/newsletter-images/one/image.jpg';
  assert.equal(extractR2KeyFromUrl(src), 'newsletter-images/one/image.jpg');
  const result = await rehostNewsletterImages(`<img src="${src}">`, 'one', 'news');
  assert.equal(result.html, '<img src="https://images.example.org/newsletter-images/one/image.jpg">');
  assert.equal(result.skipped, 1);
});

test('purge only deletes the tenant prefixes and exact legacy avatar owners', async t => {
  configure(t);
  const objects = ['avatars/user-0123456789abcdef.webp', 'avatars/user-two-0123456789abcdef.webp',
    'avatars/acme/new.webp', 'newsletter-stock/acme/unsplash/one.jpg', 'newsletter-stock/pixabay/2.jpg',
    'newsletter-images/acme2/logo.png', 'newsletter-assets/acme/id/copy.jpg'];
  const deleted: string[] = [];
  t.mock.method(r2Client, 'send', async ({ constructor, input }: any) => {
    if (constructor.name === 'ListObjectsV2Command') {
      return { Contents: objects.filter(key => key.startsWith(input.Prefix)).map(Key => ({ Key })) };
    }
    assert.equal(constructor.name, 'DeleteObjectsCommand');
    for (const { Key } of input.Delete.Objects) deleted.push(Key);
    return {};
  });
  assert.deepEqual(await purgeTenantImages('acme', ['user']), { deleted: 4, errors: 0 });
  assert.deepEqual(deleted.sort(), [objects[0], objects[2], objects[3], objects[6]].sort());
});

// Use an isolated schema on a disposable Postgres instance. No R2 credentials required.
test('R2 inventory, plan changes, atomic reservations, replacements, retries and recovery',
  { skip: !process.env.IMAGE_STORAGE_TEST_DATABASE_URL }, async t => {
  configure(t);
  const schema = 'test_images_' + randomUUID().replaceAll('-', '');
  const url = new URL(process.env.IMAGE_STORAGE_TEST_DATABASE_URL!);
  url.searchParams.set('search_path', schema);
  process.env.DATABASE_URL = url.href;
  const { imagePool: sql, pool } = await import('../server/db');
  await sql`CREATE SCHEMA ${sql(schema)}`;
  t.after(async () => {
    await sql`DROP SCHEMA ${sql(schema)} CASCADE`;
    await Promise.all([sql.end(), pool.end()]);
  });
  await sql.unsafe(`
    CREATE TABLE tenants (id varchar PRIMARY KEY);
    CREATE TABLE better_auth_user (id text, tenant_id varchar);
    CREATE TABLE tenant_limits (tenant_id varchar, max_storage_gb int, is_active boolean, expires_at timestamp);
    CREATE TABLE subscription_plans (id varchar, name text, storage_limit integer);
    CREATE TABLE subscriptions (tenant_id varchar, plan_id varchar, status text, trial_end timestamp, created_at timestamp);
    INSERT INTO tenants VALUES ('one'), ('two');
    INSERT INTO better_auth_user VALUES ('user','one');
    INSERT INTO subscription_plans VALUES ('l','Light',NULL), ('b','Basic',0), ('plus','Plus',0), ('pro','Pro',0);
    INSERT INTO subscriptions VALUES ('one','l','active',NULL,now()), ('two','pro','trialing',now()+interval '1 day',now());
  `);
  await sql.unsafe(await readFile('migrations/063_tenant_image_storage.sql', 'utf8'));
  const gb = 1_000_000_000;
  const objects = new Map<string, number>([
    ['newsletter-images/one/generated/owner/image.jpg', 5 * gb - 20],
    ['newsletter-images/one/existing.png', 3],
    ['avatars/user-0123456789abcdef.webp', 4],
    ['avatars/user-other-0123456789abcdef.webp', 123],
    ['card-images/one/email-v1/cover.jpg', 3],
    ['newsletter-stock/pixabay/1.jpg', 123],
    ['newsletter-stock/two/unsplash/abc.jpg', 99],
  ]);
  let puts = 0;
  let fail = false;
  let release!: () => void;
  let started!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  const writing = new Promise<void>(resolve => { started = resolve; });
  t.mock.method(r2Client, 'send', async ({ constructor, input }: any) => {
    switch (constructor.name) {
      case 'ListObjectsV2Command': {
        const found = [...objects].filter(([key]) => key.startsWith(input.Prefix));
        const start = Number(input.ContinuationToken ?? 0);
        const more = start + 1 < found.length;
        return { Contents: found.slice(start, start + 1).map(([Key, Size]) => ({ Key, Size })),
          IsTruncated: more, NextContinuationToken: more ? String(start + 1) : undefined };
      }
      case 'PutObjectCommand':
        puts++;
        if (puts === 1) { started(); await blocked; }
        if (fail) throw new Error('write failed');
        objects.set(input.Key, input.Body.length);
        return {};
      case 'DeleteObjectCommand':
        if (fail) throw new Error('delete failed');
        objects.delete(input.Key);
        return {};
      default: assert.fail(constructor.name);
    }
  });
  const usage = () => tenantImageUsage('one');
  const key = 'form-headers/one/form.webp';
  const put = (size: number, path = key) => uploadToR2('one', path, Buffer.alloc(size), 'image/webp');
  assert.deepEqual(await usage(), { usedBytes: 5 * gb - 10, objectCount: 4, remainingBytes: 10, limitBytes: 5 * gb });
  assert.equal((await tenantImageUsage('two')).limitBytes, 100 * gb);
  assert.equal((await tenantImageUsage('two')).usedBytes, 99);
  const first = put(10);
  await Promise.race([first, writing]);
  await assert.rejects(put(1, 'newsletter-logos/one/logo.png'), ImageQuotaError);
  await assert.rejects(put(1), /already in progress/);
  release();
  assert.equal(await first, R2_CONFIG.publicUrl + '/' + key);
  assert.equal(puts, 1);
  const previousUrl = process.env.R2_PUBLIC_URL;
  process.env.R2_PUBLIC_URL = R2_CONFIG.publicUrl;
  t.after(() => {
    if (previousUrl) process.env.R2_PUBLIC_URL = previousUrl;
    else delete process.env.R2_PUBLIC_URL;
  });
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('image', { headers: { 'content-type': 'image/jpeg' } }));
  await assert.rejects(generateNewsletterImages([{ slot: 0, query: 'books' }],
    { tenantId: 'one', userId: 'user', shopId: null }, 'test', {}), ImageQuotaError);
  assert.equal(fetch.mock.callCount(), 0);
  await assert.rejects(rehostNewsletterImages('<img src="https://images.unsplash.com/old">', 'one', 'news'), ImageQuotaError);
  assert.equal(puts, 1);
  await put(10);
  await put(6);
  assert.equal((await usage()).remainingBytes, 4);
  await assert.rejects(put(11), ImageQuotaError);
  await sql`UPDATE subscriptions SET plan_id = 'plus' WHERE tenant_id = 'one'`;
  assert.equal((await usage()).limitBytes, 25 * gb);
  await put(12);
  await sql`UPDATE subscriptions SET plan_id = 'b' WHERE tenant_id = 'one'`;
  await assert.rejects(put(13), ImageQuotaError);
  await put(11);
  assert.equal((await usage()).remainingBytes, 0);
  await sql`INSERT INTO tenant_limits VALUES ('one', 7, true, NULL)`;
  assert.equal((await usage()).limitBytes, 7 * gb);
  await sql`UPDATE tenant_limits SET expires_at = now() - interval '1 day'`;
  assert.equal((await usage()).limitBytes, 5 * gb);
  fail = true;
  await assert.rejects(deleteFromR2('one', key), /delete failed/);
  assert.equal((await usage()).usedBytes, 5 * gb + 1);
  fail = false;
  await deleteFromR2('one', key);
  await deleteFromR2('one', key);
  fail = true;
  await assert.rejects(put(8), /write failed/);
  assert.equal((await usage()).remainingBytes, 10);
  objects.delete('newsletter-images/one/existing.png');
  await sql`UPDATE tenant_image_inventory SET scanned_at = now() - interval '2 days'`;
  assert.equal((await usage()).remainingBytes, 13);
  await sql`INSERT INTO tenant_image_objects VALUES ('one', 'orphan', 9, 'abandoned', now() - interval '10 minutes')`;
  assert.equal((await usage()).remainingBytes, 13);
  await sql`DELETE FROM tenants WHERE id = 'one'`;
  assert.equal((await sql`SELECT FROM tenant_image_objects WHERE tenant_id = 'one'`).length, 0);
});
