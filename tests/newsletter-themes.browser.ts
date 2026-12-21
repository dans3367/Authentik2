// Run with node --import tsx --test tests/newsletter-themes.browser.ts
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import { missingContent } from "../shared/newsletterV1";
import { newsletterThemes } from "../shared/newsletterV2";
import { themeSamples } from "../client/src/components/newsletter/editor-v2/themeSamples";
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

test("browse and preview all 15 themes, then generate from the selected design", async t => {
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
  assert.equal(await cards.count(), 15);
  await page.waitForFunction(() => Array.from(document.images).every(img => img.naturalWidth > 0));
  const search = page.getByRole("searchbox");
  await search.fill("bakery");
  await search.press("Enter");
  assert.equal(requests.length, 0);
  assert.equal(await cards.count(), 1);
  await button(/Preview Roast/).click();
  await page.getByText("Meet the house blend", { exact: true }).last().waitFor();
  await page.keyboard.press("Escape");
  await search.fill("no matches anywhere");
  await button(/Show all themes/).click();
  await button(/Choose Pulse/).click();
  assert.deepEqual(await examples.allTextContents(), initial);
  assert.equal(await prompt.getAttribute("placeholder"), placeholder);
  await button(/^Theme Pulse/).click();
  await button(/Food & drink/).click();
  assert.equal(await cards.count(), 2);
  await button(/Choose Supper/).click();
  await button(/^Theme Supper/).waitFor();
  assert.deepEqual(await examples.allTextContents(), initial);
  assert.equal(await prompt.inputValue(), "Announce our new menu");
  await page.setViewportSize({ width: 375, height: 770 });
  await button(/^Theme Supper/).click();
  await page.getByLabel("Category", { exact: true }).selectOption("Business");
  await button(/Preview Habitat/).click();
  await page.keyboard.press("ArrowRight");
  await button(/Use Orbit/).click();
  assert.deepEqual(await examples.allTextContents(), initial);
  assert.equal(await prompt.getAttribute("placeholder"), placeholder);
  await button(/Pick the next filling/).click();
  const idea = await prompt.inputValue();
  assert.match(idea, /filled donut/);
  assert.match(idea, /raspberry jam/);
  await button(/^Theme Orbit/).click();
  await button(/Preview Basic/).click();
  for (const name of newsletterThemes) {
    await button(new RegExp("Use " + name, "i")).waitFor();
    const sheet = page.locator(".nt-sheet");
    await sheet.locator("img").evaluate((image: HTMLImageElement) => image.decode());
    assert.ok(await sheet.evaluate(el => el.scrollWidth <= el.clientWidth), name);
    await button(/Next theme/).click();
  }
  await button(/Back to themes/).click();
  await page.getByLabel("Category", { exact: true }).selectOption("Food & drink");
  await button(/Preview Supper/).click();
  await button(/Use Supper/).click();
  await Promise.all([page.waitForResponse("**/ai/editor-v3"), button(/Create newsletter/).click()]);
  assert.deepEqual(requests, [{ theme: "supper", prompt: idea }]);
});

test("V3 suggests five ideas of the chosen kind, preserves earlier sets and only fills the prompt on selection", async t => {
  const { page, requests } = await openStudio(t);
  const sets: string[][] = [];
  const ideas = (set: number) => Array.from({ length: 5 }, (_, index) => ({
    title: `Donut idea ${set}-${index}`,
    kind: set === 1 ? "newsletter" : "promotion",
    hook: "Give commuters a reason to stop by.",
    prompt: `Invite customers to try our donut pairing ${set}-${index} this weekend.`,
  }));
  await page.route("**/editor-v3/ideas", route => {
    const body = route.request().postDataJSON();
    assert.deepEqual(Object.keys(body).sort(), ["exclude", "kind", "timeZone"]);
    assert.equal(body.kind, sets.length === 1 ? "promotion" : "newsletter");
    sets.push(body.exclude);
    // The third response deliberately returns promotions for a newsletter request.
    return route.fulfill({ json: { ideas: ideas(sets.length) } });
  });
  const suggest = page.getByRole("button", { name: "Suggest more" });
  const newsletter = page.getByRole("menuitem", { name: "Newsletter" });
  const promotion = page.getByRole("menuitem", { name: "Promotion" });
  const labels = page.locator(".nv-idea-list button span");
  const prompt = page.getByLabel("Newsletter idea");
  await prompt.fill("Keep my own copy");
  await suggest.click();
  await newsletter.waitFor();
  await promotion.waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("menu").waitFor({ state: "hidden" });
  assert.equal(sets.length, 0);
  await suggest.click();
  await newsletter.click();
  await page.getByText("Donut idea 1-0").waitFor();
  assert.deepEqual(await labels.allTextContents(), Array(5).fill("Newsletter"));
  assert.equal(await page.locator(".nv-starters button").count(), 3);
  assert.equal(await prompt.inputValue(), "Keep my own copy");
  assert.deepEqual(sets[0], ["Flavor of the week", "Behind the glaze", "Pick the next filling"]);
  await page.setViewportSize({ width: 375, height: 740 });
  await suggest.click();
  await promotion.click();
  await page.getByText("Donut idea 2-0").waitFor();
  assert.deepEqual(await labels.allTextContents(), Array(5).fill("Promotion"));
  assert.deepEqual(sets[1], [...sets[0], ...ideas(1).map(i => i.title)]);
  assert.ok(await page.locator(".nv-ideas").evaluate(el => el.scrollWidth <= el.clientWidth));
  await suggest.click();
  await newsletter.click();
  await page.getByRole("alert").waitFor();
  assert.equal(sets.length, 3);
  assert.equal(await prompt.inputValue(), "Keep my own copy");
  await page.getByRole("button", { name: "Previous ideas" }).click();
  await page.getByText("Donut idea 1-3").click();
  assert.equal(await prompt.inputValue(), ideas(1)[3].prompt);
  await page.getByRole("button", { name: "Next ideas" }).click();
  await page.getByText("Donut idea 2-0").click();
  assert.equal(await prompt.inputValue(), ideas(2)[0].prompt);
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
    await button(/Browse 15 themes/).click();
  };
  const prompt = page.getByLabel("Ask AI");
  const initial = await saved();
  await prompt.fill("Write about the summer menu");
  for (const theme of newsletterThemes) {
    await gallery();
    await button(new RegExp("^Choose " + theme + " ·", "i")).click();
    const { headline, photoId } = themeSamples[theme];
    await frame.getByText(headline, { exact: true }).waitFor();
    await frame.locator("img").evaluate((el: HTMLImageElement) => el.decode());
    const doc = await saved();
    assert.ok(doc?.editor === "v1");
    assert.equal(doc.order.length, 1);
    assert.equal(doc.elements[doc.order[0]].type, "Design");
    assert.match(missingContent(doc)!, /Link URL/);
    const html = await renderNewsletterV1(doc);
    assert.ok(html.includes("https://images.unsplash.com/photo-" + photoId), theme);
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
  await page.locator('.nt-select[aria-pressed="true"][aria-label^="Choose Encore"]').waitFor();
  await page.keyboard.press("Escape");
  await button("Blocks").click();
  await button("Generate").click();
  await frame.getByText("Draft").waitFor();
  assert.deepEqual(requests, [{ prompt: "Write about the summer menu", theme: "encore" }]);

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
