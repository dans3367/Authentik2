// Run with node --import tsx --test tests/newsletter-themes.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import { newsletterThemes } from "../shared/newsletterV2";

test("browse and preview all 15 themes, then generate from the selected design", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import "./client/src/components/newsletter/newsletter.css";
      import Editor from "./client/src/components/newsletter/editor-v2/NewsletterEditor";
      createRoot(document.querySelector("main")).render(<Editor version="v3"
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
  const button = (name: RegExp) => page.getByRole("button", { name });
  const prompt = page.getByLabel("Newsletter idea");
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
  await button(/Food & drink/).click();
  assert.equal(await cards.count(), 2);
  await button(/Choose Supper/).click();
  await button(/^Theme Supper/).waitFor();
  await button(/At the table/).waitFor();
  assert.equal(await prompt.inputValue(), "Announce our new menu");
  await page.setViewportSize({ width: 375, height: 770 });
  await button(/^Theme Supper/).click();
  await page.getByLabel("Category", { exact: true }).selectOption("Business");
  await button(/Preview Habitat/).click();
  await page.keyboard.press("ArrowRight");
  await button(/Use Orbit/).click();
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
  assert.deepEqual(requests, [{ theme: "supper", prompt: "Announce our new menu" }]);
});
