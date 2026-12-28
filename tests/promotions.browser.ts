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
import { createPromotionSchema, updatePromotionSchema } from "../shared/schema";
import { renderPromotionEmailWrapper } from "../shared/promotionTypeTheme";
import { readPromotionDesign, type PromotionDesign } from "../shared/promotionTemplates";
import { cleanNewsletterHtml } from "../shared/cleanNewsletterHtml";

test("create a reusable offer, validate options and insert another promotion", async (t) => {
  const bundle = await build({
    stdin: {
      contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import { queryClient } from "@/lib/queryClient";
      import { BirthdayCardsContent } from "@/components/BirthdayCardsContent";
      import "@/i18n";
      import "@/components/newsletter/newsletter.css";
      import Create from "@/pages/promotions/create";
      import Edit from "@/pages/promotions/edit";
      import Email from "@/pages/email-compose";
      import Newsletter from "@/pages/newsletter/create";
      import { Route } from "wouter";
      const root = createRoot(document.querySelector("main"));
      window.show = path => {
        history.replaceState(null, "", path);
        root.render(
        <Provider store={store}><QueryClientProvider client={path.startsWith("/cards") ? queryClient : new QueryClient()}>
          {path.startsWith("/cards") ? <BirthdayCardsContent /> :
            path === "/promotions/create" ? <Create /> : path === "/email-compose" ? <Email /> :
            path === "/promotions/7/edit" ? <Edit /> :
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
  let design: PromotionDesign | undefined;
  const existing = {
    id: "7", title: "20% off all items in shop", type: "birthday", content: "<p>{{first_name}}, enjoy!</p>",
    description: "For our preferred customers", promotionalCodes: ["SAVE100"], isActive: true, usageCount: 0,
    validTo: "2027-02-01T05:59:59.999Z", metadata: '{"designTemplate":"template-5","borderStyle":"dotted"}',
  };
  let update: { metadata: string } | undefined;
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
        design,
      };
      return route.fulfill({
        json: { promotion: { title: offer.title, html: renderPromotionEmailWrapper(offer) } },
      });
    }
    if (path === "/api/promotions/7") {
      if (route.request().method() === "PATCH") update = route.request().postDataJSON();
      return route.fulfill({ json: existing });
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
  if (process.env.PROMO_SHOTS) await page.screenshot({ path: `${process.env.PROMO_SHOTS}/create.png`, fullPage: true });
  const save = page.getByRole("button", { name: "Save offer" });
  await save.click();
  assert.equal(requests.length, 0);
  assert.equal(await page.locator("#title").evaluate((el) => el === document.activeElement), true);
  await page.locator("#title").fill("Winter <sale>");
  await message.fill("Our holiday offer");
  assert.equal(await page.locator(".pc-body h2").innerText(), "Winter <sale>");
  await page.getByRole("button", { name: "Add offer" }).click();
  await page.getByRole("button", { name: /Bonus gift/ }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.match(await message.innerText(), /Our holiday offer[\s\S]+Bonus gift[\s\S]+BONUS/);
  assert.equal(await message.locator("a").getAttribute("href"), "https://example.com/terms");
  const pick = (name: string) => page.getByRole("radio", { name, exact: true });
  assert.equal(await pick("Simple").isChecked(), true);
  await page.locator(".pc-body [data-promotion-template=simple]").waitFor();
  await pick("Classic").check();
  assert.equal(await page.locator(".pc-body [data-promotion-template]").count(), 0);
  for (const name of ["Coupon", "Spotlight"]) {
    await pick(name).check();
    await page.locator(`.pc-body [data-promotion-template=${name.toLowerCase()}]`).waitFor();
  }
  await page.locator(".ps-custom input").fill("#aa3366");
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
  if (process.env.PROMO_SHOTS) await page.screenshot({ path: `${process.env.PROMO_SHOTS}/mobile.png`, fullPage: true });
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
  const { template, accent, timeZone } = readPromotionDesign(saved.metadata);
  assert.deepEqual({ template, accent }, { template: "spotlight", accent: "#aa3366" });
  assert.ok(timeZone);

  const show = (path: string) => page.evaluate((url) => (window as any).show(url), path);
  const add = async () => {
    await page.getByRole("button", { name: "Add offer" }).click();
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

  // A designed offer keeps its layout through the email editor, a saved draft and sanitizing.
  for (const template of ["simple", "boutique", "coupon", "spotlight"] as const) {
    design = { template, accent: "#c98f1b" };
    await show("/promotions/create");
    await show("/email-compose");
    const body = page.locator("#content[contenteditable]");
    await body.fill("Hello " + template);
    await add();
    const block = body.locator(`[data-promotion-template=${template}]`);
    await block.waitFor();
    const structure = (html: string) => html.replace(/ (?:rel|target|data-[a-z-]+)="[^"]*"/g, "");
    const expected = renderPromotionEmailWrapper({
      title: "Bonus gift", type: "sale", contentHtml: "<p>Free bag</p>", code: "BONUS", termsUrl: "https://example.com/terms", design,
    });
    await page.getByRole("tab", { name: "Preview" }).click();
    const sent = page.locator(`.ec-preview [data-promotion-template=${template}]`);
    const sample = structure(cleanNewsletterHtml(await sent.evaluate((el) => el.outerHTML)));
    assert.equal(sample, structure(cleanNewsletterHtml(expected)));
    if (process.env.PROMO_SHOTS) await sent.scrollIntoViewIfNeeded();
    if (process.env.PROMO_SHOTS) await page.screenshot({ path: `${process.env.PROMO_SHOTS}/compose-${template}.png` });
    await page.locator(".ec-hero .nl-actions button").first().click();
    await page.locator(".ec-hero button:disabled").first().waitFor({ state: "detached" });
    await show("/promotions/create");
    await show("/email-compose");
    await block.getByText("BONUS", { exact: true }).waitFor();
  }

  await t.test("birthday cards can insert a sale offer from All Types and keep it after saving", async () => {
    const sale = { ...existing, id: "id", title: "Bonus gift", type: "sale", metadata: '{"designTemplate":"coupon"}' };
    let library = [sale, existing];
    let settings = {
      enabled: true, emailTemplate: "default", segmentFilter: "all", customMessage: "",
      promotionId: existing.id as string | null, splitPromotionalEmail: false, disabledHolidays: ["valentine"],
    };
    await page.route("**/api/birthday-settings", route => {
      if (route.request().method() === "PUT") {
        settings = route.request().postDataJSON();
        return route.fulfill({ json: settings });
      }
      const promotion = library.find(p => p.id === settings.promotionId);
      return route.fulfill({ json: { ...settings, promotion } });
    });
    await page.route("**/api/promotions/id", route => route.fulfill({ json: sale }));
    await page.route("**/api/promotions?*", route => {
      const params = new URL(route.request().url()).searchParams;
      const promotions = library.filter(p => params.get("isActive") === "true"
        && (!params.has("type") || params.get("type") === p.type)
        && p.title.includes(params.get("search") ?? ""));
      return route.fulfill({ json: { promotions, pagination: { pages: 1 } } });
    });
    await show("/cards?type=birthday&tab=promotions");
    await page.getByRole("button", { name: /Manage Offer/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText("All Types").waitFor();
    const saleRow = dialog.locator("h4", { hasText: sale.title });
    await saleRow.waitFor();
    await dialog.getByRole("combobox").click();
    await page.getByRole("option", { name: "Birthday" }).click();
    await dialog.getByText(existing.title).waitFor();
    assert.equal(await saleRow.count(), 0);
    await dialog.getByRole("combobox").click();
    await page.getByRole("option", { name: "All Types" }).click();
    await saleRow.waitFor();
    await dialog.getByRole("button", { name: "Insert" }).click();
    await dialog.waitFor({ state: "hidden" });
    const remove = page.getByRole("button", { name: /Remove “Bonus gift”/ });
    await remove.waitFor();
    assert.equal(settings.promotionId, sale.id);
    await page.locator("#splitPromotionalEmail").click();
    await page.locator('#splitPromotionalEmail[data-state="checked"]').waitFor();
    assert.equal(settings.promotionId, sale.id);
    assert.equal(settings.splitPromotionalEmail, true);
    assert.deepEqual(settings.disabledHolidays, ["valentine"]);
    await remove.click();
    const addOffer = page.getByRole("button", { name: "Add Offer" });
    await addOffer.waitFor();
    assert.equal(settings.promotionId, null);

    // No current selection and no offers tagged Birthday.
    library = [sale];
    await addOffer.click();
    const search = dialog.getByPlaceholder("Search offers...");
    await search.fill("Missing");
    await dialog.getByText("No offers found").waitFor();
    await search.fill("Bonus");
    await saleRow.click();
    await remove.waitFor();
    assert.equal(settings.promotionId, sale.id);
    assert.equal(settings.splitPromotionalEmail, true);
  });

  await show("/promotions/7/edit");
  const step = (name: string) => page.getByRole("navigation", { name: "Offer steps" }).getByRole("button", { name });
  const shot = async (name: string) => {
    if (process.env.PROMO_SHOTS) await page.screenshot({ path: `${process.env.PROMO_SHOTS}/${name}.png` });
  };
  const saveChanges = page.getByRole("button", { name: "Update offer" });
  await page.locator(".pc-body").getByText("Maria, enjoy!").waitFor();
  await shot("edit-offer");
  // Saving from any step brings the reader back to what is missing.
  await page.locator("#title").fill("");
  await step("Review").click();
  await saveChanges.click();
  assert.equal(update, undefined);
  assert.equal(await page.locator("#title").evaluate((el) => el === document.activeElement), true);
  await page.locator("#title").fill("20% off all items in shop");
  await page.getByRole("button", { name: "Next" }).click();
  assert.equal(await pick("Classic").isChecked(), true);
  await pick("Boutique").check();
  await page.getByRole("button", { name: "Gold" }).click();
  await shot("edit-design");
  await page.getByRole("button", { name: "Next" }).click();
  assert.equal(await page.locator("#codeInput").inputValue(), "SAVE100");
  await shot("edit-codes");
  await page.getByRole("button", { name: "Next" }).click();
  await page.locator("#maxUses").fill("50");
  await shot("edit-rules");
  await page.getByRole("button", { name: "Next" }).click();
  await page.locator(".pc-body [data-promotion-template=boutique]").getByText("SAVE100").waitFor();
  assert.match(await page.locator(".pb-review").innerText(), /Boutique[\s\S]+SAVE100[\s\S]+50 uses/);
  await shot("edit-review");
  for (const width of [768, 375]) {
    await page.setViewportSize({ width, height: 812 });
    for (const name of ["Offer", "Design", "Promo codes", "Dates and terms", "Review"]) {
      await step(name).click();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), name);
      await shot(`edit-${width}-${name.split(" ")[0]}`);
    }
  }
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "PATCH"),
    saveChanges.click(),
  ]);
  const changes = updatePromotionSchema.parse(update);
  assert.equal(readPromotionDesign(changes.metadata).template, "boutique");
  assert.equal(JSON.parse(changes.metadata!).codesEnabled, true);
  assert.equal(changes.maxUses, 50);
  assert.equal(changes.promotionalCodes, undefined);
  assert.equal(changes.termsContent, null);
  assert.deepEqual(errors, []);
});
