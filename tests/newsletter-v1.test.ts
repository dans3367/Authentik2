import assert from "node:assert/strict";
import test from "node:test";
import {
  blockTypes, documentSchema, insertBlock, missingContent, moveBlock, removeBlock, template, updateBlock,
} from "../shared/newsletterV1";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";
import { applyEdits, editWithOpenRouter } from "../server/utils/newsletterV1Edits";

test("version marker distinguishes v1 from Puck and Notion and validates the block order", () => {
  for (const input of [undefined, "{}", '{"notionHtml":""}', '{"root":{"props":{}},"content":[]}']) {
    assert.equal(readEditorDocument(input), undefined);
  }
  const doc = template();
  assert.deepEqual(readEditorDocument(JSON.stringify(doc)), doc);
  assert.throws(() => readEditorDocument(JSON.stringify({ ...doc, order: [doc.order[1], doc.order[1]] })));
  assert.throws(() => documentSchema.parse({ ...doc, order: [] }));
});

test("blocks reorder immutably, round-trip through JSON, and render in display order", async () => {
  const start = insertBlock(template("Blank"), "Heading", { text: "Last" });
  const added = insertBlock(start, "Text", { text: "First" });
  const doc = moveBlock(added, added.order[1], 0);
  assert.deepEqual(removeBlock(doc, doc.order[0]), start);
  const restored = readEditorDocument(JSON.stringify(doc));
  assert.ok(restored?.editor === "v1");
  const html = await renderNewsletterV1(restored);
  assert.ok(html.includes("First") && html.indexOf("First") < html.indexOf("Last"));
  assert.match(html, /role="presentation"/);
  assert.doesNotMatch(html, /<(html|head|body|link)\b|<!doctype|contenteditable/i);
});

test("email components escape text, preserve inline emphasis, columns, images, and links", async () => {
  let doc = template("Blank");
  for (const type of blockTypes) doc = insertBlock(doc, type);
  const [heading, paragraph, button, image] = doc.order;
  doc = updateBlock(doc, heading, { text: "<script>hello</script>" });
  doc = updateBlock(doc, paragraph, { text: "Hello", rich: {
    type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello", marks: [{ type: "bold" }] }] }],
  } });
  assert.ok(missingContent(doc));
  doc = updateBlock(doc, button, { href: "https://example.com/read" });
  doc = updateBlock(doc, image, { src: "https://example.com/p.png", alt: "Portrait" });
  assert.equal(missingContent(doc), undefined);
  const html = await renderNewsletterV1(doc);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<strong>Hello<\/strong>/);
  assert.match(html, /href="https:\/\/example.com\/read"/);
  assert.match(html, /alt="Portrait"/);
  assert.match(html, /First column.*Second column.*Product name/s);
  assert.doesNotMatch(html, /<script|<link|contenteditable/i);
  const rewritten = updateBlock(doc, paragraph, { text: "Goodbye" });
  assert.equal(rewritten.elements[paragraph].props.rich, undefined);
  assert.doesNotMatch(await renderNewsletterV1(rewritten), /<strong>Hello/);
});

test("product grids keep three independent cards in one email row after editing and saving", async () => {
  const start = insertBlock(template("Blank"), "ProductGrid");
  const [key] = start.order;
  const items = start.elements[key].props.products!;
  assert.equal(items.length, 3);
  const edited = updateBlock(start, key, { products: [{}, {
    text: "Travel mug", src: "https://example.com/mug.png", alt: "Blue mug", href: "https://example.com/mug",
  }, {}] });
  const next = applyEdits(edited, { edits: [
    { action: "update", key, props: { products: [{}, { price: "$35" }, {}] } },
  ] });
  const saved = readEditorDocument(JSON.stringify(next))!;
  assert.ok(saved.editor === "v1");
  assert.equal(missingContent(saved), undefined);
  assert.deepEqual(saved.elements[key].props.products, [
    items[0], { ...edited.elements[key].props.products![1], price: "$35" }, items[2],
  ]);
  assert.equal(items[1].text, "Product 2");
  const html = await renderNewsletterV1(saved);
  assert.match(html, /table-layout:fixed/);
  const rows = html.split(/<\/?tr\b/);
  assert.ok(rows.some(row => row.match(/<td width="33\.33%"/g)?.length === 3));
  assert.match(html, /Product 1.*Travel mug.*\$35.*Product 3/s);
  assert.ok(html.includes('href="https://example.com/mug"'));
  assert.ok(html.includes('src="https://example.com/mug.png"'));
  assert.ok(html.includes('alt="Blue mug"'));
});

test("product grids reject incorrect card counts, unsafe links and missing names", () => {
  const doc = insertBlock(template("Blank"), "ProductGrid");
  const [key] = doc.order;
  for (const products of [undefined, [{}, {}], [{}, {}, {}, {}], [{}, { href: "javascript:alert(1)" }, {}],
    [{ src: "data:image/png;base64,abc" }, {}, {}]]) {
    assert.throws(() => documentSchema.parse(updateBlock(doc, key, { products })));
  }
  assert.ok(missingContent(updateBlock(doc, key, { products: [{}, {}, { text: " " }] })));
});

test("invalid URLs, invalid references and partial AI plans cannot corrupt a draft", async () => {
  const doc = template();
  const key = doc.order[1];
  await assert.rejects(renderNewsletterV1(updateBlock(doc, key, { href: "javascript:alert(1)" })));
  assert.throws(() => applyEdits(doc, { edits: [
    { action: "remove", key }, { action: "update", key: "b_unknown", props: { text: "Invalid" } },
  ] }));
  assert.equal(doc.elements[key].props.text, "A note from our team");
  const changed = applyEdits(doc, { edits: [{ action: "update", key, props: { text: "Winter" } }] });
  assert.deepEqual(changed, updateBlock(doc, key, { text: "Winter" }));
});

test("OpenRouter uses the configured model and applies a validated edit", async t => {
  const doc = template();
  const key = doc.order[0];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
    const body = JSON.parse(String(init.body));
    assert.equal(body.model, "openai/gpt-6.1-terra");
    assert.equal(JSON.parse(body.messages[1].content).blocks[0].key, key);
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer test-key");
    const answer = { edits: [{ action: "insert", type: "Text", index: 0, props: { text: "Hello!" } }] };
    return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] });
  });
  const next = await editWithOpenRouter(doc, "Insert a greeting", "openai/gpt-6.1-terra", "test-key");
  assert.equal(next.elements[next.order[0]].props.text, "Hello!");
  assert.deepEqual(next.order.slice(1), doc.order);
});

test("links imported from v3 stay inline and only accept safe destinations", async () => {
  function linked(href: string) {
    return insertBlock(template("Blank"), "Text", { text: "Read our news today", rich: {
      type: "doc", content: [{ type: "paragraph", content: [
        { type: "text", text: "Read " },
        { type: "text", text: "our news", marks: [{ type: "link", attrs: { href } }, { type: "bold" }] },
        { type: "text", text: " today" },
      ] }],
    } });
  }
  for (const href of ["https://example.com/news", "mailto:news@example.com", "tel:+123456789"]) {
    const doc = linked(href);
    assert.deepEqual(readEditorDocument(JSON.stringify(doc)), doc);
    const html = await renderNewsletterV1(doc);
    assert.ok(html.includes(`href="${href}"`));
    assert.match(html, /Read .*our news.* today/s);
  }
  for (const href of ["javascript:alert(1)", "data:text/html,bad", "//example.com", ""]) {
    assert.equal(documentSchema.safeParse(linked(href)).success, false);
  }
});

test("imported designs keep their own markup between ordinary blocks and are sanitized on save", async () => {
  const body = '<section style="display:flex" onclick="bad()"><p>Design</p><script>bad()</script></section>';
  let doc = insertBlock(template("Blank"), "Heading", { text: "Before" });
  doc = insertBlock(doc, "Design", { html: body });
  doc = insertBlock(doc, "Text", { text: "After" });
  const saved = readEditorDocument(JSON.stringify(doc));
  assert.ok(saved?.editor === "v1");
  assert.doesNotMatch(JSON.stringify(saved), /onclick|script|bad\(/);
  const html = await renderNewsletterV1(doc);
  assert.match(html, /Before.*<section style="display:flex"><p>Design<\/p><\/section>.*After/s);
  assert.equal(html, await renderNewsletterV1(saved));
  assert.throws(() => readEditorDocument(JSON.stringify(updateBlock(doc, doc.order[1], { html: "<script>bad()</script>" }))));
  assert.throws(() => applyEdits(doc, { edits: [{ action: "remove", key: doc.order[1] }] }));
});
