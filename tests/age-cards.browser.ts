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
    if (pathname === "/api/users") return route.fulfill({ json: { users: [
      { id: "u1", firstName: "Sam", lastName: "Bell", email: "sam@example.org" },
      { id: "u2", firstName: "Jane", lastName: "Smith", email: "jane@example.org" },
    ] } });
    if (pathname === "/api/birthday-test") {
      tests.push(route.request().postDataJSON());
      if (tests.at(-1).userEmail === "off@example.org") {
        return route.fulfill({ status: 403, json: { error: "This contact has opted out." } });
      }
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
  assert.match(await cards.nth(2).innerText(), /Teens\s+Ages 13–17/);
  assert.match(await cards.last().innerText(), /Seniors\s+Ages 60 and over/);
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".gc-age img")]
    .filter((img) => img.naturalWidth === 720).length === 4);
  if (process.env.SCREENSHOTS) {
    await page.locator(".gc-ages").screenshot({ path: process.env.SCREENSHOTS + "/ages-desktop.png" });
  }

  assert.equal(await cards.getByRole("switch").count(), 0);
  const useDefault = page.getByRole("button", { name: "Use default design", exact: true });
  await cards.nth(1).locator("button.gc-design").click();
  await useDefault.click();
  await page.locator(".cd-paper", { hasText: "Our usual message" }).waitFor();
  await page.locator(".cd-paper img[src$='flowers.jpg']").waitFor();
  assert.equal(await page.locator(".cd-editor").count(), 0);
  assert.equal(settings.ageCardGroups.length, 4);
  await put(page.locator(".cd-save").click());
  await cards.nth(1).locator("img[src$='flowers.jpg']").waitFor();
  assert.match(await cards.nth(1).innerText(), /Default design/);
  assert.equal(settings.customThemeData, null);
  assert.deepEqual(settings.ageCardGroups, ["age-toddlers", "age-teens", "age-seniors"]);

  await cards.first().locator("button.gc-design").click();
  await page.locator(".cd-paper", { hasText: "Hip hip hooray" }).waitFor();
  assert.match((await page.locator(".cd-adjust img").getAttribute("src"))!, /age-toddlers\.gif$/);
  assert.equal(await page.getByRole("button", { name: "Make Active", exact: true }).count(), 0);
  if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + "/ages-designer.png" });
  await page.getByPlaceholder("Add your greeting here...").fill("Hooray, {{first_name}}!");
  const gallery = page.getByRole("group", { name: "Toddler designs" });
  assert.equal(await gallery.locator(".cd-design-choice").count(), 15);
  const pair = gallery.getByRole("group", { name: /Preview colors for/ });
  assert.equal(await pair.locator("img").count(), 2);
  await pair.getByRole("button", { name: "Boys" }).click();
  await page.locator(".cd-adjust img[src$='age-toddlers-boys.gif']").waitFor();
  await page.getByRole("button", { name: "Pause previews" }).click();
  assert.equal(await gallery.locator("img[src$='.webp']").count(), 17);
  await page.getByRole("button", { name: "Play previews" }).click();
  await gallery.getByRole("button", { name: "Birthday Express" }).click();
  await page.locator(".cd-paper", { hasText: "Choo choo!" }).waitFor();
  await gallery.getByRole("button", { name: "Little Lion" }).click();
  await page.locator(".cd-paper", { hasText: "roaring good time" }).waitFor();
  assert.match((await page.locator(".cd-adjust img").getAttribute("src"))!, /toddler-lion\.gif$/);
  await gallery.getByRole("button", { name: "Original design" }).click();
  await page.locator(".cd-paper", { hasText: "Hip hip hooray" }).waitFor();
  await gallery.getByRole("button", { name: "Dino Party" }).click();
  await page.locator(".cd-paper", { hasText: "Stomp, stomp" }).waitFor();
  await pair.getByRole("button", { name: "Girls" }).click();
  await page.locator(".cd-adjust img[src$='toddler-dino-girls.gif']").waitFor();
  if (process.env.SCREENSHOTS) await page.locator(".cd-workspace").screenshot({ path: process.env.SCREENSHOTS + "/paired-dino.png" });
  await pair.getByRole("button", { name: "Boys" }).click();
  await page.locator(".cd-adjust img[src$='toddler-dino.gif']").waitFor();
  const preview = page.locator(".cd-email-dialog");
  for (const [name, id] of [
    ["Kitty Cake", "kitty"], ["Honey Buzz", "honey"], ["Ellie’s Party", "ellie"],
    ["Starry Wishes", "starlight"], ["Cupcake Hop", "cupcakes"],
  ]) {
    await gallery.getByRole("button", { name }).click();
    await page.getByRole("button", { name: "Email preview" }).click();
    await preview.frameLocator("iframe").locator("img[src$='toddler-" + id + ".gif']").waitFor();
    await page.keyboard.press("Escape");
    await preview.waitFor({ state: "hidden" });
  }
  await page.locator(".cd-paper", { hasText: "Three little cupcakes" }).waitFor();
  await pair.getByRole("button", { name: "Boys" }).click();
  if (process.env.SCREENSHOTS) await page.locator(".cd-workspace").screenshot({ path: process.env.SCREENSHOTS + "/toddler-desktop.png" });
  await page.getByRole("button", { name: "Email preview" }).click();
  await preview.frameLocator("iframe").locator("img[src$='toddler-cupcakes-boys.gif']").waitFor();
  const send = preview.getByRole("button", { name: "Send test email" });
  assert.ok(await send.isDisabled());
  const email = preview.getByRole("combobox", { name: "Test recipient" });
  await email.click();
  assert.equal(await preview.getByRole("option").count(), 2);
  await email.press("Escape");
  await preview.getByRole("listbox").waitFor({ state: "hidden" });
  await email.fill("bell");
  assert.equal(await preview.getByRole("option").count(), 1);
  await email.press("ArrowDown");
  await email.press("Enter");
  assert.equal(await email.inputValue(), "sam@example.org");
  assert.equal(tests.length, 0);
  await send.click();
  await preview.getByText("Test email queued for sam@example.org.").waitFor();
  assert.equal(tests[0].userEmail, "sam@example.org");
  assert.equal(tests[0].userFirstName, "Sam");
  assert.equal(tests[0].userLastName, "Bell");
  assert.equal(tests[0].emailTemplate, "age-toddlers");
  assert.equal(tests[0].colorPreview, "boys");
  assert.equal(tests[0].customThemeData.themes["age-toddlers"].title, "Hooray, {{first_name}}!");
  assert.match(tests[0].customThemeData.themes["age-toddlers"].imageUrl, /toddler-cupcakes\.gif$/);
  await preview.getByRole("button", { name: "Clear recipient" }).click();
  assert.equal(await email.inputValue(), "");
  await email.fill("jane@");
  await preview.getByRole("option", { name: /Jane Smith/ }).click();
  assert.equal(await email.inputValue(), "jane@example.org");
  await email.fill("broken@");
  assert.ok(await send.isDisabled());
  await email.blur();
  await preview.getByText("Enter a valid email address.").waitFor();
  await email.fill("off@example.org");
  await send.click();
  await preview.getByText("This contact has opted out.").waitFor();
  await email.fill("other@example.org");
  await email.press("Enter");
  await preview.getByText("Test email queued for other@example.org.").waitFor();
  assert.equal(tests.length, 3);
  assert.equal(tests[2].userEmail, "other@example.org");
  assert.equal(tests[2].userFirstName, undefined);
  assert.equal(tests[2].promotionId, null);
  assert.equal(settings.customThemeData, null);
  tests.length = 0;
  await page.keyboard.press("Escape");
  await put(page.locator(".cd-save").click());
  const themes = JSON.parse(settings.customThemeData).themes;
  assert.deepEqual(Object.keys(themes), ["age-toddlers"]);
  assert.equal(themes["age-toddlers"].title, "Hooray, {{first_name}}!");
  assert.match(themes["age-toddlers"].message, /Three little cupcakes/);
  assert.equal(themes["age-toddlers"].backgroundGradient, "#ebdcff");
  assert.equal(themes["age-toddlers"].colorPreview, undefined);
  await cards.first().locator("img[src$='toddler-cupcakes.gif']").waitFor();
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
  await cards.first().locator("button.gc-design").click();
  await gallery.getByRole("button", { name: "Cupcake Hop", pressed: true }).scrollIntoViewIfNeeded();
  await pair.getByRole("button", { name: "Boys" }).click();
  await pair.getByRole("button", { name: "Girls" }).click();
  if (process.env.SCREENSHOTS) await page.locator(".cd-workspace").screenshot({ path: process.env.SCREENSHOTS + "/toddler-mobile.png" });
  assert.ok(await gallery.evaluate(node => node.scrollWidth <= node.clientWidth));
  await page.locator(".cd-editor .ProseMirror").fill("Our own birthday wish");
  await pair.getByRole("button", { name: "Boys" }).click();
  assert.equal(await page.locator(".cd-editor .ProseMirror").innerText(), "Our own birthday wish");
  await gallery.getByRole("button", { name: "Whale Wishes" }).click();
  assert.equal(await page.locator(".cd-editor .ProseMirror").innerText(), "Our own birthday wish");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Discard Changes" }).click();
  await cards.first().locator("img[src$='toddler-cupcakes.gif']").waitFor();
  await cards.nth(1).locator("button.gc-design").click();
  const kids = page.getByRole("group", { name: "Kids designs" });
  assert.equal(await useDefault.getAttribute("aria-pressed"), "true");
  await useDefault.click();
  const kidsPair = kids.getByRole("group", { name: /Preview colors for/ });
  await kidsPair.getByRole("button", { name: "Girls" }).click();
  await kidsPair.locator("img[src$='age-kids-girls.gif']").waitFor();
  await kids.getByRole("button", { name: "Level Up" }).click();
  await kidsPair.getByRole("button", { name: "Boys", pressed: true }).waitFor();
  await page.locator(".cd-editor .ProseMirror", { hasText: "unlocked a brand new age" }).waitFor();
  assert.equal(await kids.locator(".cd-design-choice").count(), 15);
  await kids.getByRole("button", { name: "Glow Reef" }).click();
  await page.locator(".cd-editor .ProseMirror", { hasText: "whole ocean lit up" }).waitFor();
  const dragon = kids.getByRole("button", { name: "Dragon Wishes" });
  await dragon.click();
  assert.equal(await dragon.getAttribute("aria-pressed"), "true");
  await page.locator(".cd-editor .ProseMirror", { hasText: "little dragon" }).waitFor();
  assert.equal(await gallery.count(), 0);
  assert.ok(await kids.evaluate(node => node.scrollWidth <= node.clientWidth));
  await page.getByRole("button", { name: "Pause previews" }).click();
  assert.equal(await kids.locator("img[src$='.webp']").count(), 17);
  await page.getByRole("button", { name: "Play previews" }).click();
  await kids.getByRole("button", { name: "Candy Castle" }).click();
  await kidsPair.getByRole("button", { name: "Boys" }).click();
  await kidsPair.locator("img[src$='kids-castle-boys.gif']").waitFor();
  if (process.env.SCREENSHOTS) await page.locator(".cd-workspace").screenshot({ path: process.env.SCREENSHOTS + "/kids-mobile.png" });
  await page.setViewportSize({ width: 1366, height: 900 });
  for (const [name, id] of [
    ["Dino Surprise", "roar"], ["Cake Delivery", "truck"], ["Cake Launch", "launch"],
    ["Candy Castle", "castle"], ["Unicorn Swirl", "unicorn"],
  ]) {
    await kids.getByRole("button", { name }).click();
    await page.getByRole("button", { name: "Email preview" }).click();
    await preview.frameLocator("iframe").locator("img[src$='kids-" + id + ".gif']").waitFor();
    await page.keyboard.press("Escape");
    await preview.waitFor({ state: "hidden" });
  }
  await page.locator(".cd-paper", { hasText: "a sprinkle of magic" }).waitFor();
  await kidsPair.getByRole("button", { name: "Boys" }).click();
  await page.locator(".cd-adjust img[src$='kids-unicorn-boys.gif']").waitFor();
  if (process.env.SCREENSHOTS) await page.locator(".cd-workspace").screenshot({ path: process.env.SCREENSHOTS + "/kids-desktop.png" });
  await page.getByRole("button", { name: "Email preview" }).click();
  await preview.frameLocator("iframe").locator("img[src$='kids-unicorn-boys.gif']").waitFor();
  await email.fill("other@example.org");
  await send.click();
  await preview.getByText("Test email queued for other@example.org.").waitFor();
  assert.equal(tests.at(-1).colorPreview, "boys");
  assert.equal(tests.at(-1).emailTemplate, "age-kids");
  assert.match(tests.at(-1).customThemeData.themes["age-kids"].imageUrl, /kids-unicorn\.gif$/);
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 390, height: 844 });
  await put(page.locator(".cd-save").click());
  assert.deepEqual(settings.ageCardGroups, ["age-toddlers", "age-kids", "age-teens", "age-seniors"]);
  const saved = JSON.parse(settings.customThemeData).themes;
  assert.match(saved["age-kids"].imageUrl, /kids-unicorn\.gif$/);
  assert.equal(saved["age-kids"].colorPreview, undefined);
  assert.equal(saved["age-kids"].backgroundGradient, "#ead4ff");
  assert.match(saved["age-toddlers"].imageUrl, /toddler-cupcakes\.gif$/);
  await cards.nth(1).locator("img[src$='kids-unicorn.gif']").waitFor();
  await cards.nth(2).locator("button.gc-design").click();
  const teens = page.getByRole("group", { name: "Teen designs" });
  await teens.waitFor();
  const teenPair = teens.getByRole("group", { name: /Preview colors for/ });
  assert.equal(await teens.locator(".cd-design-choice").count(), 15);
  assert.equal(await teenPair.locator("img").count(), 2);
  assert.ok(await teens.evaluate(node => node.scrollWidth <= node.clientWidth));
  await teens.getByRole("button", { name: "Birthday Mix" }).click();
  await teens.getByRole("button", { name: "Original design" }).click();
  assert.ok(await teens.getByRole("button", { name: "Original design" }).isDisabled());
  // On mobile the live preview is hidden while the picker is open.
  await page.locator(".cd-adjust img[src$='age-teens.jpg']").waitFor({ state: "attached" });
  await teenPair.getByRole("button", { name: "Boys" }).click();
  await page.locator(".cd-adjust img[src$='age-teens-boys.jpg']").waitFor({ state: "attached" });
  await teens.getByRole("button", { name: "Birthday Mix" }).click();
  await page.getByRole("button", { name: "Pause previews" }).click();
  assert.equal(await teens.locator("img[src$='.webp']").count(), 17);
  await page.getByRole("button", { name: "Play previews" }).click();
  await teens.getByRole("button", { name: "Moonlit Wings" }).click();
  await teenPair.getByRole("button", { name: "Boys" }).click();
  await page.locator(".cd-adjust img[src$='teen-wings-boys.gif']").waitFor({ state: "attached" });
  const panelBounds = await teenPair.boundingBox();
  const saveBounds = await page.locator(".cd-save").boundingBox();
  assert.ok(panelBounds && saveBounds && panelBounds.y + panelBounds.height <= saveBounds.y);
  if (process.env.SCREENSHOTS) await page.locator(".cd-workspace").screenshot({ path: process.env.SCREENSHOTS + "/teens-mobile.png" });
  await page.setViewportSize({ width: 1366, height: 900 });
  for (const [name, id] of [
    ["Birthday Mix", "vinyl"], ["Afterglow", "afterglow"], ["Sticker Crush", "collage"],
    ["Swish", "swish"], ["In Orbit", "orbit"],
    ["Neon Nights", "neon"], ["Red Velvet", "velvet"], ["Cake Quest", "quest"],
    ["Sundae Stack", "sundae"], ["Fresh Kicks", "kicks"], ["Boba Break", "boba"],
    ["Movie Night", "cinema"], ["High Tide", "tide"], ["Moonlit Wings", "wings"], ["Power Slice", "popart"],
  ]) {
    await teens.getByRole("button", { name }).click();
    assert.equal(await teenPair.locator("img").count(), 2);
    await teenPair.locator("button[aria-pressed=true] img[src$='teen-" + id + ".gif']").waitFor();
    await page.getByRole("button", { name: "Email preview" }).click();
    await preview.frameLocator("iframe").locator("img[src$='teen-" + id + ".gif']").waitFor();
    await page.keyboard.press("Escape");
    await preview.waitFor({ state: "hidden" });
  }
  await page.locator(".cd-paper", { hasText: "You get the first slice" }).waitFor();
  await teenPair.getByRole("button", { name: "Girls" }).click();
  await page.locator(".cd-adjust img[src$='teen-popart-girls.gif']").waitFor();
  if (process.env.SCREENSHOTS) await page.locator(".cd-workspace").screenshot({ path: process.env.SCREENSHOTS + "/teens-desktop.png" });
  await page.getByRole("button", { name: "Email preview" }).click();
  await preview.frameLocator("iframe").locator("img[src$='teen-popart-girls.gif']").waitFor();
  await email.fill("other@example.org");
  await send.click();
  await preview.getByText("Test email queued for other@example.org.").waitFor();
  assert.equal(tests.at(-1).colorPreview, "girls");
  assert.equal(tests.at(-1).emailTemplate, "age-teens");
  assert.match(tests.at(-1).customThemeData.themes["age-teens"].imageUrl, /teen-popart\.gif$/);
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  await put(page.locator(".cd-save").click());
  await cards.nth(2).locator("img[src$='teen-popart.gif']").waitFor();
  const updated = JSON.parse(settings.customThemeData).themes;
  assert.equal(updated["age-teens"].colorPreview, undefined);
  assert.match(updated["age-teens"].imageUrl, /teen-popart\.gif$/);
  assert.equal(updated["age-teens"].backgroundGradient, "#ffdf80");
  assert.deepEqual(updated["age-kids"], saved["age-kids"]);
  assert.deepEqual(updated["age-toddlers"], saved["age-toddlers"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await cards.last().locator("button.gc-design").click();
  await page.locator(".cd-editor").waitFor();
  assert.equal(await gallery.count(), 0);
  const seniors = page.getByRole("group", { name: "Senior designs" });
  await seniors.waitFor();
  const seniorPair = seniors.getByRole("group", { name: /Preview colors for/ });
  assert.equal(await seniors.locator(".cd-design-choice").count(), 10);
  assert.deepEqual(await seniorPair.getByRole("button").allTextContents(), ["Men’s", "Women’s"]);
  assert.doesNotMatch(await seniorPair.innerText(), /boy|girl/i);
  await seniors.getByRole("button", { name: "Rose Garden" }).click();
  assert.ok(await seniors.evaluate(node => node.scrollWidth <= node.clientWidth));
  await page.getByRole("button", { name: "Pause previews" }).click();
  assert.equal(await seniors.locator("img[src$='.webp']").count(), 12);
  await page.getByRole("button", { name: "Play previews" }).click();
  await seniors.getByRole("button", { name: "Midnight Gold" }).click();
  await seniorPair.getByRole("button", { name: "Women’s", exact: true }).click();
  await page.locator(".cd-adjust img[src$='senior-midnight-women.gif']").waitFor({ state: "attached" });
  const seniorPanel = await seniorPair.boundingBox();
  const seniorSave = await page.locator(".cd-save").boundingBox();
  assert.ok(seniorPanel && seniorSave && seniorPanel.y + seniorPanel.height <= seniorSave.y);
  if (process.env.SCREENSHOTS) await page.locator(".cd-workspace").screenshot({ path: process.env.SCREENSHOTS + "/seniors-mobile.png" });
  await page.setViewportSize({ width: 1366, height: 900 });
  await seniors.getByRole("button", { name: "Original design" }).click();
  await page.locator(".cd-adjust img[src$='age-seniors.jpg']").waitFor();
  await seniorPair.getByRole("button", { name: "Women’s", exact: true }).click();
  await page.locator(".cd-adjust img[src$='age-seniors-women.jpg']").waitFor();
  for (const [name, id] of [
    ["Candlelight", "candles"], ["Alpine Morning", "alpine"], ["Gilded Gala", "gilded"],
    ["Fair Winds", "coast"], ["Rose Garden", "garden"],
    ["Cherry on Top", "cherry"], ["Midnight Gold", "midnight"], ["Lemon Drizzle", "lemon"],
    ["Rainbow Layers", "rainbow"], ["Afternoon Tea", "tea"],
  ]) {
    await seniors.getByRole("button", { name }).click();
    assert.equal(await seniorPair.locator("img").count(), 2);
    await seniorPair.locator("button[aria-pressed=true] img[src$='senior-" + id + ".gif']").waitFor();
    await page.getByRole("button", { name: "Email preview" }).click();
    await preview.frameLocator("iframe").locator("img[src$='senior-" + id + ".gif']").waitFor();
    await page.keyboard.press("Escape");
    await preview.waitFor({ state: "hidden" });
  }
  await page.locator(".cd-paper", { hasText: "time for a second cup" }).waitFor();
  await seniorPair.getByRole("button", { name: "Men’s", exact: true }).click();
  await page.locator(".cd-adjust img[src$='senior-tea-men.gif']").waitFor();
  if (process.env.SCREENSHOTS) await page.locator(".cd-workspace").screenshot({ path: process.env.SCREENSHOTS + "/seniors-desktop.png" });
  await page.getByRole("button", { name: "Email preview" }).click();
  await preview.frameLocator("iframe").locator("img[src$='senior-tea-men.gif']").waitFor();
  await email.fill("other@example.org");
  await send.click();
  await preview.getByText("Test email queued for other@example.org.").waitFor();
  assert.equal(tests.at(-1).colorPreview, "men");
  assert.equal(tests.at(-1).emailTemplate, "age-seniors");
  assert.match(tests.at(-1).customThemeData.themes["age-seniors"].imageUrl, /senior-tea\.gif$/);
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  await put(page.locator(".cd-save").click());
  await cards.last().locator("img[src$='senior-tea.gif']").waitFor();
  const { "age-seniors": seniorTheme, ...otherThemes } = JSON.parse(settings.customThemeData).themes;
  assert.equal(seniorTheme.colorPreview, undefined);
  assert.match(seniorTheme.imageUrl, /senior-tea\.gif$/);
  assert.equal(seniorTheme.backgroundGradient, "#f4d4c6");
  assert.deepEqual(otherThemes, updated);
  await page.setViewportSize({ width: 390, height: 844 });
  await cards.last().locator("button.gc-design").click();
  await seniors.getByRole("button", { name: "Afternoon Tea", pressed: true }).waitFor();
  await page.locator(".cd-editor .ProseMirror").fill("Happy birthday from all of us!");
  await seniors.getByRole("button", { name: "Fair Winds" }).click();
  assert.equal(await page.locator(".cd-editor .ProseMirror").innerText(), "Happy birthday from all of us!");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Discard Changes" }).click();
  await page.locator(".cd-workspace").waitFor({ state: "hidden" });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.SCREENSHOTS) {
    await page.locator(".gc-ages").screenshot({ path: process.env.SCREENSHOTS + "/ages-mobile.png" });
  }
  // Choosing the active design for every group leaves the gallery and saved artwork available.
  for (const card of await cards.all()) {
    await card.locator("button.gc-design").click();
    await useDefault.click();
    await put(page.locator(".cd-save").click());
    await card.locator("img[src$='flowers.jpg']").waitFor();
  }
  assert.deepEqual(settings.ageCardGroups, []);
  assert.equal(await master.getAttribute("aria-checked"), "true");
  assert.deepEqual(JSON.parse(settings.customThemeData).themes["age-seniors"], seniorTheme);
  // The default follows later changes to the active card, including in test emails.
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.getByRole("button", { name: /Classic Happy Birthday/ }).click();
  assert.equal(await useDefault.count(), 0);
  await page.getByPlaceholder("Add your greeting here...").fill("Cheers from Oak Bakery!");
  await put(page.getByRole("button", { name: "Make Active" }).click());
  await cards.locator("img[src$='/cake.jpg']").nth(3).waitFor();
  await cards.last().locator("button.gc-design").click();
  await page.locator(".cd-paper", { hasText: "Cheers from Oak Bakery!" }).waitFor();
  await page.getByRole("button", { name: "Email preview" }).click();
  await email.fill("other@example.org");
  await send.click();
  await preview.getByText("Test email queued for other@example.org.").waitFor();
  assert.equal(tests.at(-1).emailTemplate, "default");
  assert.equal(tests.at(-1).colorPreview, undefined);
  assert.equal(tests.at(-1).customThemeData.themes.default.title, "Cheers from Oak Bakery!");
  await page.keyboard.press("Escape");
  await preview.waitFor({ state: "hidden" });
  await seniors.getByRole("button", { name: "Fair Winds" }).click();
  await put(page.locator(".cd-save").click());
  assert.deepEqual(settings.ageCardGroups, ["age-seniors"]);
  await put(master.click());
  assert.deepEqual(settings.ageCardGroups, []);
  assert.equal(await cards.count(), 0);
  assert.deepEqual(errors, []);
});
