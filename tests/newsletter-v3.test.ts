import { configurePhotos, pexelsPhoto } from "./stockFixtures";
import { mockImageAccounting } from "./mockImageAccounting";
import assert from "node:assert/strict";
import test from "node:test";
import { v3EventSchema, v3GenerationSchema, v3StreamType, type ImageProgress } from "../shared/newsletterV3";
import { readDraft } from "../client/src/components/newsletter/editor-v3/readDraft";
import { artworkPath, illustratedThemes, isIllustratedTheme } from "../shared/newsletterArtwork";
import { newsletterThemes } from "../shared/newsletterV2";
import { productThemes } from "../shared/newsletterV1";
import { safeV3Document } from "../server/utils/newsletterHtml";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";
import { toV1 } from "../client/src/components/newsletter/editor-v3/toV1";
import { generateNewsletterV3 } from "../server/utils/newsletterV3";
import { generateNewsletterImages, promoReference } from "../server/utils/newsletterImages";
import { planPromoEdit, type PromoPlan } from "../server/utils/promoEditPlan";
import { newDesign, pictureRequest, polishDesign } from "../shared/aiPromo";
import { adForImage } from "../server/utils/promotionAd";
import { selectNewsletterPhoto } from "../server/services/imageProviders/photoSearch";
import { R2_CONFIG, r2Client } from "../server/config/r2";
import sharp from "sharp";
import { deleteGeneratedImage, downloadGeneratedImage, listGeneratedImages, saveGeneratedImage } from "../server/services/newsletterImageLibrary";

const imageLibrary = { tenantId: "tenant", userId: "author", shopId: "shop" };

const meta = { title: "Bookshop update", subject: "New on the shelf" };
const run = (input: unknown) => generateNewsletterV3(v3GenerationSchema.parse(input), "test-model", "test-key");
const modelReply = (content: string, finish_reason = "stop") => Response.json({
  choices: [{ finish_reason, message: { content } }],
});
const reply = (html: string, finish_reason = "stop") => modelReply(JSON.stringify({ ...meta, html }), finish_reason);

test("color revisions accept a single fenced JSON draft and preserve backticks in the copy", async t => {
  const current = { ...meta, html: '<p style="color:red">Type ``` to start a code block</p>' };
  const revised = { ...meta, html: current.html.replace("color:red", "color:blue") };
  const json = JSON.stringify(revised);
  let content = "";
  t.mock.method(globalThis, "fetch", async () => modelReply(content));
  const edit = { prompt: "Change the text color to blue", current };
  for (content of ["```json\n" + json + "\n```", "  ```JSON\r\n" + json + "\r\n```  ", "```\n" + json + "\n```"]) {
    assert.deepEqual(await run(edit), revised);
  }
  for (content of ["```json\n" + json, "Here you go:\n```json\n" + json + "\n```", "```json\n{bad}\n```"]) {
    await assert.rejects(run(edit), SyntaxError);
  }
});

test("cancel aborts the model request before validation or photo search", async t => {
  const controller = new AbortController();
  const stages: string[] = [];
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => {
    assert.ok(init.signal);
    return new Promise((_resolve, reject) => {
      init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
    });
  });
  const pending = generateNewsletterV3(v3GenerationSchema.parse({ prompt: "Show books" }), "model", "key", {
    signal: controller.signal, report: stage => stages.push(stage),
  });
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.deepEqual(stages, ["writing"]);
});

test("progress handles split UTF-8, provider errors, dropped streams and JSON fallback", async () => {
  const draft = { ...meta, html: "<p>Café</p>" };
  const stages: string[] = [];
  function read(text: string) {
    const bytes = new TextEncoder().encode(text);
    const response = new Response(new ReadableStream({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      },
    }), { headers: { "Content-Type": v3StreamType } });
    return readDraft(response, stage => stages.push(stage));
  }
  assert.deepEqual(await read('{"stage":"writing"}\n{"stage":"checking"}\n' + JSON.stringify({ draft })), draft);
  assert.deepEqual(stages, ["writing", "checking"]);
  await assert.rejects(read('{"message":"Try again."}\n'), /Try again/);
  await assert.rejects(read('{"stage":"writing"}\n'), /Missing draft/);
  assert.deepEqual(await readDraft(Response.json(draft), () => assert.fail()), draft);
});

test("each theme supplies its rendered HTML to the model on creation", async t => {
  const templates = new Set<string>();
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    const request = JSON.parse(messages[1].content);
    assert.equal(request.prompt, "Write about books");
    assert.equal(request.current, undefined);
    assert.match(request.templateHtml, /^<table role="presentation"/);
    assert.match(request.templateHtml, /\[Headline\]/);
    assert.match(request.templateHtml, /data-photo="\[Cover photo\]"/);
    assert.doesNotMatch(request.templateHtml, /newsletter-themes|\.webp|<link\b/);
    // The sanitizer removes the unresolved image. All copy must still be live text.
    const saved = safeV3Document.parse({ editor: "v3", html: request.templateHtml });
    // Only a theme's own illustration stays.
    const illustrated = illustratedThemes.some(theme => request.templateHtml.includes(artworkPath(theme)));
    assert.equal(saved.html.match(/<img\b/g)?.length ?? 0, illustrated ? 1 : 0);
    for (const field of ["Kicker", "Headline", "Opening", "Heading", "Details", "Closing"]) {
      assert.ok(saved.html.includes("[" + field + "]"), field);
    }
    templates.add(request.templateHtml);
    return reply("<p>Books</p>");
  });
  for (const theme of newsletterThemes) await run({ theme, prompt: "Write about books" });
  assert.equal(templates.size, newsletterThemes.length);
});

test("new promotions use product layouts, including when a newsletter default reaches the API", async t => {
  const templates = new Map<string, string>();
  let system = "";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    system = messages[0].content;
    const { templateHtml, current } = JSON.parse(messages[1].content);
    if (current) {
      assert.equal(templateHtml, undefined);
      return reply(current.html);
    }
    assert.match(system, /product showcase in the selected style/);
    assert.match(templateHtml, /aria-label="Products"/);
    assert.doesNotMatch(templateHtml, /newsletter-artwork|\[Heading\]|\[Opening\]/);
    return reply(templateHtml.replace(/<img\b[^>]*>/g, "")
      .replace("[Offer]", "New arrivals").replace("[Headline]", "House blend")
      .replace("[Main benefit]", "Freshly roasted").replace("[Product name]", "Coffee")
      .replace("[Selling point]", "Cocoa notes").replace("[Price if supplied]", "$16")
      .replace("[Terms or next step]", "Order online").replace("[Action if linked]", "Shop")
      .replace('href=""', 'href="https://example.org/shop"'));
  });
  const prompt = "Showcase our $16 coffee. Shop at https://example.org/shop. Text only.";
  for (const theme of productThemes) {
    const { html } = await run({ prompt, promotion: true, theme });
    assert.match(html, /Coffee.*Cocoa notes.*\$16.*href="https:\/\/example.org\/shop".*Shop/s);
    assert.doesNotMatch(html, /\[|<img/);
    assert.equal(safeV3Document.parse({ editor: "v3", html }).html, html);
    templates.set(theme, html);
  }
  assert.equal(new Set(templates.values()).size, productThemes.length);
  for (const theme of [undefined, "folio", illustratedThemes[0]]) {
    const { html } = await run({ prompt, promotion: true, theme });
    assert.equal(html, templates.get("market"));
    assert.match(html, /grid-template-columns/);
  }
  const current = { ...meta, html: templates.get("roast")! };
  assert.equal((await run({ prompt: "Keep this design", promotion: true, current })).html, current.html);
  assert.doesNotMatch(system, /two-column grid/);
});

const offer = { kind: "service", items: [
  { name: "Oil & filter change", price: "$49", details: "30 minutes, synthetic oil", link: "example.org/oil" },
  { name: "Tire rotation", price: "$25.50" },
  { name: "Brake check" }, { name: "Alignment" }, { name: "Battery test" },
] };

test("promotions are laid out around the supplied products or services in every style", async t => {
  let system = "";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    system = messages[0].content;
    const request = JSON.parse(messages[1].content);
    assert.equal(request.offer.items.length, 5);
    assert.ok(request.prompt.length > 3);
    let last = -1;
    for (const { name } of offer.items) {
      const at = request.templateHtml.indexOf(">" + name.replace("&", "&amp;") + "<");
      assert.ok(at > last, name);
      last = at;
      assert.ok(request.templateHtml.includes(`[Photo of ${name.replace("&", "&amp;")}]`));
    }
    assert.doesNotMatch(request.templateHtml, /\[Product name\]|\[Price|\[Cover photo\]/);
    assert.match(request.templateHtml, /href="https:\/\/example.org\/oil"/);
    return reply(request.templateHtml.replace(/<img\b[^>]*>/g, ""));
  });
  for (const theme of productThemes) {
    const result = await run({ promotion: true, theme, offer });
    assert.equal(result.missingDetails, undefined, theme);
    assert.match(result.html, /href="https:\/\/example.org\/oil"/);
  }
  assert.match(system, /These are services/);
  // A model once read "leave it out" as dropping items without a price.
  assert.match(system, /Feature items without them just as fully/);
  await run({ promotion: true, offer: { ...offer, kind: "product" } });
  assert.match(system, /These are products/);
});

test("changed names, prices and links are reported without rejecting the draft", async t => {
  let html = "";
  t.mock.method(globalThis, "fetch", async () => reply(html));
  const items = [offer.items[0], offer.items[1]];
  const check = async () => (await run({ promotion: true, offer: { kind: "service", items } })).missingDetails;
  html = '<h2>OIL &amp; FILTER <b>change</b></h2><p>$<b>49</b></p><a href="https://example.org/oil">Book</a><p>Tire rotation $25.50.</p>';
  assert.equal(await check(), undefined);
  html = '<h2>Oil &amp; filter change</h2><p>$490</p><a href="https://example.org/other">Book</a><p>Rotation $25.50</p>';
  assert.deepEqual(await check(), ["Oil & filter change: $49", "Oil & filter change: https://example.org/oil", "Tire rotation"]);
});

test("item lists are only accepted for new promotions with valid entries", () => {
  const valid = (input: unknown) => v3GenerationSchema.safeParse(input).success;
  assert.ok(valid({ promotion: true, offer }));
  assert.ok(!valid({ offer }));
  assert.ok(!valid({ promotion: true }));
  assert.ok(!valid({ promotion: true, prompt: "Hi" }));
  assert.ok(!valid({ promotion: true, offer, current: { ...meta, html: "<p>Hi</p>" } }));
  assert.ok(!valid({ promotion: true, offer: { ...offer, items: Array(7).fill({ name: "Mug" }) } }));
  for (const link of ["javascript:alert(1)", "mug", "https://a@example.org", "not a.link", "ftp://example.org"]) {
    assert.ok(!valid({ promotion: true, offer: { kind: "product", items: [{ name: "Mug", link }] } }), link);
  }
});

test("illustrated themes keep their artwork through generation and saving, on the app's own origin only", async t => {
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { templateHtml, current } = JSON.parse(JSON.parse(String(init.body)).messages[1].content);
    return reply(current?.html ?? templateHtml.replace(/<img data-photo[^>]*>/, ""));
  });
  for (const theme of newsletterThemes.filter(isIllustratedTheme)) {
    const { html } = await run({ theme, prompt: "Write about apples" });
    assert.ok(html.includes(artworkPath(theme)), theme);
    // A draft edited on another host is saved with the configured address.
    const moved = html.replace(/https?:\/\/[^/"]+(?=\/images\/newsletter-artwork)/, "https://other.example.org");
    const saved = safeV3Document.parse({ editor: "v3", html: moved }).html;
    assert.equal(saved, html);
    assert.equal((await run({ prompt: "Fix a typo", current: { ...meta, html: moved } })).html, html);
  }
  for (const src of ["http://example.org/a.png", "http://example.org/images/newsletter-artwork/basic.png",
    "https://example.org/images/newsletter-artwork/lunar.png?track=1"]) {
    assert.doesNotMatch(safeV3Document.parse({ editor: "v3", html: `<p>Hi<img src="${src}"></p>` }).html, /<img/);
  }
});

test("each revision receives the latest full HTML, including after a save and reopen", async t => {
  const first = '<ul><li>Fiction</li><li>Poetry</li></ul>';
  const second = '<div style="color:navy"><p>* Fiction</p><p>* Poetry</p></div>';
  const third = '<table role="presentation"><tr><td>* Fiction</td><td>* Poetry</td></tr></table>';
  const requests: unknown[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(JSON.parse(String(init.body)).messages[1].content));
    return reply(requests.length === 1 ? second : third);
  });
  const edit = { prompt: "Replace bullets with asterisks", current: { ...meta, html: first } };
  const result = await run(edit);
  assert.equal(result.html, second);
  const saved = readEditorDocument(JSON.stringify({ ...result, editor: "v3", prompt: "private", history: [first] }));
  assert.deepEqual(saved, { editor: "v3", html: second });
  const next = { prompt: "Give each item its own column", current: { ...meta, html: second } };
  assert.equal((await run({ ...next, current: { ...meta, ...saved } })).html, third);
  assert.deepEqual(requests, [edit, next]);
});

test("hand-edited fields survive reopening and reach the model with the current copy", async t => {
  const current = { ...meta, html: "<h1>New books</h1><p>Open Saturdays</p>" };
  const document = { editor: "v3", html: current.html, manualEdits: ["subject", 1] };
  assert.deepEqual(readEditorDocument(JSON.stringify(document)), document);
  const manualText = [{ field: "subject", text: meta.subject }, { field: 1, text: "Open Saturdays" }];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    assert.match(messages[0].content, /manualText/);
    const request = JSON.parse(messages[1].content);
    assert.deepEqual(request.current, current);
    assert.deepEqual(request.manualText, manualText);
    return modelReply(JSON.stringify({ ...current, subject: "Just in", requestedRewrites: ["subject"] }));
  });
  const result = await run({ prompt: "Rewrite the subject", current, manualText });
  assert.deepEqual(result.requestedRewrites, ["subject"]);
  assert.equal(result.subject, "Just in");
});

test("a button requested with a bare domain survives preview, save and transfer to v1", async t => {
  const prompt = "add button which links to google.com at the bottom";
  const current = { ...meta, html: "<p>Original</p>" };
  let href = "";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    assert.deepEqual(JSON.parse(messages[1].content), { prompt, current, webLinks: ["https://google.com"] });
    return reply(current.html + `<div><a href="${href}" style="display:inline-block;background-color:navy;color:white;padding:12px 20px">Visit Google</a></div>`);
  });
  for (href of ["https://google.com/", "google.com", "https://www.google.com/"]) {
    const { html } = await run({ prompt, current });
    assert.ok(html.startsWith(current.html));
    assert.match(html, /href="https:\/\/google\.com\/?"/);
    assert.match(html, /display:inline-block;background-color:navy;color:white;padding:12px 20px/);
    assert.match(html, /Visit Google<\/a><\/div>$/);
    const saved = readEditorDocument(JSON.stringify({ editor: "v3", html }));
    assert.ok(saved?.editor === "v3");
    assert.equal(saved.html, html);
    assert.equal(await renderNewsletterV1(toV1(saved.html)), html);
  }
});

test("adding a button keeps existing links and accepts explicit URLs with punctuation", async t => {
  const existing = '<p><a href="mailto:shop@example.org">Email</a><a href="tel:+15550100">Call</a><a href="https://example.org">Store</a></p>';
  const current = { ...meta, html: existing };
  t.mock.method(globalThis, "fetch", async () =>
    reply(existing + '<a href="https://example.org/sale">Sale</a><a href="www.example.com/new">New</a>'));
  const { html } = await run({ prompt: "Add two buttons [Sale](https://example.org/sale) and www.example.com/new.", current });
  for (const url of ["mailto:shop@example.org", "tel:+15550100", "https://example.org", "https://example.org/sale", "https://www.example.com/new"]) {
    assert.ok(html.includes(`href="${url}"`));
  }
});

test("buttons with invented destinations or domains extracted from email addresses become text", async t => {
  let href = "";
  t.mock.method(globalThis, "fetch", async () => reply(`<a href="${href}">Visit</a>`));
  for (href of ["https://google.com.evil.test", "https://evil.google.com", "https://google.com/other",
    "https://google.com/?track=1", "http://google.com", "javascript:alert(1)", "https://google.com@evil.test"]) {
    assert.equal((await run({ prompt: "Add a button to google.com." })).html, "<span>Visit</span>");
  }
  href = "https://google.com";
  assert.equal((await run({ prompt: "Contact info@google.com" })).html, "<span>Visit</span>");
  href = "https://shop.example.org/sale?a=1&amp;b=2#gear";
  const { html } = await run({ prompt: "Add a button (shop.example.org/sale?a=1&b=2#gear)." });
  assert.ok(html.includes(href));
});

test("promotion revisions keep supplied and existing links while stripping invented ones", async t => {
  const current = { ...meta, html: '<p><a href="https://shop.example.org">Shop</a></p>' };
  t.mock.method(globalThis, "fetch", async () => reply(current.html +
    '<a href="https://invented.test" style="background:red" target="_blank"><strong>House blend</strong></a>' +
    '<a href="shop.example.org/sale">Sale</a><a href="mailto:fake@example.org">Contact</a>'));
  const { html } = await run({ prompt: "Add the sale at shop.example.org/sale", promotion: true, current });
  assert.match(html, /href="https:\/\/shop.example.org"/);
  assert.match(html, /href="https:\/\/shop.example.org\/sale"/);
  assert.match(html, /<strong>House blend<\/strong>/);
  assert.match(html, /Contact/);
  assert.doesNotMatch(html, /invented|background:red|mailto:/);
  assert.equal(html.match(/<a\b/g)?.length, 2);
  assert.equal(safeV3Document.parse({ editor: "v3", html }).html, html);
});

test("save and preview strip active content and retain email markup and inline design", () => {
  const html = `<script>alert(1)</script><style>body{display:none}</style><iframe src="bad"></iframe>
    <section style="display:flex;gap:8px;background:linear-gradient(red,blue);position:fixed">
    <p onclick="bad()" style="color:#123456;background-image:url(https://bad)">Hello</p>
    <img src="https://bad/pixel" onerror="bad()"><a href="jav&#x61;script:bad()">Skip</a>
    <a href="https://example.org/book?a=1&amp;b=2">Read</a></section>`;
  const clean = safeV3Document.parse({ editor: "v3", html });
  assert.doesNotMatch(clean.html, /script|iframe|<style|bad|position|onclick|onerror|<img|url\(/i);
  assert.match(clean.html, /display:flex;gap:8px;background:linear-gradient\(red,blue\)/);
  assert.match(clean.html, /color:#123456/);
  assert.match(clean.html, /href="https:\/\/example.org\/book\?a=1&amp;b=2"/);
  assert.deepEqual(readEditorDocument(JSON.stringify(clean)), clean);
  for (const bad of ["", "<script>bad()</script>", "<div></div>", "x".repeat(64001)]) {
    assert.throws(() => readEditorDocument(JSON.stringify({ editor: "v3", html: bad })));
  }
});

test("truncation, invented images, and malformed output cannot replace the draft", async t => {
  const current = { ...meta, html: "<p>Original</p>" };
  let response: Response;
  t.mock.method(globalThis, "fetch", async () => response);
  for (response of [reply("<p>Partial</p>", "length"), reply("Bad"),
    reply('<img src="https://invented.test"><p>Book</p>'), reply("<script>bad()</script>")]) {
    await assert.rejects(run({ prompt: "Make this blue", current }));
  }
  assert.equal(current.html, "<p>Original</p>");
});

test("manual Pexels selections publish only the optimized tenant copy", async t => {
  configurePhotos(t, "manual");
  const storage = mockImageStorage(t);
  const jpeg = await sharp({ create: { width: 32, height: 24, channels: 3, background: "blue" } }).jpeg().toBuffer();
  storage.mock.mockImplementation(async ({ constructor }: any) => {
    if (constructor.name === "HeadObjectCommand") throw { $metadata: { httpStatusCode: 404 } };
    assert.equal(constructor.name, "PutObjectCommand");
    return {};
  });
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    requests.push(url);
    if (url === pexelsPhoto(1).src.large2x) return new Response(jpeg, { headers: { "content-type": "image/jpeg" } });
    return Response.json(pexelsPhoto(1));
  });
  await assert.rejects(selectNewsletterPhoto("../other", "tenant"), /Invalid photo id/);
  const photo = await selectNewsletterPhoto("pexels:1", "tenant");
  assert.equal(photo.url, "https://assets.example.org/newsletter-stock/tenant/pexels/1.jpg");
  assert.equal(storage.mock.calls[1].arguments[0].input.Key, "newsletter-stock/tenant/pexels/1.jpg");
  assert.equal(photo.alt, "Bookshop");
  assert.deepEqual(requests, ["https://api.pexels.com/v1/photos/1", pexelsPhoto(1).src.large2x]);
});

function mockImageStorage(t: test.TestContext) {
  mockImageAccounting(t);
  const previous = { isConfigured: R2_CONFIG.isConfigured, publicUrl: R2_CONFIG.publicUrl };
  const env = process.env.R2_PUBLIC_URL;
  process.env.R2_PUBLIC_URL = "https://assets.example.org";
  Object.assign(R2_CONFIG, { isConfigured: true, publicUrl: "https://assets.example.org" });
  t.after(() => {
    Object.assign(R2_CONFIG, previous);
    if (env !== undefined) process.env.R2_PUBLIC_URL = env;
    else delete process.env.R2_PUBLIC_URL;
  });
  return t.mock.method(r2Client, "send", async () => ({}));
}

test("uploaded images survive saving, reopening and a subsequent AI edit", async t => {
  mockImageStorage(t);
  const src = "https://assets.example.org/newsletter-images/shop/book.webp";
  const html = `<p>Books</p><img src="${src}" alt="Book cover" style="width:100%" />`;
  const saved = readEditorDocument(JSON.stringify({ editor: "v3", html }));
  assert.ok(saved?.editor === "v3" && saved.html.includes(src));
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { current } = JSON.parse(JSON.parse(String(init.body)).messages[1].content);
    assert.equal(current.html, saved.html);
    return reply(current.html.replace("Books", "New books"));
  });
  const revised = await run({ prompt: "Update the heading", current: { ...meta, html: saved.html } });
  assert.equal(revised.html, saved.html.replace("Books", "New books"));
});

test("stock photo placeholders resolve once and persist through subsequent revisions", async t => {
  configurePhotos(t, "books");
  mockImageStorage(t);
  let searches = 0;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (new URL(url).hostname === "openrouter.ai") {
      const { current } = JSON.parse(JSON.parse(String(init.body)).messages[1].content);
      return reply(current?.html ?? '<p>Books</p><a href="https://invented.test"><img data-photo="book shelves" style="width:100%"></a><a href="example.org">Shop</a>');
    }
    searches++;
    return Response.json({ photos: [pexelsPhoto(123, "Books & shelves")], total_results: 1 });
  });
  const stages: string[] = [];
  const progress = { signal: new AbortController().signal, report: (stage: string) => stages.push(stage) };
  const first = await generateNewsletterV3({ ...v3GenerationSchema.parse({ prompt: "Show books and link to example.org" }), imageLibrary }, "model", "key", progress);
  assert.deepEqual(stages, ["writing", "checking", "photos"]);
  assert.match(first.html, /href="https:\/\/example.org"/);
  assert.match(first.html, /src="https:\/\/assets.example.org\/newsletter-stock\/tenant\/pexels\/123\.jpg"/);
  assert.match(first.html, /alt="Books &amp; shelves"/);
  assert.doesNotMatch(first.html, /data-photo|invented/);
  stages.length = 0;
  const revision = v3GenerationSchema.parse({ prompt: "Keep the photo", current: first });
  assert.equal((await generateNewsletterV3(revision, "model", "key", progress)).html, first.html);
  assert.deepEqual(stages, ["writing", "checking"]);
  assert.equal(searches, 1);
});

test("V1 and Promo Studio pass references and requested formats to Muse and host only the result", async t => {
  const upload = mockImageStorage(t);
  const original = process.env;
  process.env = { ...original, NEWSLETTER_IMAGE_MODEL: "another/image" };
  t.after(() => { process.env = original; });
  const png = await sharp({ create: { width: 1800, height: 900, channels: 3, background: "blue" } })
    .withMetadata().png().toBuffer();
  const ref = await promoReference(png);
  assert.match(ref, /^data:image\/jpeg;base64,/);
  const metadata = await sharp(Buffer.from(ref.split(",")[1], "base64")).metadata();
  assert.equal(metadata.width, 1536);
  assert.equal(metadata.exif, undefined);
  await assert.rejects(promoReference(Buffer.from("fake jpeg")));
  await assert.rejects(promoReference(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"/>')));
  const calls: { url: string; body: any }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return Response.json({ data: [{ b64_json: png.toString("base64") }] });
  });
  for (const provider of ["openrouter", "vercel"]) {
    process.env.NEWSLETTER_AI_PROVIDER = provider;
    for (const [format, ratio, size] of [
      [undefined, undefined, undefined], ["square", "1:1", "1024x1024"],
      ["portrait", "2:3", "1024x1536"], ["landscape", "3:2", "1536x1024"],
    ] as const) {
      const references = format === "square" ? [] : [ref, ref];
      const query = "Spring sale $29";
      const result = await generateNewsletterImages([{ slot: 0, query, promo: { references, language: "es", format } }],
        imageLibrary, "key", {});
      assert.ok(result.photos[0].src.startsWith("https://assets.example.org/newsletter-images/tenant/generated/"));
      assert.equal(result.photos[0].alt, "");
      const saved = upload.mock.calls.at(-1)!.arguments[0].input;
      assert.equal(saved.ContentType, "image/png");
      assert.match(saved.Key, /\.png$/);
      assert.deepEqual(saved.Body, png);
      const { url, body } = calls.pop()!;
      assert.equal(body.model, provider === "openrouter" ? "meta/muse-image-2" : "meta/muse-image-2.0");
      assert.ok(body.prompt.includes(query) && body.prompt.includes("Spanish"));
      assert.equal(body.aspect_ratio, provider === "openrouter" ? ratio : undefined);
      assert.equal(body.size, provider === "vercel" ? size : undefined);
      assert.ok(body.prompt.includes(format ? format + " (" + ratio + ")" : "for an email"));
      assert.equal(body.prompt.includes("@Image2"), references.length > 0);
      assert.ok(url.endsWith(provider === "vercel" && references.length ? "/images/edits" : "/images/generations"));
      if (provider === "openrouter" && references.length) {
        assert.deepEqual(body.input_references, references.map(url => ({ type: "image_url", image_url: { url } })));
      } else if (references.length) assert.deepEqual(body.images, references.map(image_url => ({ image_url })));
      else assert.ok(!body.images && !body.input_references);
    }
  }
  assert.equal(upload.mock.callCount(), 8);
});

test("regular images always use Muse, keep the requested format and are not written as ads", async t => {
  const upload = mockImageStorage(t);
  const original = process.env;
  process.env = { ...original, NEWSLETTER_IMAGE_MODEL: "another/image" };
  t.after(() => { process.env = original; });
  assert.equal(pictureRequest.safeParse({ description: " a " }).success, false);
  assert.equal(pictureRequest.safeParse({ description: "A gym", format: "banner" }).success, false);
  assert.equal(pictureRequest.parse({ description: "A gym" }).format, "landscape");
  const png = await sharp({ create: { width: 60, height: 40, channels: 3, background: "blue" } }).png().toBuffer();
  const calls: { url: string; body: any }[] = [];
  let status = 200;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return status === 200 ? Response.json({ data: [{ b64_json: png.toString("base64") }] }) : new Response(null, { status });
  });
  // Longer than a scene from a draft may be.
  const query = "A guy using the gym. " + "Bright morning light. ".repeat(30).trim();
  const generate = (format: "landscape" | "square" | "portrait") =>
    generateNewsletterImages([{ slot: 0, query, picture: { format } }], imageLibrary, "key", {});
  for (const [provider, model] of [["openrouter", "meta/muse-image-2"], ["vercel", "meta/muse-image-2.0"]]) {
    process.env.NEWSLETTER_AI_PROVIDER = provider;
    for (const [format, ratio, size] of [
      ["landscape", "3:2", "1536x1024"], ["square", "1:1", "1024x1024"], ["portrait", "2:3", "1024x1536"],
    ] as const) {
      const { photos } = await generate(format);
      assert.ok(photos[0].src.startsWith("https://assets.example.org/newsletter-images/tenant/generated/"));
      const { url, body } = calls.pop()!;
      assert.ok(url.endsWith("/images/generations"));
      assert.equal(body.model, model);
      assert.equal(body.aspect_ratio, provider === "openrouter" ? ratio : undefined);
      assert.equal(body.size, provider === "vercel" ? size : undefined);
      assert.match(body.prompt, /not an advertisement/);
      assert.doesNotMatch(body.prompt, /promotional graphic/);
      assert.ok(body.prompt.endsWith(query));
    }
  }
  assert.equal(upload.mock.callCount(), 6);
  status = 500;
  assert.deepEqual((await generate("square")).photos, []);
  assert.equal(upload.mock.callCount(), 6);
});

test("Promo Studio edits a saved graphic through Muse and writes a separate version", async t => {
  const storage = mockImageStorage(t);
  const original = process.env;
  process.env = { ...original };
  t.after(() => { process.env = original; });
  const jpg = await sharp({ create: { width: 90, height: 60, channels: 3, background: "red" } }).jpeg().toBuffer();
  const src = await saveGeneratedImage(imageLibrary, jpg);
  const key = storage.mock.calls[0].arguments[0].input.Key;
  storage.mock.mockImplementation(async () => ({ Body: { transformToByteArray: async () => jpg } }));
  const image = await downloadGeneratedImage(imageLibrary, src.split("/").pop()!);
  assert.equal(storage.mock.calls[1].arguments[0].input.Key, key);
  assert.equal(image?.contentType, "image/jpeg");
  const references = ["data:" + image!.contentType + ";base64," + image!.data.toString("base64")];
  const query = "Make the background blue.";
  const edited = await sharp({ create: { width: 90, height: 60, channels: 3, background: "blue" } }).jpeg().toBuffer();
  const requests: { url: string; body: any }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    requests.push({ url, body: JSON.parse(String(init.body)) });
    return Response.json({ data: [{ b64_json: edited.toString("base64") }] });
  });
  for (const provider of ["openrouter", "vercel"]) {
    process.env.NEWSLETTER_AI_PROVIDER = provider;
    const result = await generateNewsletterImages([{ slot: 0, query, promo: {
      revision: true, references, format: "landscape", language: "en",
    } }], imageLibrary, "key", {});
    assert.equal(result.photos.length, 1);
    assert.notEqual(result.photos[0].src, src);
    assert.notEqual(storage.mock.calls.at(-1)!.arguments[0].input.Key, key);
    assert.deepEqual(storage.mock.calls.at(-1)!.arguments[0].input.Body, edited);
    const { url, body } = requests.pop()!;
    assert.match(body.prompt, /Edit the promotional graphic @Image1/);
    // Without a plan, broad requests must still be free to replace the original design.
    assert.match(body.prompt, /different idea, scene.*Design a new composition/);
    assert.ok(body.prompt.endsWith("Author's request: " + query));
    if (provider === "vercel") {
      assert.ok(url.endsWith("/images/edits"));
      assert.deepEqual(body.images, [{ image_url: references[0] }]);
    } else {
      assert.deepEqual(body.input_references, [{ type: "image_url", image_url: { url: references[0] } }]);
    }
  }
});

test("Promo Studio plans a new design for broad requests and preserves the original for narrow ones", async t => {
  mockImageStorage(t);
  const original = process.env;
  process.env = { ...original, NEWSLETTER_AI_PROVIDER: "openrouter", VITE_OPEN_ROUTER: "key", NEWSLETTER_V1_MODEL: "writer/model" };
  t.after(() => { process.env = original; });
  t.mock.method(console, "warn", () => {});
  const jpg = await sharp({ create: { width: 90, height: 60, channels: 3, background: "red" } }).jpeg().toBuffer();
  const image = "data:image/jpeg;base64," + jpg.toString("base64");
  const concept = "A rooftop at dusk with the headphones large on the left and the headline “LOUD SALE” at the top right.";
  let answer: unknown;
  let body: any;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    body = JSON.parse(String(init.body));
    if (!body.messages) return Response.json({ data: [{ b64_json: jpg.toString("base64") }] });
    return answer ? modelReply(JSON.stringify(answer)) : new Response("No image support", { status: 400 });
  });
  async function editPrompt(query: string, plan?: PromoPlan) {
    await generateNewsletterImages([{ slot: 0, query, promo: {
      revision: true, references: [image], format: "square", language: "en", plan,
    } }], imageLibrary, "key", {});
    assert.equal(body.input_references.length, 1);
    return body.prompt as string;
  }

  answer = { scope: "concept", concept };
  const broad = await planPromoEdit("Try a different idea", image, "square", "es");
  assert.deepEqual(broad, answer);
  assert.equal(body.messages[1].content[1].image_url.url, image);
  assert.match(body.messages[1].content[0].text, /Try a different idea.*square \(1:1\).*Spanish/);
  const redesign = await editPrompt("Try a different idea", broad);
  assert.match(redesign, /from scratch/);
  assert.match(redesign, /Do not reuse the background, layout/);
  assert.ok(redesign.includes(concept) && redesign.includes("Try a different idea"));

  answer = { scope: "detail" };
  const uploads = ["data:image/png;base64,AAAA", "data:image/jpeg;base64,BBBB"];
  const narrow = await planPromoEdit("Change the headline", image, "square", "es", undefined, uploads);
  assert.deepEqual(body.messages[1].content.slice(1).map((part: any) => part.image_url.url), [image, ...uploads]);
  assert.deepEqual(narrow, answer);
  const edit = await editPrompt("Change the headline", narrow);
  assert.match(edit, /Keep the rest of @Image1 exactly as it is/);
  assert.doesNotMatch(edit, /new composition|from scratch/);

  // A planner classifying the old polish shortcut as a spacing edit used to lock the layout.
  for (const request of [polishDesign, "Polish design", newDesign]) {
    const forced = await planPromoEdit(request, image, "square", "en");
    assert.equal(forced?.scope, "concept");
    assert.equal(JSON.parse(body.messages[1].content[0].text).requiredScope, "concept");
    assert.match(await editPrompt(request, forced), /from scratch/);
  }

  // An unusable plan or a model without vision must not block the edit.
  for (answer of [{ scope: "concept" }, undefined]) {
    assert.equal(await planPromoEdit("Try a different idea", image, "square", "es"), undefined);
    assert.equal((await planPromoEdit(polishDesign, image, "square", "es"))?.scope, "concept");
  }
  await assert.rejects(planPromoEdit("Try a different idea", image, "square", "es", AbortSignal.abort()));
});

test("Promo Studio drops unchanged copies and separates product references from the old layout", async t => {
  const storage = mockImageStorage(t);
  const previous = process.env;
  process.env = { ...previous, NEWSLETTER_AI_PROVIDER: "openrouter" };
  t.after(() => { process.env = previous; });
  const jpg = await sharp({ create: { width: 600, height: 400, channels: 3, background: "red" } })
    .composite([{ input: { create: { width: 300, height: 200, channels: 3, background: "blue" } }, left: 300, top: 100 }])
    .jpeg().toBuffer();
  const image = "data:image/jpeg;base64," + jpg.toString("base64");
  let output = jpg;
  let body: any;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    body = JSON.parse(String(init.body));
    return Response.json({ data: [{ b64_json: output.toString("base64") }] });
  });
  const runEdit = (plan: PromoPlan, uploads: string[] = []) => generateNewsletterImages([{ slot: 0, query: polishDesign,
    promo: { revision: true, format: "landscape", references: [image, ...uploads], language: "en", plan } }], imageLibrary, "key", {});
  const plan: PromoPlan = { scope: "concept", concept: "Put the blue product on the left of the graphic.", productBox: [500, 250, 1000, 750] };
  assert.equal((await runEdit(plan)).unchanged, true);
  const crop = await sharp(Buffer.from(body.input_references[0].image_url.url.split(",")[1], "base64")).metadata();
  assert.deepEqual([crop.width, crop.height], [300, 200]);
  output = await sharp(jpg).jpeg({ quality: 80 }).toBuffer();
  assert.equal((await runEdit(plan)).unchanged, true);
  output = await sharp(jpg).composite([{ input: { create: { width: 28, height: 20, channels: 3, background: "black" } }, left: 70, top: 40 }]).jpeg().toBuffer();
  assert.equal((await runEdit(plan)).unchanged, true);
  assert.equal(storage.mock.callCount(), 0);
  assert.equal((await runEdit({ scope: "detail" })).photos.length, 1);
  assert.equal(body.input_references[0].image_url.url, image);
  output = await sharp(jpg).flop().jpeg().toBuffer();
  assert.equal((await runEdit(plan)).photos.length, 1);
  assert.equal((await runEdit({ ...plan, productBox: null })).photos.length, 1);
  assert.equal(body.input_references, undefined);
  assert.doesNotMatch(body.prompt, /@Image1/);
  assert.equal(storage.mock.callCount(), 3);

  const logo = await promoReference(await sharp({ create: { width: 50, height: 50, channels: 4, background: "transparent" } })
    .composite([{ input: { create: { width: 20, height: 20, channels: 3, background: "white" } } }]).png().toBuffer());
  assert.match(logo, /^data:image\/png;base64,/);
  assert.ok((await sharp(Buffer.from(logo.split(",")[1], "base64")).metadata()).hasAlpha);
  const uploads = [logo, await promoReference(output)];
  for (const provider of ["openrouter", "vercel"]) {
    process.env.NEWSLETTER_AI_PROVIDER = provider;
    for (const edit of [{ scope: "detail" }, plan, { ...plan, productBox: null }] as const) {
      assert.equal((await runEdit(edit, uploads)).photos.length, 1);
      const urls = provider === "vercel" ? body.images.map((item: any) => item.image_url)
        : body.input_references.map((item: any) => item.image_url.url);
      assert.deepEqual(urls.slice(-2), uploads);
      assert.match(body.prompt, /logo is supplied, use it as-is/);
      if (edit.scope === "concept" && edit.productBox === null) {
        assert.equal(urls.length, 2);
        assert.match(body.prompt, /reference 1 = @Image1, reference 2 = @Image2/);
        assert.doesNotMatch(body.prompt, /Do not reuse the background|@Image3/);
      } else {
        assert.equal(urls.length, 3);
        assert.equal(urls[0] === image, edit.scope === "detail");
        assert.match(body.prompt, /reference 1 = @Image2, reference 2 = @Image3/);
      }
    }
  }
});

test("V3 generates and hosts images with the selected newsletter provider and keeps successful slots", async t => {
  const upload = mockImageStorage(t);
  const original = process.env;
  process.env = { ...original };
  t.after(() => { process.env = original; });
  const png = await sharp({ create: { width: 20, height: 10, channels: 3, background: "blue" } })
    .png().toBuffer();
  const calls: { url: string; key: string | null; body: any }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    calls.push({ url, key: new Headers(init.headers).get("authorization"), body });
    if (body.messages) {
      const { current } = JSON.parse(body.messages[1].content);
      return reply(current?.html ?? '<p>Books</p><img data-photo="Dark shelves"><img data-photo="A blue book, on a warm oak table." alt="Blue book">');
    }
    if (body.prompt.includes("Dark shelves")) return new Response(null, { status: 429 });
    return Response.json({ data: [{ b64_json: png.toString("base64") }] });
  });
  for (const [provider, base, setting, model] of [
    ["openrouter", "https://openrouter.ai/api/v1", "meta/muse-image-2", "meta/muse-image-2"],
    ["vercel", "https://ai-gateway.vercel.sh/v1", "meta/muse-image-2", "meta/muse-image-2.0"],
    ["openrouter", "https://openrouter.ai/api/v1", "another/image", "another/image"],
  ]) {
    process.env.NEWSLETTER_AI_PROVIDER = provider;
    process.env.NEWSLETTER_IMAGE_MODEL = setting;
    calls.length = 0;
    const stages: string[] = [];
    const previews: ImageProgress[] = [];
    const direction = setting === "another/image" ? "" : "Soft watercolor, no people";
    const input = v3GenerationSchema.parse({ prompt: "Show books", generateImages: true,
      imageDirection: "  " + direction + "  ", imageLibrary: { tenantId: "spoof" } });
    const draft = await generateNewsletterV3({ imageLibrary, ...input }, "text-model", "test-key", {
      signal: new AbortController().signal, report: stage => stages.push(stage),
      images(event) {
        if (!previews.length) assert.equal(calls.length, 1);
        v3EventSchema.parse({ images: event });
        previews.push(event);
      },
    });
    assert.deepEqual(stages, ["writing", "checking"]);
    const first = previews[0].update;
    assert.ok("layout" in first);
    assert.match(first.layout, /data-pending-image="0".*data-pending-image="1"/);
    assert.doesNotMatch(first.layout, /data-photo|Dark shelves/);
    assert.equal(safeV3Document.parse({ editor: "v3", html: first.layout }).html, "<p>Books</p>");
    assert.equal(previews[0].draft.html, "<p>Books</p>");
    assert.equal(previews.length, 3);
    assert.equal(previews.at(-1)!.draft.html, draft.html);
    assert.equal(calls.length, 3);
    assert.equal(calls[0].body.model, "text-model");
    assert.match(calls[0].body.messages[0].content, /AI-generated images/);
    assert.doesNotMatch(JSON.stringify(calls[0].body), /Soft watercolor/);
    assert.doesNotMatch(JSON.stringify(previews), /Soft watercolor/);
    for (const call of calls.slice(1)) {
      assert.equal(call.url, base + "/images/generations");
      assert.equal(call.key, "Bearer test-key");
      assert.equal(call.body.model, model);
      assert.equal(call.body.n, 1);
      assert.match(call.body.prompt, /Dark shelves|A blue book/);
      if (direction) assert.ok(call.body.prompt.endsWith(direction));
      else assert.doesNotMatch(call.body.prompt, /visual direction/);
    }
    const object = upload.mock.calls.at(-1)!.arguments[0].input;
    assert.match(object.Key, /^newsletter-images\/tenant\/generated\/[a-f0-9]{64}\/[\w-]+\.(jpg|png)$/);
    if (setting === "another/image") {
      assert.equal(object.ContentType, "image/jpeg");
      assert.equal((await sharp(object.Body).metadata()).format, "jpeg");
    } else {
      assert.equal(object.ContentType, "image/png");
      assert.deepEqual(object.Body, png);
    }
    assert.equal("photosUnavailable" in draft && draft.photosUnavailable, true);
    assert.ok(draft.html.includes("https://assets.example.org/" + object.Key));
    assert.match(draft.html, /alt="Blue book"/);
    assert.doesNotMatch(draft.html, /data-photo|base64|Dark shelves/);
    const saved = safeV3Document.parse({ editor: "v3", html: draft.html });
    assert.equal((await run({ prompt: "Keep the image", current: draft })).html, saved.html);
    assert.equal(calls.length, 4);
  }
  assert.equal(upload.mock.callCount(), 3);
});

test("V3 generates full ad images with author-supplied names and prices while keeping live offer text", async t => {
  const upload = mockImageStorage(t);
  const input = v3GenerationSchema.parse({ promotion: true, generateImages: true, imageDirection: "Neon track",
    theme: "roast", offer: { kind: "product", items: [
      { name: "Nike running shoes", price: "$119.99", details: "Green", link: "shop.example.org/shoes" },
      { name: "Cap & visor" },
    ] } });
  const png = await sharp({ create: { width: 120, height: 90, channels: 3, background: "blue" } }).png().toBuffer();
  const prompts: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (body.messages) {
      const { templateHtml } = JSON.parse(body.messages[1].content);
      assert.match(templateHtml, /data-item="1".*data-item="2"/s);
      assert.doesNotMatch(templateHtml, /Cover photo/);
      assert.match(body.messages[0].content, /AI-generated ads/);
      return reply(`<img data-item="2" data-photo="Red cap" data-price="$2"><p>Cap &amp; visor</p>
        <img data-item="1" data-photo="Green shoe mid-stride" alt="Wrong price $10" width="40" style="height:40px">
        <p>Nike running shoes $119.99</p><a href="https://shop.example.org/shoes">Shop</a>`);
    }
    prompts.push(body.prompt);
    return Response.json({ data: [{ b64_json: png.toString("base64") }] });
  });
  const previews: ImageProgress[] = [];
  const result = await generateNewsletterV3({ imageLibrary, ...input }, "text-model", "key", {
    signal: new AbortController().signal, report() {}, images: event => previews.push(event),
  });
  assert.equal(prompts.length, 2);
  assert.match(prompts[0], /Cap & visor/);
  assert.match(prompts[1], /Nike running shoes.*Green shoe mid-stride.*Neon track/s);
  assert.doesNotMatch(prompts.join(" "), /shop\.example/);
  assert.equal(upload.mock.callCount(), 2);
  for (const call of upload.mock.calls) {
    const composite = sharp(call.arguments[0].input.Body);
    const { width, height, format } = await composite.metadata();
    assert.equal(format, "png");
    assert.deepEqual([width, height], [1200, 900]);
    // White lettering is composited even though the provider returned solid blue.
    const { channels } = await composite.stats();
    assert.ok(channels[0].max > 240);
  }
  assert.equal(result.missingDetails, undefined);
  assert.match(result.html, /alt="Cap &amp; visor"/);
  assert.match(result.html, /alt="Nike running shoes — \$119\.99"/);
  assert.match(result.html, /<p>Nike running shoes \$119\.99<\/p>/);
  assert.doesNotMatch(result.html, /data-item|data-photo|data-price|Wrong price|40px/);
  assert.equal(previews.at(-1)?.draft.html, result.html);
  assert.equal(safeV3Document.parse({ editor: "v3", html: result.html }).html, result.html);
});

test("prompt-only ads use literal amounts including currency and decimal punctuation", () => {
  const prompt = "Feature Nike running shoes ($119.99) and socks for €12,50.";
  const resolve = (name: string, price: string) => adForImage({ "data-name": name, "data-price": price }, prompt);
  assert.deepEqual(resolve("Nike running shoes", "$119.99"), { name: "Nike running shoes", price: "$119.99" });
  assert.equal(resolve("socks", "€12,50")?.price, "€12,50");
  assert.equal(resolve("socks", "€12")?.price, undefined);
  assert.equal(resolve("socks", "$9.99")?.price, undefined);
});

test("prompt-only ads omit invented amounts and skip unknown offers without shifting the other images", async t => {
  mockImageStorage(t);
  const input = v3GenerationSchema.parse({ promotion: true, generateImages: true, prompt: "Offer a massage for $129.99" });
  const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: "green" } }).png().toBuffer();
  const calls = t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (body.messages) return reply('<p>Massage for $129.99</p><img data-photo="Spa" data-name="Unknown"><img data-photo="Relaxing spa" data-name="massage" data-price="$12">');
    return Response.json({ data: [{ b64_json: png.toString("base64") }] });
  });
  const result = await generateNewsletterV3({ imageLibrary, ...input }, "text-model", "key");
  assert.equal(calls.mock.callCount(), 2);
  assert.equal(result.photosUnavailable, true);
  assert.match(result.html, /alt="massage"/);
  assert.doesNotMatch(result.html, /Unknown|data-photo/);
});

test("AI images are only requested for new drafts with image placeholders", async t => {
  const input = { prompt: "Text only", generateImages: true };
  assert.equal(v3GenerationSchema.safeParse({ ...input, imageDirection: "a".repeat(601) }).success, false);
  assert.equal(v3GenerationSchema.safeParse({ prompt: "Show books", imageDirection: "Warm lighting" }).success, false);
  const current = { ...meta, html: "<p>Books</p>" };
  assert.equal(v3GenerationSchema.safeParse({ ...input, current }).success, false);
  assert.equal(v3GenerationSchema.safeParse({ ...input, promotion: true }).success, true);
  assert.equal(v3GenerationSchema.safeParse({ ...input, promotion: true, current }).success, false);
  const fetch = t.mock.method(globalThis, "fetch", async () => reply(current.html));
  assert.deepEqual(await run(input), current);
  assert.equal(fetch.mock.callCount(), 1);
});

test("stopping image creation aborts the request and prevents uploads", async t => {
  const upload = mockImageStorage(t);
  const controller = new AbortController();
  const previews: ImageProgress[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/chat/completions")) return reply('<p>Books</p><img data-photo="Books on a shelf">');
    controller.abort();
    init.signal!.throwIfAborted();
  });
  const input = v3GenerationSchema.parse({ prompt: "Show books", generateImages: true });
  await assert.rejects(generateNewsletterV3({ ...input, imageLibrary }, "model", "key", {
    signal: controller.signal, report() {}, images: event => previews.push(event),
  }), { name: "AbortError" });
  assert.equal(previews.length, 1);
  assert.equal(previews[0].draft.html, "<p>Books</p>");
  assert.equal(upload.mock.callCount(), 0);
});

test("Muse WebP originals retain transparency and bytes through the library, and invalid images are rejected", async t => {
  const storage = mockImageStorage(t);
  const webp = await sharp({ create: { width: 1600, height: 800, channels: 4, background: "transparent" } }).webp().toBuffer();
  let output = webp;
  t.mock.method(globalThis, "fetch", async () => Response.json({ data: [{ b64_json: output.toString("base64") }] }));
  const generate = () => generateNewsletterImages([{ slot: 0, query: "A bottle", picture: { format: "landscape" } }], imageLibrary, "key", {});
  const { photos } = await generate();
  const name = photos[0].src.split("/").pop()!;
  assert.match(name, /\.webp$/);
  const saved = storage.mock.calls[0].arguments[0].input;
  assert.equal(saved.ContentType, "image/webp");
  assert.deepEqual(saved.Body, webp);
  output = Buffer.from("not a valid image");
  assert.deepEqual((await generate()).photos, []);
  assert.equal(storage.mock.callCount(), 1);
  storage.mock.mockImplementation(async () => ({ Body: { transformToByteArray: async () => saved.Body } }));
  const image = await downloadGeneratedImage(imageLibrary, name);
  assert.deepEqual(image, { data: webp, extension: "webp", contentType: "image/webp" });
  assert.equal(await deleteGeneratedImage(imageLibrary, name), true);
});

test("generated downloads accept only library filenames and rebuild the owner path", async t => {
  const storage = mockImageStorage(t);
  const src = await saveGeneratedImage(imageLibrary, Buffer.from("result"));
  const name = src.split("/").pop()!;
  const key = storage.mock.calls[0].arguments[0].input.Key;
  for (const invalid of ["../" + name, key, "upload.jpg", name + ".png"])
    assert.equal(await downloadGeneratedImage(imageLibrary, invalid), undefined);
  assert.equal(storage.mock.callCount(), 1);
  storage.mock.mockImplementation(async () => ({ Body: { transformToByteArray: async () => Buffer.from("result") } }));
  assert.equal((await downloadGeneratedImage(imageLibrary, name))?.data.toString(), "result");
  assert.equal(storage.mock.calls.at(-1)!.arguments[0].input.Key, key);
  for (const other of [{ tenantId: "other" }, { userId: "another" }, { shopId: "another" }]) {
    await downloadGeneratedImage({ ...imageLibrary, ...other }, name);
    assert.notEqual(storage.mock.calls.at(-1)!.arguments[0].input.Key, key);
  }
});

test("generated image deletion targets only one filename within the current library", async t => {
  const storage = mockImageStorage(t);
  const src = await saveGeneratedImage(imageLibrary, Buffer.from("result"));
  const name = src.split("/").pop()!;
  const key = storage.mock.calls[0].arguments[0].input.Key;
  for (const invalid of ["", "../" + name, key, src, "upload.jpg", name + ".png"]) {
    assert.equal(await deleteGeneratedImage(imageLibrary, invalid), false);
  }
  assert.equal(storage.mock.callCount(), 1);
  assert.equal(await deleteGeneratedImage(imageLibrary, name), true);
  const command = storage.mock.calls[1].arguments[0];
  assert.equal(command.constructor.name, "DeleteObjectCommand");
  assert.equal(command.input.Key, key);
  for (const other of [{ tenantId: "other" }, { userId: "other" }, { shopId: "another" }, { shopId: null }]) {
    await deleteGeneratedImage({ ...imageLibrary, ...other }, name);
    assert.notEqual(storage.mock.calls.at(-1)!.arguments[0].input.Key, key);
  }
  storage.mock.mockImplementation(async () => { throw new Error("storage unavailable"); });
  await assert.rejects(deleteGeneratedImage(imageLibrary, name), /storage unavailable/);
});

test("generated image history is newest first, scoped per author, tenant and shop and excludes uploads", async t => {
  const storage = mockImageStorage(t);
  const now = t.mock.method(Date, "now", () => 100);
  const old = await saveGeneratedImage(imageLibrary, Buffer.from("old"));
  now.mock.mockImplementation(() => 200);
  const latest = await saveGeneratedImage(imageLibrary, Buffer.from("new"), "png");
  const contents = storage.mock.calls.map(call => call.arguments[0].input.Key).sort()
    .concat(["newsletter-images/tenant/upload.jpg"])
    .map(Key => ({ Key, LastModified: new Date(200) }));
  storage.mock.mockImplementation(async () => ({ Contents: contents, NextContinuationToken: "page2" }));
  const page = await listGeneratedImages(imageLibrary);
  assert.deepEqual(page.images.map(image => image.src), [latest, old]);
  assert.equal(page.nextCursor, "page2");
  for (const other of [{ tenantId: "other" }, { userId: "another" }, { shopId: "another" }, { shopId: null }]) {
    assert.deepEqual((await listGeneratedImages({ ...imageLibrary, ...other }, page.nextCursor)).images, []);
    assert.equal(storage.mock.calls.at(-1)!.arguments[0].input.ContinuationToken, "page2");
  }
});
