import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { R2_CONFIG, r2Client, deleteImageFromR2 } from "../server/config/r2";
import { emailCoverUrl, resizeCardCover } from "../server/lib/cardEmailImage";
import { prepareBirthdayTheme, renderBirthdayTemplate } from "../server/utils/birthdayCardEmail";

function mockStorage(t: test.TestContext, send: (command: any) => Promise<unknown>) {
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
    calls.push(constructor.name + " " + input.Key);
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
  await deleteImageFromR2(src);
  assert.deepEqual(calls, [
    "HeadObjectCommand " + copy, "GetObjectCommand " + key, "PutObjectCommand " + copy,
    "HeadObjectCommand " + copy, "DeleteObjectCommand " + key, "DeleteObjectCommand " + copy,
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

test("an Unsplash cover is fetched by id from the Unsplash image host only, and its download is registered", async (t) => {
  const { downloadUnsplashPhoto } = await import("../server/services/imageProviders/unsplashProvider");
  const previousKey = process.env.UNSPLASH_ACCESS_KEY;
  process.env.UNSPLASH_ACCESS_KEY = "test-key";
  t.after(() => { process.env.UNSPLASH_ACCESS_KEY = previousKey; });
  const jpeg = await sharp({ create: { width: 1440, height: 960, channels: 3, background: "teal" } }).jpeg().toBuffer();
  let raw = "https://images.unsplash.com/photo-1?ixid=abc";
  const requested: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL) => {
    const url = String(input);
    requested.push(url);
    if (url.startsWith("https://api.unsplash.com/photos/")) {
      return Response.json({
        id: "abc-123", alt_description: "Cake", description: null,
        urls: { raw, regular: raw, small: raw, thumb: raw },
        links: { download_location: "https://api.unsplash.com/photos/abc-123/download" },
        user: { name: "Ana", links: { html: "https://unsplash.com/@ana" } },
      });
    }
    if (url.includes("/download")) return Response.json({});
    return new Response(jpeg, { headers: { "content-type": "image/jpeg" } });
  });

  await assert.rejects(downloadUnsplashPhoto("../etc", 720), /Invalid photo id/);
  const { buffer, photo } = await downloadUnsplashPhoto("abc-123", 720);
  const image = new URL(requested[1]);
  assert.equal(image.hostname, "images.unsplash.com");
  assert.deepEqual([image.searchParams.get("w"), image.searchParams.get("fm")], ["720", "jpg"]);
  assert.equal(requested[2], "https://api.unsplash.com/photos/abc-123/download");
  assert.equal(photo.attribution.name, "Ana");
  const meta = await sharp(await resizeCardCover(buffer, false)).metadata();
  assert.deepEqual([meta.width, meta.height, meta.format], [720, 480, "jpeg"]);

  raw = "https://example.com/photo.jpg";
  await assert.rejects(downloadUnsplashPhoto("abc-123", 720), /Unexpected Unsplash image host/);
  assert.equal(requested.filter((url) => url.includes("example.com")).length, 0);
});
