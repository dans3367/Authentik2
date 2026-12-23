// Run with node --import tsx --test tests/newsletter-v3-images.browser.ts
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { type TestContext } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { safeV3Document } from "../server/utils/newsletterHtml";

async function openDraft(t: TestContext, draft: { title: string; subject: string; html: string }) {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { useState } from "react";
      import { createRoot } from "react-dom/client";
      import i18n from "i18next";
      import { initReactI18next } from "react-i18next";
      import translation from "./client/src/locales/en/translation.json";
      import "./client/src/components/newsletter/newsletter.css";
      import Editor from "./client/src/components/newsletter/editor-v2/NewsletterEditor";
      i18n.use(initReactI18next).init({ lng: "en", resources: { en: { translation } } });
      function App() {
        const [draft, set] = useState(${JSON.stringify(draft)});
        window.draft = draft;
        return <Editor version="v3" draft={draft} writing={false} disabled={false} onChange={set} onWriting={()=>{}}/>;
      }
      createRoot(document.querySelector("main")).render(<App/>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    jsx: "automatic", bundle: true, write: false, outdir: "dist", external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "test-api", setup(b) {
      b.onResolve({ filter: /lib\/queryClient$/ }, () => ({ path: "api", namespace: "test" }));
      b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
        contents: `export const apiRequest=async (method,url,data,options)=>{
          const res=await fetch(url,{...options, method,body:data instanceof FormData?data:JSON.stringify(data)});
          if(!res.ok) throw new Error(res.statusText);
          return res;
        };`,
      }));
    } }],
  });
  const styles = await postcss([tailwindcss({ config: "./tailwind.config.ts" })])
    .process(await readFile("client/src/index.css", "utf8"), { from: "client/src/index.css" });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1024, height: 800 } });
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => {
    if (new URL(route.request().url()).pathname === "/") return route.fulfill({ contentType: "text/html",
      body: '<!doctype html><main class="newsletter-shell nc-editor" data-editor="v3" style="height:100dvh"></main>' });
    if (route.request().resourceType() === "image") return route.fulfill({ path: "client/public/images/newsletter-themes/basic.webp" });
    return route.abort();
  });
  await page.goto("http://localhost/");
  await page.addStyleTag({ content: styles.css + outputFiles.find(f => f.path.endsWith(".css"))!.text });
  await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith(".js"))!.text });
  return page;
}

test("V3 zoom preserves the layout, pending instructions and image editing", async t => {
  const draft = { title: "Store", subject: "Book picks", html: `<img src="https://images.unsplash.com/photo-1" alt="Cover" width="200"/>
    <p style="height:1800px">Long newsletter</p>` };
  const page = await openDraft(t, draft);
  const paper = page.getByRole("article", { name: "Newsletter draft" });
  const reader = page.locator(".nv-reader");
  const prompt = page.getByLabel("Revision instructions");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const reset = button("Reset zoom to 100%");
  const layout = () => page.locator("iframe").evaluate((frame: HTMLIFrameElement) =>
    [frame.contentWindow!.innerWidth, frame.contentWindow!.innerHeight]);
  await page.waitForFunction(() => (document.querySelector("iframe")?.clientHeight ?? 0) > 1800);
  await prompt.fill("Keep this text");
  const original = await layout();
  const form = await prompt.boundingBox();
  const width = (await paper.boundingBox())!.width;
  assert.ok(await button("Zoom in").isDisabled());
  await button("Zoom out").click();
  assert.equal(await reset.textContent(), "90%");
  assert.ok(Math.abs((await paper.boundingBox())!.width - width * .9) < 1);
  await button("Zoom in").click();
  assert.equal(await reset.textContent(), "100%");
  await reader.evaluate(el => { el.scrollTop = 800; });
  const center = () => paper.evaluate(el => {
    const box = el.getBoundingClientRect();
    const view = el.closest(".nv-reader")!.getBoundingClientRect();
    return (view.top + view.height / 2 - box.top) / box.height;
  });
  const before = await center();
  await button("Zoom out").click();
  assert.ok(Math.abs(await center() - before) < .001);
  await button("Fit whole design").click();
  assert.ok(await reader.evaluate(el => el.scrollHeight <= el.clientHeight + 1 && el.scrollTop === 0));
  assert.deepEqual(await layout(), original);
  assert.deepEqual(await prompt.boundingBox(), form);
  assert.equal(await prompt.inputValue(), "Keep this text");
  assert.deepEqual(await page.evaluate(() => (window as any).draft), draft);
  await page.frameLocator("iframe").getByRole("button", { name: "Change image Cover" }).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });

  await page.setViewportSize({ width: 320, height: 600 });
  await prompt.fill("Keep this text\n".repeat(5));
  await page.waitForFunction(() => {
    const reader = document.querySelector(".nv-reader")!;
    return reader.scrollHeight <= reader.clientHeight + 1;
  });
  assert.ok(await page.locator(".nv-dock").evaluate(el => el.scrollWidth <= el.clientWidth));
  const zoom = page.getByRole("group", { name: "Newsletter zoom" });
  assert.equal((await button("Quick edits").boundingBox())!.y, (await zoom.boundingBox())!.y);
  await reset.click();
  assert.equal(await reset.textContent(), "100%");
  assert.ok(await reader.evaluate(el => el.scrollHeight > el.clientHeight));
});

test("replace one linked image, undo, and upload a custom image in the V3 draft", async t => {
  const original = "https://images.unsplash.com/photo-original";
  const replacement = "https://images.unsplash.com/photo-new?w=800&fit=max";
  const uploaded = "https://assets.example.org/newsletter-images/shop/book.webp";
  const draft = { title: "Store", subject: "Book picks", html: `<p>New books</p>
    <img src="${original}" alt="Cover" width="200"/>
    <a href="https://example.org/books" target="_blank" rel="noopener noreferrer"><img src="${original}" alt="Second" style="width:200px;border-radius:8px"/></a>` };
  const page = await openDraft(t, draft);
  let uploads = 0;
  const photo = { id: "books", alt: "Books & tea", url: replacement, thumbUrl: replacement,
    attribution: { name: "Ana", profileUrl: "https://unsplash.com/@ana" } };
  await page.route("**/api/newsletter-images/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/newsletter-images/unsplash/search") {
      assert.equal(url.searchParams.get("q"), "books");
      const results = [photo, ...Array.from({ length: 17 }, (_, i) => ({ ...photo, id: String(i), alt: "Book " + i }))];
      return route.fulfill({ json: { results, totalPages: 1 } });
    }
    if (url.pathname === "/api/newsletter-images/unsplash") {
      assert.deepEqual(route.request().postDataJSON(), { photoId: photo.id });
      return route.fulfill({ json: photo });
    }
    if (url.pathname === "/api/newsletter-images/upload") {
      assert.match(route.request().postDataBuffer()!.toString(), /name="file"; filename="basic.webp"/);
      if (++uploads === 1) return route.fulfill({ status: 502 });
      return route.fulfill({ json: { success: true, url: uploaded } });
    }
    return route.abort();
  });
  const images = page.frameLocator("iframe").locator("img");
  const dialog = page.getByRole("dialog");
  const read = () => page.evaluate(() => (window as any).draft as typeof draft);
  const zoom = page.getByRole("button", { name: "Reset zoom to 100%" });
  await page.getByRole("button", { name: "Zoom out" }).click();
  await images.last().hover();
  await page.frameLocator("iframe").getByText("Change image", { exact: true }).waitFor();
  await images.last().click();
  await dialog.getByLabel("Search Unsplash").fill("books");
  await dialog.getByRole("button", { name: "Search" }).click();
  await dialog.getByRole("button", { name: photo.alt }).click();
  await dialog.waitFor({ state: "detached" });
  const changed = await read();
  assert.match(changed.html, /photo-original" alt="Cover"/);
  assert.match(changed.html, /photo-new\?w=800&amp;fit=max" alt="Books &amp; tea" style="width:200px;border-radius:8px"/);
  assert.match(changed.html, /href="https:\/\/example.org\/books"/);
  assert.doesNotMatch(changed.html, /tabindex|aria-haspopup|Change image/);
  assert.match(safeV3Document.parse({ editor: "v3", html: changed.html }).html, /photo-new/);
  await page.getByRole("button", { name: "Undo revision" }).click();
  assert.deepEqual(await read(), draft);
  assert.equal(await zoom.textContent(), "90%");
  await zoom.click();

  await page.setViewportSize({ width: 375, height: 720 });
  await images.first().press("Enter");
  await dialog.getByRole("tab", { name: "Upload" }).click();
  const input = dialog.locator('input[type="file"]');
  await input.setInputFiles({ name: "bad.txt", mimeType: "text/plain", buffer: Buffer.from("bad") });
  await dialog.getByRole("alert").waitFor();
  assert.equal(uploads, 0);
  await input.setInputFiles("client/public/images/newsletter-themes/basic.webp");
  await dialog.getByLabel("Alt text (optional)").fill('My "book" & tea');
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  const replace = dialog.getByRole("button", { name: "Replace image" });
  await replace.click();
  await dialog.getByRole("alert").waitFor();
  assert.deepEqual(await read(), draft);
  await replace.click();
  await dialog.waitFor({ state: "detached" });
  const result = await read();
  assert.ok(result.html.includes(uploaded));
  assert.match(result.html, /alt="My &quot;book&quot; &amp; tea"/);
  assert.match(result.html, /photo-original" alt="Second"/);
  await images.first().click();
  await dialog.waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  assert.deepEqual(await read(), result);
});
