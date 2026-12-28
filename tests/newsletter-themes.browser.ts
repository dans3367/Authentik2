// Run with node --import tsx --test tests/newsletter-themes.browser.ts
import assert from "node:assert/strict";
process.env.R2_PUBLIC_URL = "https://assets.example.org";
import test, { type TestContext } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import { promotionSamples } from "../client/src/components/newsletter/editor-v2/promotionSamples";
import { insertBlock, missingContent, productThemes, template } from "../shared/newsletterV1";
import { isIllustratedTheme } from "../shared/newsletterArtwork";
import { newsletterThemes } from "../shared/newsletterV2";
import { themeSamples, type Sample } from "../client/src/components/newsletter/editor-v2/themeSamples";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";

async function openStudio(t: TestContext, version: "v1" | "v3" = "v3", promotion?: boolean) {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import "./client/src/components/newsletter/newsletter.css";
      ${version === "v1" ? `
      import { useState } from "react";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import "@/i18n";
      import { template } from "@shared/newsletterV1";
      import Editor from "./client/src/components/newsletter/editor-v1/NewsletterEditor";
      function App() {
        const [doc, setDoc] = useState(() => template());
        window.draft = doc;
        window.reopen = setDoc;
        return <Editor promotion={${promotion}} document={doc} onChange={setDoc} title="My newsletter" subject=""
          publisher="Studio & Co" onTitle={()=>{}} onSubject={()=>{}}/>;
      }
      createRoot(document.querySelector("main")).render(<QueryClientProvider client={new QueryClient()}><App/></QueryClientProvider>);
      ` : `
      import Editor from "./client/src/components/newsletter/editor-v2/NewsletterEditor";
      createRoot(document.querySelector("main")).render(<Editor promotion={${promotion}} version="v3" businessType="Donut shop"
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

for (const promotion of [false, true]) {
  test(`V3 fades in each new set of ${promotion ? "promotional email" : "newsletter"} ideas, but not when paging or with reduced motion`, async t => {
    const { page } = await openStudio(t, "v3", promotion);
    const kind = promotion ? "promotion" : "newsletter";
    let sets = 0;
    await page.route("**/editor-v3/ideas", route => route.fulfill({ json: savedIdeas(++sets, kind) }));
    const cards = page.locator(".nv-idea-results .nv-idea-card");
    async function suggest() {
      await page.getByRole("button", { name: "Suggest more" }).click();
      if (!promotion) await page.getByRole("menuitem", { name: "Newsletter" }).click();
    }
    const delays = () => cards.evaluateAll(all => all.flatMap(card =>
      card.getAnimations().map(animation => animation.effect!.getTiming().delay)));
    const settle = () => cards.evaluateAll(all => Promise.all(all.flatMap(card =>
      card.getAnimations().map(animation => animation.finished))).then(() => all.map(card => getComputedStyle(card).opacity)));
    // Hold animations at the start so a slow machine can't miss them.
    const client = await page.context().newCDPSession(page);
    await client.send("Animation.enable");
    const speed = (playbackRate: number) => client.send("Animation.setPlaybackRate", { playbackRate });

    for (let set = 1; set <= 2; set++) {
      await speed(.05);
      await suggest();
      await cards.getByText(`Donut idea ${set}-0`).waitFor();
      assert.deepEqual(await delays(), [0, 80, 160, 240, 320]);
      assert.ok(await cards.last().evaluate(card => Number(getComputedStyle(card).opacity) < 1));
      await speed(1);
      assert.deepEqual(await settle(), Array(5).fill("1"));
    }
    await page.getByRole("button", { name: "Previous ideas" }).click();
    await cards.getByText("Donut idea 1-0").waitFor();
    assert.deepEqual(await delays(), []);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await suggest();
    await cards.getByText("Donut idea 3-0").waitFor();
    assert.deepEqual(await delays(), []);
  });
}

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
    const { headline }: Sample = themeSamples[theme];
    await frame.getByText(headline, { exact: true }).waitFor();
    await frame.locator("img").evaluate((el: HTMLImageElement) => el.decode());
    const doc = await saved();
    assert.ok(doc?.editor === "v1");
    assert.equal(doc.order.length, 1);
    assert.equal(doc.elements[doc.order[0]].type, "Design");
    assert.match(missingContent(doc)!, /Link URL/);
    const html = await renderNewsletterV1(doc);
    assert.ok(html.includes(!isIllustratedTheme(theme) ? `/images/newsletter-themes/${theme}.webp` : `/images/newsletter-artwork/${theme}.png`), theme);
    assert.equal(html.includes("Studio &amp; Co"), theme === "folio" || theme === "spectrum");
    assert.doesNotMatch(html, /href="#"|nt-sample|inert|contenteditable|<link\b/);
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
  const src = "https://assets.example.org/newsletter-images/tenant/photo-ocean";
  const photo = { id: "pexels:21", provider: "pexels", url: src, thumbUrl: src, alt: "Blue ocean",
    attribution: { name: "Kay", profileUrl: "https://www.pexels.com/@kay" } };
  await page.route("**/api/newsletter-images/stock/search?*", route => {
    const query = new URL(route.request().url()).searchParams.get("q");
    return route.fulfill({ json: { results: [{ ...photo, alt: query + " photo" }], totalPages: 1 } });
  });
  await page.route("**/api/newsletter-images/stock", route => {
    assert.deepEqual(route.request().postDataJSON(), { photoId: "pexels:21" });
    return route.fulfill({ json: { url: src, alt: photo.alt, attribution: photo.attribution } });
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
  await dialog.getByLabel("Search stock photos").fill("waves");
  await dialog.getByLabel("Search stock photos").press("Enter");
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
  assert.doesNotMatch(await page.locator(".ev-paper").innerText(), /Photo by |on Pexels/);
  assert.doesNotMatch(await renderNewsletterV1(grid), /Photo by |@kay|>Pexels</);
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
    b_html: { type: "Design", props: { html: '<div><img src="https://assets.example.org/newsletter-images/tenant/photo-test" width="200" height="32" style="height:32px;max-width:120px"/></div>' } },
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

test("V1 drops an Offer into a theme and restyles its saved copy without using it again", async t => {
  const { page } = await openStudio(t, "v1");
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  let uses = 0;
  const sale = { id: "1", title: "20% off dinner", type: "sale" };
  await page.route("**/api/promotions?*", route => route.fulfill({ json: { promotions: [sale], pagination: { pages: 1 } } }));
  await page.route("**/api/promotions/1/use", route => {
    uses++;
    assert.deepEqual(route.request().postDataJSON(), { format: "block" });
    return route.fulfill({ json: { promotion: { ...sale, code: "DINNER20", contentHtml: "<p>Friday only</p>",
      design: { template: "coupon", accent: "#aa0000" } } } });
  });
  await button("Templates").click();
  await button("Browse " + newsletterThemes.length + " themes").click();
  await button(/^Choose Orbit ·/i).click();
  const target = page.frameLocator('iframe[title="Newsletter body"]').locator("h1");
  await target.waitFor();
  await target.scrollIntoViewIfNeeded();
  const heading = await target.boundingBox();
  const tile = await button("Insert Offer block").boundingBox();
  assert.ok(tile && heading);
  await page.mouse.move(tile.x + 20, tile.y + 15);
  await page.mouse.down();
  await page.mouse.move(heading.x + 20, heading.y + heading.height - 5, { steps: 20 });
  await page.locator(".ev-insert-line").waitFor();
  await page.mouse.up();
  const preview = page.frameLocator('iframe[title="Offer preview"]');
  await preview.getByText("Your offer").waitFor();
  await button("Choose offer template").click();
  await button(/20% off dinner/).click();
  await preview.getByText("DINNER20").waitFor();
  const radio = (name: string) => page.getByRole("radio", { name });
  assert.ok(await radio("Coupon").isChecked());
  for (const name of ["Classic", "Boutique", "Coupon", "Spotlight"]) {
    await radio(name).check();
    const card = preview.locator(name === "Classic" ? "[data-promotion-type]:not([data-promotion-template])"
      : '[data-promotion-template="' + name.toLowerCase() + '"]');
    await card.getByText("DINNER20").waitFor();
    if (process.env.PROMO_SHOTS) await page.screenshot({ path: process.env.PROMO_SHOTS + "/offer-" + name + ".png" });
  }
  const saved = readEditorDocument(await page.evaluate(() => JSON.stringify((window as any).draft)));
  assert.ok(saved?.editor === "v1");
  assert.equal(saved.order.length, 1);
  const html = await renderNewsletterV1(saved);
  assert.match(html, /data-promotion-template="spotlight".*#84f0db.*Friday only.*DINNER20/s);
  assert.doesNotMatch(html, /#aa0000/);
  await button("Delete block").click();
  await page.locator('[data-block="Offer"]').waitFor({ state: "detached" });
  await page.evaluate(doc => (window as any).reopen(doc), saved);
  await preview.getByText("DINNER20").waitFor();
  assert.equal(uses, 1);
});

test("V1 adds a custom Offer on mobile and picks up colors from imported HTML", async t => {
  const { page } = await openStudio(t, "v1");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Insert Offer block").waitFor();
  await page.setViewportSize({ width: 375, height: 780 });
  await page.evaluate(() => (window as any).reopen({
    editor: "v1", order: ["b_old"], elements: { b_old: { type: "Design", props: {
      html: '<div style="background-color:#fef3dc;color:#611922"><a href="https://example.org" style="background-color:#f9b442">Visit</a></div>',
    } } },
  }));
  await page.frameLocator('iframe[title="Newsletter body"]').getByText("Visit").waitFor();
  await button("Show blocks").click();
  await button("Insert Offer block").click();
  await page.getByRole("radio", { name: "Coupon" }).check();
  await page.getByLabel("Headline", { exact: true }).fill("25% off lunch");
  await page.getByLabel("Message", { exact: true }).fill("Today only");
  await page.getByLabel("Offer code (optional)").fill("LUNCH");
  await button("Close properties").click();
  const preview = page.frameLocator('iframe[title="Offer preview"]');
  await preview.getByText("LUNCH", { exact: true }).waitFor();
  if (process.env.PROMO_SHOTS) await page.screenshot({ path: process.env.PROMO_SHOTS + "/offer-mobile.png" });
  assert.ok(await preview.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth));
  const saved = readEditorDocument(await page.evaluate(() => JSON.stringify((window as any).draft)));
  assert.ok(saved?.editor === "v1");
  assert.equal(missingContent(saved), undefined);
  assert.match(await renderNewsletterV1(saved), /data-promotion-template="coupon".*#fef3dc.*#f9b442.*Today only.*LUNCH/s);
});

test("promotion layouts preview and save independent products with matching additions", async t => {
  const { page } = await openStudio(t, "v1", true);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const saved = () => page.evaluate(() => JSON.stringify((window as any).draft)).then(readEditorDocument);
  const products = page.getByRole("textbox", { name: "Product name" });
  for (const theme of productThemes) {
    const sample = promotionSamples[theme];
    const label = theme[0].toUpperCase() + theme.slice(1);
    await button("Templates").click();
    await button(`Browse ${newsletterThemes.length} themes`).click();
    assert.equal(await page.locator(".nt-card").count(), productThemes.length);
    await button("Preview " + label).click();
    const preview = page.locator(".nt-sheet .nt-sample");
    await preview.getByText(sample.headline, { exact: true }).waitFor();
    await preview.locator("img").evaluateAll(images => Promise.all(images.map(img => (img as HTMLImageElement).decode())));
    await button("Use " + label).click();
    await products.last().waitFor();
    assert.deepEqual(await products.allTextContents(), sample.products.map(([name]) => name));
    const doc = await saved();
    assert.ok(doc?.editor === "v1");
    assert.match(missingContent(doc)!, /Link URL/);
    const html = await renderNewsletterV1(doc);
    assert.ok(html.includes(sample.headline));
    assert.doesNotMatch(html, /data-v1-block|href="#"/);
    // Measure the sanitized email without the gallery or editor styles.
    const sizes = await page.evaluate(async html => {
      const frame = document.createElement("iframe");
      frame.style.cssText = "position:absolute;visibility:hidden;border:none";
      frame.srcdoc = '<!doctype html><body style="margin:0">' + html;
      await new Promise<void>(resolve => {
        frame.onload = () => resolve();
        document.body.append(frame);
      });
      const body = frame.contentDocument!.body;
      const results = [360, 640].map(width => {
        frame.style.width = width + "px";
        frame.getBoundingClientRect();
        const [first, second] = body.querySelectorAll('[aria-label="Products"] > table');
        return { width: body.scrollWidth, across: first.getBoundingClientRect().top === second.getBoundingClientRect().top };
      });
      frame.remove();
      return results;
    }, html);
    assert.deepEqual(sizes, [360, 640].map(width => ({ width, across: ["market", "muse", "ribbon", "brickyard", "canvas", "launch", "lantern",
      "brew", "confetti", "archive", "facet", "workshop", "guide", "patch", "console", "doorstep",
      "latch", "flask", "frost", "clay", "homebase", "arctic", "linen", "pagi"].includes(theme) })));
    for (const [name, , price] of sample.products) {
      assert.ok(html.includes(name) && html.includes(price));
    }
    await button("Mobile").click();
    await page.waitForFunction(() => {
      const paper = document.querySelector(".ev-paper")!;
      return paper.scrollWidth <= paper.clientWidth + 1;
    });
    await button("Add Product").click();
    await products.nth(sample.products.length).waitFor();
    await page.locator('.ev-embedded [data-selected="true"] [aria-label="Product name"]:focus').waitFor();
    await products.last().fill("Weekend special");
    await page.getByRole("textbox", { name: "Price", exact: true }).last().fill("$27");
    await page.getByLabel("Link URL").fill("https://shop.example.org/special");
    await page.getByLabel("Link label").fill("Buy now");
    const edited = await saved();
    assert.ok(edited?.editor === "v1");
    const extra = Object.values(edited.elements).find(b => b.props.text === "Weekend special");
    assert.equal(extra?.props.productTheme, theme);
    const sent = await renderNewsletterV1(edited);
    assert.ok(sent.includes("$27"));
    assert.match(sent, /Weekend special.*href="https:\/\/shop.example.org\/special".*Buy now/s);
    await button("Delete block").click();
    await products.last().waitFor();
    assert.deepEqual(await products.allTextContents(), sample.products.map(([name]) => name));
    await button("Undo").click();
    await products.nth(sample.products.length).waitFor();
    await button("Desktop").click();
  }
});

test("Ask AI automatically routes an explicit new email request for a fresh promotion with editable products and preserves their links on reopen", async t => {
  const { page } = await openStudio(t, "v1", true);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const requests: unknown[] = [];
  await page.route("**/ai/editor-v2", route => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { title: "Coffee", subject: "Small batches", letter: {
      kicker: "This week", headline: "New beans", intro: "Fresh off the roaster.",
      sections: [{ heading: "House blend", text: "Cocoa and plum", price: "$16",
        action: { label: "Order a bag", href: "https://shop.example.org/house" } }],
      action: null, closing: "Pick up in store.",
    } } });
  });
  await button("Templates").click();
  await button(`Browse ${newsletterThemes.length} themes`).click();
  await button(/^Choose Roast/).click();
  const prompt = "Start over with a new email featuring the new house blend";
  await page.route("**/ai/editor-v1", route => route.fulfill({ json: { route: "new" } }));
  assert.equal(await page.getByLabel("Promotion AI mode").count(), 0);
  await page.getByLabel("Ask AI").fill(prompt);
  await button("Generate").click();
  const product = page.getByRole("textbox", { name: "Product name" });
  await page.getByText("House blend", { exact: true }).waitFor();
  assert.deepEqual(requests, [{ prompt, theme: "roast", promotion: true }]);
  assert.equal(await page.getByLabel("Promotion AI mode").count(), 0);
  const saved = readEditorDocument(await page.evaluate(() => JSON.stringify((window as any).draft)));
  assert.ok(saved?.editor === "v1");
  assert.equal(missingContent(saved), undefined);
  await page.evaluate(doc => (window as any).reopen(doc), saved);
  await product.click();
  assert.equal(await page.getByLabel("Link URL").inputValue(), "https://shop.example.org/house");
  assert.equal(await page.getByLabel("Link label").inputValue(), "Order a bag");
  await button("Delete block").click();
  await product.waitFor({ state: "detached" });
  await button("Add Product").click();
  await product.waitFor();
  assert.equal(await page.locator(".ev-embedded").count(), 1);
});

test("adding a selling point under the headline keeps the full Market email through undo, redo and reopen", async t => {
  const { page, requests } = await openStudio(t, "v1", true);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const current = () => page.evaluate(() => (window as any).draft);
  await button("Templates").click();
  await button(`Browse ${newsletterThemes.length} themes`).click();
  await button(/^Choose Market/).click();
  const frame = page.frameLocator("iframe");
  await frame.getByText("Fresh kicks.").waitFor();
  const original = await current();
  const key = original.order[0];
  const copy = "From race day to the street, find your fit.";
  await page.route("**/ai/editor-v1", route => {
    const body = route.request().postDataJSON();
    requests.push(body);
    const field = body.fields.findIndex((f: any) => f.role === "h1");
    return route.fulfill({ json: { edits: [{ field, action: "after", text: copy }] } });
  });
  const prompt = "Create a selling point underneath the headline";
  await page.getByLabel("Ask AI").fill(prompt);
  await button("Generate").click();
  await frame.getByText(copy).waitFor();
  assert.equal(requests.length, 1);
  const request = requests[0] as { fields: { text: string }[]; promotion: boolean };
  assert.equal(request.promotion, true);
  for (const [name, , price] of promotionSamples.market.products) {
    assert.ok(request.fields.some(f => f.text === name));
    assert.ok(request.fields.some(f => f.text === price));
  }
  assert.equal(await frame.locator("h1 + p").textContent(), copy);
  const edited = await current();
  const expected = structuredClone(original);
  expected.elements[key].props.html = edited.elements[key].props.html;
  assert.deepEqual(edited, expected);
  assert.equal(await frame.locator("body").evaluate((body, copy) => {
    const table = body.querySelector("table")!.cloneNode(true) as HTMLElement;
    const line = table.querySelector("h1 + p")!;
    if (line.textContent === copy) line.remove();
    table.querySelectorAll("[contenteditable]").forEach(el => el.removeAttribute("contenteditable"));
    table.querySelectorAll("[data-v1-block]").forEach(el => el.removeAttribute("style"));
    return table.outerHTML;
  }, copy), original.elements[key].props.html);
  await button("Undo").click();
  assert.deepEqual(await current(), original);
  await button("Redo").click();
  assert.deepEqual(await current(), edited);
  const saved = readEditorDocument(JSON.stringify(edited));
  assert.ok(saved?.editor === "v1");
  await page.evaluate(doc => (window as any).reopen(doc), saved);
  await frame.getByText(copy).waitFor();
  const html = await renderNewsletterV1(saved);
  assert.match(html, /Fresh kicks\..*From race day.*New pairs just landed.*Cherry Runner.*Citrus Air.*Honey Low.*Night Shift.*Shop the collection/s);
  assert.equal(html.match(/<img /g)?.length, 4);
  await page.route("**/ai/editor-v1", route => route.fulfill({ json: { html: "<p>Only the offer</p>" } }));
  const reopened = await current();
  await page.getByLabel("Ask AI").fill(prompt);
  await Promise.all([page.waitForResponse("**/ai/editor-v1"), button("Generate").click()]);
  await button("Generate").waitFor();
  assert.deepEqual(await current(), reopened);
});

test("promotion copy can go outside the header, around the grid and beside a selected button in every theme", async t => {
  const { page } = await openStudio(t, "v1", true);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const frame = page.frameLocator("iframe");
  const current = () => page.evaluate(() => (window as any).draft);
  let fields: { role: string; text: string; selected?: boolean; insertOnly?: boolean }[] = [];
  let edits: [string, string, string][] = [];
  await page.route("**/ai/editor-v1", route => {
    fields = route.request().postDataJSON().fields;
    return route.fulfill({ json: { edits: edits.map(([role, action, text]) => ({
      field: fields.findIndex(f => f.role === role), action, text,
    })) } });
  });
  async function add(prompt: string, ...changes: typeof edits) {
    edits = changes;
    await page.getByLabel("Ask AI").fill(prompt);
    await button("Generate").click();
    await frame.getByText(changes[0][2], { exact: true }).waitFor();
  }
  for (const theme of productThemes) {
    const label = theme[0].toUpperCase() + theme.slice(1);
    const sample = promotionSamples[theme];
    await button("Templates").click();
    await button(`Browse ${newsletterThemes.length} themes`).click();
    await button(new RegExp("^Choose " + label)).click();
    await frame.getByText(sample.headline, { exact: true }).waitFor();
    const initial = JSON.parse(JSON.stringify(await current()));
    await add("Add seller filler text underneath the header section", ["header section", "after", "Outside the header"]);
    const roles = fields.map(f => f.role);
    assert.ok(roles.indexOf("header section") < roles.indexOf("h1"));
    assert.ok(roles.indexOf("product grid") < roles.indexOf("Product text"));
    assert.ok(roles.lastIndexOf("Product price") < roles.indexOf("footer section"));
    assert.equal(fields.find(f => f.role === "product grid")?.insertOnly, true);
    assert.equal(await frame.locator("tr:has(h1) + tr > td > p").textContent(), "Outside the header");
    await add("Add a line on top of the product grids", ["product grid", "before", "Above all products"]);
    const grid = frame.locator('[aria-label="Products"]');
    assert.equal(await grid.evaluate(el => el.previousElementSibling?.textContent), "Above all products");
    assert.equal(await grid.locator(":scope > *").count(), sample.products.length);
    const saved = readEditorDocument(JSON.stringify(await current()));
    assert.ok(saved?.editor === "v1");
    await page.evaluate(doc => (window as any).reopen(doc), saved);
    await frame.locator("a").filter({ hasText: sample.action }).click();
    await add("Add a paragraph below the grid and one before this button",
      ["product grid", "after", "After all products"], ["link label", "before", "Before the button"]);
    assert.equal(fields.find(f => f.role === "link label")?.selected, true);
    assert.equal(await grid.evaluate(el => el.nextElementSibling?.textContent), "After all products");
    assert.equal(await frame.locator("a").filter({ hasText: sample.action }).evaluate(el => el.previousElementSibling?.textContent), "Before the button");
    const edited = await current();
    for (const [key, block] of Object.entries(initial.elements)) {
      if (key !== initial.order[0]) assert.deepEqual(edited.elements[key], block);
    }
    const html = await renderNewsletterV1(edited);
    assert.match(html, /Outside the header.*Above all products.*aria-label="Products".*After all products.*Before the button/s);
    await button("Undo").click();
    assert.deepEqual(await current(), saved);
    await button("Redo").click();
    assert.deepEqual(await current(), edited);
  }
});

test("promotion copy surrounds a native grid or a run of standalone products", async t => {
  const { page } = await openStudio(t, "v1", true);
  const button = page.getByRole("button", { name: "Generate", exact: true });
  await page.route("**/ai/editor-v1", route => {
    const { fields } = route.request().postDataJSON();
    const field = fields.findIndex((f: any) => f.role === "product grid");
    return route.fulfill({ json: { edits: [
      { field, action: "before", text: "Start of collection" },
      { field, action: "after", text: "End of collection" },
    ] } });
  });
  for (const type of ["ProductGrid", "Product"] as const) {
    let doc = insertBlock(template("Blank"), "Heading", { text: "January sale" });
    doc = insertBlock(doc, type);
    if (type === "Product") doc = insertBlock(doc, "Product", { text: "Second item" });
    doc = insertBlock(doc, "Button");
    await page.evaluate(doc => (window as any).reopen(doc), doc);
    await page.getByText("January sale", { exact: true }).first().waitFor();
    await page.getByLabel("Ask AI").fill("Add a line before and after the products");
    await button.click();
    await page.getByText("End of collection", { exact: true }).first().waitFor();
    const edited = await page.evaluate(() => (window as any).draft);
    assert.deepEqual(edited.order.slice(2, -2), doc.order.slice(1, -1));
    assert.equal(edited.elements[edited.order[1]].props.text, "Start of collection");
    assert.equal(edited.elements[edited.order.at(-2)].props.text, "End of collection");
  }
});

test("Ask AI routes design changes on the current template without replacing the products", async t => {
  const { page } = await openStudio(t, "v1", true);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  await button("Templates").click();
  await button(`Browse ${newsletterThemes.length} themes`).click();
  await button(/^Choose Market/).click();
  const products = page.getByRole("textbox", { name: "Product name", exact: true });
  await products.first().click();
  const names = await products.allTextContents();
  await page.route("**/ai/editor-v1", route => route.fulfill({ json: { route: "design" } }));
  await page.route("**/ai/editor-v3", route => {
    const { current } = route.request().postDataJSON();
    return route.fulfill({ json: { ...current, html: current.html.replace("<h1 ", '<h1 title="Updated" ') } });
  });
  await page.getByLabel("Ask AI").fill("Change the title attribute on the heading to Updated");
  await button("Generate").click();
  await page.frameLocator("iframe").locator('h1[title="Updated"]').waitFor();
  assert.deepEqual(await products.allTextContents(), names);
});
