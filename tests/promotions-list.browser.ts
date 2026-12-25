// node --import tsx --test tests/promotions-list.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { writePromotionDesign, type PromotionTemplate } from "../shared/promotionTemplates";

test("the offers library shows each design, its real status and its actions", async (t) => {
  const bundle = await build({
    stdin: {
      contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import "@/i18n";
      import "@/components/newsletter/newsletter.css";
      import Offers from "@/pages/promotions";
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={new QueryClient()}><Offers /></QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" }, external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const base = await postcss([tailwindcss("./tailwind.config.ts")])
    .process(await readFile("client/src/index.css", "utf8"), { from: undefined });

  const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString();
  const offer = (id: string, title: string, type: string, template: PromotionTemplate, more: object = {}) => ({
    id, title, type, description: "For our preferred customers", content: "<p>{{first_name}}, here is your promotion!</p>",
    targetAudience: "all", isActive: true, usageCount: 3, maxUses: null, validFrom: null, validTo: null,
    promotionalCodes: ["SAVE" + id], createdAt: day(-9), updatedAt: day(-1),
    metadata: writePromotionDesign({ template, accent: "#c98f1b" }), ...more,
  });
  let offers = [
    offer("1", "20% off all items in shop", "birthday", "boutique", { validTo: day(3) }),
    offer("2", "$15 off your first facial", "sale", "coupon", { usageCount: 32, maxUses: 50 }),
    offer("3", "Winter glow event", "event", "spotlight", { validFrom: day(9), validTo: day(20) }),
    offer("4", "A very long offer title that should wrap onto a second line and then be cut off neatly", "newsletter", "classic",
      { validTo: day(-2), promotionalCodes: ["A1", "B2", "C3"] }),
    offer("5", "Free gift bag", "announcement", "coupon", { usageCount: 10, maxUses: 10 }),
    offer("6", "Tell us how we did", "survey", "classic", { isActive: false, promotionalCodes: [], targetAudience: "vip" }),
  ];
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  const calls: string[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.route("**/*", (route) => {
    const { pathname, searchParams } = new URL(route.request().url());
    const method = route.request().method();
    if (pathname === "/promotions") return route.fulfill({ contentType: "text/html",
      body: '<!DOCTYPE html><main class="newsletter-shell promotions-home"></main>' });
    if (pathname.startsWith("/fonts/jakarta/")) return route.fulfill({ path: "client/public" + pathname });
    if (pathname === "/api/promotions") {
      assert.equal(searchParams.get("limit"), "1000");
      return route.fulfill({ json: { promotions: offers, tenantSlug: "shop" } });
    }
    if (pathname.startsWith("/api/promotions/")) {
      calls.push(method + " " + pathname.split("/").pop());
      const id = pathname.split("/").pop();
      if (method === "PATCH") offers = offers.map((o) => o.id === id ? { ...o, ...route.request().postDataJSON() } : o);
      if (method === "DELETE") offers = offers.filter((o) => o.id !== id);
    }
    return route.fulfill({ json: {} });
  });
  await page.goto("https://localhost/promotions");
  await page.addStyleTag({ content: base.css });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const card = (id: string) => page.getByTestId("promotion-card-" + id);
  const tab = (name: RegExp) => page.locator(".pr-tabs").getByRole("button", { name });
  const shot = async (name: string) => process.env.PROMO_SHOTS
    && page.screenshot({ path: `${process.env.PROMO_SHOTS}/${name}.png`, fullPage: true });
  await card("1").waitFor();
  await page.evaluate(() => document.fonts.ready);

  const statuses = await page.locator(".pr-card").evaluateAll((cards) => cards.map((c) => c.getAttribute("data-status")));
  assert.deepEqual(statuses, ["active", "active", "scheduled", "expired", "exhausted", "inactive"]);
  assert.match(await page.getByTestId("promotions-stat-active").innerText(), /2/);
  assert.match(await page.getByTestId("promotions-stat-ending").innerText(), /1/);
  assert.match(await page.getByTestId("promotions-stat-usage").innerText(), /54/);
  assert.equal(await card("1").locator("[data-promotion-template=boutique]").count(), 1);
  assert.equal(await card("4").getByText("A1").count(), 0, "private codes stay off the card");
  await shot("list");

  const color = (id: string) => card(id).locator(".pr-art-email").getByText("here is your promotion")
    .evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el.parentElement!).color]);
  const [text, parent] = await color("3");
  assert.equal(text, parent, "card styles must not recolor the email");
  await tab(/^Ended/).click();
  assert.equal(await page.locator(".pr-card").count(), 2);
  await tab(/^All/).click();
  await page.getByPlaceholder("Search offers…").fill("save2");
  await card("1").waitFor({ state: "detached" });
  assert.equal(await page.locator(".pr-card").count(), 1);
  await page.getByPlaceholder("Search offers…").fill("");
  await card("1").waitFor();

  await card("1").getByRole("button", { name: /Copy code/ }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "SAVE1");
  await card("1").getByRole("button", { name: /^Preview/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Edit" }).waitFor();
  await page.getByRole("dialog").evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await shot("list-preview");
  await page.keyboard.press("Escape");

  await card("1").getByRole("button", { name: /More actions/ }).click();
  await page.getByRole("menuitem", { name: "Deactivate" }).click();
  await page.locator('[data-testid=promotion-card-1][data-status=inactive]').waitFor();
  await page.getByRole("menu").waitFor({ state: "detached" });
  await card("5").getByRole("button", { name: /More actions/ }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await card("5").waitFor({ state: "detached" });
  assert.deepEqual(calls, ["PATCH 1", "DELETE 5"]);

  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
  await shot("list-dark");
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
  await shot("list-phone");
  await card("2").getByRole("button", { name: "Edit" }).click();
  await page.waitForURL("**/promotions/2/edit");
  assert.deepEqual(errors, []);
});
