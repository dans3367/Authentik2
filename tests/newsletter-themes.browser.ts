// Run with node --import tsx --test tests/newsletter-themes.browser.ts
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import { newsletterThemes } from "../shared/newsletterV2";

async function openStudio(t: TestContext) {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import "./client/src/components/newsletter/newsletter.css";
      import Editor from "./client/src/components/newsletter/editor-v2/NewsletterEditor";
      createRoot(document.querySelector("main")).render(<Editor version="v3" businessType="Donut shop"
        onWriting={()=>{}} onChange={()=>{}} disabled={false} writing={false} />);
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

test("V3 suggests five ideas at a time, preserves earlier sets and only fills the prompt on selection", async t => {
  const { page, requests } = await openStudio(t);
  const sets: string[][] = [];
  const ideas = (set: number) => Array.from({ length: 5 }, (_, index) => ({
    title: `Donut idea ${set}-${index}`,
    kind: index % 2 ? "newsletter" : "promotion",
    hook: "Give commuters a reason to stop by.",
    prompt: `Invite customers to try our donut pairing ${set}-${index} this weekend.`,
  }));
  await page.route("**/editor-v3/ideas", route => {
    const body = route.request().postDataJSON();
    assert.deepEqual(Object.keys(body).sort(), ["exclude", "timeZone"]);
    sets.push(body.exclude);
    return route.fulfill({ json: { ideas: sets.length === 3 ? [] : ideas(sets.length) } });
  });
  const suggest = page.getByRole("button", { name: "Suggest more" });
  const prompt = page.getByLabel("Newsletter idea");
  await prompt.fill("Keep my own copy");
  await suggest.click();
  await page.getByText("Donut idea 1-0").waitFor();
  assert.equal(await page.locator(".nv-idea-list button").count(), 5);
  assert.equal(await page.locator(".nv-starters button").count(), 3);
  assert.equal(await prompt.inputValue(), "Keep my own copy");
  assert.deepEqual(sets[0], ["Flavor of the week", "Behind the glaze", "Pick the next filling"]);
  await page.setViewportSize({ width: 375, height: 740 });
  await suggest.click();
  await page.getByText("Donut idea 2-0").waitFor();
  assert.deepEqual(sets[1], [...sets[0], ...ideas(1).map(i => i.title)]);
  assert.ok(await page.locator(".nv-ideas").evaluate(el => el.scrollWidth <= el.clientWidth));
  await suggest.click();
  await page.getByRole("alert").waitFor();
  assert.equal(await prompt.inputValue(), "Keep my own copy");
  await page.getByRole("button", { name: "Previous ideas" }).click();
  await page.getByText("Donut idea 1-3").click();
  assert.equal(await prompt.inputValue(), ideas(1)[3].prompt);
  await page.getByRole("button", { name: "Next ideas" }).click();
  await page.getByText("Donut idea 2-0").click();
  assert.equal(await prompt.inputValue(), ideas(2)[0].prompt);
  assert.deepEqual(requests, []);
});
