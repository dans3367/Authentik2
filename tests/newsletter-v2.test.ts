import { mockImageAccounting } from "./mockImageAccounting";
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { R2_CONFIG, r2Client } from "../server/config/r2";
import { draftSchema, generationSchema, letterBlocks, newsletterThemes, photoRetrySchema, photoSchema, type Draft } from "../shared/newsletterV2";
import { missingContent } from "../shared/newsletterV1";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";
import { NewsletterProviderError } from "../server/utils/newsletterOpenRouter";
import { renderNewsletterV2 } from "../server/utils/renderNewsletterV2";
import { generateNewsletter, resolveNewsletterPhotos } from "../server/utils/newsletterV2";

const sample: Draft = {
  title: "Workshop invitation",
  subject: "Try your hand at pottery",
  letter: {
    kicker: "In the studio",
    headline: "A morning with clay",
    intro: "Join our beginner workshop this Saturday.",
    sections: [{ heading: "What to bring", text: "Just yourself. We’ll have the clay." }],
    action: { label: "Reserve a spot", href: "https://example.com/events" },
    closing: "See you there!",
  },
};

test("v2 retains its identity and renders only validated copy, in order, without private instructions", async () => {
  const saved = readEditorDocument(JSON.stringify({
    ...sample.letter, editor: "v2", prompt: "private notes", intro: "<script>alert(1)</script>",
  }));
  assert.ok(saved?.editor === "v2");
  assert.ok(!("prompt" in saved));
  const blocks = letterBlocks(saved);
  assert.equal(missingContent(blocks), undefined);
  const html = await renderNewsletterV1(blocks);
  assert.match(html, /IN THE STUDIO.*A morning with clay.*&lt;script&gt;.*What to bring.*Just yourself.*Reserve a spot.*See you there!/s);
  assert.match(html, /href="https:\/\/example.com\/events"/);
  assert.doesNotMatch(html, /private notes|<script|contenteditable/i);
});

test("a short letter is complete without a link or subsections", async () => {
  const blocks = letterBlocks({ ...sample.letter, editor: "v2", sections: [], action: null });
  assert.equal(missingContent(blocks), undefined);
  const html = await renderNewsletterV1(blocks);
  assert.doesNotMatch(html, /<a\b|Learn more|Your headline|What to bring/);
});

test("rejects empty or oversized input, malformed drafts, header injection and unsafe links", () => {
  for (const prompt of ["   ", "a".repeat(4001)]) assert.throws(() => generationSchema.parse({ prompt }));
  for (const change of [{ title: "" }, { subject: "Hello\r\nBcc: injected" }, { letter: null }]) {
    assert.throws(() => draftSchema.parse({ ...sample, ...change }));
  }
  for (const change of [{ intro: " " }, { action: { label: "Bad", href: "javascript:alert(1)" } },
    { sections: Array(6).fill(sample.letter.sections[0]) }]) {
    assert.throws(() => readEditorDocument(JSON.stringify({ ...sample.letter, editor: "v2", ...change })));
  }
});

test("OpenRouter creates and revises a complete draft with the configured model and previous copy", async t => {
  const model = "openai/gpt-6.1-terra";
  const requests: unknown[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer test-key");
    const body = JSON.parse(String(init.body));
    assert.equal(body.model, model);
    const request = JSON.parse(body.messages[1].content);
    requests.push(request);
    const answer = request.current ? { ...sample, subject: "A clay date" } : sample;
    return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
  });
  const start = { prompt: "Invite readers to https://example.com/events" };
  const current = await generateNewsletter(start, model, "test-key");
  assert.deepEqual(current, sample);
  const revise = { prompt: "Shorten just the subject", current };
  const next = await generateNewsletter(revise, model, "test-key");
  assert.deepEqual(requests, [start, revise]);
  assert.deepEqual(next, { ...sample, subject: "A clay date" });
  assert.equal(current.subject, sample.subject);
});

test("v2 can add a main button for a bare domain in a revision", async t => {
  const current = { ...sample, letter: { ...sample.letter, action: null } };
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    assert.deepEqual(JSON.parse(messages[1].content).webLinks, ["https://google.com"]);
    const letter = { ...sample.letter, action: { label: "Visit Google", href: "google.com" } };
    return Response.json({ choices: [{ message: { content: JSON.stringify({ ...sample, letter }) } }] });
  });
  const prompt = "add button which links to google.com at the bottom";
  const { letter } = await generateNewsletter({ prompt, current }, "model", "key");
  assert.deepEqual(letter.action, { label: "Visit Google", href: "https://google.com" });
  assert.ok((await renderNewsletterV2({ editor: "v2", ...letter })).includes('href="https://google.com"'));
});

test("invented actions are omitted while incomplete drafts are rejected", async t => {
  let answer: unknown = sample;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] }));
  const run = (prompt: string) => generateNewsletter({ prompt }, "model", "key");
  for (const prompt of ["Invite readers", "Invite readers to https://example.com/events-2026"]) {
    assert.deepEqual((await run(prompt)).letter, { ...sample.letter, action: null });
  }
  answer = { title: "Incomplete" };
  await assert.rejects(run("Write a letter"));
});

test("expired OpenRouter credentials give a safe service error without signing out the author", async t => {
  const original = structuredClone(sample);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: { message: "API key expired. private-provider-details" } }, { status: 401 }));
  await assert.rejects(generateNewsletter({ prompt: "Make it shorter", current: original }, "model", "test-key"), error => {
    assert.ok(error instanceof NewsletterProviderError);
    assert.equal(error.status, 503);
    assert.match(error.message, /OpenRouter API key has expired/);
    assert.doesNotMatch(error.message, /private-provider-details|test-key/);
    return true;
  });
  assert.deepEqual(original, sample);
});

test("provider errors stay distinct from malformed drafts even without a JSON response", async t => {
  let status = 401;
  t.mock.method(globalThis, "fetch", async () => new Response("private-provider-details", { status }));
  for (const [code, expected, message] of [
    [401, 503, /rejected the API key/], [402, 503, /credits/], [429, 429, /Wait/], [500, 502, /try again later/],
  ] as const) {
    status = code;
    await assert.rejects(generateNewsletter({ prompt: "Start a newsletter" }, "model", "test-key"), error => {
      assert.ok(error instanceof NewsletterProviderError);
      assert.equal(error.status, expected);
      assert.match(error.message, message);
      assert.doesNotMatch(error.message, /private-provider-details/);
      return true;
    });
  }
});

test("AI photo searches resolve to distinct images and retain source metadata only in the draft", async t => {
  const oldKey = process.env.UNSPLASH_ACCESS_KEY;
  process.env.UNSPLASH_ACCESS_KEY = "test-photo-key";
  t.after(() => {
    if (oldKey === undefined) delete process.env.UNSPLASH_ACCESS_KEY;
    else process.env.UNSPLASH_ACCESS_KEY = oldKey;
  });

  const searches: string[] = [];
  const registrations: string[] = [];
  let photos = [{ slot: 0, query: "pottery studio" }, { slot: 1, query: "clay tools" }];
  const result = (id: string) => ({
    id, alt_description: "Clay & tools " + id,
    urls: { regular: "https://images.unsplash.com/photo-" + id, small: "" },
    links: { download_location: "https://api.unsplash.com/photos/" + id + "/download" },
    user: { name: "Studio Photographer", links: { html: "https://unsplash.com/@studio" } },
  });
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    const endpoint = new URL(url);
    if (endpoint.hostname === "openrouter.ai") {
      assert.doesNotMatch(String(options.body), /images\.unsplash\.com|test-photo-key/);
      const answer = { ...sample, letter: { ...sample.letter, photos } };
      return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
    }
    assert.equal(endpoint.hostname, "api.unsplash.com");
    assert.equal(new Headers(options.headers).get("Authorization"), "Client-ID test-photo-key");
    if (endpoint.pathname.endsWith("/download")) {
      registrations.push(endpoint.pathname);
      return Response.json({});
    }
    const query = endpoint.searchParams.get("query")!;
    searches.push(query);
    if (query === "unavailable") throw new Error("Offline");
    return Response.json({ results: ["a", "b", "c"].map(result), total_pages: 1 });
  });

  const run = (current?: Draft) => generateNewsletter({
    prompt: "Invite readers to https://example.com/events", current,
  }, "model", "test-key");
  const first = await run();
  assert.deepEqual(searches, ["pottery studio", "clay tools"]);
  assert.deepEqual(registrations, ["/photos/a/download", "/photos/b/download"]);
  const doc = readEditorDocument(JSON.stringify({ ...first.letter, editor: "v2" }));
  assert.ok(doc?.editor === "v2");
  const html = await renderNewsletterV1(letterBlocks(doc));
  assert.match(html, /A morning with clay.*photo-a.*Join our beginner.*What to bring.*photo-b.*Reserve a spot/s);
  assert.match(html, /alt="Clay &amp; tools a"/);
  assert.match(doc.photos![0].credit.profileUrl, /unsplash.com\/@studio\?utm_source=authentik/);
  assert.equal(doc.photos![0].credit.name, "Studio Photographer");
  assert.doesNotMatch(html, /Photo by|Studio Photographer|href="https:\/\/unsplash\.com/);
  assert.doesNotMatch(html, /test-photo-key|api.unsplash.com/);
  const spectrum = await renderNewsletterV2({ ...doc, theme: "spectrum" });
  assert.match(spectrum, /Join our beginner.*photo-a.*What to bring.*photo-b.*Reserve a spot/s);
  assert.match(spectrum, /alt="Clay &amp; tools a"/);
  assert.doesNotMatch(spectrum, /Photo by|Studio Photographer|utm_source=authentik|<link\b|api.unsplash.com/);

  assert.deepEqual((await run(first)).letter.photos, first.letter.photos);
  assert.equal(searches.length, 2);
  photos[0].query = "unavailable";
  const failed = await run(first);
  assert.deepEqual(failed.letter.photos, first.letter.photos);
  assert.ok("photosUnavailable" in failed && failed.photosUnavailable);
  photos[0].query = "pottery wheel";
  const changed = await run(first);
  assert.match(changed.letter.photos![0].src, /photo-c$/);
  assert.deepEqual(changed.letter.photos![1], first.letter.photos![1]);
  assert.equal(registrations.length, 3);
  photos = [];
  assert.equal((await run(first)).letter.photos, undefined);
});

test("Unsplash exhausted quota keeps cached results available and retries only missing slots without AI", async t => {
  const oldKey = process.env.UNSPLASH_ACCESS_KEY;
  const fallbackKey = process.env.VITE_PIXABAY_KEY;
  delete process.env.VITE_PIXABAY_KEY;
  process.env.UNSPLASH_ACCESS_KEY = "quota-test";
  t.after(() => {
    if (fallbackKey !== undefined) process.env.VITE_PIXABAY_KEY = fallbackKey;
    if (oldKey === undefined) delete process.env.UNSPLASH_ACCESS_KEY;
    else process.env.UNSPLASH_ACCESS_KEY = oldKey;
  });
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const searches: string[] = [];
  const registrations: string[] = [];
  const requests = [{ slot: 0, query: "ceramic bowls" }, { slot: 1, query: "studio apron" }];
  let limited = true;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const endpoint = new URL(url);
    assert.equal(endpoint.hostname, "api.unsplash.com");
    if (endpoint.pathname.endsWith("/download")) {
      registrations.push(endpoint.pathname);
      return Response.json({});
    }
    const query = endpoint.searchParams.get("query")!;
    searches.push(query);
    if (limited && query === "studio apron") {
      return new Response("provider details", { status: 403, headers: { "X-Ratelimit-Remaining": "0" } });
    }
    return Response.json({ results: ["a", "b"].map(id => ({
      id, urls: { regular: "https://images.unsplash.com/photo-" + id },
      links: { download_location: "https://api.unsplash.com/photos/" + id + "/download" },
      user: { name: "Artist", links: { html: "https://unsplash.com/@studio" } },
    })) });
  });
  const first = await resolveNewsletterPhotos({ current: sample, requests });
  assert.ok("photoIssue" in first);
  assert.equal(first.photoIssue.reason, "rateLimited");
  assert.deepEqual(first.photoIssue.requests, requests);
  assert.equal(first.letter.photos?.length, 1);
  assert.doesNotMatch(JSON.stringify(first), /provider details|quota-test|api\.unsplash\.com/);
  const { photos, ...copy } = first.letter;
  assert.deepEqual(copy, sample.letter);
  const retry = photoRetrySchema.parse({ current: first, requests: first.photoIssue.requests });
  assert.ok(!("photoIssue" in retry.current));
  assert.deepEqual(await resolveNewsletterPhotos(retry), first);
  const cached = await resolveNewsletterPhotos({ current: sample, requests: [
    { slot: 0, query: "Ceramic  Bowls" }, { slot: 1, query: "ceramic bowls" },
  ] });
  assert.equal(cached.letter.photos?.length, 2);
  assert.deepEqual(searches, ["ceramic bowls", "studio apron"]);
  limited = false;
  now += 61_000;
  const recovered = await resolveNewsletterPhotos(retry);
  assert.ok(!("photosUnavailable" in recovered));
  assert.deepEqual(recovered.letter.photos?.[0], photos?.[0]);
  assert.match(recovered.letter.photos![1].src, /photo-b$/);
  assert.deepEqual(searches, ["ceramic bowls", "studio apron", "studio apron"]);
  assert.deepEqual(registrations, ["/photos/a/download", "/photos/a/download", "/photos/b/download", "/photos/b/download"]);
});

test("unfilled photo plans survive copy edits and distinguish missing configuration from empty searches", async t => {
  const original = process.env.UNSPLASH_ACCESS_KEY;
  delete process.env.UNSPLASH_ACCESS_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.UNSPLASH_ACCESS_KEY;
    else process.env.UNSPLASH_ACCESS_KEY = original;
  });
  const requests = [{ slot: 0, query: "clay workshop" }, { slot: 1, query: "clay workshop" }];
  const first = await resolveNewsletterPhotos({ current: sample, requests });
  assert.ok("photoIssue" in first && first.photoIssue.reason === "configuration");
  let searches = 0;
  process.env.UNSPLASH_ACCESS_KEY = "empty-result-test";
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (new URL(url).hostname === "openrouter.ai") {
      const { current } = JSON.parse(JSON.parse(String(init.body)).messages[1].content);
      assert.deepEqual(current.letter.photos, requests);
      return Response.json({ choices: [{ message: { content: JSON.stringify({ ...sample, subject: "New subject" }) } }] });
    }
    searches++;
    return Response.json({ results: [] });
  });
  const revised = await generateNewsletter(generationSchema.parse({
    prompt: "Shorten the subject", current: first, pendingPhotos: first.photoIssue.requests,
  }), "model", "key");
  assert.equal(revised.subject, "New subject");
  assert.ok("photoIssue" in revised && revised.photoIssue.reason === "noMatch");
  assert.equal(searches, 1);
  assert.throws(() => photoRetrySchema.parse({ current: sample, requests: [...requests, ...requests] }));
  assert.throws(() => photoRetrySchema.parse({ current: sample, requests: [{ slot: 0, query: "https://example.com" }] }));
});

function configurePixabay(t: test.TestContext, key: string) {
  mockImageAccounting(t);
  const original = { ...R2_CONFIG };
  const vars = {
    UNSPLASH_ACCESS_KEY: key, VITE_PIXABAY_KEY: "pixabay-" + key, R2_PUBLIC_URL: "https://stock.example.org",
  };
  for (const [name, value] of Object.entries(vars)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  Object.assign(R2_CONFIG, { publicUrl: vars.R2_PUBLIC_URL, isConfigured: true });
  t.after(() => { Object.assign(R2_CONFIG, original); });
}

test("V2 uses Pixabay on Unsplash quota errors, publishes distinct photos once and omits bylines in all layouts", async t => {
  configurePixabay(t, "fallback-test");
  const jpeg = await sharp({ create: { width: 100, height: 60, channels: 3, background: "blue" } }).jpeg().toBuffer();
  const stored = new Map<string, Buffer>();
  t.mock.method(r2Client, "send", async ({ constructor, input }: any) => {
    if (constructor.name === "HeadObjectCommand") {
      if (!stored.has(input.Key)) throw { $metadata: { httpStatusCode: 404 } };
      return {};
    }
    assert.equal(constructor.name, "PutObjectCommand");
    assert.equal(input.ContentType, "image/jpeg");
    stored.set(input.Key, input.Body);
    return {};
  });
  const calls: string[] = [];
  const requests = [{ slot: 0, query: "pottery class" }, { slot: 1, query: "pottery class" }];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const endpoint = new URL(url);
    calls.push(endpoint.host + endpoint.pathname);
    if (endpoint.hostname === "api.unsplash.com") {
      return new Response("", { status: 403, headers: { "x-ratelimit-remaining": "0" } });
    }
    assert.equal(endpoint.hostname, "pixabay.com");
    assert.equal(init.redirect, "error");
    if (endpoint.pathname === "/api/") {
      assert.equal(endpoint.searchParams.get("key"), "pixabay-fallback-test");
      assert.equal(endpoint.searchParams.get("q"), "pottery class");
      assert.equal(endpoint.searchParams.get("safesearch"), "true");
      assert.equal(endpoint.searchParams.get("image_type"), "photo");
      assert.equal(endpoint.searchParams.get("orientation"), "horizontal");
      return Response.json({ hits: [1, 2, 3, 4].map(id => ({
        id, user: "Studio", user_id: 123, tags: "clay, pottery",
        largeImageURL: id === 1 ? "https://pixabay.com.example.org/bad" : "https://pixabay.com/get/" + id + ".jpg",
      })) });
    }
    return new Response(jpeg, { headers: { "Content-Type": "image/jpeg" } });
  });
  const run = () => resolveNewsletterPhotos({ current: sample, requests }, "tenant");
  const first = await run();
  assert.ok(!("photosUnavailable" in first));
  const photos = first.letter.photos!;
  assert.deepEqual(photos.map(p => p.src), [2, 3].map(id => "https://stock.example.org/newsletter-stock/tenant/pixabay/" + id + ".jpg"));
  assert.equal(stored.size, 2);
  assert.equal((await sharp(stored.get("newsletter-stock/tenant/pixabay/2.jpg")).metadata()).format, "jpeg");
  assert.deepEqual(await run(), first);
  assert.deepEqual(await resolveNewsletterPhotos({ current: first, requests }, "tenant"), first);
  assert.deepEqual(calls, ["api.unsplash.com/search/photos", "pixabay.com/api/", "pixabay.com/get/2.jpg", "pixabay.com/get/3.jpg"]);
  const doc = readEditorDocument(JSON.stringify({ ...first.letter, editor: "v2" }));
  assert.ok(doc?.editor === "v2");
  for (const theme of newsletterThemes) {
    const html = await renderNewsletterV2({ ...doc, theme });
    assert.match(html, /newsletter-stock\/tenant\/pixabay\/2\.jpg/);
    assert.doesNotMatch(html, /Photo by|>Studio<|>Pixabay<|pixabay\.com\//);
    assert.doesNotMatch(html, /fallback-test|pixabay\.com\/get|unsplash/i);
  }
  for (const src of [photos[0].src.replace(".org/", ".org.evil/"), "https://pixabay.com/get/2.jpg",
    "https://images.unsplash.com/photo-1", photos[0].src + "?tracking=1"]) {
    assert.throws(() => photoSchema.parse({ ...photos[0], src }));
  }
});

test("a mixed draft keeps Unsplash first and uses cached Pixabay results during cooldown", async t => {
  configurePixabay(t, "mixed-test");
  const calls: string[] = [];
  t.mock.method(r2Client, "send", async ({ constructor }: any) => {
    assert.equal(constructor.name, "HeadObjectCommand");
    return {};
  });
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const endpoint = new URL(url);
    if (endpoint.pathname.endsWith("/download")) return Response.json({});
    const q = endpoint.searchParams.get("query") ?? endpoint.searchParams.get("q");
    calls.push(endpoint.hostname + " " + q);
    if (endpoint.hostname === "pixabay.com") {
      return Response.json({ hits: [{ id: 44, user: "Artist", user_id: 9, largeImageURL: "https://pixabay.com/get/44.jpg" }] });
    }
    if (q === "red clay") return new Response("", { status: 429 });
    return Response.json({ results: [{
      id: "abc", urls: { regular: "https://images.unsplash.com/photo-abc" },
      links: { download_location: "https://api.unsplash.com/photos/abc/download" },
      user: { name: "Studio", links: { html: "https://unsplash.com/@studio" } },
    }] });
  });
  const requests = [{ slot: 0, query: "clay pots" }, { slot: 1, query: "red clay" }];
  const draft = await resolveNewsletterPhotos({ current: sample, requests }, "tenant");
  assert.ok(!("photosUnavailable" in draft));
  assert.deepEqual(await resolveNewsletterPhotos({ current: sample, requests }, "tenant"), draft);
  for (const theme of newsletterThemes) {
    const html = await renderNewsletterV2({ ...draft.letter, editor: "v2", theme });
    assert.match(html, /tenant\/unsplash\/abc\.jpg.*44\.jpg/s);
    assert.doesNotMatch(html, /Photo by|>Studio<|>Artist<|>Unsplash<|>Pixabay<|href="https:\/\/(?:unsplash|pixabay)\.com/);
  }
  assert.deepEqual(calls, ["api.unsplash.com clay pots", "api.unsplash.com red clay", "pixabay.com red clay"]);
});

test("Pixabay only runs for rate limits and preserves the prior photo when publishing fails", async t => {
  configurePixabay(t, "fallback-errors");
  const current = { ...sample, letter: { ...sample.letter, photos: [folioPhoto(0)] } };
  let status = 200;
  let pixabayCalls = 0;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (new URL(url).hostname === "api.unsplash.com") return Response.json({ results: [] }, { status });
    pixabayCalls++;
    return Response.json({ hits: [{ id: 44, user: "Artist", user_id: 9, largeImageURL: "https://pixabay.com/get/test.jpg" }] });
  });
  t.mock.method(r2Client, "send", async () => { throw new Error("private storage details"); });
  for (status of [200, 401, 403, 502, 429]) {
    const result = await resolveNewsletterPhotos({ current, requests: [{ slot: 0, query: "clay " + status }] }, "tenant");
    assert.deepEqual(result.letter.photos, current.letter.photos);
    assert.ok("photoIssue" in result);
    assert.equal(pixabayCalls, status === 429 ? 1 : 0);
    if (status === 429) assert.equal(result.photoIssue.reason, "unavailable");
    assert.doesNotMatch(JSON.stringify(result), /private storage|fallback-errors|pixabay\.com\/get/);
  }
});

test("saved newsletter photos reject arbitrary sources and credit links", () => {
  const photo = {
    slot: 0, query: "studio tools", alt: "Pottery tools", src: "https://images.unsplash.com/photo-1",
    credit: { name: "Artist", profileUrl: "https://unsplash.com/@artist" },
  };
  for (const change of [{ src: "https://images.unsplash.com.example.org/tracker" },
    { src: "javascript:alert(1)" }, { credit: { ...photo.credit, profileUrl: "https://example.org" } }]) {
    assert.throws(() => readEditorDocument(JSON.stringify({ ...sample.letter, editor: "v2", photos: [{ ...photo, ...change }] })));
  }
});

test("Basic is the default for older drafts and matches the existing email layout", async () => {
  const doc = { ...sample.letter, editor: "v2" as const };
  const original = await renderNewsletterV1(letterBlocks(doc));
  assert.equal(await renderNewsletterV2(doc), original);
  assert.equal(await renderNewsletterV2({ ...doc, theme: "basic" }), original);
  for (const change of [{ theme: "custom" }, { edition: { date: "2026-02-30" } }]) {
    assert.throws(() => readEditorDocument(JSON.stringify({ ...doc, ...change })));
  }
});

test("Spectrum saves a stable edition, escapes text and renders the full newsletter", async () => {
  const edition = { date: "2026-01-01", publisher: "Clay & Co <test>" };
  const doc = readEditorDocument(JSON.stringify({ ...sample.letter, theme: "spectrum", edition, editor: "v2" }));
  assert.ok(doc?.editor === "v2");
  assert.equal(doc.theme, "spectrum");
  assert.deepEqual(doc.edition, edition);
  const html = await renderNewsletterV2(doc);
  assert.match(html, /role="presentation".*linear-gradient.*In the studio.*A morning with clay/s);
  assert.match(html, /Clay &amp; Co &lt;test&gt;.*January 1, 2026.*1 min read.*radial-gradient/s);
  assert.match(html, /Join our beginner.*What to bring.*Just yourself.*See you there!.*https:\/\/example.com\/events.*Reserve a spot/s);
  assert.doesNotMatch(await renderNewsletterV2({ ...doc, theme: "basic" }), /Clay &amp; Co|radial-gradient/);
});

test("AI revisions cannot see or change the author's theme and edition", async t => {
  const edition = { date: "2026-03-05", publisher: "Local studio" };
  const current: Draft = { ...sample, letter: { ...sample.letter, theme: "spectrum", edition } };
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const request = JSON.parse(JSON.parse(String(init.body)).messages[1].content);
    assert.deepEqual(request.current, sample);
    const answer = { ...sample, subject: "New invitation", letter: {
      ...sample.letter, theme: "basic", edition: { date: "2000-01-01" },
    } };
    return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
  });
  const result = await generateNewsletter({ prompt: "Change the subject", current }, "model", "key");
  assert.deepEqual(result, { ...current, subject: "New invitation" });
});

function folioPhoto(slot: number) {
  return {
    slot, query: "clay tools", src: "https://images.unsplash.com/photo-" + slot, alt: "Clay & tools " + slot,
    credit: { name: "Photographer " + slot, profileUrl: "https://unsplash.com/@studio" },
  };
}

test("Folio reopens with a wide cover, alternating illustrated stories and action", async () => {
  const doc = readEditorDocument(JSON.stringify({
    ...sample.letter, editor: "v2", theme: "folio", edition: { date: "2026-03-01", publisher: "Clay & Co" },
    sections: [...sample.letter.sections, { heading: "At the wheel", text: "Try a simple bowl." }],
    photos: [2, 0, 1].map(folioPhoto),
  }));
  assert.ok(doc?.editor === "v2" && doc.theme === "folio");
  const html = await renderNewsletterV2(doc);
  assert.match(html, /In the studio.*Mar 2026.*photo-0.*aspect-ratio:16 \/ 9.*Clay &amp; Co.*A morning with clay/s);
  assert.match(html, /photo-1.*01<.*What to bring.*row-reverse.*photo-2.*02<.*At the wheel/s);
  assert.match(html, /See you there!.*https:\/\/example.com\/events.*Reserve a spot/s);
  assert.equal(html.match(/<img /g)?.length, 3);
  assert.match(html, /alt="Clay &amp; tools 1"/);
  assert.doesNotMatch(html, /<link\b/);
});

test("Folio uses a lone supporting photo once and supports a completely text-only draft", async () => {
  const doc = { ...sample.letter, editor: "v2" as const, theme: "folio" as const };
  const html = await renderNewsletterV2({ ...doc, photos: [folioPhoto(1)] });
  assert.equal(html.match(/<img /g)?.length, 1);
  assert.match(html, /photo-1.*A morning with clay.*What to bring/s);
  const text = await renderNewsletterV2({ ...doc, sections: [], action: null });
  assert.doesNotMatch(text, /<img |<a |Photo by|undefined|Invalid Date/);
  assert.match(text, /In the studio.*A morning with clay.*Join our beginner.*See you there!/s);
});

const press = {
  heading: "French press", text: "Brew a full pot.", price: "$42",
  action: { label: "Shop the press", href: "https://example.com/press" },
};
const sale: Draft = {
  title: "Weekend sale", subject: "Save on coffee gear",
  letter: {
    theme: "market", kicker: "20% off · BREW20", headline: "A fresh start", intro: "Upgrade your morning.",
    sections: [press, { heading: "Grinder", text: "Grind your beans.", price: "$65" }],
    action: { label: "Shop the sale", href: "https://example.com/coffee" }, closing: "Ends Sunday.",
  },
};

test("Market renders a promo, product photos, prices and separate shopping destinations", async () => {
  const doc = readEditorDocument(JSON.stringify({ ...sale.letter, editor: "v2", photos: [0, 1, 2].map(folioPhoto) }));
  assert.ok(doc?.editor === "v2" && doc.theme === "market");
  const html = await renderNewsletterV2(doc);
  assert.match(html, /BREW20.*A fresh start.*example.com\/coffee.*Shop the sale.*photo-0/s);
  assert.match(html, /photo-1.*French press.*\$42.*example.com\/press.*Shop the press.*photo-2.*Grinder.*\$65.*Ends Sunday/s);
  const mixedCase = await renderNewsletterV2({ ...doc, kicker: "Use code Spring20" });
  assert.match(mixedCase, /Use code Spring20/);
  assert.doesNotMatch(mixedCase, /text-transform:uppercase/);
  assert.equal(html.match(/<img /g)?.length, 3);
  assert.doesNotMatch(html, /Photo by|Photographer|utm_source=authentik/);
  assert.doesNotMatch(html, /<link\b|undefined/);
  for (const theme of ["basic", "spectrum", "folio"] as const) {
    const other = await renderNewsletterV2({ ...doc, theme });
    assert.match(other, /French press.*\$42.*example.com\/press.*Shop the press.*Grinder.*\$65/s);
  }
});

test("Market omits missing products, prices and links without fabricating a deal", async () => {
  const html = await renderNewsletterV2({ ...sample.letter, editor: "v2", theme: "market", action: null });
  assert.match(html, /A morning with clay.*What to bring.*See you there!/s);
  assert.doesNotMatch(html, /<a\b|<img\b|\$|Shop|undefined|Photo by/);
  assert.throws(() => draftSchema.parse({ ...sale, letter: { ...sale.letter, sections: [
    { ...press, action: { ...press.action, href: "javascript:alert(1)" } },
  ] } }));
});

test("Market accepts supplied product prices and links, retains them on revision and rejects inventions", async t => {
  let answer = structuredClone(sale);
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    assert.match(body.messages[0].content, /shop newsletter/);
    return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
  });
  const run = (current?: Draft) => generateNewsletter(generationSchema.parse({
    theme: "market", current,
    prompt: current ? "Revise the subject" :
      "Coffee gear at https://example.com/coffee. Feature a press ($42, https://example.com/press) and grinder ($65).",
  }), "model", "key");
  const generated = await run();
  assert.deepEqual(generated.letter.sections, sale.letter.sections);
  answer.subject = "Weekend coffee deals";
  assert.deepEqual(await run(sale), answer);
  answer.letter.sections[0].price = "$4";
  await assert.rejects(run(), /Unknown product price/);
  answer = structuredClone(sale);
  answer.letter.sections[0].action!.href = "https://example.com/unrequested";
  const { letter } = await run();
  assert.deepEqual(letter.sections[0], { ...sale.letter.sections[0], action: null });
  assert.deepEqual(letter.action, sale.letter.action);
});

const gym: Draft = {
  title: "Club schedule", subject: "See you in the studio",
  letter: {
    theme: "pulse", kicker: "Training week", headline: "Find your rhythm",
    intro: "First-timers are welcome.", closing: "Bring a friend.",
    sections: [
      { heading: "Strength Club", schedule: "Monday 6 pm · 45 min", text: "Join the barbell group.",
        action: { label: "Reserve a bar", href: "https://example.com/strength" } },
      { heading: "Boxing Basics", schedule: "Wednesday 7 am", text: "Bags & gloves provided.", price: "$15" },
    ],
    action: { label: "Book a class", href: "https://example.com/classes" },
  },
};

test("Pulse persists session times, photos and booking links across all layouts", async () => {
  const doc = readEditorDocument(JSON.stringify({ ...gym.letter, editor: "v2", photos: [0, 1, 2].map(folioPhoto) }));
  assert.ok(doc?.editor === "v2" && doc.theme === "pulse");
  const html = await renderNewsletterV2(doc);
  assert.match(html, /Training week.*Find your .*rhythm.*photo-0.*First-timers/s);
  assert.match(html, /01<.*Monday 6 pm · 45 min.*Strength Club.*Reserve a bar.*photo-1/s);
  assert.match(html, /02<.*Wednesday 7 am.*Boxing Basics.*\$15.*Bags &amp; gloves.*photo-2.*Bring a friend.*Book a class/s);
  assert.equal(html.match(/<img /g)?.length, 3);
  assert.doesNotMatch(html, /Photo by|Photographer|utm_source=authentik/);
  assert.doesNotMatch(html, /<link\b|undefined/);
  for (const theme of ["basic", "spectrum", "folio", "market", "pulse"] as const) {
    const rendered = await renderNewsletterV2({ ...doc, theme });
    assert.match(rendered, /Monday 6 pm · 45 min/);
    assert.match(rendered, /Wednesday 7 am/);
    assert.match(rendered, /href="https:\/\/example.com\/strength"/);
    assert.match(rendered, /href="https:\/\/example.com\/classes"/);
  }
});

test("Pulse accommodates a short announcement without sessions, pictures or links", async () => {
  const html = await renderNewsletterV2({ ...gym.letter, editor: "v2", headline: "Welcome!", sections: [], action: null });
  assert.match(html, /Welcome!.*First-timers.*Bring a friend/s);
  assert.doesNotMatch(html, /<img |<a |Photo by|undefined|Book a class|Monday/);
  assert.throws(() => draftSchema.parse({ ...gym, letter: { ...gym.letter, sections: [
    { ...gym.letter.sections[0], schedule: "Friday\nSaturday" },
  ] } }));
});

test("Pulse generates a class lineup and preserves its schedule on a subject revision", async t => {
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    assert.match(body.messages[0].content, /gym newsletter/);
    const { current } = JSON.parse(body.messages[1].content);
    if (current) assert.equal(current.letter.sections[0].schedule, "Monday 6 pm · 45 min");
    const answer = current ? { ...current, subject: "This week at the club" } : gym;
    return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
  });
  const result = await generateNewsletter(generationSchema.parse({
    theme: "pulse", prompt: "Strength Club Monday 6 pm · 45 min https://example.com/strength and Boxing Basics Wednesday 7 am $15. Book at https://example.com/classes",
  }), "model", "key");
  assert.deepEqual(result.letter.sections, gym.letter.sections);
  const revised = await generateNewsletter({ current: gym, prompt: "Rewrite the subject" }, "model", "key");
  assert.deepEqual(revised, { ...gym, subject: "This week at the club" });
});

test("each V2 theme saves and renders custom section formats without dropping content", async () => {
  for (const theme of newsletterThemes) {
    for (const layout of ["paragraphs", "bullets", "numbered"] as const) {
      const design = { layout, accent: "#fa824c", background: "#0c193a", text: "#efefef" };
      const saved = readEditorDocument(JSON.stringify({
        ...gym.letter, editor: "v2", theme, design, photos: [0, 1, 2].map(folioPhoto),
      }));
      assert.ok(saved?.editor === "v2");
      assert.deepEqual(saved.design, design);
      const html = await renderNewsletterV2(saved);
      for (const color of [design.accent, design.background, design.text]) assert.ok(html.includes(color), theme);
      assert.match(html, /Strength Club.*Monday 6 pm · 45 min.*Join the barbell group.*Reserve a bar.*Boxing Basics.*Wednesday 7 am.*\$15.*Bags &amp; gloves provided/s);
      assert.match(html, /href="https:\/\/example.com\/strength"/);
      assert.match(html, /href="https:\/\/example.com\/classes"/);
      for (const slot of [0, 1, 2]) assert.equal(html.split("photo-" + slot).length, 2);
      assert.doesNotMatch(html, /<h2\b|>01<|>02<|<link\b|undefined/);
      if (layout === "paragraphs") assert.doesNotMatch(html, /<(ul|ol|li)\b|•/);
      else {
        assert.match(html, layout === "bullets" ? /<ul\b.*list-style-type:disc/ : /<ol\b.*list-style-type:decimal/);
        assert.equal(html.match(/<li\b/g)?.length, 2);
      }
    }
  }
});

test("color overrides alone preserve native layouts and choose a readable default text color", async () => {
  for (const theme of newsletterThemes) {
    const html = await renderNewsletterV2({ ...gym.letter, editor: "v2", theme,
      design: { background: "#020304", accent: "#77ffcc" },
    });
    assert.match(html, /background-color:#020304/);
    assert.match(html, /#77ffcc/);
    assert.match(html, /color:#(?:ffffff|fafafa)/);
    assert.match(html, /<h2\b/);
    if (theme === "pulse") assert.match(html, />01<.*>02</s);
  }
  const folio = await renderNewsletterV2({ ...sample.letter, editor: "v2", theme: "folio",
    photos: [folioPhoto(1)], design: { layout: "paragraphs" },
  });
  assert.equal(folio.match(/<img /g)?.length, 1);
});

test("a design-only AI response keeps copy, photos and edition intact and can reset individual fields", async t => {
  const current: Draft = { ...gym, letter: { ...gym.letter, photos: [folioPhoto(0)],
    edition: { date: "2026-04-05", publisher: "Club" }, design: { background: "#110033", layout: "numbered" },
  }};
  let changes: unknown = { layout: "paragraphs", accent: "#Fa7733" };
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    calls++;
    assert.equal(new URL(url).hostname, "openrouter.ai");
    const body = JSON.parse(String(init.body));
    assert.match(body.messages[0].content, /designOnly.*designChanges/s);
    const request = JSON.parse(body.messages[1].content);
    assert.deepEqual(request.currentDesign, current.letter.design);
    assert.equal(request.current.letter.photos[0].src, undefined);
    const answer = { designOnly: true, designChanges: changes, subject: "Ignore", letter: { sections: [] } };
    return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
  });
  const run = () => generateNewsletter({ current, prompt: "Use paragraphs and orange accents" }, "model", "key");
  const styled = await run();
  assert.deepEqual(draftSchema.parse(styled), { ...current, letter: { ...current.letter,
    design: { layout: "paragraphs", accent: "#Fa7733", background: "#110033" },
  }});
  assert.equal(calls, 1);
  changes = { layout: "default" };
  assert.deepEqual((await run()).letter.design, { background: "#110033" });
  changes = { background: "default", layout: "default" };
  assert.equal((await run()).letter.design, undefined);
  for (changes of [{ layout: "cards" }, { background: "url(https://example.com)" }, { text: "#123" }, { css: "display:none" }]) {
    await assert.rejects(run());
    assert.throws(() => draftSchema.parse({ ...gym, letter: { ...gym.letter, design: changes } }));
  }
});

test("AI creation and copy edits merge only the requested design changes", async t => {
  let answer: unknown = { ...sample, designChanges: { accent: "#008080", layout: "bullets" } };
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] }));
  const first = await generateNewsletter({ prompt: "Invite readers to https://example.com/events in teal with bullets" }, "model", "key");
  assert.deepEqual(first.letter.design, { accent: "#008080", layout: "bullets" });
  answer = { ...sample, subject: "New subject", letter: { ...sample.letter, design: { layout: "paragraphs" } } };
  const next = await generateNewsletter({ prompt: "Rewrite the subject", current: first }, "model", "key");
  assert.equal(next.subject, "New subject");
  assert.deepEqual(next.letter.design, first.letter.design);
  answer = { ...sample, subject: "Join us", designChanges: { accent: "#1077ad" } };
  const mixed = await generateNewsletter({ prompt: "Use blue and shorten the subject", current: next }, "model", "key");
  assert.equal(mixed.subject, "Join us");
  assert.deepEqual(mixed.letter.design, { accent: "#1077ad", layout: "bullets" });
});
