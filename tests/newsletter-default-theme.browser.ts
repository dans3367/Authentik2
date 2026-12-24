// Run with node --import tsx --test tests/newsletter-default-theme.browser.ts
import assert from "node:assert/strict";
import test, { before, type TestContext } from "node:test";
import { build, type BuildResult } from "esbuild";
import { chromium } from "playwright";
import { themeSamples } from "../client/src/components/newsletter/editor-v2/themeSamples";
import { newsletterThemes } from "../shared/newsletterV2";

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

async function openCreatePage(t: TestContext, editor: "v1" | "v3", options: { theme?: string | null; loadFails?: boolean; promotion?: boolean; socialLinks?: Record<string, string> } = {}) {
  const path = options.promotion ? "/promotion-campaigns/create" : "/newsletter/create";
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", e => errors.push(e));
  const api = { theme: options.theme ?? null, saves: [] as unknown[], failSave: false, generations: [] as any[], created: [] as any[] };
  await page.route("**/*", async route => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(path)) return route.fulfill({ contentType: "text/html", body: `<!DOCTYPE html>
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
    if (pathname === "/api/company") return route.fulfill({ json: { socialLinks: options.socialLinks } });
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
  await page.getByLabel("Newsletter idea").fill("Announce our new menu");
  await button("Create newsletter").click();
  await page.locator(".nv-reader").waitFor();
  assert.equal(api.generations[0].theme, "supper");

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
  await button("Close past suggestions").click();
  await page.getByRole("button", { name: /Weekend sale/ }).click();
  assert.match(await page.getByLabel("Promotional email idea").inputValue(), /BREW20/);
  await button("Create promotional email").click();
  await page.locator(".nv-reader").waitFor();
  assert.equal(api.generations[0].promotion, true);
  await Promise.all([page.waitForResponse("**/api/newsletters"), page.getByTestId("button-save-draft").click()]);
  assert.equal(api.created[0].emailType, "promotion");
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
