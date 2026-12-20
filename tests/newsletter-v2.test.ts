import assert from "node:assert/strict";
import test from "node:test";
import { draftSchema, generationSchema, letterBlocks, type Draft } from "../shared/newsletterV2";
import { missingContent } from "../shared/newsletterV1";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";
import { NewsletterProviderError } from "../server/utils/newsletterOpenRouter";
import { generateNewsletter } from "../server/utils/newsletterV2";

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

test("invalid model output and invented destinations cannot replace a draft", async t => {
  let answer: unknown = sample;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] }));
  const run = (prompt: string) => generateNewsletter({ prompt }, "model", "key");
  await assert.rejects(run("Invite readers"), /Unknown newsletter destination/);
  await assert.rejects(run("Invite readers to https://example.com/events-2026"), /Unknown newsletter destination/);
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

test("AI photo searches resolve to distinct credited images and survive edits, storage and rendering", async t => {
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
  assert.match(html, /unsplash.com\/@studio\?utm_source=authentik/);
  assert.match(html, /Studio Photographer/);
  assert.doesNotMatch(html, /test-photo-key|api.unsplash.com/);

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
