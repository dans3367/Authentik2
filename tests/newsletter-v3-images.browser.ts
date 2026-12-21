// Run with node --import tsx --test tests/newsletter-v3-images.browser.ts
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { safeV3Document } from "../server/utils/newsletterHtml";

test("replace one linked image, undo, and upload a custom image in the V3 draft", async t => {
  const original = "https://images.unsplash.com/photo-original";
  const replacement = "https://images.unsplash.com/photo-new?w=800&fit=max";
  const uploaded = "https://assets.example.org/newsletter-images/shop/book.webp";
  const draft = { title: "Store", subject: "Book picks", html: `<p>New books</p>
    <img src="${original}" alt="Cover" width="200"/>
    <a href="https://example.org/books" target="_blank" rel="noopener noreferrer"><img src="${original}" alt="Second" style="width:200px;border-radius:8px"/></a>` };
  const { outputFiles } = await build({
    stdin: { contents: `
      import { useState } from "react";
      import { createRoot } from "react-dom/client";
      import i18n from "i18next";
      import { initReactI18next } from "react-i18next";
      import translation from "./client/src/locales/en/translation.json";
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
  let uploads = 0;
  const photo = { id: "books", alt: "Books & tea", url: replacement, thumbUrl: replacement,
    attribution: { name: "Ana", profileUrl: "https://unsplash.com/@ana" } };
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: '<!doctype html><main style="height:100dvh"></main>' });
    if (route.request().resourceType() === "image") return route.fulfill({ path: "client/public/images/newsletter-themes/basic.webp" });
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
  await page.goto("http://localhost/");
  await page.addStyleTag({ content: styles.css + outputFiles.find(f => f.path.endsWith(".css"))!.text });
  await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith(".js"))!.text });
  const images = page.frameLocator("iframe").locator("img");
  const dialog = page.getByRole("dialog");
  const read = () => page.evaluate(() => (window as any).draft as typeof draft);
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
