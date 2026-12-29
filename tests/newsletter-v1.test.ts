import assert from "node:assert/strict";
import test from "node:test";
import {
  blockTypes, documentSchema, insertBlock, missingContent, missingPreviewContent, moveBlock, removeBlock, template, updateBlock,
} from "../shared/newsletterV1";
import { promotionSnapshot } from "../shared/promotionEmail.server";
import { PROMOTION_TEMPLATES } from "../shared/promotionTemplates";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";
import { createCompanySchema, updateCompanySchema } from "../shared/companySchemas";
import { profileLinks } from "../shared/socialLinks";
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
  doc = updateBlock(doc, doc.order[blockTypes.indexOf("AiPromo")], { src: "https://example.com/promo.jpg" });
  doc = updateBlock(doc, doc.order[blockTypes.indexOf("Offer")], { text: "April offer" });
  doc = updateBlock(doc, doc.order[blockTypes.indexOf("SocialLinks")], {
    socialLinks: [{ platform: "instagram", href: "https://instagram.com/example" }],
  });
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

test("test emails allow unfinished destinations while Ready still requires them", async () => {
  const doc = template();
  const button = doc.order.find(key => doc.elements[key].type === "Button")!;
  assert.equal(missingPreviewContent(doc), undefined);
  assert.match(missingContent(doc)!, /Read the story.*Button URL/);
  assert.match(missingPreviewContent(updateBlock(doc, button, { text: " " }))!, /label/);
  assert.match(missingPreviewContent(insertBlock(doc, "Image"))!, /image/);
  assert.match(missingPreviewContent(template("Blank"))!, /content/);
  assert.equal(missingContent(updateBlock(doc, button, { href: "https://example.org" })), undefined);
  assert.throws(() => documentSchema.parse(updateBlock(doc, button, { href: "javascript:alert(1)" })));

  const design = insertBlock(template("Blank"), "Design", { html: '<div><a href="">Details</a></div>' });
  assert.equal(missingPreviewContent(design), undefined);
  assert.match(missingContent(design)!, /Link URL/);
  assert.doesNotMatch(await renderNewsletterV1(design), /href=/);
});

test("AI Promo requires a finished image and works as a standalone linked email", async () => {
  const start = insertBlock(template("Blank"), "AiPromo");
  assert.match(missingContent(start)!, /AI Promo/);
  const doc = updateBlock(start, start.order[0], {
    src: "https://example.com/promo.jpg", alt: "Spring sale", href: "https://example.com/sale",
  });
  assert.equal(missingContent(doc), undefined);
  const html = await renderNewsletterV1(doc);
  assert.match(html, /href="https:\/\/example.com\/sale".*alt="Spring sale".*promo.jpg/s);
  assert.throws(() => applyEdits(doc, { edits: [{ action: "insert", type: "AiPromo" }] }));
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

test("native blocks inside a design are validated, rendered in place and copied independently", async () => {
  const doc = insertBlock(template("Blank"), "Design", {
    html: '<section onclick="bad()"><p>First</p><p>Last</p></section>',
  });
  const [design] = doc.order;
  const withButton = insertBlock(doc, "Button");
  const key = withButton.order.pop()!;
  const slot = `<div data-v1-block="${key}"></div>`;
  const placed = updateBlock(withButton, design, { html: doc.elements[design].props.html!.replace("<p>Last", slot + "<p>Last") });
  assert.match(missingContent(placed)!, /destination/);
  const complete = updateBlock(placed, key, { href: "https://example.org", text: "Get <started>" });
  const copy = insertBlock(complete, "Design", complete.elements[design].props);
  const saved = readEditorDocument(JSON.stringify(copy));
  assert.ok(saved?.editor === "v1");
  assert.equal(Object.keys(saved.elements).length, 4);
  const changed = applyEdits(saved, { edits: [{ action: "update", key, props: { text: "Changed" } }] });
  assert.throws(() => applyEdits(saved, { edits: [{ action: "remove", key }] }));
  const html = await renderNewsletterV1(changed);
  assert.match(html, /First.*Changed.*Last.*First.*Get &lt;started&gt;.*Last/s);
  assert.doesNotMatch(html, /data-v1-block|onclick|bad\(/);
  const remaining = removeBlock(changed, design);
  assert.equal(Object.keys(remaining.elements).length, 2);
  assert.doesNotMatch(await renderNewsletterV1(remaining), /Changed/);
  assert.equal(await renderNewsletterV1(removeBlock(placed, key)), await renderNewsletterV1(doc));
  for (const invalid of [
    updateBlock(placed, key, { href: "javascript:alert(1)" }),
    updateBlock(placed, design, { html: slot + slot }),
    updateBlock(placed, design, { html: "<script>" + slot + "</script><p>Hidden</p>" }),
    updateBlock(placed, design, { html: '<p>Unknown</p><div data-v1-block="b_unknown"></div>' }),
    updateBlock(placed, design, { html: slot + '<div data-v1-block="bad">Invalid</div>' }),
    { ...placed, order: [design, key] },
    { ...placed, elements: { ...placed.elements, [key]: doc.elements[design] } },
  ]) assert.throws(() => readEditorDocument(JSON.stringify(invalid)));
});

test("V1 style properties survive edits, saved drafts and the rendered HTML for standard content blocks", async () => {
  const src = "https://assets.example.org/newsletter-stock/tenant/pexels/1.jpg";
  const href = "https://example.com/shop";
  const photoCredit = { name: "Jo", profileUrl: "https://www.pexels.com/@jo" };
  let doc = insertBlock(template("Blank"), "Heading", { level: "h1", font: "Georgia", lineHeight: 145, paddingX: 28 });
  doc = insertBlock(doc, "Text", { text: "One\nTwo", list: "ol" });
  doc = insertBlock(doc, "Button", { href: "mailto:hello@example.org", buttonX: 27, buttonY: 11, buttonRadius: 31, fullWidth: true });
  doc = insertBlock(doc, "Image", { src, href, photoCredit, alt: "Cup", caption: "<Blue mug>", align: "right",
    imageWidth: 57, imageRadius: 14, imageRatio: "1/1", imageFit: "contain" });
  doc = insertBlock(doc, "Columns", { columnWidth: 35, gap: 36 });
  doc = insertBlock(doc, "Product", { src, imageWidth: 82, imageSide: "right", columnWidth: 42 });
  doc = insertBlock(doc, "ProductGrid", { cardRadius: 21, borderColor: "#223344" });
  const grid = doc.order.at(-1)!;
  doc = updateBlock(doc, grid, { products: [{}, { src, photoCredit, alt: "Other cup", imageWidth: 68, imageRatio: "auto" }, {}] });
  doc = insertBlock(doc, "Divider", { thickness: 4, lineStyle: "dashed", lineWidth: 73 });
  doc = insertBlock(doc, "Spacer", { height: 148 });
  const saved = readEditorDocument(JSON.stringify(doc));
  assert.ok(saved?.editor === "v1");
  assert.deepEqual(saved, doc);
  assert.equal(missingContent(saved), undefined);
  const html = await renderNewsletterV1(saved);
  assert.match(html, /<h1[^>]*font-family:Georgia[^>]*line-height:1.45/);
  assert.match(html, /padding:12px 28px/);
  assert.match(html, /<ol[^>]*><li>One<\/li><li>Two<\/li>/);
  assert.match(html, /<a[^>]*mailto:hello@example.org[^>]*display:block[^>]*padding:11px 27px[^>]*border-radius:31px/);
  assert.match(html, /<a[^>]*example.com\/shop[^>]*><img[^>]*width:57%[^>]*margin-left:auto[^>]*height:auto[^>]*aspect-ratio:1\/1[^>]*object-fit:contain[^>]*border-radius:14px/);
  assert.match(html, /&lt;Blue mug&gt;/);
  assert.match(html, /width="35%"[^>]*padding-right:18px/);
  assert.match(html, /Product name.*width="42%".*width="82%"/s);
  assert.match(html, /1px solid #223344;border-radius:21px/);
  assert.match(html, /width="68%"/);
  assert.doesNotMatch(html, /Photo by |pexels\.com\/@jo|>Pexels</);
  assert.match(html, /width:73%[^>]*border-top:4px dashed/);
  assert.match(html, /height:148px/);
  const replaced = applyEdits(saved, { edits: [
    { action: "update", key: saved.order[3], props: { src: "https://example.com/logo" } },
    { action: "update", key: grid, props: { products: [{}, { src: "" }, {}] } },
  ] });
  assert.equal(replaced.elements[saved.order[3]].props.photoCredit, undefined);
  assert.equal(replaced.elements[grid].props.products![1].photoCredit, undefined);
  assert.doesNotMatch(await renderNewsletterV1(replaced), /Other cup|alt="Cup"/);
  assert.equal(replaced.elements[grid].props.products![1].imageWidth, 68);
});

test("style controls accept bounded values and safe link destinations only", () => {
  const doc = insertBlock(template("Blank"), "Image");
  for (const patch of [{ imageWidth: 101 }, { imageRadius: -1 }, { imageRatio: "url(test)" }, { paddingX: 9999 },
    { lineStyle: "double" }, { font: "custom" }, { href: "javascript:alert(1)" }, { src: "mailto:x@y.com" }]) {
    assert.throws(() => documentSchema.parse(updateBlock(doc, doc.order[0], patch as any)));
  }
});

test("social profiles round-trip and render in the chosen spot with accessible PNGs or names", async () => {
  const company = createCompanySchema.parse({ name: "Studio", socialLinks: {
    facebook: "https://facebook.com/studio", instagram: "https://instagram.com/studio", tiktok: "", youtube: undefined,
  } });
  assert.deepEqual(Object.keys(company.socialLinks!).sort(), ["facebook", "instagram"]);
  const links = profileLinks(company.socialLinks);
  assert.equal(links.length, 2);
  const doc = insertBlock(template("Blank"), "SocialLinks", { socialLinks: links, iconSize: 40 });
  assert.equal(missingContent(doc), undefined);
  const [key] = doc.order;
  const reordered = updateBlock(doc, key, { socialLinks: [links[1], { ...links[0], href: "https://instagram.com/event" }] });
  assert.equal(company.socialLinks?.instagram, "https://instagram.com/studio");
  const saved = readEditorDocument(JSON.stringify(reordered));
  assert.deepEqual(saved, reordered);
  const html = await renderNewsletterV1(insertBlock(insertBlock(reordered, "Heading", { text: "Before" }, 0), "Text", { text: "After" }));
  assert.match(html, /Before.*href="https:\/\/facebook.com\/studio".*alt="Facebook".*href="https:\/\/instagram.com\/event".*After/s);
  assert.match(html, /src="https?:\/\/[^"]+\/images\/social\/instagram.png"/);
  assert.match(html, /width="40"/);
  assert.doesNotMatch(html, /<svg|tiktok|instagram.com\/studio/);
  const labels = await renderNewsletterV1(updateBlock(doc, key, { socialDisplay: "labels" }));
  assert.match(labels, /Instagram.*Facebook/s);
  assert.doesNotMatch(labels, /<img/);
  const both = await renderNewsletterV1(updateBlock(doc, key, { socialDisplay: "both" }));
  assert.match(both, /<img[^>]*alt="".*Instagram/s);
});

test("incomplete social blocks are draft-only and invalid URLs or platforms are rejected", async () => {
  const base = insertBlock(template(), "SocialLinks");
  const key = base.order.at(-1)!;
  const link = { platform: "linkedin", href: "https://linkedin.com/company/studio" } as const;
  for (const socialLinks of [[], [{ ...link, href: "" }]]) {
    const doc = updateBlock(base, key, { socialLinks });
    assert.match(missingContent(doc)!, /social profile/);
    assert.doesNotMatch(await renderNewsletterV1(doc), /linkedin.png|href=""/);
  }
  for (const href of ["javascript:alert(1)", "data:text/html,bad", "mailto:bad@example.org", "//example.org", "https://"]) {
    assert.throws(() => updateCompanySchema.parse({ name: "Studio", socialLinks: { linkedin: href } }));
    await assert.rejects(renderNewsletterV1(updateBlock(base, key, { socialLinks: [{ ...link, href }] })));
  }
  assert.throws(() => createCompanySchema.parse({ name: "Studio", socialLinks: { unknown: link.href } }));
  assert.throws(() => documentSchema.parse(updateBlock(base, key, { socialLinks: [link, link] })));
  assert.throws(() => documentSchema.parse(updateBlock(base, key, { socialLinks: undefined })));
});

test("an empty Offer is draft-only and custom copy is escaped", async () => {
  const doc = insertBlock(template("Blank"), "Offer");
  const [key] = doc.order;
  assert.match(missingContent(doc)!, /offer template/);
  assert.doesNotMatch(await renderNewsletterV1(doc), /Your offer|Properties/);
  const filled = updateBlock(doc, key, { text: "Lunch <deal>", detail: "Hi <script>alert(1)</script>\nEnjoy!", offerCode: "TWO&ONE" });
  assert.equal(missingContent(filled), undefined);
  const html = await renderNewsletterV1(filled);
  assert.match(html, /Lunch &lt;deal&gt;.*&lt;script&gt;.*<br>Enjoy!.*TWO&amp;ONE/s);
  assert.doesNotMatch(html, /<script>/);
});

test("a saved offer keeps its public content and theme through every layout and nested draft save", async () => {
  const source = {
    title: "20% off dinner", type: "sale", description: "Friday only", content: "<p>Enjoy!</p>",
    promotionalCodes: '["SECRET1","SECRET2"]', validTo: new Date("2030-02-01T04:59:00.000Z"),
    metadata: '{"designTemplate":"coupon","timeZone":"America/New_York","internal":"hidden"}',
  };
  assert.doesNotMatch(JSON.stringify(promotionSnapshot(source)), /SECRET|hidden/);
  const offer = promotionSnapshot({ ...source, promotionalCodes: '["DINE"]' }, "https://example.org/terms");
  offer.contentHtml += '<img src="x" onerror="alert(1)"><script>oops()</script>';
  const templateColors = { accent: "#84f0db", text: "#ffffff", background: "#10132c" };
  const first = insertBlock(template("Blank"), "Offer", { offer, templateColors });
  const [key] = first.order;
  const nested = { ...first, order: ["b_parent"], elements: { ...first.elements,
    b_parent: { type: "Design" as const, props: { html: '<div>Before<div data-v1-block="' + key + '"></div>After</div>' } },
  } };
  const saved = readEditorDocument(JSON.stringify(nested));
  assert.ok(saved?.editor === "v1");
  assert.doesNotMatch(JSON.stringify(saved), /onerror|oops/);
  assert.match(await renderNewsletterV1(saved), /data-promotion-template="coupon"/);
  for (const offerStyle of PROMOTION_TEMPLATES) {
    const changed = updateBlock(saved, key, { offerStyle });
    const html = await renderNewsletterV1(changed);
    assert.match(html, /Before.*DINE.*https:\/\/example.org\/terms.*After/s);
    assert.equal(html.split("DINE").length, 2);
    assert.match(html, /#84f0db/);
    assert.doesNotMatch(html, /SECRET|onerror|oops|data-v1-block/);
    if (offerStyle !== "classic") assert.match(html, /Valid until January 31, 2030/);
  }
  await assert.rejects(renderNewsletterV1(updateBlock(first, key, { offer: { ...offer, termsUrl: 'https://example.org/"onclick="bad' } })));
});
