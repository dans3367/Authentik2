import assert from "node:assert/strict";
import test from "node:test";
import { v3GenerationSchema } from "../shared/newsletterV3";
import { newsletterThemes } from "../shared/newsletterV2";
import { safeV3Document } from "../server/utils/newsletterHtml";
import { readEditorDocument } from "../server/utils/newsletterV1";
import { generateNewsletterV3 } from "../server/utils/newsletterV3";

const meta = { title: "Bookshop update", subject: "New on the shelf" };
const run = (input: unknown) => generateNewsletterV3(v3GenerationSchema.parse(input), "test-model", "test-key");
const reply = (html: string, finish_reason = "stop") => Response.json({
  choices: [{ finish_reason, message: { content: JSON.stringify({ ...meta, html }) } }],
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
    templates.add(request.templateHtml);
    return reply("<p>Books</p>");
  });
  for (const theme of newsletterThemes) await run({ theme, prompt: "Write about books" });
  assert.equal(templates.size, newsletterThemes.length);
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

test("truncation, invented destinations, and malformed output cannot replace the draft", async t => {
  const current = { ...meta, html: "<p>Original</p>" };
  let response: Response;
  t.mock.method(globalThis, "fetch", async () => response);
  for (response of [reply("<p>Partial</p>", "length"), reply("Bad"), reply('<a href="https://invented.test">Shop</a>'),
    reply('<img src="https://invented.test"><p>Book</p>'), reply("<script>bad()</script>")]) {
    await assert.rejects(run({ prompt: "Make this blue", current }));
  }
  assert.equal(current.html, "<p>Original</p>");
});

test("stock photo placeholders resolve once and persist through subsequent revisions", async t => {
  const old = process.env.UNSPLASH_ACCESS_KEY;
  process.env.UNSPLASH_ACCESS_KEY = "test";
  t.after(() => {
    if (old === undefined) delete process.env.UNSPLASH_ACCESS_KEY;
    else process.env.UNSPLASH_ACCESS_KEY = old;
  });
  let searches = 0;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (new URL(url).hostname === "openrouter.ai") {
      const { current } = JSON.parse(JSON.parse(String(init.body)).messages[1].content);
      return reply(current?.html ?? '<p>Books</p><img data-photo="book shelves" style="width:100%">');
    }
    searches++;
    return Response.json({ results: [{
      id: "books", alt_description: "Books & shelves",
      urls: { regular: "https://images.unsplash.com/photo-books?a=1&b=2" },
      user: { name: "Books", links: { html: "https://unsplash.com/@books" } },
    }] });
  });
  const first = await run({ prompt: "Show books" });
  assert.match(first.html, /src="https:\/\/images.unsplash.com\/photo-books\?a=1&amp;b=2"/);
  assert.match(first.html, /alt="Books &amp; shelves"/);
  assert.doesNotMatch(first.html, /data-photo/);
  assert.equal((await run({ prompt: "Keep the photo", current: first })).html, first.html);
  assert.equal(searches, 1);
});
