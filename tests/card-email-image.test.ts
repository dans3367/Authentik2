import { configurePhotos, pexelsPhoto } from "./stockFixtures";
import { mockImageAccounting } from "./mockImageAccounting";
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { R2_CONFIG, r2Client, deleteImageFromR2 } from "../server/config/r2";
import { emailCoverUrl, resizeCardCover } from "../server/lib/cardEmailImage";
import { prepareBirthdayTheme, renderBirthdayTemplate } from "../server/utils/birthdayCardEmail";

function mockStorage(t: test.TestContext, send: (command: any) => Promise<unknown>) {
  mockImageAccounting(t);
  const original = { ...R2_CONFIG };
  t.after(() => { Object.assign(R2_CONFIG, original); });
  Object.assign(R2_CONFIG, { publicUrl: "https://images.example.org", isConfigured: true });
  t.mock.method(r2Client, "send", send);
}

test("email copies keep transparency and proportions without enlarging small uploads", async () => {
  for (const [width, height, expected] of [[900, 1800, 360], [100, 200, 100]]) {
    const original = await sharp({
      create: { width, height, channels: 4, background: { r: 10, g: 30, b: 80, alpha: 0.4 } },
    }).png().toBuffer();
    const meta = await sharp(await resizeCardCover(original, true)).metadata();
    assert.equal(meta.format, "png");
    assert.equal(meta.hasAlpha, true);
    assert.equal(meta.width, expected);
    assert.equal(meta.height, expected * 2);
  }
});

test("a saved upload is resized once, reused across sends, and cleaned up with its source", async (t) => {
  const original = await sharp({
    create: { width: 2400, height: 1200, channels: 3, background: "navy" },
  }).jpeg().toBuffer();
  const key = "card-images/acme/cover-123.jpg";
  const copy = "card-images/acme/email-v1/cover-123.jpg";
  const src = "https://images.example.org/" + key;
  const theme = { themes: { default: { title: "Birthday!", imageUrl: src } } };
  const calls: string[] = [];
  let uploaded: Buffer | undefined;
  mockStorage(t, async ({ constructor, input }) => {
    calls.push(constructor.name + " " + (input.Key ?? input.Prefix));
    if (constructor.name === "HeadObjectCommand" && !uploaded) throw { $metadata: { httpStatusCode: 404 } };
    if (constructor.name === "GetObjectCommand") {
      return { Body: { transformToByteArray: async () => original }, ContentLength: original.length };
    }
    if (constructor.name === "PutObjectCommand") uploaded = input.Body;
    return {};
  });

  const prepare = () => prepareBirthdayTheme("acme", "default", JSON.stringify(theme));
  const [first, second] = await Promise.all([prepare(), prepare()]);
  assert.deepEqual(first, second);
  assert.deepEqual(await prepare(), first);
  assert.ok(uploaded && uploaded.length < original.length);
  const meta = await sharp(uploaded).metadata();
  assert.deepEqual([meta.width, meta.height, meta.format], [720, 360, "jpeg"]);
  const html = renderBirthdayTemplate("default", { customThemeData: first });
  const cover = html.match(/<img\b[^>]*>/)?.[0] || "";
  assert.ok(cover.includes('src="https://images.example.org/' + copy + '"'));
  assert.match(cover, /\bwidth="360"/);
  assert.ok(html.includes("Birthday!"));
  assert.equal(theme.themes.default.imageUrl, src);
  await deleteImageFromR2("acme", src);
  assert.deepEqual(calls, [
    "HeadObjectCommand " + copy, "GetObjectCommand " + key, "PutObjectCommand " + copy,
    "HeadObjectCommand " + copy, "DeleteObjectCommand " + key, "DeleteObjectCommand " + copy,
    "ListObjectsV2Command " + copy + "/crops/",
  ]);
});

test("only tenant-owned covers are read and a storage failure preserves the original URL", async (t) => {
  let calls = 0;
  mockStorage(t, async () => { calls++; throw new Error("Unavailable"); });
  const src = "https://images.example.org/card-images/acme/custom.png";
  for (const url of [src.replace("acme", "other"), src.replace(".org/", ".org.invalid/"), "http://localhost/file"]) {
    assert.equal(await emailCoverUrl(url, "acme"), url);
  }
  await prepareBirthdayTheme("acme", "custom", { imageUrl: src, hideCover: true });
  assert.equal(calls, 0);
  assert.equal(await emailCoverUrl(src, "acme"), src);
  assert.equal(calls, 1);
});


test("saved stock covers resolve to an optimized project JPEG with no external photo request", async (t) => {
  const puts: string[] = [];
  mockStorage(t, async ({ constructor, input }) => {
    if (constructor.name === "HeadObjectCommand") throw { $metadata: { httpStatusCode: 404 } };
    assert.equal(constructor.name, "PutObjectCommand");
    assert.equal(input.ContentType, "image/jpeg");
    const meta = await sharp(input.Body).metadata();
    assert.deepEqual([meta.width, meta.height, meta.format], [720, 360, "jpeg"]);
    puts.push(input.Key);
    return {};
  });
  const saved = { imageUrl: "https://images.unsplash.com/photo-123?fit=crop" };
  for (const id of ["custom", "confetti", "balloons"]) {
    const theme = await prepareBirthdayTheme("acme", id, saved);
    const html = renderBirthdayTemplate(id, { customThemeData: theme });
    assert.match(html, /https:\/\/images.example.org\/birthday-covers\/v1\//);
    assert.doesNotMatch(html, /unsplash/);
  }
  assert.equal(puts.length, 3);
  assert.match(saved.imageUrl, /unsplash/);
  await prepareBirthdayTheme("acme", "default", {});
  assert.equal(puts.length, 3);
});

test("stock covers are fetched by ID from the provider image host only", async t => {
  configurePhotos(t, "cover");
  const { downloadStockPhoto } = await import("../server/services/imageProviders/photoSearch");
  const jpeg = await sharp({ create: { width: 1440, height: 960, channels: 3, background: "teal" } }).jpeg().toBuffer();
  const requested: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    requested.push(url);
    if (url.endsWith("/photos/1")) return Response.json(pexelsPhoto(1));
    if (url.endsWith("/photos/2")) return Response.json({ ...pexelsPhoto(2),
      src: { ...pexelsPhoto(2).src, large2x: "https://images.pexels.com.example.org/photo.jpg" } });
    return new Response(jpeg, { headers: { "content-type": "image/jpeg" } });
  });
  await assert.rejects(downloadStockPhoto("pexels:../etc"), /Invalid photo id/);
  const { buffer, photo } = await downloadStockPhoto("pexels:1");
  assert.equal(photo.attribution.name, "Studio Photographer");
  const meta = await sharp(await resizeCardCover(buffer, false)).metadata();
  assert.deepEqual([meta.width, meta.height, meta.format], [720, 480, "jpeg"]);
  await assert.rejects(downloadStockPhoto("pexels:2"));
  assert.deepEqual(requested, ["https://api.pexels.com/v1/photos/1", pexelsPhoto(1).src.large2x, "https://api.pexels.com/v1/photos/2"]);
});

test("birthday uploads use the selected part of a portrait and cache each crop separately", async (t) => {
  const photo = await sharp({ create: { width: 360, height: 720, channels: 3, background: "red" } })
    .composite([{ input: { create: { width: 360, height: 360, channels: 3, background: "blue" } }, left: 0, top: 360 }])
    .png().toBuffer();
  const uploads = new Map<string, Buffer>();
  mockStorage(t, async ({ constructor, input }) => {
    if (constructor.name === "HeadObjectCommand" && !uploads.has(input.Key)) throw { $metadata: { httpStatusCode: 404 } };
    if (constructor.name === "GetObjectCommand") {
      return { Body: { transformToByteArray: async () => photo }, ContentLength: photo.length };
    }
    if (constructor.name === "PutObjectCommand") uploads.set(input.Key, input.Body);
    return {};
  });
  const prepare = async (y: number, imageScale = 1) => {
    const custom = { imageUrl: "https://images.example.org/card-images/acme/portrait.png", imagePosition: { x: 0, y }, imageScale };
    const theme = await prepareBirthdayTheme("acme", "custom", JSON.stringify({ themes: { custom } }));
    assert.match(theme.imageUrl!, /portrait.png\/crops\/.*\.png$/);
    assert.ok(renderBirthdayTemplate("custom", { customThemeData: theme }).includes(theme.imageUrl!));
    const output = uploads.get(new URL(theme.imageUrl!).pathname.slice(1))!;
    const { width, height } = await sharp(output).metadata();
    assert.deepEqual([width, height], [720, 360]);
    return async (x: number, y: number) => [...await sharp(output)
      .extract({ left: x, top: y, width: 1, height: 1 }).removeAlpha().raw().toBuffer()];
  };
  const top = await prepare(270);
  const bottom = await prepare(-270);
  assert.deepEqual(await top(360, 180), [255, 0, 0]);
  assert.deepEqual(await bottom(360, 180), [0, 0, 255]);
  const fit = await prepare(0, 0.25);
  assert.deepEqual(await fit(10, 90), [255, 255, 255]);
  assert.deepEqual(await fit(360, 90), [255, 0, 0]);
  assert.deepEqual(await fit(360, 270), [0, 0, 255]);
  await prepare(270);
  assert.equal(uploads.size, 3);
});

test("a repositioned preset produces its own email JPEG", async (t) => {
  let uploaded: Buffer | undefined;
  mockStorage(t, async ({ constructor, input }) => {
    if (constructor.name === "HeadObjectCommand") throw { $metadata: { httpStatusCode: 404 } };
    assert.equal(constructor.name, "PutObjectCommand");
    uploaded = input.Body;
    return {};
  });
  const theme = await prepareBirthdayTheme("acme", "default", { imageScale: 2, imagePosition: { x: 75, y: -40 } });
  assert.match(theme.imageUrl!, /birthday-covers\/v1\/cake.jpg\/crops\/.*\.jpg$/);
  const meta = await sharp(uploaded).metadata();
  assert.deepEqual([meta.width, meta.height, meta.format], [720, 360, "jpeg"]);
});
