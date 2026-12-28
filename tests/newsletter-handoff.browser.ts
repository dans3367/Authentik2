// Run with node --import tsx --test tests/newsletter-handoff.browser.ts
import assert from "node:assert/strict";
process.env.R2_PUBLIC_URL = "https://assets.example.org";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build } from "esbuild";
import { chromium } from "playwright";
import { newsletterLayouts } from "../shared/newsletterLayouts";
import { newsletterThemes } from "../shared/newsletterV2";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";
import { cleanNewsletterHtml } from "../server/utils/newsletterHtml";
import { toV1 } from "../client/src/components/newsletter/editor-v3/toV1";

// Theme artwork is served by the app itself.
process.env.APP_URL = "https://app.example.org";

test("v1 and v3 display the same design at desktop and phone widths, including custom HTML", async t => {
  const bundle = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { Design } from "./client/src/components/newsletter/editor-v1/Design";
      import { HtmlLetter } from "./client/src/components/newsletter/editor-v3/HtmlLetter";
      const root = createRoot(document.querySelector("main"));
      window.compare = (source, copy) => root.render(<>
        <HtmlLetter key={"original"+source} draft={{subject:"Test",html:source}} onText={()=>{}}/>
        <Design key={"copy"+copy} html={copy} onSelect={()=>{}} onChange={html=>window.edited=html} history={()=>{}}/>
      </>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    jsx: "automatic", bundle: true, write: false, define: { "process.env.NODE_ENV": '"production"' },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route("**/*", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="240"><rect width="600" height="240" fill="teal"/></svg>',
  }));
  await page.setContent('<style>iframe {width:100%;display:block;border:0;position:absolute;top:0;left:0} body{margin:0}</style><main></main>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const cases = newsletterThemes.map(theme => {
    const { Layout } = newsletterLayouts[theme];
    const html = renderToStaticMarkup(React.createElement(Layout, { letter: {
      theme, kicker: "Team challenge", headline: "Four weeks. One team.", intro: "Join us on Monday.",
      sections: [{ heading: "Pick two classes", text: "Choose your schedule." },
        { heading: "Stamp in", text: "Collect a stamp at reception." }],
      closing: "Let’s get moving!", action: { label: "Sign up", href: "https://example.org/" },
      edition: { date: "2026-10-02", publisher: "Studio" },
      photos: [0, 1].map(slot => ({ slot, src: "https://assets.example.org/newsletter-stock/tenant/pexels/" + (slot + 1) + ".jpg",
        alt: "Class", query: "group class", credit: { name: "Studio", profileUrl: "https://www.pexels.com/@studio" } })),
    } }));
    return { name: String(theme), html };
  });
  cases.push({ name: "v3 revision", html: `<div style="display:grid;grid-template-columns:30% 70%;background:linear-gradient(90deg,red,navy)">
    <p style="color:white">* Custom</p><p><span style="background:#ddd;border-radius:12px">* Revised</span></p></div>` });
  for (const { name, html } of cases) {
    const source = cleanNewsletterHtml(html);
    const doc = readEditorDocument(JSON.stringify(toV1(source)));
    assert.ok(doc?.editor === "v1");
    const copy = await renderNewsletterV1(doc);
    assert.equal(copy, source, name);
    await page.evaluate(([a,b]) => (window as any).compare(a,b), [source, copy]);
    // Capture both frames at the same screen coordinates to avoid differences
    // in antialiasing from scrolling between fractional pixel positions.
    for (const width of [712, 360]) {
      await page.setViewportSize({ width, height: 3000 });
      await page.waitForFunction(expected => {
        const frames = Array.from(document.querySelectorAll("iframe"));
        return frames.length === 2 && frames.every(frame => {
          const body = frame.contentDocument?.body;
          return frame.srcdoc.includes(expected) && body?.innerText.includes(
            expected.includes("Custom") ? "Custom" : "Monday"
          ) && Array.from(body.querySelectorAll("img")).every(img => img.naturalWidth > 0)
            && frame.clientHeight === Math.ceil(body.getBoundingClientRect().height);
        });
      }, source, { timeout: 5000 });
      const frames = page.locator("iframe");
      await frames.last().evaluate(el => { el.style.visibility = "hidden"; });
      const before = await frames.first().screenshot();
      await frames.last().evaluate(el => { el.style.visibility = "visible"; });
      const after = await frames.last().screenshot();
      assert.ok(before.equals(after), `${name} differs at ${width}px`);
      if (name === "pulse") {
        const badge = page.frameLocator("iframe").last().getByText("01", { exact: true });
        assert.ok((await badge.boundingBox())!.width < 60, "number must remain a compact badge");
      }
    }
  }
  const label = page.frameLocator("iframe").last().getByText("* Revised");
  await label.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" today");
  const edited = await page.evaluate(() => (window as any).edited);
  const output = await renderNewsletterV1(toV1(edited));
  assert.match(output, /Revised today/);
  assert.match(output, /grid-template-columns:30% 70%/);
  assert.doesNotMatch(output, /data-editing|contenteditable/);
});

test("edit and drop native blocks inside an imported table, then undo and reopen", async t => {
  const bundle = await build({
    stdin: { contents: `
      import { useState } from "react";
      import { createRoot } from "react-dom/client";
      import NewsletterEditor from "@/components/newsletter/editor-v1/NewsletterEditor";
      function Editor({ initial }) {
        const [doc, setDoc] = useState(initial);
        window.draft = doc;
        return <NewsletterEditor document={doc} onChange={setDoc} title="Test" subject="Test"
          titleError={false} onTitle={()=>{}} onSubject={()=>{}}/>;
      }
      const root = createRoot(document.querySelector("main"));
      window.openDraft = initial => root.render(<Editor key={Math.random()} initial={initial} />);
    `, resolveDir: process.cwd(), loader: "tsx" },
    jsx: "automatic", bundle: true, write: false, outdir: "out",
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  page.setDefaultTimeout(4000);
  const errors: Error[] = [];
  page.on("pageerror", e => errors.push(e));
  await page.route("**/*", route => route.fulfill({ contentType: "text/html",
    body: '<!doctype html><style>*{box-sizing:border-box}main{height:900px}</style><main></main>' }));
  await page.goto("http://localhost/editor");
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const initial = toV1('<table style="width:100%;table-layout:fixed"><tbody><tr><td>Left column</td>' +
    '<td style="padding:20px"><h2>Right heading</h2>Mixed copy<p>Last paragraph</p></td></tr></tbody></table>');
  const open = (doc: typeof initial) => page.evaluate(value => (window as any).openDraft(value), doc);
  await open(initial);
  const frame = page.frameLocator("iframe");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const mixed = frame.getByText("Mixed copy", { exact: true });
  await mixed.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" edited");
  const end = frame.getByText("Last paragraph", { exact: true });
  const target = await end.boundingBox();
  const tile = await button("Add Heading").boundingBox();
  assert.ok(tile && target);
  await page.mouse.move(tile.x + 15, tile.y + 15);
  await page.mouse.down();
  await page.mouse.move(target.x + 20, target.y + 4, { steps: 20 });
  await page.locator(".ev-insert-line").waitFor();
  await page.mouse.up();
  const added = page.getByRole("textbox", { name: "Heading text" });
  // dnd-kit clears text selections for 50ms after a pointer drop.
  await added.click({ delay: 60 });
  await added.press("ControlOrMeta+a");
  await page.keyboard.type("Inside the right cell");
  assert.ok((await added.boundingBox())!.x >= target.x);
  await button("Undo").click();
  assert.equal(await added.textContent(), "Your headline");
  await button("Undo").click();
  await added.waitFor({ state: "detached" });
  await button("Redo").click();
  await button("Redo").click();
  await added.waitFor();
  await added.click();
  await button("Add Button").click();
  await page.getByLabel("Button URL").fill("https://example.org/go");
  const saved = readEditorDocument(await page.evaluate(() => JSON.stringify((window as any).draft)));
  assert.ok(saved?.editor === "v1");
  assert.equal(saved.order.length, 1);
  assert.equal(Object.keys(saved.elements).length, 3);
  const html = await renderNewsletterV1(saved);
  assert.match(html, /Left column<\/td>.*Right heading.*Mixed copy edited.*Inside the right cell.*https:\/\/example.org\/go.*Last paragraph/s);
  assert.doesNotMatch(html, /data-v1-block|data-editing|contenteditable|ev-embedded/);
  await open(saved);
  await added.waitFor();
  await added.click();
  await button("Duplicate block").click();
  await added.nth(1).waitFor();
  await button("Delete block").click();
  await added.nth(1).waitFor({ state: "detached" });
  await end.click();
  await button("Duplicate selection").click();
  await end.nth(1).waitFor();
  await end.nth(1).click();
  await button("Delete selection").click();
  await end.nth(1).waitFor({ state: "detached" });
  const final = await page.evaluate(() => (window as any).draft);
  assert.equal(await renderNewsletterV1(final), html);
  await end.click();
  await button("Select row").click();
  await button("Duplicate selection").click();
  await added.nth(1).waitFor();
  assert.equal(Object.keys(await page.evaluate(() => (window as any).draft.elements)).length, 5);
  await end.nth(1).click();
  await button("Select row").click();
  await button("Delete selection").click();
  await added.nth(1).waitFor({ state: "detached" });
  assert.equal(await renderNewsletterV1(await page.evaluate(() => (window as any).draft)), html);

  await added.click();
  const grip = await button("Drag Heading").boundingBox();
  const left = await frame.getByText("Left column").boundingBox();
  assert.ok(grip && left);
  await page.mouse.move(grip.x + 10, grip.y + 10);
  await page.mouse.down();
  await page.mouse.move(left.x + 15, left.y + left.height - 2, { steps: 20 });
  await page.locator(".ev-insert-line").waitFor();
  await page.mouse.up();
  const moved = await page.evaluate(() => (window as any).draft);
  assert.match(await renderNewsletterV1(moved), /Left column.*Inside the right cell.*Right heading/s);
  await open(moved);
  await added.waitFor();
  // dnd-kit suppresses document clicks for 50ms after a pointer drop.
  await button("Mobile").click({ delay: 60 });
  await page.waitForFunction(() => {
    const heading = document.querySelector('[data-block="Heading"]')!.getBoundingClientRect();
    const frame = document.querySelector("iframe")!.getBoundingClientRect();
    return heading.width <= 180 && heading.left < frame.left + frame.width / 2;
  });
  await end.click();
  await button("Add Text").click();
  const text = page.getByRole("textbox", { name: "Paragraph text" });
  await text.click();
  await text.press("ControlOrMeta+a");
  await page.keyboard.type("New paragraph");
  const edited = await page.evaluate(() => (window as any).draft);
  assert.match(await renderNewsletterV1(edited), /Last paragraph.*New paragraph.*<\/td>/s);
  await end.click();
  await button("Add link").click();
  await page.getByLabel("Link URL").fill("https://example.org/more");
  const linked = await page.evaluate(() => (window as any).draft);
  assert.match(await renderNewsletterV1(linked), /href="https:\/\/example.org\/more"[^>]*>Last paragraph<\/a>.*New paragraph/s);
  assert.deepEqual(errors, []);
});
