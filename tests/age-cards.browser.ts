// node --import tsx --test tests/age-cards.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

test("a business can turn on, edit and test birthday cards by age", async (t) => {
  const bundle = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { QueryClientProvider } from "@tanstack/react-query";
        import { queryClient } from "@/lib/queryClient";
        import { Provider } from "react-redux";
        import { store } from "@/store";
        import "@/i18n";
        import "@/components/newsletter/newsletter.css";
        import Cards from "@/pages/cards";
        createRoot(document.querySelector("main")).render(
          <Provider store={store}><QueryClientProvider client={queryClient}><Cards /></QueryClientProvider></Provider>);
      `, resolveDir: process.cwd(), loader: "tsx",
    },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" }, external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const base = await postcss([tailwindcss("./tailwind.config.ts")])
    .process(await readFile("client/src/index.css", "utf8"), { from: undefined });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  let settings: Record<string, any> = {
    enabled: true, emailTemplate: "flowers", customMessage: "Our usual message", segmentFilter: "all",
    customThemeData: null, promotionId: null, splitPromotionalEmail: false, ageCardGroups: [],
  };
  const tests: any[] = [];
  await page.route("**/*", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/cards") return route.fulfill({ contentType: "text/html",
      body: '<!DOCTYPE html><main class="newsletter-shell"></main>' });
    if (pathname.startsWith("/fonts/jakarta/") || pathname.startsWith("/images/birthday/")) {
      return route.fulfill({ path: "client/public" + pathname });
    }
    if (pathname === "/api/company") return route.fulfill({ json: { name: "Oak Bakery" } });
    if (pathname === "/api/birthday-test") {
      tests.push(route.request().postDataJSON());
      return route.fulfill({ json: { success: true } });
    }
    if (pathname === "/api/birthday-settings") {
      if (route.request().method() === "PUT") settings = route.request().postDataJSON();
      return route.fulfill({ json: settings });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto("https://localhost/cards?tab=themes&type=birthday");
  await page.addStyleTag({ content: base.css });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const put = (action: Promise<void>) =>
    Promise.all([page.waitForResponse((r) => r.request().method() === "PUT"), action]);
  const cards = page.locator(".gc-age");
  const master = page.getByRole("switch", { name: "Cards by age" });

  await master.waitFor();
  assert.equal(await cards.count(), 0);
  await put(master.click());
  assert.deepEqual(settings.ageCardGroups, ["age-toddlers", "age-kids", "age-teens", "age-seniors"]);
  await cards.nth(3).waitFor();
  assert.match(await cards.first().innerText(), /Toddlers\s+Ages 0–4/);
  assert.match(await cards.last().innerText(), /Seniors\s+Ages 60 and over/);
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".gc-age img")]
    .filter((img) => img.naturalWidth === 720).length === 4);
  if (process.env.SCREENSHOTS) {
    await page.locator(".gc-ages").screenshot({ path: process.env.SCREENSHOTS + "/ages-desktop.png" });
  }

  await put(page.getByRole("switch", { name: "Use this card: Kids" }).click());
  assert.deepEqual(settings.ageCardGroups, ["age-toddlers", "age-teens", "age-seniors"]);

  await cards.first().locator("button.gc-design").click();
  await page.locator(".cd-paper", { hasText: "Hip hip hooray" }).waitFor();
  assert.match((await page.locator(".cd-adjust img").getAttribute("src"))!, /age-toddlers\.gif$/);
  assert.equal(await page.getByRole("button", { name: "Make Active", exact: true }).count(), 0);
  if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + "/ages-designer.png" });
  await page.getByPlaceholder("Add your greeting here...").fill("Hooray, {{first_name}}!");
  await put(page.locator(".cd-save").click());
  const themes = JSON.parse(settings.customThemeData).themes;
  assert.deepEqual(Object.keys(themes), ["age-toddlers"]);
  assert.equal(themes["age-toddlers"].title, "Hooray, {{first_name}}!");
  assert.match(themes["age-toddlers"].message, /Hip hip hooray/);
  // Editing one age group leaves the active card alone.
  assert.equal(settings.emailTemplate, "flowers");
  assert.equal(settings.customMessage, "Our usual message");
  assert.equal(settings.ageCardGroups.length, 3);

  await page.locator(".gc-tabs").getByRole("button", { name: "Test" }).click();
  await page.locator("#test-card").click();
  assert.deepEqual(await page.getByRole("option").allInnerTexts(), ["Active card", "Toddlers", "Teens", "Seniors"]);
  await page.getByRole("option", { name: "Teens" }).click();
  await page.locator("#custom-test-email").fill("sam@example.org");
  await page.locator("#custom-test-email").press("Enter");
  await page.waitForFunction(() => document.querySelector<HTMLInputElement>("#custom-test-email")!.disabled === false);
  await assert.doesNotReject(async () => { for (let i = 0; !tests.length && i < 20; i++) await page.waitForTimeout(50); });
  assert.equal(tests[0]?.emailTemplate, "age-teens");

  await page.locator(".gc-tabs button").first().click();
  await page.setViewportSize({ width: 390, height: 844 });
  await cards.last().waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.SCREENSHOTS) {
    await page.locator(".gc-ages").screenshot({ path: process.env.SCREENSHOTS + "/ages-mobile.png" });
  }
  await put(master.click());
  assert.deepEqual(settings.ageCardGroups, []);
  assert.equal(await cards.count(), 0);
  assert.deepEqual(errors, []);
});
