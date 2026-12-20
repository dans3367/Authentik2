// node --import tsx --test tests/promotions.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { readNewsletterPromotion } from "../server/utils/newsletterPromotion";
import { readEditorDocument } from "../server/utils/newsletterV1";
import { createPromotionSchema } from "../shared/schema";
import { renderPromotionEmailWrapper } from "../shared/promotionTypeTheme";

test("create a reusable offer, validate options and insert another promotion", async (t) => {
  const bundle = await build({
    stdin: {
      contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import "@/i18n";
      import "@/components/newsletter/newsletter.css";
      import Create from "@/pages/promotions/create";
      import Email from "@/pages/email-compose";
      import Newsletter from "@/pages/newsletter/create";
      import { Route } from "wouter";
      const root = createRoot(document.querySelector("main"));
      window.show = path => {
        history.replaceState(null, "", path);
        root.render(
        <Provider store={store}><QueryClientProvider client={new QueryClient()}>
          {path === "/promotions/create" ? <Create /> : path === "/email-compose" ? <Email /> :
            <Route path="/newsletter/create/:id?"><Newsletter /></Route>}
        </QueryClientProvider></Provider>
      ); };
      window.show("/promotions/create");
    `,
      resolveDir: process.cwd(),
      loader: "tsx",
    },
    bundle: true,
    write: false,
    jsx: "automatic",
    outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" },
    external: [
      "/fonts/*",
      "/images/*",
      "@/components/newsletter/editor-v2/NewsletterEditor",
      "@/components/NotionLikeEditor",
    ],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const base = await postcss([tailwindcss("./tailwind.config.ts")]).process(
    await readFile("client/src/index.css", "utf8"),
    { from: undefined },
  );
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1366, height: 910 } });
  page.setDefaultTimeout(5000);
  const requests: unknown[] = [];
  let draft: { title: string; puckData: string } | undefined;
  const errors: Error[] = [];
  page.on("pageerror", (e) => errors.push(e));
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/promotions/create")
      return route.fulfill({
        contentType: "text/html",
        body: '<!DOCTYPE html><main class="newsletter-shell promotions-home"></main>',
      });
    if (path.startsWith("/fonts/jakarta/")) return route.fulfill({ path: "client/public" + path });
    if (path === "/api/auth/get-session")
      return route.fulfill({ json: { user: { id: "user", tenantId: "tenant" }, session: { id: "session" } } });
    if (path === "/api/email-compose")
      return route.fulfill({
        json: {
          templates: [],
          lists: [],
          replyTo: "test@example.com",
          fromName: "Test",
          fromEmail: "test@example.com",
        },
      });
    if (path === "/api/newsletters/editor-v1/render")
      return route.fulfill({ json: { html: "<p>Newsletter</p>" } });
    if (path === "/api/newsletters" || path === "/api/newsletters/1") {
      if (route.request().method() === "GET")
        return route.fulfill({ json: { newsletter: { ...draft, id: "1" } } });
      draft = route.request().postDataJSON();
      return route.fulfill({ json: { id: "1" } });
    }
    if (path === "/api/promotions/id/use") {
      const offer = {
        title: "Bonus gift",
        type: "sale",
        contentHtml: "<p>Free bag</p>",
        code: "BONUS",
        termsUrl: "https://example.com/terms",
      };
      return route.fulfill({
        json: { promotion: { title: offer.title, html: renderPromotionEmailWrapper(offer) } },
      });
    }
    if (path === "/api/promotions") {
      if (route.request().method() === "POST") {
        requests.push(route.request().postDataJSON());
        return route.fulfill({ status: 201, json: {} });
      }
      return route.fulfill({
        json: { promotions: [{ title: "Bonus gift", type: "sale", id: "id" }], pagination: { pages: 1 } },
      });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto("http://localhost/promotions/create");
  await page.addStyleTag({ content: base.css });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const message = page.locator('[contenteditable=true][aria-label="Message"]');
  await message.waitFor();
  await page.evaluate(() => document.fonts.ready);
  if (process.env.PROMO_SHOTS) await page.screenshot({ path: "/tmp/authentik-create.png", fullPage: true });
  const save = page.getByRole("button", { name: "Save promotion" });
  await save.click();
  assert.equal(requests.length, 0);
  assert.equal(await page.locator("#title").evaluate((el) => el === document.activeElement), true);
  await page.locator("#title").fill("Winter <sale>");
  await message.fill("Our holiday offer");
  assert.equal(await page.locator(".pc-preview h2").last().innerText(), "Winter <sale>");
  await page.getByRole("button", { name: "Add promotion" }).click();
  await page.getByRole("button", { name: /Bonus gift/ }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.match(await message.innerText(), /Our holiday offer[\s\S]+Bonus gift[\s\S]+BONUS/);
  assert.equal(await message.locator("a").getAttribute("href"), "https://example.com/terms");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator("#codes summary").click();
  await page.locator("#codes button").first().click();
  await page.locator("#codes .nl-btn").click();
  assert.equal((await page.locator("#codeInput").inputValue()).split("\n").length, 10);
  assert.equal(
    await page
      .locator(".pc-body")
      .getByText((await page.locator("#codeInput").inputValue()).split("\n")[0])
      .count(),
    0,
  );
  await page.locator("#codeInput").fill("a!");
  await save.click();
  assert.equal(requests.length, 0);
  await page.locator("#codeInput").fill("winter20");
  await page.locator("#availability summary").click();
  await page.locator("input[type=date]").first().fill("2027-01-02");
  await page.locator("#validTo").fill("2027-01-01");
  await save.click();
  assert.equal(requests.length, 0);
  await page.locator("#validTo").fill("2027-01-02");
  await page.locator("#terms summary").click();
  await page.locator("#terms [contenteditable=true]").fill("One per customer");
  if (process.env.PROMO_SHOTS) await page.screenshot({ path: "/tmp/authentik-mobile.png", fullPage: true });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  );
  await save.click();
  await page.waitForURL("http://localhost/promotions");
  assert.equal(requests.length, 1);
  const saved = createPromotionSchema.parse(requests[0]);
  assert.deepEqual(saved.promotionalCodes, ["WINTER20"]);
  assert.match(saved.termsContent!, /One per customer/);
  assert.match(saved.content, /BONUS/);
  assert.match(saved.content, /data-promotion-type="sale"/);
  assert.ok(saved.validFrom! < saved.validTo!);

  const show = (path: string) => page.evaluate((url) => (window as any).show(url), path);
  const add = async () => {
    await page.getByRole("button", { name: "Add promotion" }).click();
    await page.getByRole("button", { name: /Bonus gift/ }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
  };
  await page.setViewportSize({ width: 1366, height: 910 });
  await show("/email-compose");
  await page.locator("#content[contenteditable]").fill("Hello subscribers");
  await add();
  await page.getByRole("tab", { name: "Preview" }).click();
  assert.match(await page.locator(".ec-preview").innerText(), /Hello subscribers[\s\S]+BONUS/);
  await page.locator(".ec-hero .nl-actions button").first().click();
  await page.locator(".ec-hero button:disabled").first().waitFor({ state: "detached" });

  await show("/newsletter/create");
  await page.getByTestId("input-newsletter-title").fill("November");
  await add();
  await page.getByTestId("button-preview").click();
  const frame = page.locator('iframe[title="Newsletter email preview"]');
  await frame.waitFor();
  assert.match((await frame.getAttribute("srcdoc"))!, /Newsletter[\s\S]+BONUS/);
  await page.keyboard.press("Escape");
  await Promise.all([page.waitForResponse("**/api/newsletters"), page.getByTestId("button-save-draft").click()]);
  assert.ok(draft);
  assert.equal(readEditorDocument(draft.puckData)?.editor, "v1");
  assert.match(readNewsletterPromotion(draft.puckData)!.html, /BONUS/);

  await show("/email-compose");
  await page.locator("#content[contenteditable]").getByText("BONUS", { exact: true }).waitFor();
  assert.equal(await page.locator("#content [data-promotion-type=sale]").count(), 1);
  await show("/newsletter/create/1");
  await page.getByRole("button", { name: "Bonus gift" }).click();
  await page.getByRole("button", { name: /Remove.*Bonus gift/ }).click();
  await Promise.all([page.waitForResponse("**/api/newsletters/1"), page.getByTestId("button-save-draft").click()]);
  assert.equal(readNewsletterPromotion(draft.puckData), undefined);
  assert.deepEqual(errors, []);
});
