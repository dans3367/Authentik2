import assert from "node:assert/strict";
import test from "node:test";
import { draftSchema, generationSchema, letterBlocks, type Draft } from "../shared/newsletterV2";
import { missingContent } from "../shared/newsletterV1";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";
import { NewsletterProviderError } from "../server/utils/newsletterOpenRouter";
import { renderNewsletterV2 } from "../server/utils/renderNewsletterV2";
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
  const spectrum = await renderNewsletterV2({ ...doc, theme: "spectrum" });
  assert.match(spectrum, /Join our beginner.*photo-a.*Studio Photographer.*What to bring.*photo-b.*Reserve a spot/s);
  assert.match(spectrum, /alt="Clay &amp; tools a"/);
  assert.doesNotMatch(spectrum, /<link\b|api.unsplash.com/);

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

test("Folio reopens with a wide cover, alternating illustrated stories, credits and action", async () => {
  const doc = readEditorDocument(JSON.stringify({
    ...sample.letter, editor: "v2", theme: "folio", edition: { date: "2026-03-01", publisher: "Clay & Co" },
    sections: [...sample.letter.sections, { heading: "At the wheel", text: "Try a simple bowl." }],
    photos: [2, 0, 1].map(folioPhoto),
  }));
  assert.ok(doc?.editor === "v2" && doc.theme === "folio");
  const html = await renderNewsletterV2(doc);
  assert.match(html, /In the studio.*Mar 2026.*photo-0.*aspect-ratio:16 \/ 9.*Photographer 0.*Clay &amp; Co.*A morning with clay/s);
  assert.match(html, /photo-1.*Photographer 1.*01<.*What to bring.*row-reverse.*photo-2.*Photographer 2.*02<.*At the wheel/s);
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

test("Market renders a promo, credited product photos, prices and separate shopping destinations", async () => {
  const doc = readEditorDocument(JSON.stringify({ ...sale.letter, editor: "v2", photos: [0, 1, 2].map(folioPhoto) }));
  assert.ok(doc?.editor === "v2" && doc.theme === "market");
  const html = await renderNewsletterV2(doc);
  assert.match(html, /BREW20.*A fresh start.*example.com\/coffee.*Shop the sale.*photo-0/s);
  assert.match(html, /photo-1.*French press.*\$42.*example.com\/press.*Shop the press.*photo-2.*Grinder.*\$65.*Ends Sunday/s);
  const mixedCase = await renderNewsletterV2({ ...doc, kicker: "Use code Spring20" });
  assert.match(mixedCase, /Use code Spring20/);
  assert.doesNotMatch(mixedCase, /text-transform:uppercase/);
  assert.equal(html.match(/Photo by/g)?.length, 3);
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
  await assert.rejects(run(), /Unknown newsletter destination/);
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
  assert.equal(html.match(/Photo by/g)?.length, 3);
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
