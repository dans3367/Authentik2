// Run with node --import tsx --test tests/newsletter-handoff.browser.ts
import assert from "node:assert/strict";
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

test("v1 and v3 display the same design at desktop and phone widths, including custom HTML", async t => {
  const bundle = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { Design } from "./client/src/components/newsletter/editor-v1/Design";
      import { HtmlLetter } from "./client/src/components/newsletter/editor-v3/HtmlLetter";
      const root = createRoot(document.querySelector("main"));
      window.compare = (source, copy) => root.render(<>
        <HtmlLetter key={"original"+source} draft={{subject:"Test",html:source}}/>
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
      photos: [0, 1].map(slot => ({ slot, src: "https://images.unsplash.com/photo-" + slot,
        alt: "Class", query: "group class", credit: { name: "Studio", profileUrl: "https://unsplash.com/@studio" } })),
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
