// Run with node --import tsx --test tests/newsletter-v3-images.browser.ts
import assert from "node:assert/strict";
process.env.R2_PUBLIC_URL = "https://assets.example.org";
import { readFile } from "node:fs/promises";
import test, { type TestContext } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import sharp from "sharp";
import tailwindcss from "tailwindcss";
import { safeV3Document } from "../server/utils/newsletterHtml";

async function openDraft(t: TestContext, draft?: { title: string; subject: string; html: string }) {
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
        const [writing, setWriting] = useState(false);
        window.draft = draft;
        return <Editor version="v3" draft={draft} writing={writing} disabled={false} onChange={set} onWriting={setWriting}/>;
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
          if(!res.ok) throw Object.assign(new Error(res.statusText), { data: await res.json().catch(() => undefined) });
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

for (const finish of ["stop", "complete"]) test(`V3 previews the copy and fills images out of order until ${finish}`, async t => {
  const page = await openDraft(t);
  await page.evaluate(() => {
    const fetch = window.fetch;
    window.fetch = (url, options) => {
      if (!String(url).endsWith("/ai/editor-v3")) return fetch(url, options);
      return Promise.resolve(new Response(new ReadableStream({
        start(controller) {
          (window as any).send = (event: unknown) => controller.enqueue(new TextEncoder().encode(JSON.stringify(event) + "\n"));
          options?.signal?.addEventListener("abort", () => controller.close());
        },
      }), { headers: { "Content-Type": "application/x-ndjson" } }));
    };
  });
  const send = (images: unknown) => page.evaluate(value => (window as any).send({ images: value }), images);
  const draft = { title: "Shop", subject: "New books", html: "<p>Books</p>" };
  const layout = '<img data-pending-image="0"><p>Books</p><img data-pending-image="1" alt="Shelf">';
  const frame = page.frameLocator("iframe");
  await page.setViewportSize({ width: 375, height: 780 });
  await page.getByRole("switch", { name: "Generate images with AI" }).click();
  await page.getByLabel("Newsletter idea").fill("Show books");
  await page.getByRole("button", { name: "Create newsletter" }).click();
  await page.waitForFunction(() => !!(window as any).send);
  await send({ draft, update: { layout } });
  await frame.getByText("Books", { exact: true }).waitFor();
  const loading = frame.getByText("Creating image…");
  assert.equal(await loading.count(), 2);
  assert.ok(await loading.first().evaluate(el => el.getAnimations().length > 0));
  assert.deepEqual(await page.evaluate(() => (window as any).draft), draft);
  const src = "https://assets.example.org/book.jpg";
  const partial = { ...draft, html: draft.html + `<img src="${src}" alt="Shelf">` };
  await send({ draft: partial, update: { slot: 1, src } });
  await frame.getByRole("img", { name: "Shelf" }).waitFor();
  assert.equal(await loading.count(), 1);
  let expected = partial;
  if (finish === "stop") {
    await page.getByRole("button", { name: "Stop generating" }).click();
  } else {
    const cover = "https://assets.example.org/cover.jpg";
    let release!: () => void;
    const slow = new Promise<void>(resolve => { release = resolve; });
    await page.route(cover, async route => {
      await slow;
      await route.fulfill({ path: "client/public/images/newsletter-themes/basic.webp" });
    });
    expected = { ...draft, html: `<img src="${cover}" alt="Cover">` + partial.html };
    await send({ draft: expected, update: { slot: 0, src: cover } });
    await page.evaluate(draft => (window as any).send({ draft }), expected);
    await page.waitForFunction(() => (window as any).draft.html.includes("cover.jpg"));
    assert.equal(await loading.count(), 1);
    release();
    await frame.getByRole("button", { name: "Change image Cover" }).waitFor();
  }
  await frame.getByRole("button", { name: "Change image Shelf" }).waitFor();
  assert.equal(await loading.count(), 0);
  assert.deepEqual(await page.evaluate(() => (window as any).draft), expected);
  assert.ok(await page.getByLabel("Revision instructions").isEnabled());
});

test("V3 zoom preserves the layout, pending instructions and image editing", async t => {
  const draft = { title: "Store", subject: "Book picks", html: `<img src="https://assets.example.org/newsletter-images/tenant/photo-1" alt="Cover" width="200"/>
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

test("V3 edits individual text fields while zoomed out and undoes each field as one revision", async t => {
  const draft = { title: "Store", subject: "Book picks", html: `<h1 style="color:teal">New books</h1>
    <p>Our <strong>favorites</strong> are <a href="https://example.org/books">here</a>.</p>
    <table><tr><td>Open daily</td></tr></table>
    <img src="https://assets.example.org/newsletter-images/tenant/photo-original" alt="Cover" width="200" role="presentation"/>` };
  const page = await openDraft(t, draft);
  const read = () => page.evaluate(() => (window as any).draft as typeof draft);
  const frame = page.frameLocator("iframe");
  const undo = page.getByRole("button", { name: "Undo revision" });
  const subject = page.getByLabel("Email subject line");
  await page.getByRole("button", { name: "Zoom out" }).click();
  await subject.fill("Summer picks");
  await subject.press("Enter");
  const heading = frame.locator("h1");
  await heading.fill("X".repeat(64001));
  await page.getByRole("alert").filter({ hasText: /too long/ }).waitFor();
  assert.equal(await heading.innerText(), "New books");
  await heading.click();
  await heading.press("End");
  await page.keyboard.type(" & <more>");
  assert.equal(await heading.innerText(), "New books & <more>");
  await frame.locator("strong").fill("top picks");
  await frame.locator("td").getByText("Open daily").fill("Open weekdays");
  await frame.locator("a").click();
  await frame.locator("a").fill("in store");
  const edited = await read();
  assert.equal(edited.subject, "Summer picks");
  assert.match(edited.html, /<h1 style="color:teal">New books &amp; &lt;more&gt;<\/h1>/);
  assert.match(edited.html, /Our <strong>top picks<\/strong> are <a href="https:\/\/example.org\/books">in store<\/a>\./);
  assert.match(edited.html, /<td>Open weekdays<\/td>/);
  assert.match(edited.html, /role="presentation"/);
  assert.doesNotMatch(edited.html, /contenteditable|tabindex|aria-haspopup|Change image/);
  assert.match(safeV3Document.parse({ editor: "v3", html: edited.html }).html, /in store/);
  await frame.getByRole("button", { name: "Change image Cover" }).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await undo.click();
  await frame.getByText("here", { exact: true }).waitFor();
  assert.match((await read()).html, /Open weekdays/);
  for (let i = 0; i < 3; i++) await undo.click();
  assert.deepEqual(await read(), { ...draft, subject: "Summer picks", manualEdits: ["subject"] });
  await undo.click();
  assert.deepEqual(await read(), draft);
  assert.equal(await page.getByRole("button", { name: "Reset zoom to 100%" }).textContent(), "90%");
  await page.setViewportSize({ width: 320, height: 640 });
  await subject.fill("");
  await subject.press("Tab");
  assert.equal((await read()).subject, draft.title);
  await frame.getByText("Our", { exact: true }).fill("Your");
  assert.match((await read()).html, /Your <strong>favorites<\/strong> are /);
  assert.ok(await page.locator(".nv-reader").evaluate(el => el.scrollWidth <= el.clientWidth));
});

test("streamed revisions follow moved edits, allow targeted rewrites and reject missing fields", async t => {
  const draft = { title: "Store", subject: "Book picks", html: "<h1>Books</h1><p>Open daily</p>" };
  const page = await openDraft(t, draft);
  const frame = page.frameLocator("iframe");
  await frame.locator("h1").fill("Dan's <picks> & more");
  await frame.locator("p").fill("Open Saturdays");
  const requests: any[] = [];
  const replies = [
    { html: "<p>Open Saturdays</p><h1>Dan's &lt;picks&gt; &amp; more</h1><p>New stock</p>" },
    { html: '<p>Closed Mondays</p><h1 style="color:red">Books</h1><p>New stock</p>', requestedRewrites: [0] },
    { html: "<p>Only one paragraph</p>" },
  ];
  await page.route("**/ai/editor-v3", route => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ contentType: "application/x-ndjson",
      body: JSON.stringify({ draft: { ...draft, ...replies.shift() } }) + "\n" });
  });
  async function revise(prompt: string) {
    await page.getByLabel("Revision instructions").fill(prompt);
    await page.getByRole("button", { name: "Apply changes" }).click();
  }
  await revise("Move the hours to the top and add a new stock section");
  await frame.getByText("New stock").waitFor();
  await revise("Change the hours to Closed Mondays and make the heading red");
  await frame.getByText("Closed Mondays").waitFor();
  assert.deepEqual(requests[1].manualText, [
    { field: 1, text: "Dan's <picks> & more" }, { field: 0, text: "Open Saturdays" },
  ]);
  assert.equal(await frame.locator('h1[style*="red"]').innerText(), "Dan's <picks> & more");
  await revise("Make the background green");
  await page.getByRole("alert").filter({ hasText: /unchanged/ }).waitFor();
  assert.deepEqual(requests[2].manualText, [{ field: 1, text: "Dan's <picks> & more" }]);
  assert.equal(await frame.locator("h1").innerText(), "Dan's <picks> & more");
  assert.equal(await page.getByLabel("Revision instructions").inputValue(), "Make the background green");
  await page.getByRole("button", { name: "Undo revision" }).click();
  await frame.getByText("Open Saturdays").waitFor();
});

test("an identical link label elsewhere does not mask a lost edit", async t => {
  const draft = { title: "Store", subject: "Deals", html:
    '<a href="https://example.org/books">Books</a><a href="https://example.org/gifts">Shop now</a>' };
  const page = await openDraft(t, draft);
  const links = page.frameLocator("iframe").locator("a");
  await links.first().fill("Shop now");
  await page.route("**/ai/editor-v3", route => route.fulfill({ json: {
    ...draft, html: draft.html.replace("Books", "View books").replace("<a ", '<a style="color:blue" '),
  } }));
  await page.getByLabel("Revision instructions").fill("Make the first link blue");
  await page.getByRole("button", { name: "Apply changes" }).click();
  await page.frameLocator("iframe").locator('a[style*="blue"]').waitFor();
  assert.deepEqual(await links.allTextContents(), ["Shop now", "Shop now"]);
  assert.equal(await links.first().getAttribute("href"), "https://example.org/books");
});

test("replace one linked image, undo, and upload a custom image in the V3 draft", async t => {
  const original = "https://assets.example.org/newsletter-images/tenant/photo-original";
  const replacement = "https://assets.example.org/newsletter-stock/tenant/pixabay/23.jpg";
  const uploaded = "https://assets.example.org/newsletter-images/shop/book.webp";
  const draft = { title: "Store", subject: "Book picks", html: `<p>New books</p>
    <img src="${original}" alt="Cover" width="200"/>
    <a href="https://example.org/books" target="_blank" rel="noopener noreferrer"><img src="${original}" alt="Second" style="width:200px;border-radius:8px"/></a>` };
  const page = await openDraft(t, draft);
  let uploads = 0;
  const photo = { id: "pixabay:23", provider: "pixabay", alt: "Books & tea", url: "https://pixabay.com/get/books.jpg", thumbUrl: "https://pixabay.com/get/small.jpg",
    attribution: { name: "Ana", profileUrl: "https://pixabay.com/users/ana-12/" } };
  await page.route("**/api/newsletter-images/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/newsletter-images/stock/search") {
      assert.equal(url.searchParams.get("q"), "books");
      const results = [photo, ...Array.from({ length: 17 }, (_, i) => ({ ...photo, id: String(i), alt: "Book " + i }))];
      return route.fulfill({ json: { results, totalPages: 1 } });
    }
    if (url.pathname === "/api/newsletter-images/stock") {
      assert.deepEqual(route.request().postDataJSON(), { photoId: photo.id });
      return route.fulfill({ json: { url: replacement, alt: photo.alt, attribution: photo.attribution } });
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
  await dialog.getByLabel("Search stock photos").fill("books");
  await dialog.getByRole("button", { name: "Search" }).click();
  await dialog.getByRole("button", { name: photo.alt }).click();
  await dialog.waitFor({ state: "detached" });
  const changed = await read();
  assert.match(changed.html, /photo-original" alt="Cover"/);
  assert.match(changed.html, /pixabay\/23\.jpg" alt="Books &amp; tea" style="width:200px;border-radius:8px"/);
  assert.match(changed.html, /href="https:\/\/example.org\/books"/);
  assert.doesNotMatch(changed.html, /tabindex|aria-haspopup|Change image|pixabay\.com/);
  assert.match(safeV3Document.parse({ editor: "v3", html: changed.html }).html, /pixabay\/23\.jpg/);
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

test("the generated gallery inserts into a text-only draft, replaces an image and supports undo without another generation", async t => {
  const draft = { title: "Spring", subject: "A new menu", html: "<p>Fresh today</p>" };
  const page = await openDraft(t, draft);
  await page.setViewportSize({ width: 375, height: 700 });
  const dialog = page.getByRole("dialog");
  const read = () => page.evaluate(() => (window as any).draft);
  const url = (n: number) => `https://assets.example.org/newsletter-images/shop/generated/${n}.jpg`;
  const calls: string[] = [];
  let mode = "empty";
  await page.route("**/api/**", route => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    calls.push(request.method() + " " + pathname);
    if (mode === "empty") return route.fulfill({ json: { images: [] } });
    if (mode === "error") return route.fulfill({ status: 503 });
    if (searchParams.get("cursor") === "a+b") return route.fulfill({ json: { images: [{ src: url(19) }] } });
    return route.fulfill({ json: { images: Array.from({ length: 18 }, (_, i) => ({
      src: url(i + 1), createdAt: "2026-12-26T12:00:00.000Z",
    })), nextCursor: "a+b" } });
  });
  const gallery = page.getByRole("button", { name: "Generated images", exact: true });
  await gallery.click();
  await dialog.getByText("No generated images yet").waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  mode = "error";
  await gallery.click();
  await dialog.getByRole("alert").waitFor();
  mode = "success";
  await dialog.getByRole("button", { name: "Try again" }).click();
  await dialog.getByRole("button", { name: "Show older images" }).click();
  // Expanding is separate from choosing, and closing it keeps the gallery open.
  const expand = dialog.getByRole("button", { name: "Expand image 19" });
  const larger = page.getByRole("dialog", { name: "Larger image" });
  // As wide as the images the server saves.
  const size = [1280, 853];
  await page.route(url(19), async route => route.fulfill({ contentType: "image/png", body: await sharp({
    create: { width: size[0], height: size[1], channels: 3, background: "teal" } }).png().toBuffer() }));
  for (const [close, width, height] of [["Escape", 375, 700], ["button", 1024, 800]] as const) {
    await page.setViewportSize({ width, height });
    await expand.click();
    const image = larger.locator("img");
    await image.waitFor();
    assert.equal(await image.getAttribute("src"), url(19));
    await image.evaluate((el: HTMLImageElement) => el.decode());
    await larger.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    const box = (await larger.boundingBox())!;
    assert.ok(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height);
    const shown = (await image.boundingBox())!;
    assert.ok(shown.width > width * .8, `Image is only ${shown.width}px wide`);
    assert.ok(Math.abs(shown.width / shown.height - size[0] / size[1]) < .02);
    if (close === "Escape") await page.keyboard.press("Escape");
    else await larger.getByRole("button", { name: "Close" }).click();
    await larger.waitFor({ state: "detached" });
    assert.ok(await expand.evaluate(el => el === document.activeElement));
    assert.equal(await dialog.getByRole("button", { name: "Insert image" }).count(), 0);
  }
  await page.setViewportSize({ width: 375, height: 700 });
  await dialog.getByRole("button", { name: "Generated image 19" }).click();
  await dialog.getByLabel("Insert position").selectOption("bottom");
  await dialog.getByLabel("Alt text (optional)").fill("Berries & cream");
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
  await dialog.getByRole("button", { name: "Insert image" }).click();
  await dialog.waitFor({ state: "detached" });
  const inserted = await read();
  assert.ok(inserted.html.startsWith(draft.html + "<img"));
  assert.ok(inserted.html.includes(url(19)));
  assert.match(inserted.html, /Berries &amp; cream/);
  await page.frameLocator("iframe").getByRole("button", { name: "Change image Berries & cream" }).click();
  await dialog.getByRole("tab", { name: "Generated" }).click();
  await dialog.getByRole("button", { name: /^Generated image 1,/ }).click();
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
  await dialog.getByRole("button", { name: "Replace image" }).click();
  await dialog.waitFor({ state: "detached" });
  assert.ok((await read()).html.includes(url(1)));
  const undo = page.getByRole("button", { name: "Undo revision" });
  await undo.click();
  assert.deepEqual(await read(), inserted);
  await undo.click();
  assert.deepEqual(await read(), draft);
  assert.deepEqual(calls, Array(5).fill("GET /api/newsletter-images/generated"));
});

test("a described image is created in the Generated tab, selected and added to the draft", async t => {
  const draft = { title: "Gym", subject: "New classes", html: "<p>Join us</p>" };
  const page = await openDraft(t, draft);
  await page.setViewportSize({ width: 375, height: 700 });
  const dialog = page.getByRole("dialog");
  const read = () => page.evaluate(() => (window as any).draft);
  const url = (name: string) => `https://assets.example.org/newsletter-images/shop/generated/${name}.jpg`;
  const requests: any[] = [];
  let respond: (() => void) | undefined;
  let result: { status?: number; json: unknown } = { status: 502, json: { message: "Couldn’t generate the image." } };
  await page.route("**/api/newsletter-images/generated", route => route.fulfill({ json: { images: [{ src: url("old") }] } }));
  await page.route("**/api/newsletters/ai/image", async route => {
    requests.push(route.request().postDataJSON());
    await new Promise<void>(resolve => { respond = resolve; });
    await route.fulfill(result).catch(() => {});
  });
  const start = dialog.getByRole("button", { name: "Create image with AI", exact: true });
  const description = dialog.getByLabel("Describe your image");
  const generate = dialog.getByRole("button", { name: "Generate image", exact: true });
  const stop = dialog.getByRole("button", { name: "Stop generating" });
  async function submit() {
    await Promise.all([page.waitForRequest("**/api/newsletters/ai/image"), generate.click()]);
    await dialog.getByRole("status").filter({ hasText: "Creating your image" }).waitFor();
    await page.waitForTimeout(50);
  }

  await page.getByRole("button", { name: "Generated images", exact: true }).click();
  await dialog.getByRole("button", { name: "Generated image 1" }).waitFor();
  assert.equal(await description.count(), 0);
  await start.click();
  assert.ok(await description.evaluate(el => el === document.activeElement));
  assert.ok(await generate.isDisabled());
  await description.fill("A guy using the gym");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  assert.equal(await description.count(), 0);
  await start.click();
  assert.equal(await description.inputValue(), "A guy using the gym");
  await dialog.getByRole("button", { name: "square" }).click();
  await submit();
  assert.ok(await description.isDisabled());
  respond!();
  await dialog.getByRole("alert").filter({ hasText: "Couldn’t generate the image." }).waitFor();
  assert.equal(await description.inputValue(), "A guy using the gym");

  await submit();
  await stop.click();
  respond!();
  await generate.waitFor();
  await page.waitForTimeout(50);
  assert.equal(requests.length, 2, "Stopping must not start another generation");
  assert.equal(await description.inputValue(), "A guy using the gym");
  assert.equal(await dialog.getByRole("alert").count(), 0);

  result = { json: { src: url("gym") } };
  await submit();
  respond!();
  const created = dialog.getByRole("button", { name: /^Generated image 1,/ });
  await created.waitFor();
  assert.equal(await created.getAttribute("aria-pressed"), "true");
  assert.equal(await created.locator("img").getAttribute("src"), url("gym"));
  assert.equal(await description.count(), 0);
  await start.waitFor();
  assert.deepEqual(requests, Array(3).fill({ description: "A guy using the gym", format: "square" }));
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
  await dialog.getByLabel("Alt text (optional)").fill("Man lifting weights");
  await dialog.getByRole("button", { name: "Insert image" }).click();
  await dialog.waitFor({ state: "detached" });
  assert.ok((await read()).html.includes(url("gym")));

  // Switching tabs would cancel the request, so they stay locked until it finishes.
  await page.frameLocator("iframe").getByRole("button", { name: "Change image Man lifting weights" }).click();
  await dialog.getByRole("tab", { name: "Generated" }).click();
  await start.click();
  assert.equal(await description.inputValue(), "");
  await description.fill("A yoga class");
  await submit();
  assert.ok(await dialog.getByRole("tab", { name: "Upload" }).isDisabled());
  await stop.click();
  await dialog.getByRole("tab", { name: "Upload" }).click();
  await dialog.getByRole("button", { name: "Choose a file" }).waitFor();
  assert.equal(requests.length, 4);
});
