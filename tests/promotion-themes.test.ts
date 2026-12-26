import { promotionHtmlRequest, revisePromotionHtml } from "../server/utils/promotionHtml";
import { newsletterAssetUrl } from "../shared/newsletterArtwork";
import { revisePromotionCopy } from "../server/utils/promotionCopy";
import { promotionCopyRequest } from "../shared/promotionRevision";
import assert from "node:assert/strict";
import test from "node:test";
import { editWithOpenRouter } from "../server/utils/newsletterV1Edits";
import { generateNewsletter } from "../server/utils/newsletterV2";
import { productThemes, template } from "../shared/newsletterV1";
import { readEditorDocument } from "../server/utils/newsletterV1";
import { renderNewsletterV2 } from "../server/utils/renderNewsletterV2";
import { generateNewsletterV3 } from "../server/utils/newsletterV3";

test("promotion variants retain product details and leave ordinary newsletters alone", async () => {
  const letter = {
    editor: "v2" as const, kicker: "Use code Spring20", headline: "New arrivals", intro: "Our picks",
    sections: [{ heading: "House blend", text: "Chocolate & spice", price: "$16", schedule: "Sat 10 am",
      action: { label: "Order now", href: "https://example.org/beans" } }],
    closing: "Ends Sunday", action: null,
  };
  const layouts = new Set<string>();
  for (const theme of productThemes) {
    const doc = readEditorDocument(JSON.stringify({ ...letter, theme, promotion: true }));
    assert.ok(doc?.editor === "v2" && doc.promotion);
    const html = await renderNewsletterV2(doc);
    assert.match(html, /Spring20.*House blend.*Sat 10 am.*Chocolate &amp; spice/s);
    assert.ok(html.includes("$16") && html.includes("Order now") && html.includes('href="https://example.org/beans"'));
    assert.doesNotMatch(html, /<img|undefined|href=""|data-v1-block/);
    assert.notEqual(html, await renderNewsletterV2({ ...letter, theme }));
    layouts.add(html);
  }
  assert.equal(layouts.size, productThemes.length);
  const other = { ...letter, theme: "supper" as const };
  assert.equal(await renderNewsletterV2({ ...other, promotion: true }), await renderNewsletterV2(other));
});

test("promotional HTML generation gets product placeholders without gallery offers or prices", async t => {
  const templates: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    assert.match(messages[0].content, /product-focused promotional email/);
    templates.push(JSON.parse(messages[1].content).templateHtml);
    const content = JSON.stringify({ title: "Sale", subject: "Spring", html: "<p>Spring</p>" });
    return Response.json({ choices: [{ finish_reason: "stop", message: { content } }] });
  });
  for (const theme of productThemes) {
    await generateNewsletterV3({ prompt: "Feature our two products", theme, promotion: true }, "test", "test");
    const html = templates.at(-1)!;
    assert.match(html, /\[Product name\]/);
    assert.match(html, /data-photo="\[Product photo\]"/);
    assert.doesNotMatch(html, /\$\d|images.unsplash.com|newsletter-themes|promotion-themes/);
  }
  assert.equal(new Set(templates).size, productThemes.length);
});

test("V3 promotion drafts and revisions use profile data separately from author instructions", async t => {
  const businessType = "Flower shop";
  const prompt = "Promote our weekend offer.";
  const result = { title: "Weekend", subject: "Flowers", html: "<p>Flowers</p>" };
  const payloads: any[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    const data = JSON.parse(messages[1].content);
    payloads.push(data);
    if (data.businessType) {
      assert.match(messages[0].content, /businessType/);
      assert.ok(!messages[0].content.includes(businessType));
    }
    return Response.json({ choices: [{ message: { content: JSON.stringify(result) } }] });
  });
  const input = { prompt, theme: "roast" as const, promotion: true, businessType };
  await generateNewsletterV3(input, "test", "test");
  await generateNewsletterV3({ ...input, prompt: "Shorten the headline", current: result }, "test", "test");
  await generateNewsletterV3({ ...input, promotion: false }, "test", "test");
  await generateNewsletterV3({ ...input, businessType: undefined }, "test", "test");
  assert.deepEqual(payloads.map(data => data.businessType), [businessType, businessType, undefined, undefined]);
  assert.equal(payloads[0].prompt, prompt);
  assert.equal(payloads[1].prompt, "Shorten the headline");
});

test("V1 Ask AI gives fresh product themes a sales brief and keeps newsletter copy separate", async t => {
  let system = "";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    system = JSON.parse(String(init.body)).messages[0].content;
    const content = JSON.stringify({ title: "Coffee", subject: "House blend", letter: {
      kicker: "Just in", headline: "House blend", intro: "Try a bag.",
      sections: [{ heading: "House blend", text: "Cocoa notes", price: "$16" }],
      action: null, closing: "Order at the counter.", photos: [],
    } });
    return Response.json({ choices: [{ message: { content } }] });
  });
  const prompt = "Feature our house blend with cocoa notes for $16.";
  for (const theme of productThemes) {
    const draft = await generateNewsletter({ theme, prompt, promotion: true }, "model", "key");
    assert.equal(draft.letter.sections[0].price, "$16");
    assert.match(system, /product-focused promotional email/);
    assert.match(system, /one entry per featured item/);
    assert.match(system, /prioritize distinct product photos/);
    assert.doesNotMatch(system, /new newsletter|invitation to reply|useful sections|gym newsletter|shop newsletter/);
    if (theme === "roast") assert.match(system, /drink or roast/);
  }
  await generateNewsletter({ theme: "roast", prompt }, "model", "key");
  assert.match(system, /useful sections/);
  assert.doesNotMatch(system, /product-focused promotional email/);
});

test("V1 block generation uses product fields without adding a sample price", async t => {
  let system = "";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    system = JSON.parse(String(init.body)).messages[0].content;
    const content = JSON.stringify({ edits: [{ action: "insert", type: "Product", props: { text: "Mocha" } }] });
    return Response.json({ choices: [{ message: { content } }] });
  });
  const doc = await editWithOpenRouter(template("Blank"), "Promote our mocha", "model", "key", "en", true);
  assert.match(system, /Use Product for each item/);
  assert.doesNotMatch(system, /Edit the newsletter body/);
  assert.equal(doc.elements[doc.order[0]].props.price, "");
  await editWithOpenRouter(template(), "Add a mocha", "model", "key");
  assert.match(system, /Edit the newsletter body/);
  assert.doesNotMatch(system, /product-focused promotional email/);
});

test("V1 promotion revisions use the actual products and reject full email responses", async t => {
  const request = promotionCopyRequest.parse({
    prompt: "Add a selling point under the header", promotion: true,
    fields: [{ role: "div", text: "WEEKEND DROP" }, { role: "h1", text: "Fresh kicks." },
      { role: "Product text", text: "Cherry Runner" }, { role: "Product detail", text: "Red mesh · Race day" }],
  });
  const edit = { action: "after", field: 1, text: "Red mesh for race day." };
  let result: unknown = { edits: [edit] };
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    assert.match(messages[0].content, /Edit only the requested copy/);
    assert.match(messages[0].content, /main h1/);
    assert.doesNotMatch(messages[0].content, /new campaign|photo search/);
    const input = JSON.parse(messages[1].content);
    assert.ok(input.instruction);
    assert.deepEqual(input.fields[1], { id: 1, role: "h1", text: "Fresh kicks." });
    assert.equal(input.fields[2].text, "Cherry Runner");
    return Response.json({ choices: [{ message: { content: JSON.stringify(result) } }] });
  });
  const run = () => revisePromotionCopy(request, "model", "key");
  assert.deepEqual(await run(), { edits: [edit] });
  result = { route: "design" };
  assert.deepEqual(await revisePromotionCopy({ ...request, prompt: "Make the header blue" }, "model", "key"), result);
  result = { route: "new" };
  assert.deepEqual(await revisePromotionCopy({ ...request, prompt: "Start over with a new email" }, "model", "key"), result);
  assert.deepEqual(await revisePromotionCopy({ ...request, prompt: "Add a line under the headline" }, "model", "key"), { edits: [] });
  for (result of [{ letter: { sections: [] } }, { html: "<p>The offer</p>" },
    { edits: [{ ...edit, src: "https://example.org/image.jpg" }] }, { edits: [{ ...edit, action: "remove" }] }]) {
    await assert.rejects(run());
  }
});

test("promotion placement follows an explicit location even when the model targets the wrong field", async t => {
  const fields = [
    { role: "header section", text: "", insertOnly: true },
    { role: "h1", text: "Fresh kicks." },
    { role: "p", text: "New pairs just landed." },
    { role: "product grid", text: "", insertOnly: true },
    { role: "Product text", text: "Cherry Runner" },
    { role: "footer section", text: "", insertOnly: true },
    { role: "link label", text: "Shop now" },
  ];
  const text = "Find your next pair.";
  let sent: any;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { messages } = JSON.parse(String(init.body));
    sent = JSON.parse(messages[1].content);
    const content = JSON.stringify({ edits: [{ action: "after", field: 6, text }] });
    return Response.json({ choices: [{ message: { content } }] });
  });
  for (const [location, field, action] of [
    ["underneath the header section", 0, "after"], ["under the headline", 1, "after"],
    ["on top of the product grids", 3, "before"], ["above the products", 3, "before"],
    ["below the product list", 3, "after"], ["before the footer", 5, "before"],
  ] as const) {
    const prompt = "Add some seller filler text " + location;
    const request = promotionCopyRequest.parse({ promotion: true, prompt, fields });
    const result = await revisePromotionCopy(request, "model", "key");
    assert.deepEqual(sent.placement, { field, action });
    assert.equal(sent.fields[field].insertOnly, fields[field].insertOnly);
    assert.deepEqual(result, { edits: [{ action, field, text }] });
  }
  for (const prompt of ["Add a line under the header image", "Add text above the products and below the products"]) {
    await revisePromotionCopy({ promotion: true, prompt, fields }, "model", "key");
    assert.equal(sent.placement, undefined);
  }
});

test("manual v2 accepts only complete HTML, sanitizes it and checks links and image sources", async t => {
  const icon = newsletterAssetUrl("/images/social/instagram.png");
  const html = '<p>Sale</p><img src="' + icon + '"><a href="https://shop.example.org">Shop</a>';
  const input = { html, prompt: "Put a link to example.org below the sale", language: "en" as const };
  assert.equal(promotionHtmlRequest.safeParse({ html, prompt: input.prompt, edits: [] }).success, false);
  let answer = html + '<a href="https://example.org" onclick="alert(1)">Details</a><script>bad()</script>';
  let finish_reason = "stop";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const request = JSON.parse(String(init.body));
    assert.equal(request.response_format, undefined);
    assert.match(request.messages[0].content, /complete revised HTML/);
    assert.match(request.messages[1].content, /<p>Sale<\/p>/);
    assert.ok(request.messages[1].content.includes(icon));
    return Response.json({ choices: [{ finish_reason, message: { content: answer } }] });
  });
  const run = () => revisePromotionHtml(input, "model", "key");
  const revised = await run();
  assert.ok(revised.html.includes(icon));
  assert.match(revised.html, /https:\/\/example.org/);
  assert.doesNotMatch(revised.html, /onclick|alert|script|bad\(/);
  answer = html + '<a data-product-field="name" href="https://other.example.org">Coffee</a>';
  const unlinked = await run();
  assert.match(unlinked.html, /<span data-product-field="name">Coffee<\/span>/);
  assert.doesNotMatch(unlinked.html, /other.example.org/);
  assert.match(unlinked.html, /href="https:\/\/shop.example.org"/);
  for (answer of ['{"edits":[]}', '<div data-v1-block="b_1"></div>', '<p>Partial',
    '<p>Sale</p><img src="https://images.unsplash.com/unknown">']) {
    await assert.rejects(run());
  }
  finish_reason = "length";
  answer = "<p>Truncated</p>";
  await assert.rejects(run(), /Incomplete newsletter/);
});
