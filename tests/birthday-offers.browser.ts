// node --import tsx --test tests/birthday-offers.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import sharp from "sharp";
import tailwindcss from "tailwindcss";

test("birthday designer previews, saves and discards cover placement and the shared birthday offer", async (t) => {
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
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const offer = {
    id: "cake", type: "birthday", title: "20% off birthday cakes", content: "<p>Enjoy your gift, {{first_name}}!</p>",
    isActive: true, promotionalCodes: ["CAKE20"], termsContent: "One per person",
    metadata: JSON.stringify({ designTemplate: "coupon", accentColor: "#77ccff" }),
  };
  const promotions = [offer, { ...offer, id: "ended", validTo: "2020-01-01" },
    { ...offer, id: "gift", title: "20 % OFF ALL ITEMS IN STORE", promotionalCodes: [], termsContent: "",
      metadata: '{"designTemplate":"spotlight"}' }];
  const portrait = await sharp({ create: { width: 480, height: 600, channels: 3, background: "teal" } }).jpeg().toBuffer();
  let settings = {
    enabled: true, emailTemplate: "custom", customMessage: "", segmentFilter: "all",
    customThemeData: JSON.stringify({ themes: { custom: { imageUrl: "https://localhost/portrait.jpg", customImage: true } } }),
    promotionId: null as string | null, splitPromotionalEmail: false,
  };
  let writes = 0;
  const previews: any[] = [];
  await page.route("**/*", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/portrait.jpg") return route.fulfill({ contentType: "image/jpeg", body: portrait });
    if (pathname === "/cards") return route.fulfill({ contentType: "text/html",
      body: '<!DOCTYPE html><main class="newsletter-shell"></main>' });
    if (pathname.startsWith("/fonts/jakarta/") || pathname.startsWith("/images/birthday/")) {
      return route.fulfill({ path: "client/public" + pathname });
    }
    if (pathname === "/api/promotions") return route.fulfill({ json: { promotions, tenantSlug: "bakeshop" } });
    if (pathname === "/api/company") return route.fulfill({ json: { name: "Oak Bakery" } });
    if (pathname === "/api/birthday-test") {
      previews.push(route.request().postDataJSON());
      return route.fulfill({ json: { success: true, split: previews.at(-1).splitPromotionalEmail } });
    }
    if (pathname === "/api/birthday-settings") {
      if (route.request().method() === "PUT") {
        writes++;
        settings = route.request().postDataJSON();
        return route.fulfill({ json: { ...settings, promotion: undefined } });
      }
      return route.fulfill({ json: { ...settings, promotion: promotions.find((p) => p.id === settings.promotionId) } });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto("https://localhost/cards?tab=themes&type=birthday");
  await page.addStyleTag({ content: base.css });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const edit = page.locator(".gc-feature .nl-primary");
  const picker = page.locator("#card-offer");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const save = async () => {
    await Promise.all([page.waitForResponse((r) => r.request().method() === "PUT"), page.locator(".cd-save").click()]);
  };
  await edit.click();
  await picker.click();
  assert.equal(await page.getByRole("option").count(), 2);
  await page.getByRole("option", { name: /birthday cakes/ }).click();
  const live = page.locator(".cd-paper [data-promotion-template=coupon]");
  await live.waitFor();
  assert.match(await live.innerText(), /Enjoy your gift, Alex!/);
  assert.equal(writes, 0);
  assert.ok(await button("Email preview").evaluate((button) => {
    const { top, bottom } = button.getBoundingClientRect();
    const preview = button.closest(".cd-preview")!.getBoundingClientRect();
    return top >= preview.top && bottom <= preview.bottom;
  }));
  await button("Email preview").click();
  const frame = page.frameLocator(".cd-email-dialog iframe");
  await frame.locator("[data-promotion-template=coupon]").waitFor();
  const checkHeader = async () => {
    const header = await frame.locator(".cover img").evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const { width, height } = img.getBoundingClientRect();
      return { portrait: img.naturalHeight > img.naturalWidth, ratio: width / height, fit: getComputedStyle(img).objectFit };
    });
    assert.deepEqual(header, { portrait: true, ratio: 2, fit: "cover" });
  };
  await checkHeader();
  assert.match(await frame.locator("body").innerText(), /CAKE20/);
  assert.equal(await frame.locator("a").getAttribute("href"), "https://localhost/p/bakeshop/cake/terms");
  await button("Mobile").click();
  await page.waitForFunction(() => document.querySelector("iframe")?.clientWidth === 375);
  await checkHeader();
  assert.ok(await frame.locator("body").evaluate((body) => body.scrollWidth <= body.clientWidth));
  await page.keyboard.press("Escape");

  const cover = page.locator(".cd-adjust");
  const tools = page.locator(".cd-adjust-tools");
  const crop = () => cover.locator("img").evaluate((img) => {
    const frame = img.parentElement!.getBoundingClientRect();
    const rect = img.getBoundingClientRect();
    return { top: Math.round(rect.top - frame.top), width: Math.round(rect.width), height: Math.round(rect.height) };
  });
  await cover.click();
  await button("Fit entire image").click();
  assert.deepEqual(await crop(), { top: 0, width: 144, height: 180 });
  await button("Reset position").click();
  const box = (await cover.boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 130, { steps: 5 });
  await page.mouse.up();
  assert.deepEqual(await crop(), { top: -85, width: 360, height: 450 });
  await cover.press("Shift+ArrowUp");
  assert.equal((await crop()).top, -95);
  await button("Zoom in").click();
  await button("Done").click();
  await button("Email preview").click();
  await frame.locator(".cover img[style*='absolute']").waitFor();
  const recipient = page.getByRole("combobox", { name: "Test recipient" });
  await recipient.fill("tester@example.org");
  await button("Send test email").click();
  await page.getByText("Test email queued for tester@example.org.").waitFor();
  assert.equal(previews[0].promotionId, "cake");
  assert.equal(previews[0].customThemeData.themes.custom.imageScale, 1.1);
  assert.equal(writes, 0);
  assert.equal(await frame.locator(".cover img").evaluate((img) =>
    Math.round(img.getBoundingClientRect().width / img.parentElement!.getBoundingClientRect().width * 100)), 110);
  await page.keyboard.press("Escape");
  await save();
  const saved = JSON.parse(settings.customThemeData).themes.custom;
  assert.equal(saved.imageScale, 1.1);
  assert.equal(Math.round(saved.imagePosition.y), 44);
  assert.equal(settings.promotionId, "cake");
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>(".gc-feature .gc-art img")?.style.width === "110%");
  await edit.click();
  await live.waitFor();
  await page.waitForFunction(() => document.querySelector(".cd-adjust img")?.getBoundingClientRect().width === 396);
  await cover.click();
  await button("Reset position").click();
  await page.keyboard.press("Escape");
  await tools.waitFor({ state: "hidden" });
  assert.equal((await crop()).width, 396);
  await button("Remove offer").click();
  assert.equal(await live.count(), 0);
  await button("Cancel").click();
  await button("Discard Changes").click();
  assert.equal(writes, 1);
  await page.locator(".gc-design").first().click();
  await live.waitFor();
  await picker.click();
  await page.getByRole("option", { name: /ALL ITEMS IN STORE/ }).click();
  const spotlight = "[data-promotion-template=spotlight]";
  const attached = page.locator(".cd-paper " + spotlight);
  assert.equal(await attached.locator("h2 span").evaluate(el => getComputedStyle(el).fontSize), "20px");
  assert.ok((await attached.boundingBox())!.height < 125);
  await button("Email preview").click();
  await frame.locator(spotlight).waitFor();
  for (const mode of ["Desktop", "Mobile"]) {
    await button(mode).click();
    const width = mode === "Desktop" ? 760 : 375;
    await page.waitForFunction(w => document.querySelector("iframe")?.clientWidth === w, width);
    assert.ok(await frame.locator(spotlight).evaluate(el => {
      const greeting = getComputedStyle(el.ownerDocument.querySelector("h1")!).fontSize;
      const title = getComputedStyle(el.querySelector("h2 span")!).fontSize;
      return parseFloat(title) < parseFloat(greeting) && el.clientHeight < 125 && el.scrollWidth <= el.clientWidth;
    }), mode);
  }
  await page.keyboard.press("Escape");
  await page.locator(".cd-offer-split [role=switch]").click();
  await page.locator(".cd-follow-up [data-promotion-template=spotlight]").waitFor();
  assert.equal(await page.locator(".cd-paper [data-promotion-template]").count(), 0);
  await button("Email preview").click();
  await button("Offer email").click();
  await frame.locator("[data-promotion-template=spotlight]").waitFor();
  assert.equal(await frame.locator("h2 span").evaluate(el => getComputedStyle(el).fontSize), "42px");
  await recipient.fill("tester@example.org");
  await button("Send test email").click();
  await page.getByText("Test card and offer queued for tester@example.org.").waitFor();
  assert.equal(previews[1].promotionId, "gift");
  assert.equal(previews[1].splitPromotionalEmail, true);
  assert.equal(settings.promotionId, "cake");
  await page.keyboard.press("Escape");
  await Promise.all([page.waitForResponse((r) => r.request().method() === "PUT"), button("Make Active").click()]);
  assert.equal(settings.promotionId, "gift");
  assert.equal(settings.splitPromotionalEmail, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await edit.click();
  await page.locator("button.cd-thumbnail").click();
  await tools.waitFor();
  await button("Done").click();
  await cover.tap();
  await tools.waitFor();
  const mobile = (await cover.boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  const fingers = (distance: number) => [-1, 1].map((side, id) => ({
    x: mobile.x + mobile.width / 2 + side * distance, y: mobile.y + mobile.height / 2, id,
  }));
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers(30) });
  await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(60) });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForFunction(() => document.querySelector(".cd-adjust-tools output")?.textContent === "200%");
  const drag = { x: mobile.x + 120, y: mobile.y + 75, id: 0 };
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [drag] });
  await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...drag, y: drag.y + 30 }] });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.equal((await crop()).top, Math.round(-mobile.height / 2 + 30));
  await button("Center image").click();
  assert.equal((await crop()).top, Math.round(-mobile.height / 2));
  await page.getByRole("slider", { name: "Image zoom" }).press("End");
  assert.equal(await tools.locator("output").innerText(), "300%");
  await button("Cancel image adjustments").click();
  assert.equal((await crop()).width, Math.round(mobile.width));
  await page.locator(".cd-follow-up [data-promotion-template=spotlight]").waitFor();
  assert.ok(await page.locator(".cd-preview-scroll").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await button("Email preview").click();
  await recipient.tap();
  await page.getByText("No matches. Enter a full email address to send a test.").waitFor();
  const modal = page.locator(".cd-email-dialog");
  assert.ok(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await recipient.fill("tester@example.org");
  assert.ok(await button("Send test email").isEnabled());
  await page.keyboard.press("Escape");
  await page.locator(".cd-mobile").click();
  await button("Remove offer").click();
  await save();
  assert.equal(settings.promotionId, null);
  assert.equal(settings.splitPromotionalEmail, false);
  assert.deepEqual(errors, []);
});
