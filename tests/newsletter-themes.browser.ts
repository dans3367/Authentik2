// Run with node --import tsx --test tests/newsletter-themes.browser.ts
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import { missingContent } from "../shared/newsletterV1";
import { newsletterThemes } from "../shared/newsletterV2";
import { themeSamples, type Sample } from "../client/src/components/newsletter/editor-v2/themeSamples";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";

async function openStudio(t: TestContext, version: "v1" | "v3" = "v3") {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import "./client/src/components/newsletter/newsletter.css";
      ${version === "v1" ? `
      import { useState } from "react";
      import { template } from "@shared/newsletterV1";
      import Editor from "./client/src/components/newsletter/editor-v1/NewsletterEditor";
      function App() {
        const [doc, setDoc] = useState(() => template());
        window.draft = doc;
        window.reopen = setDoc;
        return <Editor document={doc} onChange={setDoc} title="My newsletter" subject=""
          publisher="Studio & Co" onTitle={()=>{}} onSubject={()=>{}}/>;
      }
      createRoot(document.querySelector("main")).render(<App/>);
      ` : `
      import Editor from "./client/src/components/newsletter/editor-v2/NewsletterEditor";
      createRoot(document.querySelector("main")).render(<Editor version="v3" businessType="Donut shop"
        onWriting={()=>{}} onChange={()=>{}} disabled={false} writing={false} />);
      `}
    `, resolveDir: process.cwd(), loader: "tsx" },
    jsx: "automatic", bundle: true, write: false, outdir: "dist", external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "test-api", setup(b) {
      b.onResolve({ filter: /lib\/queryClient$/ }, () => ({ path: "api", namespace: "test" }));
      b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
        contents: "export const apiRequest=(method,url,body)=>fetch(url,{method,body:JSON.stringify(body)});",
      }));
    } }],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(5000);
  const requests: unknown[] = [];
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html>
      <style>*{box-sizing:border-box;margin:0;padding:0;border:0 solid}button, input{background:none;color:inherit;font:inherit}
      .sr-only{position:absolute;clip-path:inset(50%)}main{height:100dvh}</style>
      <main class="newsletter-shell"></main>` });
    if (path.startsWith("/images/") || path.startsWith("/fonts/")) return route.fulfill({ path: "client/public" + path });
    if (route.request().resourceType() === "image") return route.fulfill({ path: "client/public/images/newsletter-themes/basic.webp" });
    if (path.endsWith("/ai/editor-v3")) {
      requests.push(route.request().postDataJSON());
      return route.fulfill({ json: { title: "Test", subject: "Test", html: "<p>Draft</p>" } });
    }
    return route.abort();
  });
  await page.goto("http://localhost/");
  await page.addStyleTag({ content: outputFiles.find(f => f.path.endsWith(".css"))!.text });
  await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith(".js"))!.text });
  return { page, requests };
}

test("browse and preview every theme, then generate from the selected design", async t => {
  const { page, requests } = await openStudio(t);
  const button = (name: RegExp) => page.getByRole("button", { name });
  const prompt = page.getByLabel("Newsletter idea");
  const examples = page.locator(".nv-starters button");
  await button(/Flavor of the week/).waitFor();
  const initial = await examples.allTextContents();
  assert.equal(initial.length, 3);
  assert.match(initial[0], /Maple pecan donuts/);
  const placeholder = await prompt.getAttribute("placeholder");
  await prompt.fill("Announce our new menu");
  await button(/^Theme Basic/).click();
  const cards = page.locator(".nt-card");
  assert.equal(await cards.count(), newsletterThemes.length);
  const search = page.getByRole("searchbox");
  for (const [category, photos, illustrations] of [["Editorial", 22, 9], ["Business", 23, 9], ["Retail", 23, 8],
    ["Food & drink", 21, 10], ["Wellness", 23, 8], ["Travel & events", 22, 10], ["Community", 22, 9],
    ["Home & garden", 3, 3], ["Arts & culture", 3, 3], ["Learning", 3, 3], ["Celebrations", 3, 3],
    ["Wildlife", 3, 3], ["Local services", 3, 3], ["Earth science", 3, 3], ["Seasons", 3, 3],
    ["Work life", 3, 3], ["Pastimes", 3, 3], ["Engineering", 3, 3], ["Weather", 3, 3],
    ["Languages", 3, 3], ["Serial fiction", 3, 3], ["Milestones", 3, 3]] as const) {
    for (const [term, count] of [["photo", photos], ["illustration", illustrations]] as const) {
      await search.fill(term);
      await page.locator(".nt-categories button").filter({ hasText: category }).click();
      assert.equal(await cards.count(), count, category + " " + term);
    }
  }
  await search.clear();
  await page.waitForFunction(() => Array.from(document.images).every(img => img.naturalWidth > 0));
  for (const [term, name] of [
    ["vector locomotive", "piston"], ["photo indonesian", "pagi"],
    ["photo golf", "fairway"], ["vector cassettes", "mixtape"],
    ["vector bowling", "tenpin"], ["photo waterfall", "cascade"],
    ["vector penguins", "floe"], ["photo colosseum", "ruins"],
    ["vector origami", "origami"], ["photo pottery", "clay"],
    ["vector quilting", "quilt"], ["photo tennis", "baseline"],
    ["vector jazz", "brass"], ["photo swim", "freestyle"], ["tutorial", "guide"],
    ["cycling", "cadence"], ["balloon tours", "aloft"], ["library", "shelf"],
  ] as const) {
    await search.fill(term);
    await button(new RegExp("^Preview " + name + "$", "i")).click();
    await page.locator(".nt-sheet").getByText(themeSamples[name].headline, { exact: true }).waitFor();
    await page.keyboard.press("Escape");
  }
  await search.fill("bakery");
  await search.press("Enter");
  assert.equal(requests.length, 0);
  assert.equal(await cards.count(), 3);
  await button(/Preview Roast/).click();
  await page.getByText("Meet the house blend", { exact: true }).last().waitFor();
  await button(/Next theme/).click();
  await button(/Use Crumb/).waitFor();
  await page.keyboard.press("Escape");
  await search.fill("no matches anywhere");
  await button(/Show all themes/).click();
  await button(/Choose Pulse/).click();
  assert.deepEqual(await examples.allTextContents(), initial);
  assert.equal(await prompt.getAttribute("placeholder"), placeholder);
  await button(/^Theme Pulse/).click();
  await button(/Food & drink/).click();
  assert.equal(await cards.count(), 31);
  await button(/Choose Supper/).click();
  await button(/^Theme Supper/).waitFor();
  assert.deepEqual(await examples.allTextContents(), initial);
  assert.equal(await prompt.inputValue(), "Announce our new menu");
  await page.setViewportSize({ width: 375, height: 770 });
  await button(/^Theme Supper/).click();
  await page.getByLabel("Category", { exact: true }).selectOption("Milestones");
  assert.equal(await cards.count(), 6);
  await button(/Preview Lullaby/).click();
  await button(/Back to themes/).click();
  await page.getByLabel("Category", { exact: true }).selectOption("Pastimes");
  assert.equal(await cards.count(), 6);
  await button(/Preview Illusion/).click();
  await button(/Back to themes/).click();
  await page.getByLabel("Category", { exact: true }).selectOption("Wildlife");
  assert.equal(await cards.count(), 6);
  await button(/Preview Flamingo/).click();
  await button(/Back to themes/).click();
  await page.getByLabel("Category", { exact: true }).selectOption("Business");
  await button(/Preview Blueprint/).click();
  await page.keyboard.press("ArrowRight");
  await button(/Use Counsel/).click();
  assert.deepEqual(await examples.allTextContents(), initial);
  assert.equal(await prompt.getAttribute("placeholder"), placeholder);
  await button(/Pick the next filling/).click();
  const idea = await prompt.inputValue();
  assert.match(idea, /filled donut/);
  assert.match(idea, /raspberry jam/);
  await button(/^Theme Counsel/).click();
  await button(/Preview Basic/).click();
  for (const name of newsletterThemes) {
    await button(new RegExp("Use " + name, "i")).waitFor();
    const sheet = page.locator(".nt-sheet");
    await sheet.locator("img").evaluate((image: HTMLImageElement) => image.decode());
    assert.ok(await sheet.evaluate(el => el.scrollWidth <= el.clientWidth), name);
    await button(/Next theme/).click();
  }
  await button(/Back to themes/).click();
  await page.getByLabel("Category", { exact: true }).selectOption("Retail");
  await button(/Preview HiFi/).click();
  await button(/Use HiFi/).click();
  await Promise.all([page.waitForResponse("**/ai/editor-v3"), button(/Create newsletter/).click()]);
  assert.deepEqual(requests, [{ theme: "hifi", prompt: idea }]);
});

function savedIdeas(id: number, kind: string, date = "2026-12-21T12:00:00.000Z") {
  return { id, createdAt: date, ideas: Array.from({ length: 5 }, (_, index) => ({
    title: `Donut idea ${id}-${index}`, kind,
    hook: "Give commuters a reason to stop by.",
    prompt: `Invite customers to try our donut pairing ${id}-${index} this weekend.`,
  })) };
}

test("V3 shows five ideas inline per turn and only fills the composer on selection", async t => {
  const { page, requests } = await openStudio(t);
  const generations: string[] = [];
  await page.route("**/editor-v3/ideas", route => {
    const body = route.request().postDataJSON();
    assert.deepEqual(Object.keys(body).sort(), ["exclude", "kind", "timeZone"]);
    assert.deepEqual(body.exclude, ["Flavor of the week", "Behind the glaze", "Pick the next filling"]);
    generations.push(body.kind);
    // Simulate a provider returning the wrong kind on the second request.
    return route.fulfill({ json: savedIdeas(generations.length, generations.length === 2 ? "promotion" : body.kind) });
  });
  const suggest = page.getByRole("button", { name: "Suggest more" });
  const newsletter = page.getByRole("menuitem", { name: "Newsletter" });
  const dialog = page.getByRole("dialog");
  const prompt = page.getByLabel("Newsletter idea");
  await prompt.fill("Keep my own copy");
  await suggest.click();
  await newsletter.waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("menu").waitFor({ state: "hidden" });
  assert.equal(generations.length, 0);
  await suggest.click();
  await newsletter.click();
  const inline = page.locator(".nv-idea-results");
  await inline.getByText("Donut idea 1-0").waitFor();
  assert.equal(await dialog.count(), 0);
  assert.equal(await inline.locator(".nv-idea-list .nv-idea-pick").count(), 5);
  await suggest.click();
  await newsletter.click();
  await page.getByRole("alert").waitFor();
  await inline.getByText("Donut idea 1-0").waitFor();
  await page.getByRole("button", { name: "Try again" }).click();
  await inline.getByText("Donut idea 3-0").waitFor();
  assert.equal(await prompt.inputValue(), "Keep my own copy");
  assert.equal(await page.locator(".nv-starters button").count(), 3);
  await page.setViewportSize({ width: 375, height: 740 });
  await suggest.click();
  await page.getByRole("menuitem", { name: "Promotional email" }).click();
  await inline.getByText("Donut idea 4-0").waitFor();
  assert.equal(await inline.locator(".nv-idea-list .nv-idea-pick").count(), 5);
  assert.ok(await page.locator(".nv-ideas").evaluate(el => el.scrollWidth <= el.clientWidth));
  await inline.getByRole("button", { name: "Previous ideas" }).click();
  await inline.getByText("Newsletter ideas").waitFor();
  await inline.getByRole("button", { name: "Next ideas" }).click();
  await inline.getByText("Promotional email ideas").waitFor();
  await page.route("**/editor-v3/ideas?kind=promotion", route => route.fulfill({ json: { batches: [], hasMore: false } }));
  await inline.getByRole("button", { name: "View past suggestions" }).click();
  assert.equal(await dialog.getByRole("button", { name: "Promotional emails" }).getAttribute("aria-pressed"), "true");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await inline.getByText("Donut idea 4-4").click();
  assert.equal(await prompt.inputValue(), savedIdeas(4, "promotion").ideas[4].prompt);
  assert.ok(await prompt.evaluate(el => el === document.activeElement));
  assert.deepEqual(generations, ["newsletter", "newsletter", "newsletter", "promotion"]);
  assert.deepEqual(requests, []);
});

test("V3 tailors suggestions to separate newsletter and promotion details and retries the submitted brief", async t => {
  const { page, requests } = await openStudio(t);
  const calls: { kind: string; brief?: string }[] = [];
  await page.route("**/editor-v3/ideas", route => {
    const { kind, brief } = route.request().postDataJSON();
    calls.push({ kind, brief });
    return route.fulfill({ json: calls.length === 1 ? {} : savedIdeas(calls.length, kind) });
  });
  const prompt = page.getByLabel("Newsletter idea");
  const dialog = page.getByRole("dialog", { name: "What do you have in mind?" });
  const field = dialog.getByRole("textbox");
  const submit = dialog.getByRole("button", { name: "Suggest 5 ideas" });
  const suggest = page.getByRole("button", { name: "Suggest more" });
  async function openDetails() {
    await suggest.click();
    await page.getByRole("menuitem", { name: "Add details" }).click();
    await dialog.waitFor();
  }
  const newsletter = "Show how we make our glaze and ask for flavor suggestions.";
  const promotion = "Free coffee with a dozen donuts on Friday, in store only.";
  await prompt.fill("Keep my draft");
  await openDetails();
  await field.fill("  ");
  assert.ok(await submit.isDisabled());
  await field.fill(newsletter);
  await dialog.getByRole("button", { name: "Promotional email" }).click();
  assert.equal(await field.inputValue(), "");
  await field.fill("  " + promotion + "  ");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(calls.length, 0);
  await page.setViewportSize({ width: 375, height: 740 });
  await openDetails();
  await dialog.getByRole("button", { name: "Promotional email" }).click();
  assert.equal((await field.inputValue()).trim(), promotion);
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await submit.click();
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByText("Donut idea 2-0").waitFor();
  await openDetails();
  await dialog.getByRole("button", { name: "Newsletter" }).click();
  assert.equal(await field.inputValue(), newsletter);
  await submit.click();
  await page.getByText("Donut idea 3-0").waitFor();
  assert.equal(await prompt.inputValue(), "Keep my draft");
  await suggest.click();
  await page.getByRole("menuitem", { name: "Promotional email" }).click();
  await page.getByText("Donut idea 4-0").waitFor();
  assert.deepEqual(calls, [
    { kind: "promotion", brief: promotion }, { kind: "promotion", brief: promotion },
    { kind: "newsletter", brief: newsletter }, { kind: "promotion", brief: undefined },
  ]);
  await page.getByRole("button", { name: "Previous ideas" }).click();
  await page.getByText("Donut idea 3-1").click();
  assert.equal(await prompt.inputValue(), savedIdeas(3, "newsletter").ideas[1].prompt);
  assert.deepEqual(requests, []);
});

test("V3 browses local days and older sets during generation and reopens history without generating", async t => {
  const { page, requests } = await openStudio(t);
  const calls: string[] = [];
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const recent = savedIdeas(3, "newsletter");
  const older = savedIdeas(1, "newsletter", "2026-12-16T12:00:00.000Z");
  await page.route("**/editor-v3/ideas*", async route => {
    const request = route.request();
    const query = new URL(request.url()).searchParams;
    if (request.method() === "POST") {
      calls.push(request.postDataJSON().kind);
      await pending;
      return route.fulfill({ json: savedIdeas(4, "newsletter") });
    }
    if (query.get("kind") === "promotion") {
      return route.fulfill({ json: { batches: [savedIdeas(8, "promotion")], hasMore: false } });
    }
    assert.equal(query.get("kind"), "newsletter");
    if (query.has("before")) {
      assert.equal(query.get("before"), "2");
      return route.fulfill({ json: { batches: [older], hasMore: false } });
    }
    return route.fulfill({ json: { batches: [recent, savedIdeas(2, "newsletter", "2026-12-21T11:55:00.000Z")], hasMore: true } });
  });
  const suggest = page.getByRole("button", { name: "Suggest more" });
  const dialog = page.getByRole("dialog");
  await suggest.click();
  await page.getByRole("menuitem", { name: "Newsletter" }).click();
  await page.getByRole("button", { name: "Finding ideas…" }).waitFor();
  await page.getByRole("button", { name: "Past suggestions", exact: true }).click();
  await dialog.getByRole("button", { name: "Load older ideas" }).click();
  await dialog.getByText("Donut idea 1-0").first().waitFor();
  assert.equal(await dialog.locator("h3").count(), 2);
  assert.equal(await dialog.locator("time").count(), 3);
  await dialog.locator("summary").last().click();
  finish();
  await dialog.locator("summary").filter({ hasText: "Donut idea 4-0" }).waitFor();
  await dialog.getByText("Donut idea 1-3").click();
  assert.equal(await page.getByLabel("Newsletter idea").inputValue(), older.ideas[3].prompt);
  await page.setViewportSize({ width: 375, height: 740 });
  await page.getByRole("button", { name: "View past suggestions" }).click();
  await dialog.locator("summary").filter({ hasText: "Donut idea 3-0" }).waitFor();
  await dialog.getByRole("button", { name: "Promotional emails" }).click();
  await dialog.locator("summary").filter({ hasText: "Donut idea 8-0" }).click();
  assert.equal(await dialog.locator("summary").count(), 1);
  assert.equal(await dialog.locator("details[open] .nv-idea-pick").count(), 5);
  await dialog.getByText("Donut idea 8-2").click();
  assert.equal(await page.getByLabel("Newsletter idea").inputValue(), savedIdeas(8, "promotion").ideas[2].prompt);
  assert.deepEqual(calls, ["newsletter"]);
  assert.deepEqual(requests, []);
});

test("V3 stars single ideas inline and in history, then reuses or removes them in Favorites", async t => {
  const { page, requests } = await openStudio(t);
  const newsletter = savedIdeas(12, "newsletter");
  const promotion = savedIdeas(7, "promotion");
  const updates: unknown[] = [];
  let failed = false;
  await page.route("**/editor-v3/ideas**", route => {
    const request = route.request();
    if (request.method() === "POST") return route.fulfill({ json: newsletter });
    if (request.method() === "PATCH") {
      assert.ok(request.url().endsWith("/ideas/favorite"));
      const change = request.postDataJSON();
      if (!failed) {
        failed = true;
        return route.fulfill({ status: 500, json: { message: "Failed" } });
      }
      updates.push(change);
      const batch = change.batchId === newsletter.id ? newsletter : promotion;
      Object.assign(batch.ideas[change.index], { favorite: change.favorite });
      return route.fulfill({ json: { favorite: change.favorite } });
    }
    const kind = new URL(request.url()).searchParams.get("kind");
    const batches = kind === "favorites" ? [newsletter, promotion] : [kind === "promotion" ? promotion : newsletter];
    return route.fulfill({ json: { batches, hasMore: false } });
  });
  const prompt = page.getByLabel("Newsletter idea");
  await prompt.fill("Keep this text");
  await page.getByRole("button", { name: "Suggest more" }).click();
  await page.getByRole("menuitem", { name: "Newsletter" }).click();
  const inline = page.locator(".nv-idea-results");
  const star = inline.getByRole("button", { name: "Favorite Donut idea 12-2" });
  await star.click();
  await inline.getByRole("alert").waitFor();
  assert.equal(await star.getAttribute("aria-pressed"), "false");
  await star.click();
  await inline.locator('.nv-idea-star[aria-pressed=true]').waitFor();
  assert.equal(await prompt.inputValue(), "Keep this text");
  await page.getByRole("button", { name: "View past suggestions" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Promotional emails" }).click();
  await dialog.locator("summary").click();
  await dialog.getByRole("button", { name: "Favorite Donut idea 7-4" }).click();
  await dialog.getByRole("button", { name: "Favorites", exact: true }).click();
  await dialog.getByText("Donut idea 7-4").waitFor();
  assert.deepEqual(await dialog.locator(".nv-idea-pick strong").allTextContents(), ["Donut idea 12-2", "Donut idea 7-4"]);
  await page.setViewportSize({ width: 375, height: 740 });
  assert.ok(await dialog.locator(".nv-idea-switch").evaluate(el => el.scrollWidth <= el.clientWidth));
  await dialog.getByRole("button", { name: "Favorite Donut idea 12-2" }).click();
  await dialog.getByText("Donut idea 12-2").waitFor({ state: "detached" });
  assert.equal(await star.getAttribute("aria-pressed"), "false");
  assert.equal(await prompt.inputValue(), "Keep this text");
  await dialog.getByText("Donut idea 7-4").click();
  assert.equal(await prompt.inputValue(), promotion.ideas[4].prompt);
  assert.deepEqual(updates, [
    { batchId: 12, index: 2, favorite: true },
    { batchId: 7, index: 4, favorite: true },
    { batchId: 12, index: 2, favorite: false },
  ]);
  assert.deepEqual(requests, []);
});

test("V1 applies each theme as an editable, undoable design and sends only fresh themes to V3 for generation", async t => {
  const { page, requests } = await openStudio(t, "v1");
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const frame = page.frameLocator("iframe");
  const saved = () => page.evaluate(() => JSON.stringify((window as any).draft)).then(readEditorDocument);
  const gallery = async () => {
    await button("Templates").click();
    await page.locator(".ev-covers img").evaluateAll(images => Promise.all(images.map(img => (img as HTMLImageElement).decode())));
    await button(`Browse ${newsletterThemes.length} themes`).click();
  };
  const prompt = page.getByLabel("Ask AI");
  const initial = await saved();
  await prompt.fill("Write about the summer menu");
  for (const theme of newsletterThemes) {
    await gallery();
    await button(new RegExp("^Choose " + theme + " ·", "i")).click();
    const { headline, photoId }: Sample = themeSamples[theme];
    await frame.getByText(headline, { exact: true }).waitFor();
    await frame.locator("img").evaluate((el: HTMLImageElement) => el.decode());
    const doc = await saved();
    assert.ok(doc?.editor === "v1");
    assert.equal(doc.order.length, 1);
    assert.equal(doc.elements[doc.order[0]].type, "Design");
    assert.match(missingContent(doc)!, /Link URL/);
    const html = await renderNewsletterV1(doc);
    assert.ok(html.includes(photoId ? "https://images.unsplash.com/photo-" + photoId : `/images/newsletter-artwork/${theme}.png`), theme);
    assert.equal(html.includes("Studio &amp; Co"), theme === "folio" || theme === "spectrum");
    assert.doesNotMatch(html, /newsletter-themes|href="#"|nt-sample|inert|contenteditable|<link\b/);
    await button("Undo").click();
    assert.deepEqual(await saved(), initial);
  }
  assert.deepEqual(requests, []);
  assert.equal(await page.getByLabel("Newsletter name").inputValue(), "My newsletter");
  assert.equal(await prompt.inputValue(), "Write about the summer menu");
  await button("Redo").click();
  await gallery();
  const last = newsletterThemes.at(-1)!;
  await page.getByRole("button", { name: new RegExp("^Choose " + last + " ·", "i"), pressed: true }).waitFor();
  await page.keyboard.press("Escape");
  await button("Blocks").click();
  await button("Generate").click();
  await frame.getByText("Draft").waitFor();
  assert.deepEqual(requests, [{ prompt: "Write about the summer menu", theme: last }]);

  await page.setViewportSize({ width: 375, height: 770 });
  await button("Show blocks").click();
  await gallery();
  await page.getByRole("searchbox").fill("bakery");
  await button("Preview Roast").click();
  await button("Use Roast").click();
  const heading = frame.locator("h1");
  await heading.fill("My house blend");
  await frame.locator("a").click();
  await button("Show properties").click();
  await page.getByLabel("Link URL").fill("https://example.org/coffee");
  await button("Close properties").click();
  const edited = await saved();
  assert.ok(edited?.editor === "v1");
  assert.equal(missingContent(edited), undefined);
  assert.match(await renderNewsletterV1(edited), /My house blend.*href="https:\/\/example.org\/coffee"/s);
  await page.evaluate(doc => (window as any).reopen(doc), edited);
  await frame.getByText("My house blend").waitFor();
  assert.equal(await frame.locator("a").getAttribute("href"), "https://example.org/coffee");
  await button("Show blocks").click();
  await prompt.fill("Shorten the opening");
  await button("Generate").click();
  await frame.getByText("Draft").waitFor();
  assert.equal(requests.length, 2);
  const revision = requests[1] as { theme?: string; current: { html: string; subject: string } };
  assert.equal(revision.theme, undefined);
  assert.ok(revision.current.subject);
  assert.match(revision.current.html, /My house blend/);
});

test("V1 chooses and scales photos in blocks, product cards and imported HTML", async t => {
  const { page } = await openStudio(t, "v1");
  const { default: postcss } = await import("postcss");
  const { default: tailwindcss } = await import("tailwindcss");
  const styles = await postcss([tailwindcss({ config: "./tailwind.config.ts" })])
    .process("@tailwind base; @tailwind components; @tailwind utilities;", { from: "client/src/index.css" });
  await page.addStyleTag({ content: styles.css });
  const errors: Error[] = [];
  page.on("pageerror", e => errors.push(e));
  const src = "https://images.unsplash.com/photo-ocean";
  const photo = { id: "ocean", url: src, thumbUrl: src, alt: "Blue ocean",
    attribution: { name: "Kay", profileUrl: "https://unsplash.com/@kay" } };
  await page.route("**/api/newsletter-images/unsplash/search?*", route => {
    const query = new URL(route.request().url()).searchParams.get("q");
    return route.fulfill({ json: { results: [{ ...photo, alt: query + " photo" }], totalPages: 1 } });
  });
  await page.route("**/api/newsletter-images/unsplash", route => {
    assert.deepEqual(route.request().postDataJSON(), { photoId: "ocean" });
    return route.fulfill({ json: { url: src, alt: photo.alt } });
  });
  const saved = async () => {
    const doc = readEditorDocument(await page.evaluate(() => JSON.stringify((window as any).draft)));
    assert.ok(doc?.editor === "v1");
    return doc;
  };
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const properties = page.locator(".ev-right");
  const dialog = page.getByRole("dialog");
  await button("Templates").click();
  assert.deepEqual((await page.locator(".ev-templates button").allTextContents()).map(text => text.trim()), [`Browse ${newsletterThemes.length} themes`, "Blank"]);
  await button("Blank").click();
  await button("Add Image").click();
  await page.locator(".ev-paper .ev-image").click();
  await button("Nature photo").waitFor();
  await button("Travel").click();
  await button("Travel photo").waitFor();
  await dialog.getByLabel("Search Unsplash").fill("waves");
  await dialog.getByLabel("Search Unsplash").press("Enter");
  await button("waves photo").click();
  await dialog.waitFor({ state: "detached" });
  const image = page.locator(".ev-paper img").first();
  await image.evaluate((el: HTMLImageElement) => el.decode());
  await properties.getByLabel("Image width").fill("56");
  await properties.getByLabel("Aspect ratio").selectOption("1/1");
  await properties.getByLabel("Image fit").selectOption("contain");
  await properties.getByLabel("Caption").fill("Summer");
  await properties.getByLabel("Link URL").fill("https://example.org/shop");
  await button("Align right").click();
  for (const mode of ["Desktop", "Mobile"]) {
    await button(mode).click();
    assert.ok(await image.evaluate(el => {
      const rect = el.getBoundingClientRect(), parent = el.parentElement!.getBoundingClientRect();
      return Math.abs(rect.width / parent.width - .56) < .01 && Math.abs(rect.width - rect.height) < 1 && Math.abs(rect.right - parent.right) < 1;
    }));
  }
  const doc = await saved();
  assert.match(await renderNewsletterV1(doc), /example.org\/shop.*alt="Blue ocean".*width:56%.*Summer/s);
  const handle = await page.getByRole("slider", { name: "Resize image" }).boundingBox();
  assert.ok(handle);
  await page.mouse.move(handle.x + 12, handle.y + 12);
  await page.mouse.down();
  await page.mouse.move(handle.x + 65, handle.y + 12, { steps: 12 });
  await page.mouse.up();
  assert.ok(Number(await properties.getByLabel("Image width").inputValue()) < 45);
  await button("Undo").click();
  assert.deepEqual(await saved(), doc);
  await properties.getByRole("button", { name: "Remove image" }).click();
  await button("Undo").click();
  assert.deepEqual(await saved(), doc);
  await button("Add Product Grid").click();
  await button("Choose image for product 2").click();
  await button("Nature photo").click();
  await dialog.waitFor({ state: "detached" });
  await properties.getByLabel("Image width").fill("73");
  const grid = await saved();
  const items = grid.elements[grid.order[1]].props.products!;
  assert.equal(items[1].imageWidth, 73);
  assert.equal(items[1].photoCredit?.name, "Kay");
  assert.doesNotMatch(await page.locator(".ev-paper").innerText(), /Photo by |on Unsplash/);
  assert.doesNotMatch(await renderNewsletterV1(grid), /Photo by |@kay|>Unsplash</);
  assert.equal(items[0].src, undefined);
  assert.equal(items[2].src, undefined);
  const uploaded = "https://cdn.example.org/newsletter-images/cup.webp";
  await page.route("**/api/newsletter-images/upload", route => route.fulfill({ json: { url: uploaded } }));
  await button("Add Product").click();
  await page.setViewportSize({ width: 375, height: 760 });
  await page.locator(".ev-product .ev-image").click();
  await button("Nature photo").waitFor();
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await dialog.getByRole("tab", { name: "Upload" }).click();
  await dialog.locator('input[type=file]').setInputFiles("client/public/images/newsletter-themes/basic.webp");
  await dialog.getByLabel("Alt text (optional)").fill("A travel cup");
  await button("Use image").click();
  await dialog.waitFor({ state: "detached" });
  const product = await saved();
  assert.equal(product.elements[product.order[2]].props.src, uploaded);
  assert.match(await renderNewsletterV1(product), /alt="A travel cup"/);
  await page.setViewportSize({ width: 1366, height: 900 });

  await page.evaluate(() => (window as any).reopen({ editor: "v1", order: ["b_html"], elements: {
    b_html: { type: "Design", props: { html: '<div><img src="https://images.unsplash.com/photo-test" width="200" height="32" style="height:32px;max-width:120px"/></div>' } },
  } }));
  const imported = page.frameLocator("iframe").locator("img");
  await imported.click();
  await properties.getByLabel("Image width").fill("70");
  await button("Replace image").click();
  await button("Nature photo").click();
  await dialog.waitFor({ state: "detached" });
  const html = await renderNewsletterV1(await saved());
  assert.match(html, /photo-ocean/);
  assert.match(html, /width:70%/);
  assert.match(html, /height:auto/);
  assert.doesNotMatch(html, /height="32"|120px|photo-test/);
  assert.deepEqual(errors, []);
});

test("V1 creates and removes an inline link and exports a numbered list", async t => {
  const { page } = await openStudio(t, "v1");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Templates").click();
  await button("Blank").click();
  await button("Add Text").click();
  const text = page.getByRole("textbox", { name: "Paragraph text" });
  await text.click();
  await text.press("ControlOrMeta+a");
  await page.keyboard.type("Read more");
  await text.press("ControlOrMeta+a");
  await button("Edit link").click();
  await page.getByLabel("Link URL").fill("javascript:alert(1)");
  assert.ok(await button("Apply link").isDisabled());
  await page.getByLabel("Link URL").fill("https://example.org/news");
  await button("Apply link").click();
  await text.locator("a").waitFor();
  await page.getByLabel("Paragraph style").selectOption("ol");
  const html = await renderNewsletterV1(await page.evaluate(() => (window as any).draft));
  assert.match(html, /<ol[^>]*><li><a[^>]*example.org\/news[^>]*>Read more<\/a><\/li>/);
  await text.locator("a").click();
  await button("Edit link").click();
  await button("Remove link").click();
  await text.locator("a").waitFor({ state: "detached" });
  assert.equal(await text.innerText(), "Read more");
});

test("V1 block controls update the canvas and reopen with matching email styles", async t => {
  const { page } = await openStudio(t, "v1");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const panel = page.locator(".ev-right");
  const range = (name: string, value: string) => panel.getByRole("slider", { name, exact: true }).fill(value);
  await button("Templates").click();
  await button("Blank").click();
  await button("Add Heading").click();
  await panel.getByLabel("Heading level").selectOption("h1");
  await panel.getByRole("combobox", { name: "Font", exact: true }).selectOption("Georgia");
  await range("Line height", "125");
  await range("Horizontal padding", "35");
  await button("Add Button").click();
  await panel.getByLabel("Button URL").fill("mailto:hello@example.org");
  await panel.getByLabel("Full width").check();
  await range("Button corners", "20");
  await button("Add Columns").click();
  await range("First column width", "40");
  await range("Column gap", "22");
  await button("Add Divider").click();
  await panel.getByLabel("Line style").selectOption("dotted");
  await range("Thickness", "3");
  await range("Line width", "65");
  await button("Add Spacer").click();
  await range("Height", "180");
  const saved = readEditorDocument(await page.evaluate(() => JSON.stringify((window as any).draft)));
  assert.ok(saved?.editor === "v1");
  await button("Templates").click();
  await button("Blank").click();
  await page.evaluate(doc => (window as any).reopen(doc), saved);
  await page.locator(".ev-cta").waitFor();
  assert.deepEqual(await page.evaluate(() => [
    getComputedStyle(document.querySelector('[data-block="Heading"] .ev-content')!).fontFamily,
    getComputedStyle(document.querySelector(".ev-cta")!).borderRadius,
    getComputedStyle(document.querySelector(".ev-columns > div")!).paddingRight,
    getComputedStyle(document.querySelector(".ev-content hr")!).borderTopStyle,
    getComputedStyle(document.querySelector('[data-block="Spacer"] .ev-content')!).height,
  ]), ["Georgia, serif", "20px", "11px", "dotted", "180px"]);
  const html = await renderNewsletterV1(saved);
  assert.match(html, /<h1[^>]*font-family:Georgia[^>]*line-height:1.25/);
  assert.match(html, /mailto:hello@example.org.*border-radius:20px.*width="40%".*padding-right:11px.*3px dotted.*height:180px/s);
});
