// Run with node --import tsx --test tests/newsletter-default-theme.browser.ts
import assert from "node:assert/strict";
process.env.R2_PUBLIC_URL = "https://assets.example.org";
import test, { before, type TestContext } from "node:test";
import { build, type BuildResult } from "esbuild";
import { chromium } from "playwright";
import { themeSamples } from "../client/src/components/newsletter/editor-v2/themeSamples";
import { toV1 } from "../client/src/components/newsletter/editor-v3/toV1";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";
import { revisePromotionHtml } from "../server/utils/promotionHtml";
import { newsletterThemes } from "../shared/newsletterV2";
import { productThemes } from "../shared/newsletterV1";
import { securityConfig } from "../server/config/security";

let bundle: BuildResult<{ write: false }>;
before(async () => {
  bundle = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { Route } from "wouter";
      import { store } from "@/store";
      import "@/i18n";
      import Newsletter from "@/pages/newsletter/create";
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={new QueryClient()}>
          <Route path="/newsletter/create/:id?"><Newsletter /></Route>
          <Route path="/promotion-campaigns/create/:id?"><Newsletter /></Route>
        </QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" },
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
});

async function openCreatePage(t: TestContext, editor: "v1" | "manual-v2" | "v3", options: { theme?: string | null; loadFails?: boolean; promotion?: boolean; businessType?: string; socialLinks?: Record<string, string> } = {}) {
  const path = options.promotion ? "/promotion-campaigns/create" : "/newsletter/create";
  const browser = await chromium.launch({ executablePath: process.env.TEST_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", e => errors.push(e));
  const api = { theme: options.theme ?? null, saves: [] as unknown[], failSave: false, generations: [] as any[], created: [] as any[] };
  await page.route("**/*", async route => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(path)) return route.fulfill({ contentType: "text/html",
      headers: { "Content-Security-Policy": "img-src " + securityConfig.csp.directives.imgSrc.join(" ") },
      body: `<!DOCTYPE html>
      <style>*{box-sizing:border-box;margin:0;padding:0;border:0 solid}button,input{background:none;color:inherit;font:inherit}
      .sr-only{position:absolute;clip-path:inset(50%)}main{height:100dvh}</style><main></main>` });
    if (pathname.startsWith("/images/") || pathname.startsWith("/fonts/")) return route.fulfill({ path: "client/public" + pathname });
    if (request.resourceType() === "image") return route.fulfill({ path: "client/public/images/newsletter-themes/basic.webp" });
    if (pathname.endsWith("/get-session")) return route.fulfill({ json: {
      session: { id: "s", userId: "u", token: "t", expiresAt: "2099-01-01T00:00:00.000Z" },
      user: { id: "u", tenantId: "t", email: "user@example.org", name: "User" },
    } });
    if (pathname === "/api/users/newsletter-theme") {
      if (request.method() === "PATCH") {
        api.saves.push(request.postDataJSON());
        if (api.failSave) return route.fulfill({ status: 500, json: { message: "Failed" } });
        api.theme = request.postDataJSON().theme;
      } else {
        // Slow enough to show a wrong first theme if the page didn't wait.
        await new Promise(resolve => setTimeout(resolve, 300));
        if (options.loadFails) return route.fulfill({ status: 500, json: { message: "Failed" } });
      }
      return route.fulfill({ json: { theme: api.theme } });
    }
    if (pathname.endsWith("/ai/editor-v3")) {
      api.generations.push(request.postDataJSON());
      const html = request.postDataJSON().current ? '<p style="background:blue">Draft</p>' : "<p>Draft</p>";
      return route.fulfill({ json: { title: "Test", subject: "Test", html } });
    }
    if (pathname === "/api/newsletters" && request.method() === "POST") {
      api.created.push(request.postDataJSON());
      return route.fulfill({ json: { id: "new" } });
    }
    if (pathname === "/api/company") return route.fulfill({ json: { businessType: options.businessType, socialLinks: options.socialLinks } });
    if (pathname === "/api/master-email-design") return route.fulfill({ json: { companyName: "Studio & Co", showCompanyName: "true" } });
    return route.fulfill({ json: {} });
  });
  const open = async (id?: string) => {
    await page.goto("http://localhost" + path + (id ? "/" + id : "?editor=" + editor));
    for (const file of bundle.outputFiles) {
      if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
      else await page.addScriptTag({ content: file.text });
    }
  };
  await open();
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  return { page, api, errors, open, button, body: page.frameLocator('iframe[title="Newsletter body"]') };
}

test("V3 AI images are opt-in for a single newsletter creation", async t => {
  const { page, api, button, errors } = await openCreatePage(t, "v3");
  const images = page.getByRole("switch", { name: "Generate images with AI" });
  const direction = page.getByLabel("Image direction", { exact: true });
  assert.equal(await images.isChecked(), false);
  assert.equal(await direction.count(), 0);
  await page.getByText("Generate images with AI").click();
  assert.equal(await images.isChecked(), true);
  await button("Watercolor").click();
  assert.match(await direction.inputValue(), /watercolor/);
  await direction.fill("  Blue watercolor, no people  ");
  assert.ok(await button("Create newsletter").isDisabled());
  await page.getByText("Generate images with AI").click();
  assert.equal(await direction.count(), 0);
  await page.getByText("Generate images with AI").click();
  assert.equal(await direction.inputValue(), "  Blue watercolor, no people  ");
  await page.getByLabel("Newsletter idea").fill("Show the spring menu");
  await direction.press("Control+Enter");
  await page.locator(".nv-reader").waitFor();
  assert.equal(api.generations[0].generateImages, true);
  assert.equal(api.generations[0].imageDirection, "Blue watercolor, no people");
  assert.equal(api.generations[0].prompt, "Show the spring menu");
  assert.equal(await images.count(), 0);
  await page.getByLabel("Revision instructions").fill("Make the background blue");
  await Promise.all([page.waitForResponse("**/ai/editor-v3"), button("Apply changes").click()]);
  assert.equal(api.generations[1].generateImages, undefined);
  assert.equal(api.generations[1].imageDirection, undefined);
  assert.deepEqual(errors, []);
});

test("V3 remembers a default theme, uses it for new newsletters and lets one newsletter differ", async t => {
  const { page, api, errors, open, button } = await openCreatePage(t, "v3");
  await button(/^Theme Basic/).click();
  const pin = button("Supper as default");
  api.failSave = true;
  await pin.click();
  await page.getByRole("dialog").getByRole("alert").waitFor();
  assert.equal(await pin.getAttribute("aria-pressed"), "false");
  api.failSave = false;
  await pin.click();
  await page.locator(".nt-default").waitFor();
  assert.equal(await page.getByRole("alert").count(), 0);
  assert.equal(await pin.getAttribute("aria-pressed"), "true");
  await button("Close theme gallery").click();
  await button(/^Theme Supper/).waitFor();

  await open();
  await button(/^Theme \w+/).waitFor();
  assert.match(await button(/^Theme \w+/).innerText(), /Supper/);
  await page.getByText("Generate images with AI").click();
  await page.getByLabel("Image direction").fill("Warm light");
  await page.getByText("Generate images with AI").click();
  await page.getByLabel("Newsletter idea").fill("Announce our new menu");
  await button("Create newsletter").click();
  await page.locator(".nv-reader").waitFor();
  assert.equal(api.generations[0].theme, "supper");
  assert.equal(api.generations[0].generateImages, undefined);
  assert.equal(api.generations[0].imageDirection, undefined);

  await open();
  await button(/^Theme Supper/).click();
  await button(/^Choose Orbit/).click();
  await button(/^Theme Orbit/).waitFor();
  assert.equal(api.theme, "supper");
  await button(/^Theme Orbit/).click();
  await button("Preview Supper").click();
  await button("Supper as default").click();
  await page.getByText("Set as default", { exact: true }).waitFor();
  assert.deepEqual(api.saves, [{ theme: "supper" }, { theme: "supper" }, { theme: null }]);
  assert.deepEqual(errors, []);
});

test("newsletter and promotion previews show account headers independently of template branding", async t => {
  for (const promotion of [false, true]) {
    const { page, open, errors } = await openCreatePage(t, "v1", { promotion });
    await page.route("**/api/newsletters/sender", route => route.fulfill({ json: {
      fromName: "Ava Agent", fromEmail: "ava@fly1.zendwise.com", replyTo: "office@example.org",
    } }));
    await page.route("**/api/newsletters/editor-v1/render", async route =>
      route.fulfill({ json: { html: await renderNewsletterV1(route.request().postDataJSON()) } }));
    await open();
    await page.getByTestId("button-preview").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText("From: Ava Agent <ava@fly1.zendwise.com>").waitFor();
    await dialog.getByText("Reply to: office@example.org").waitFor();
    assert.deepEqual(errors, []);
  }
});

test("Send Preview accepts the starter button without a URL and keeps it inactive", async t => {
  const { page, open, errors } = await openCreatePage(t, "v1");
  await page.route("**/api/me/permissions", route => route.fulfill({ json: { permissions: { "newsletters.send": true } } }));
  await page.route("**/api/newsletters/editor-v1/render", async route => {
    const html = await renderNewsletterV1(route.request().postDataJSON());
    await route.fulfill({ json: { html } });
  });
  await page.route("**/api/newsletters/preview-recipients", route => route.fulfill({ json: {
    recipients: [{ id: "u", name: "Reviewer", email: "reviewer@example.org", type: "user" }],
  } }));
  await page.route("**/api/newsletters/send-preview", route => route.fulfill({ json: {} }));
  await open();
  const sendPreview = page.getByTestId("button-send-preview");
  await sendPreview.waitFor();
  for (const width of [375, 820, 1400]) {
    await page.setViewportSize({ width, height: 900 });
    const actions = page.locator(".nc-actions button");
    assert.deepEqual(await actions.allInnerTexts(), ["Add offer", "Preview", "Send Preview", "Save Draft", "Ready"]);
    assert.ok(await actions.evaluateAll(buttons => buttons.every(button => {
      const rect = button.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= window.innerWidth;
    })));
  }
  await sendPreview.click();
  const dialog = page.getByRole("dialog");
  assert.match(await dialog.getByRole("note").innerText(), /Read the story.*Button URL/);
  await dialog.getByRole("button", { name: /Reviewer/ }).click();
  const [request] = await Promise.all([
    page.waitForRequest("**/api/newsletters/send-preview"),
    dialog.getByRole("button", { name: "Send Preview" }).click(),
  ]);
  const { html, to } = request.postDataJSON();
  assert.deepEqual(to, ["reviewer@example.org"]);
  assert.match(html, /Read the story/);
  assert.doesNotMatch(html, /href=/);
  await dialog.waitFor({ state: "hidden" });
  await page.getByText("Read the story").click();
  await page.getByLabel("Button URL").fill("https://example.org/story");
  await sendPreview.click();
  await dialog.waitFor();
  assert.equal(await dialog.getByRole("note").count(), 0);
  assert.deepEqual(errors, []);
});

test("V1 opens new newsletters on the default theme and never replaces the open one", async t => {
  const { page, api, errors, open, button, body } = await openCreatePage(t, "v1", { theme: "folio" });
  await body.getByText(themeSamples.folio.headline, { exact: true }).waitFor();
  assert.equal(await page.locator(".nc-status").innerText(), "");
  assert.ok(await button("Undo").isDisabled());
  await page.getByText("Ask AI · Folio").waitFor();
  await page.getByLabel("Newsletter name").fill("October");
  await page.getByTestId("button-save-draft").click();
  await page.waitForFunction(() => /Saved/.test(document.querySelector(".nc-status")!.textContent!));
  assert.match(api.created[0].puckData, /Studio &amp; Co/);

  await button("Templates").click();
  await page.getByText("New newsletters start with your default theme, Folio.").waitFor();
  await button(`Browse ${newsletterThemes.length} themes`).click();
  await button("Supper as default").click();
  await page.locator('.nt-pin[aria-label="Supper as default"][aria-pressed="true"]').waitFor();
  await button("Close theme gallery").click();
  await body.getByText(themeSamples.folio.headline, { exact: true }).waitFor();

  await open();
  await body.getByText(themeSamples.supper.headline, { exact: true }).waitFor();
  await page.getByLabel("Ask AI").fill("Write about the summer menu");
  await button("Generate").click();
  await body.getByText("Draft").waitFor();
  assert.deepEqual(api.generations, [{ prompt: "Write about the summer menu", theme: "supper" }]);
  assert.deepEqual(errors, []);
});

test("without a default, or when it can't be loaded, both editors open as before", async t => {
  await Promise.all([{}, { theme: "supper", loadFails: true }].map(async options => {
    const v1 = await openCreatePage(t, "v1", options);
    await v1.page.getByText("A note from our team").waitFor();
    const v3 = await openCreatePage(t, "v3", options);
    await v3.button(/^Theme Basic/).waitFor();
    assert.deepEqual([...v1.errors, ...v3.errors], []);
  }));
});

test("inline edits survive Save Draft and a design revision that returns stale copy", async t => {
  const { page, body, api, button, errors, open } = await openCreatePage(t, "v3");
  await page.getByLabel("Newsletter idea").fill("Announce our new menu");
  await button("Create newsletter").click();
  await page.getByLabel("Email subject line").fill("A new menu");
  await body.locator("p").fill("Join us for brunch");
  await Promise.all([page.waitForResponse("**/api/newsletters"), page.getByTestId("button-save-draft").click()]);
  assert.equal(api.created[0].subject, "A new menu");
  assert.equal(JSON.parse(api.created[0].puckData).html, "<p>Join us for brunch</p>");
  assert.deepEqual(JSON.parse(api.created[0].puckData).manualEdits, ["subject", 0]);
  await body.locator("p").fill("Join us this weekend");
  await page.getByLabel("Revision instructions").fill("Make the background blue");
  await Promise.all([page.waitForResponse("**/ai/editor-v3"), button("Apply changes").click()]);
  assert.deepEqual(api.generations[1].current, { title: "Test", subject: "A new menu", html: "<p>Join us this weekend</p>" });
  assert.deepEqual(api.generations[1].manualText, [{ field: "subject", text: "A new menu" }, { field: 0, text: "Join us this weekend" }]);
  await body.locator('p[style*="blue"]').waitFor();
  assert.equal(await body.locator("p").innerText(), "Join us this weekend");
  assert.equal(await page.getByLabel("Email subject line").inputValue(), "A new menu");

  const id = "532c9a4e-2c6f-4be6-ac5c-8759b88aa369";
  await page.route("**/api/newsletters/" + id, route =>
    route.fulfill({ json: { newsletter: { ...api.created[0], id } } }));
  await open(id);
  await body.getByText("Join us for brunch").waitFor();
  await page.getByLabel("Revision instructions").fill("Make the background blue");
  await button("Apply changes").click();
  await body.locator('p[style*="blue"]').waitFor();
  assert.equal(await body.locator("p").innerText(), "Join us for brunch");
  assert.equal(await page.getByLabel("Email subject line").inputValue(), "A new menu");
  assert.deepEqual(errors, []);
});

test("promotional AI drafts start with an offer and save separately", async t => {
  const { page, api, button, errors } = await openCreatePage(t, "v3", { promotion: true });
  await page.getByLabel("Promotional email idea").waitFor();
  await button("Past suggestions").click();
  assert.equal(await button("Promotional emails").getAttribute("aria-pressed"), "true");
  assert.equal(await button("Newsletters").count(), 0);
  await button("Close past suggestions").click();
  await page.getByRole("button", { name: /First-time offer/ }).click();
  assert.match(await page.getByLabel("Promotional email idea").inputValue(), /new customers/);
  await button("Create promotional email").click();
  await page.locator(".nv-reader").waitFor();
  assert.equal(api.generations[0].promotion, true);
  assert.equal(api.generations[0].theme, "market");
  await Promise.all([page.waitForResponse("**/api/newsletters"), page.getByTestId("button-save-draft").click()]);
  assert.equal(api.created[0].emailType, "promotion");
  assert.deepEqual(errors, []);
});

test("V3 promotions can opt into ad images for one creation and reuse generated images", async t => {
  const { page, api, button, errors } = await openCreatePage(t, "v3", { promotion: true });
  const images = page.getByRole("switch", { name: "Generate images with AI" });
  const direction = page.getByLabel("Image direction", { exact: true });
  assert.equal(await images.isChecked(), false);
  assert.equal(await direction.count(), 0);
  await page.getByLabel("Product 1 name").fill("Nike running shoes");
  await page.getByLabel("Product 1 price").fill("$119");
  await page.getByText("Generate images with AI").click();
  await button("In motion").click();
  const style = await direction.inputValue();
  assert.match(style, /motion/);
  await page.getByText("Generate images with AI").click();
  assert.equal(await direction.count(), 0);
  await page.getByText("Generate images with AI").click();
  assert.equal(await direction.inputValue(), style);
  await button("Create promotional email").click();
  await button("Generated images").waitFor();
  assert.deepEqual(api.generations[0], {
    prompt: "", promotion: true, theme: "market", generateImages: true, imageDirection: style,
    offer: { kind: "product", items: [{ name: "Nike running shoes", price: "$119" }] },
  });
  assert.equal(await images.count(), 0);
  await page.getByLabel("Revision instructions").fill("Make the headline shorter");
  await Promise.all([page.waitForResponse("**/ai/editor-v3"), button("Apply changes").click()]);
  assert.equal(api.generations[1].generateImages, undefined);
  assert.equal(api.generations[1].imageDirection, undefined);
  assert.deepEqual(errors, []);
});

test("V3 promotions only offer product styles even with a saved newsletter theme", async t => {
  const { page, api, button, errors, open } = await openCreatePage(t, "v3", { promotion: true, theme: "folio" });
  await button("Style Market").waitFor();
  await button(`See all ${productThemes.length} styles`).click();
  const gallery = page.getByRole("dialog", { name: "Choose a product showcase style" });
  assert.equal(await gallery.locator(".nt-card").count(), productThemes.length);
  assert.equal(await gallery.locator('[aria-label="Products"]').count(), productThemes.length);
  assert.equal(await gallery.getByRole("searchbox").count(), 0);
  await button("Preview Roast").click();
  await gallery.getByText("Maple latte", { exact: true }).last().waitFor();
  await button("Use Roast").click();
  await button("Style Roast").waitFor();
  await page.getByLabel("Promotional email idea").fill("Showcase our $4 mocha.");
  await button("Create promotional email").click();
  await page.locator(".nv-reader").waitFor();
  assert.deepEqual(api.generations[0], { prompt: "Showcase our $4 mocha.", theme: "roast", promotion: true });
  assert.deepEqual(api.saves, []);
  await button("Quick edits").click();
  await page.getByRole("menuitem", { name: "Product grid" }).click();
  await Promise.all([page.waitForResponse("**/ai/editor-v3"), button("Apply changes").click()]);
  assert.match(api.generations[1].prompt, /two-column grid/);
  assert.equal(api.generations[1].promotion, true);
  assert.equal(api.generations[1].theme, undefined);

  api.theme = "postcard";
  await open();
  await button("Style Postcard").waitFor();
  assert.deepEqual(errors, []);
});

test("V3 promotions are built from the products or services entered", async t => {
  const { page, api, button, errors } = await openCreatePage(t, "v3", { promotion: true });
  const create = button("Create promotional email");
  await create.waitFor();
  assert.equal(await create.isDisabled(), true);
  await button("Services").click();
  await page.getByLabel("Service 1 price").fill("$49");
  await create.click();
  assert.match(await page.getByRole("alert").innerText(), /Add a name for each service/);
  await page.getByLabel("Service 1 name").fill("Oil change");
  await page.getByLabel("Service 1 link").fill("not a link");
  await create.click();
  assert.match(await page.getByRole("alert").innerText(), /Check the link for “Oil change”/);
  assert.equal(api.generations.length, 0);
  await page.getByLabel("Service 1 link").fill("example.org/oil");
  await page.getByLabel("Service 1 link").press("Enter");
  assert.equal(await page.getByLabel("Service 2 name").evaluate(el => el === document.activeElement), true);
  await page.keyboard.type("Tire rotation");
  await button("Add a service").click();

  let brief = "";
  await page.route("**/editor-v3/ideas", route => {
    brief = route.request().postDataJSON().brief;
    return route.fulfill({ status: 500, json: { message: "Unavailable" } });
  });
  await Promise.all([page.waitForResponse("**/editor-v3/ideas"), button("Suggest more").click()]);
  assert.equal(brief, "Promote these services: Oil change, Tire rotation.");

  await page.route("**/ai/editor-v3", route => {
    api.generations.push(route.request().postDataJSON());
    return route.fulfill({ json: { title: "Test", subject: "Test", html: "<p>Draft</p>",
      ...(api.generations.length === 1 && { missingDetails: ["Oil change: $49"] }) } });
  });
  await create.click();
  await page.locator(".nv-reader").waitFor();
  assert.deepEqual(api.generations[0], { prompt: "", promotion: true, theme: "market", offer: { kind: "service", items: [
    { name: "Oil change", price: "$49", link: "https://example.org/oil" }, { name: "Tire rotation" },
  ] } });
  await button("Add them").click();
  assert.match(await page.getByLabel("Revision instructions").inputValue(), /Oil change: \$49/);
  await Promise.all([page.waitForResponse("**/ai/editor-v3"), button("Apply changes").click()]);
  assert.equal(api.generations[1].offer, undefined);
  assert.deepEqual(errors, []);
});

test("V3 promotion cards follow the signed-in company and Suggest more immediately requests promotion ideas", async t => {
  const { page, button, errors } = await openCreatePage(t, "v3", { promotion: true, businessType: "Tire shop" });
  const requests: any[] = [];
  const ideas = Array.from({ length: 5 }, (_, i) => ({
    kind: "promotion", title: "Tire offer " + i, hook: "For daily drivers", prompt: "Promote our tire special " + i,
  }));
  await page.route("**/editor-v3/ideas", route => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { id: 1, createdAt: new Date().toISOString(), ideas } });
  });
  await page.getByRole("heading", { name: /Promotion ideas.*Tire shop/ }).waitFor();
  const cards = page.locator(".nv-starters button");
  await cards.first().waitFor();
  assert.equal(await cards.count(), 3);
  const composer = page.getByLabel("Promotional email idea");
  for (const card of await cards.all()) {
    assert.match(await card.innerText(), /tire/i);
    await card.click();
    assert.match(await composer.inputValue(), /Tire shop/);
  }
  assert.equal(requests.length, 0);
  await button("Suggest more").click();
  await page.locator(".nv-idea-pick").first().waitFor();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].kind, "promotion");
  assert.equal(requests[0].brief, undefined);
  assert.deepEqual(requests[0].exclude, await cards.locator("strong").allTextContents());
  assert.equal(await page.locator(".nv-idea-pick").count(), 5);
  await page.locator(".nv-idea-pick").first().click();
  assert.equal(await composer.inputValue(), ideas[0].prompt);
  await button("Add details").click();
  await page.getByLabel("What’s the offer and who can use it?").waitFor();
  assert.equal(await button("Newsletter").count(), 0);
  assert.deepEqual(errors, []);
});

test("the manual promotion editor starts with a product showcase", async t => {
  const { page, api, errors } = await openCreatePage(t, "v1", { promotion: true });
  await page.getByLabel("Promotional email name").fill("Spring offers");
  await Promise.all([page.waitForResponse("**/api/newsletters"), page.getByTestId("button-save-draft").click()]);
  assert.equal(api.created[0].emailType, "promotion");
  assert.match(api.created[0].puckData, /Shop the collection/);
  assert.deepEqual(errors, []);
});

test("V1 promotion drag opens AI Promo, sends references and saves only the approved image", async t => {
  const { page, button, api, errors, open } = await openCreatePage(t, "v1", { promotion: true });
  const src = "https://assets.example.org/newsletter-images/t/generated/promo.jpg";
  const requests: string[] = [];
  await page.route("**/ai/editor-v1/promo", route => {
    requests.push(route.request().postDataBuffer()!.toString("latin1"));
    return requests.length === 1 ? route.fulfill({ status: 502, json: { message: "Please retry." } })
      : route.fulfill({ json: { src } });
  });
  await page.getByLabel("Promotional email name").fill("Spring offers");
  await page.getByRole("textbox", { name: "Product name" }).first().waitFor();
  const tile = await button("Add AI Promo").boundingBox();
  const target = await page.locator(".ev-paper").boundingBox();
  assert.ok(tile && target);
  await page.mouse.move(tile.x + 15, tile.y + 15);
  await page.mouse.down();
  await page.mouse.move(target.x + 100, target.y + 75, { steps: 20 });
  await page.mouse.up();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("AI Promo", { exact: true }).waitFor();
  const generate = button("Generate promo");
  assert.ok(await generate.isDisabled());
  const description = "Use a purple backdrop for the spring sale";
  await dialog.getByLabel("Describe your product or promotion").fill(description);
  const input = dialog.getByLabel("Reference images", { exact: true });
  await input.setInputFiles({ name: "bad.txt", mimeType: "text/plain", buffer: Buffer.from("bad") });
  await dialog.getByRole("alert").waitFor();
  await input.setInputFiles(["basic", "folio", "orbit"].map(name => "client/public/images/newsletter-themes/" + name + ".webp"));
  for (const name of ["basic", "folio", "orbit"]) {
    await dialog.getByAltText(name + ".webp").evaluate((img: HTMLImageElement) => img.decode());
  }
  await button("Remove folio.webp").click();
  await dialog.getByAltText("orbit.webp").evaluate((img: HTMLImageElement) => img.decode());
  await generate.click();
  await dialog.getByText("Please retry.").waitFor();
  await generate.click();
  await dialog.getByAltText("Generated promo preview").waitFor();
  assert.equal(requests.length, 2);
  assert.ok(requests[1].includes(description));
  assert.match(requests[1], /name="images"; filename="basic.webp".*name="images"; filename="orbit.webp"/s);
  assert.doesNotMatch(requests[1], /folio.webp/);
  await button("Expand preview").click();
  await button("Shrink preview").waitFor();
  await page.keyboard.press("Escape");
  await button("Expand preview").waitFor();
  await button("Edit and retry").click();
  await button("Back to preview").click();
  await dialog.getByAltText("Generated promo preview").waitFor();
  assert.equal(requests.length, 2);
  await button("Edit and retry").click();
  assert.equal(await dialog.getByLabel("Describe your product or promotion").inputValue(), description);
  await button("Remove basic.webp").click();
  await button("Remove orbit.webp").click();
  await generate.click();
  await dialog.getByAltText("Generated promo preview").waitFor();
  assert.doesNotMatch(requests[2], /name="images"/);
  await dialog.getByLabel("Alt text").fill("Save on spring shoes");
  await button("Use promo").click();
  const image = page.locator('[data-block="AiPromo"] img');
  assert.equal(await image.getAttribute("src"), src);
  await button("Undo").click();
  await button("Create AI Promo").waitFor();
  await button("Redo").click();
  await button("Generate another promo").click();
  await button("Cancel").click();
  assert.equal(await image.getAttribute("src"), src);
  await page.getByLabel("Link URL").fill("https://shop.example.org/sale");
  await Promise.all([page.waitForResponse("**/api/newsletters"), page.getByTestId("button-save-draft").click()]);
  const draft = api.created[0];
  assert.doesNotMatch(draft.puckData, /purple backdrop|basic.webp|data:image|blob:/);
  const saved = readEditorDocument(draft.puckData);
  assert.ok(saved?.editor === "v1");
  const html = await renderNewsletterV1(saved);
  assert.ok(html.includes(src) && html.includes("Save on spring shoes") && html.includes("https://shop.example.org/sale"));
  const id = "8a1f0c52-6d0e-4b7a-9a55-1f0f6c1f7b10";
  await page.route("**/api/newsletters/" + id, route => route.fulfill({ json: { newsletter: { ...draft, id } } }));
  await open(id);
  assert.equal(await image.getAttribute("src"), src);
  assert.deepEqual(errors, []);
});

test("AI Promo on mobile can stop generation without losing the offer or uploads", async t => {
  const { page, button, errors } = await openCreatePage(t, "v1", { promotion: true });
  await page.setViewportSize({ width: 360, height: 640 });
  await button("Show blocks").click();
  await button("Add AI Promo").click();
  const dialog = page.getByRole("dialog");
  const description = dialog.getByLabel("Describe your product or promotion");
  await description.fill("Birthday cakes, 20% off");
  await dialog.getByLabel("Reference images", { exact: true }).setInputFiles("client/public/images/birthday/cake.jpg");
  await button("Remove cake.jpg").waitFor();
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  await page.route("**/ai/editor-v1/promo", async route => {
    await pending;
    return route.fulfill({ json: { src: "https://assets.example.org/promo.jpg" } });
  });
  await Promise.all([page.waitForRequest("**/ai/editor-v1/promo"), button("Generate promo").click()]);
  await dialog.getByRole("status").waitFor();
  await button("Stop generating").click();
  finish();
  assert.equal(await description.inputValue(), "Birthday cakes, 20% off");
  await button("Remove cake.jpg").waitFor();
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await button("Cancel").click();
  assert.deepEqual(errors, []);
});

test("V1 offers generated images when creating and editing a newsletter", async t => {
  const publicUrl = process.env.R2_PUBLIC_URL;
  process.env.R2_PUBLIC_URL = "https://assets.example.org";
  t.after(() => {
    if (publicUrl === undefined) delete process.env.R2_PUBLIC_URL;
    else process.env.R2_PUBLIC_URL = publicUrl;
  });
  const { page, api, button, body, errors, open } = await openCreatePage(t, "v1");
  const url = (n: number) => `https://assets.example.org/newsletter-images/t/generated/${n}.jpg`;
  await page.route("**/api/newsletter-images/generated", route =>
    route.fulfill({ json: { images: [1, 2].map(n => ({ src: url(n), createdAt: "2026-12-26T12:00:00.000Z" })) } }));
  await page.route("**/api/newsletter-images/stock/search?*", route =>
    route.fulfill({ json: { results: [], totalPages: 1 } }));
  const dialog = page.getByRole("dialog");
  async function pick(n: number, action: string, alt: string) {
    await dialog.waitFor();
    assert.deepEqual(await dialog.getByRole("tab").allTextContents(), ["Stock photos", "Generated", "Upload"]);
    await dialog.getByRole("tab", { name: "Generated" }).click();
    await dialog.getByRole("button", { name: new RegExp(`^Generated image ${n},`) }).click();
    // The block already sets the position, unlike inserting into a V3 draft.
    assert.equal(await dialog.getByLabel("Insert position").count(), 0);
    await dialog.getByLabel("Alt text (optional)").fill(alt);
    await dialog.getByRole("button", { name: action, exact: true }).click();
    await dialog.waitFor({ state: "detached" });
  }
  const image = page.locator('[data-block="Image"] img');

  await button("Add Image").click();
  assert.equal(await button("Add AI Promo").count(), 0);
  await page.locator('[data-block="Image"] .ev-image').click();
  await pick(1, "Use image", "Spring menu");
  assert.equal(await image.getAttribute("src"), url(1));
  await page.getByLabel("Newsletter name").fill("Spring");
  await Promise.all([page.waitForResponse("**/api/newsletters"), page.getByTestId("button-save-draft").click()]);
  const saved = readEditorDocument(api.created[0].puckData);
  assert.ok(saved?.editor === "v1");
  assert.ok((await renderNewsletterV1(saved)).includes(url(1)));

  let puckData = JSON.stringify(saved);
  const id = "8a1f0c52-6d0e-4b7a-9a55-1f0f6c1f7b10";
  await page.route("**/api/newsletters/" + id, route =>
    route.fulfill({ json: { newsletter: { ...api.created[0], puckData, id } } }));
  await open(id);
  await page.locator('[data-block="Image"] .ev-image').click();
  await pick(2, "Replace image", "Summer menu");
  assert.equal(await image.getAttribute("src"), url(2));
  assert.equal(await image.getAttribute("alt"), "Summer menu");
  await button("Undo").click();
  assert.equal(await image.getAttribute("src"), url(1));

  // Images inside a design use their own replace action.
  puckData = JSON.stringify(toV1('<p>Fresh today</p><img src="https://assets.example.org/newsletter-images/tenant/photo-1" alt="Cover" width="200">'));
  await open(id);
  await body.getByRole("img", { name: "Cover" }).click();
  await button("Replace image").click();
  await pick(1, "Replace image", "Berries");
  const design = body.getByRole("img", { name: "Berries" });
  assert.equal(await design.getAttribute("src"), url(1));
  assert.deepEqual(errors, []);
});

test("Social Links can be dropped in the newsletter body and customized independently of the profile", async t => {
  const { page, api, errors, button } = await openCreatePage(t, "v1", { socialLinks: {
    instagram: "https://instagram.com/studio", facebook: "https://facebook.com/studio",
  } });
  const tile = await button("Add Social Links").boundingBox();
  const target = await page.locator('[data-block="Text"]').first().boundingBox();
  assert.ok(tile && target);
  await page.mouse.move(tile.x + 15, tile.y + 15);
  await page.mouse.down();
  await page.mouse.move(target.x + 30, target.y + 5, { steps: 20 });
  await page.mouse.up();
  const block = page.locator('[data-block="SocialLinks"]');
  await block.waitFor();
  assert.equal(await page.getByLabel("Instagram URL").inputValue(), "https://instagram.com/studio");
  assert.equal(await block.locator("img").count(), 2);
  await button("Remove Facebook").click({ delay: 60 });
  await button("Add YouTube").click();
  await page.getByLabel("YouTube URL").fill("javascript:alert(1)");
  await page.getByText("Use a full http or https URL.").waitFor();
  await page.getByLabel("YouTube URL").fill("https://youtube.com/@studio");
  await page.getByLabel("Instagram URL").fill("https://instagram.com/event");
  await button("Move YouTube up").click();
  await button("Undo").click();
  assert.equal(await block.locator("img").first().getAttribute("alt"), "Instagram");
  await button("Redo").click();
  await page.getByRole("combobox", { name: "Display" }).selectOption("both");
  await button("Mobile").click();
  await page.waitForFunction(() => Array.from(document.querySelectorAll('[data-block="SocialLinks"] img')).every(img => (img as HTMLImageElement).naturalWidth === 96));
  assert.match(await block.innerText(), /YouTube\s*Instagram/);
  await button("Add Social Links").click();
  assert.equal(await page.getByLabel("Instagram URL").inputValue(), "https://instagram.com/studio");
  await button("Delete block").click();
  await page.getByLabel("Newsletter name").fill("Studio update");
  await Promise.all([page.waitForResponse("**/api/newsletters"), page.getByTestId("button-save-draft").click()]);
  const { order, elements } = JSON.parse(api.created[0].puckData);
  assert.equal(elements[order[2]].type, "SocialLinks");
  assert.deepEqual(elements[order[2]].props.socialLinks, [
    { platform: "youtube", href: "https://youtube.com/@studio" },
    { platform: "instagram", href: "https://instagram.com/event" },
  ]);
  assert.deepEqual(errors, []);
});

test("Social Links works on a phone without saved company profiles", async t => {
  const { page, errors, button } = await openCreatePage(t, "v1");
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Show blocks").click();
  await button("Add Social Links").click();
  await button("Add TikTok").click();
  await page.getByLabel("TikTok URL").fill("https://tiktok.com/@studio");
  await button("Add Pinterest").click();
  await page.getByLabel("Pinterest URL").fill("https://pinterest.com/studio");
  await button("Close properties").click();
  const block = page.locator('[data-block="SocialLinks"]');
  assert.equal(await block.locator("img").count(), 2);
  assert.ok(await block.evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.deepEqual(errors, []);
});

test("Ask AI keeps the promotion flag when editing a product on the V1 campaign page", async t => {
  const { page, button, errors } = await openCreatePage(t, "v1", { promotion: true });
  const ask = page.getByLabel("Ask AI");
  await ask.waitFor();
  assert.match(await ask.getAttribute("placeholder") ?? "", /product names, prices/);
  const name = page.getByRole("textbox", { name: "Product name" }).first();
  await name.click();
  await page.route("**/ai/editor-v1", route => {
    const { fields } = route.request().postDataJSON();
    const field = fields.findIndex((item: any) => item.selected && item.role === "Product detail");
    return route.fulfill({ json: { edits: [{ action: "replace", field, text: "Red mesh" }] } });
  });
  const prompt = "Shorten the shoe descriptions";
  await ask.fill(prompt);
  const [request] = await Promise.all([page.waitForRequest("**/ai/editor-v1"), button("Generate").click()]);
  assert.equal(request.postDataJSON().promotion, true);
  assert.equal(request.postDataJSON().prompt, prompt);
  await page.getByText("Red mesh", { exact: true }).waitFor();
  assert.equal(await page.getByRole("textbox", { name: "Product name" }).count(), 4);
  assert.deepEqual(errors, []);
});

test("manual promotion v2 sends rendered HTML through every revision, undo, save and reopen", async t => {
  const { page, api, button, body, errors, open } = await openCreatePage(t, "manual-v2", { promotion: true });
  const inputs: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const request = JSON.parse(String(init.body));
    assert.equal(request.response_format, undefined);
    const source = request.messages[1].content.split("Current email HTML:\n")[1];
    inputs.push(source);
    const content = source.replace('>$95<', '>$97<').replace('<div role="group"', '<p>Revision ' + inputs.length + '</p><div role="group"');
    return Response.json({ choices: [{ message: { content } }] });
  });
  await page.route("**/editor-v1/render", async route => {
    const doc = route.request().postDataJSON();
    assert.equal(doc.forPromotionAI, true);
    const html = await renderNewsletterV1(doc, true);
    return route.fulfill({ json: { html } });
  });
  await page.route("**/ai/editor-manual-v2", async route => {
    const input = route.request().postDataJSON();
    assert.deepEqual(Object.keys(input).sort(), ["html", "prompt"]);
    return route.fulfill({ json: await revisePromotionHtml({ ...input, language: "en" }, "model", "key") });
  });
  const ask = async (n: number) => {
    await page.getByLabel("Ask AI").fill("Add a selling point above the product grid");
    await button("Generate").click();
    await body.getByText("Revision " + n, { exact: true }).waitFor();
  };
  await page.getByText("Manual Editor v2", { exact: true }).waitFor();
  assert.equal(await button("Add AI Promo").count(), 0);
  assert.equal(await page.getByLabel("Promotion AI mode").count(), 0);
  const product = page.getByRole("textbox", { name: "Product name" }).first();
  await product.fill("Cherry Red");
  await page.getByLabel("Link URL").fill("https://shop.example.org/cherry");
  await ask(1);
  assert.match(inputs[0], /Fresh kicks\..*Cherry Red.*\$95.*Citrus Air.*Honey Low.*Night Shift.*Shop the collection/s);
  assert.match(inputs[0], /https:\/\/shop.example.org\/cherry/);
  assert.doesNotMatch(inputs[0], /data-v1-block|V1_BLOCK|contenteditable/);
  const price = page.getByRole("textbox", { name: "Price", exact: true }).first();
  await price.waitFor();
  assert.equal(await price.innerText(), "$97");
  assert.equal(await page.locator(".ev-embedded .ev-image img").count(), 4);
  assert.equal(await body.locator("[data-product]").count(), 0);
  await button("Undo").click();
  await product.waitFor();
  assert.equal(await product.innerText(), "Cherry Red");
  await button("Redo").click();
  await body.getByText("Revision 1").waitFor();
  await body.locator("h1").fill("Latest sneakers");
  await product.fill("Ruby Red");
  await price.fill("$104");
  const photo = { id: "pexels:22", provider: "pexels", url: "https://assets.example.org/newsletter-images/tenant/photo-ruby",
    thumbUrl: "https://assets.example.org/newsletter-images/tenant/photo-ruby", alt: "Ruby shoes",
    attribution: { name: "Kay", profileUrl: "https://www.pexels.com/@kay" } };
  await page.route("**/api/newsletter-images/stock/search?*", route =>
    route.fulfill({ json: { results: [photo], totalPages: 1 } }));
  await page.route("**/api/newsletter-images/stock", route =>
    route.fulfill({ json: { url: photo.url, alt: photo.alt, attribution: photo.attribution } }));
  await page.locator(".ev-embedded .ev-image").first().click();
  await button("Ruby shoes").click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await ask(2);
  assert.match(inputs[1], /Latest sneakers.*Revision 1.*photo-ruby.*Ruby Red.*\$104/s);
  await page.getByLabel("Promotional email name").fill("Shoes");
  await Promise.all([page.waitForResponse("**/api/newsletters"), page.getByTestId("button-save-draft").click()]);
  const saved = readEditorDocument(api.created[0].puckData);
  assert.ok(saved?.editor === "v1" && saved.manualVersion === "v2");
  const sent = await renderNewsletterV1(saved);
  assert.match(sent, /Latest sneakers.*Revision 2.*photo-ruby.*Ruby Red.*\$104/s);
  assert.doesNotMatch(sent, /data-product[=-]|data-v1-block/);
  const products = Object.values(saved.elements).filter(b => b.type === "Product");
  assert.equal(products.length, 4);
  assert.equal(products[0].props.photoCredit?.name, "Kay");
  assert.equal(products[0].props.href, "https://shop.example.org/cherry");
  const id = "50e514ab-ac10-4d26-865e-1e2f89fd2c16";
  await page.route("**/api/newsletters/" + id, route =>
    route.fulfill({ json: { newsletter: { ...api.created[0], puckData: JSON.stringify(saved), id } } }));
  await open(id);
  await page.getByText("Manual Editor v2", { exact: true }).waitFor();
  await body.getByText("Revision 2").waitFor();
  await ask(3);
  assert.match(inputs[2], /Latest sneakers.*Revision 1.*Revision 2.*Ruby Red/s);
  await product.waitFor();
  assert.equal(await product.innerText(), "Ruby Red");
  assert.equal(await price.innerText(), "$104");
  assert.equal(api.generations.length, 0);
  assert.deepEqual(errors, []);
});

test("manual promotion v2 creates HTML from a blank canvas and ignores a stale revision", async t => {
  const { page, body, button, errors } = await openCreatePage(t, "manual-v2", { promotion: true });
  await button("Templates").click();
  await button("Blank").click();
  await page.getByText("Drop a block here").waitFor();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/ai/editor-manual-v2", async route => {
    const { html } = route.request().postDataJSON();
    if (html) await pending;
    return route.fulfill({ json: { html: html ? "<p>Late answer</p>" : "<h1>Summer sale</h1>" } });
  });
  await page.getByLabel("Ask AI").fill("Create a summer sale email");
  const [request] = await Promise.all([page.waitForRequest("**/ai/editor-manual-v2"), button("Generate").click()]);
  assert.equal(request.postDataJSON().html, "");
  await body.getByText("Summer sale").waitFor();
  await page.getByLabel("Ask AI").fill("Make the title larger");
  await Promise.all([page.waitForRequest("**/ai/editor-manual-v2"), button("Generate").click()]);
  await body.locator("h1").fill("My revised title");
  release();
  await button("Generate").waitFor();
  assert.equal(await body.locator("h1").innerText(), "My revised title");
  assert.deepEqual(errors, []);
});

test("manual promotion v2 keeps reordered cards editable and rejects missing or duplicate products", async t => {
  const { page, button, body, errors } = await openCreatePage(t, "manual-v2", { promotion: true });
  let response = "reorder";
  await page.route("**/editor-v1/render", async route =>
    route.fulfill({ json: { html: await renderNewsletterV1(route.request().postDataJSON(), true) } }));
  await page.route("**/ai/editor-manual-v2", async route => {
    const html = await page.evaluate(({ html, response }) => {
      const template = document.createElement("template");
      template.innerHTML = html;
      const cards = template.content.querySelectorAll("[data-product]");
      if (response === "missing") cards[0].remove();
      if (response === "duplicate") cards[0].after(cards[0].cloneNode(true));
      if (response === "reorder") {
        cards[0].before(cards[1]);
        cards[0].insertAdjacentHTML("afterend", '<div data-product="new"><strong data-product-field="name">New item</strong><span data-product-field="price">$45</span></div>');
      }
      return template.innerHTML;
    }, { html: route.request().postDataJSON().html, response });
    return route.fulfill({ json: { html } });
  });
  async function ask() {
    await page.getByLabel("Ask AI").fill("Swap the first two items and add a new one");
    await Promise.all([page.waitForResponse("**/ai/editor-manual-v2"), button("Generate").click()]);
    await button("Generate").waitFor();
  }
  const products = page.getByRole("textbox", { name: "Product name", exact: true });
  for (const theme of ["Market", "Roast", "Pulse", "Habitat", "Postcard"]) {
    await button("Templates").click();
    await button(`Browse ${newsletterThemes.length} themes`).click();
    await button(new RegExp("^Choose " + theme)).click();
    await products.first().waitFor();
    const [first, second, ...rest] = await products.allTextContents();
    const src = await page.locator(".ev-embedded img").first().getAttribute("src");
    await ask();
    await products.nth(rest.length + 2).waitFor();
    assert.deepEqual(await products.allTextContents(), [second, first, "New item", ...rest]);
    assert.equal(await page.locator(".ev-embedded img").nth(1).getAttribute("src"), src);
    assert.equal(await body.locator("[data-product]").count(), 0);
  }
  const names = await products.allTextContents();
  for (response of ["missing", "duplicate"]) {
    await ask();
    assert.deepEqual(await products.allTextContents(), names);
    assert.ok(await page.getByLabel("Ask AI").inputValue());
  }
  assert.deepEqual(errors, []);
});

test("manual promotion v2 preserves standalone product and three-card grid controls", async t => {
  const { page, button, body, errors } = await openCreatePage(t, "manual-v2", { promotion: true });
  await button("Templates").click();
  await button("Blank").click();
  await button("Add Product").click();
  await button("Add Product Grid").click();
  const price = page.getByRole("textbox", { name: "Product 2 price", exact: true });
  await price.fill("$201");
  await page.route("**/editor-v1/render", async route =>
    route.fulfill({ json: { html: await renderNewsletterV1(route.request().postDataJSON(), true) } }));
  await page.route("**/ai/editor-manual-v2", route => {
    const { html } = route.request().postDataJSON();
    return route.fulfill({ json: { html: "<p>Our favorites</p>" + html.replace("$201", "$205") } });
  });
  await page.getByLabel("Ask AI").fill("Add Our favorites and change the second grid price to $205");
  await button("Generate").click();
  await body.getByText("Our favorites").waitFor();
  await price.waitFor();
  assert.equal(await price.innerText(), "$205");
  assert.equal(await page.getByRole("textbox", { name: "Product name", exact: true }).count(), 1);
  await button("Choose image for product 2").waitFor();
  assert.deepEqual(errors, []);
});
