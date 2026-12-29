// Run with node --import tsx --test tests/blog-templates.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { isBlogTemplate, resolveBlogTemplate } from "../shared/blogTemplates";

test("missing and unknown templates use the original grid", () => {
  for (const value of [null, undefined, {}, "unknown", ["journal"]]) {
    assert.equal(isBlogTemplate(value), false);
    assert.equal(resolveBlogTemplate(value), "grid");
  }
  assert.equal(resolveBlogTemplate("journal"), "journal");
});

test("design, save and read both blog layouts", async (t) => {
  const { outputFiles } = await build({
    stdin: {
      contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { Route, Switch } from "wouter";
      import i18n from "i18next";
      import { initReactI18next } from "react-i18next";
      import translation from "./client/src/locales/en/translation.json";
      import Design from "./client/src/pages/management-blog-design";
      import Hub from "./client/src/pages/public-newsletter";
      import Article from "./client/src/pages/public-newsletter-view";
      import "./client/src/pages/management.css";
      i18n.use(initReactI18next).init({ lng: "en", resources: { en: { translation } } });
      createRoot(document.querySelector("#root")).render(
        <QueryClientProvider client={new QueryClient()}>
          <Switch>
            <Route path="/n/:tenantSlug/:newsletterSlug" component={Article} />
            <Route path="/n/:tenantSlug" component={Hub} />
            <Route><main className="newsletter-shell"><div className="mg-sections"><Design /></div></main></Route>
          </Switch>
        </QueryClientProvider>
      );
    `,
      resolveDir: process.cwd(),
      loader: "tsx",
    },
    jsx: "automatic",
    bundle: true,
    write: false,
    outdir: "dist",
    external: ["/fonts/*", "/images/*"],
    alias: { "@assets": "./attached_assets" },
    loader: { ".svg": "dataurl", ".png": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const base = await postcss([tailwindcss("./tailwind.config.ts")]).process(
    readFileSync("client/src/index.css", "utf8"),
    { from: undefined },
  );
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1320, height: 900 } });
  page.setDefaultTimeout(4500);
  const tenant = { name: "Fern Press", slug: "fern" };
  const newsletter = {
    id: "1",
    webSlug: "hello",
    title: "A public issue",
    subject: "Our news",
    publishedAt: "2026-04-01T12:00:00",
    content: "<p>From the editor</p>",
  };
  let issues = [newsletter];
  let blogSubdomain: string | null = null;
  await page.addInitScript(`
    Object.defineProperty(navigator, "clipboard", {
      value: { async writeText(text) { document.body.dataset.copied = text; } },
    });
  `);
  let design: Record<string, unknown> = {
    companyName: tenant.name,
    primaryColor: "#335577",
    secondaryColor: "#223344",
    accentColor: "#167138",
    pageBackgroundColor: "#FAFAFA",
    fontFamily: "Verdana, sans-serif",
    headerText: "Weekly news",
    socialLinks: '{"instagram":"https://example.org/"}',
  };
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/company/blog-availability") {
      const name = new URL(route.request().url()).searchParams.get("name");
      return route.fulfill({ json: { available: name !== "taken" } });
    }
    if (path === "/api/blog-design/address") {
      if (route.request().method() === "POST") {
        const { blogSubdomain: name } = route.request().postDataJSON();
        if (name === "raced") return route.fulfill({ status: 409, json: { message: "Name just claimed." } });
        blogSubdomain = name;
      }
      return route.fulfill({ json: { blogSubdomain, suggestion: "fern-press", canClaim: !blogSubdomain } });
    }
    if (path === "/api/blog-design") {
      if (route.request().method() === "PUT") design = route.request().postDataJSON();
      return route.fulfill({ json: design });
    }
    if (path.startsWith("/api/public/newsletters/")) {
      return route.fulfill({
        json: {
          branding: design,
          tenant,
          newsletter,
          newsletters: issues,
          pagination: { total: issues.length, totalPages: 1 },
        },
      });
    }
    if (path.startsWith("/fonts/") || path === "/images/blog-journal-lake.webp")
      return route.fulfill({ path: "client/public" + path });
    if (route.request().resourceType() === "document")
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><div id="root"></div>',
      });
    return route.abort();
  });
  const open = async (path: string) => {
    await page.goto("http://localhost" + path);
    await page.addStyleTag({ content: base.css + outputFiles.find((f) => f.path.endsWith(".css"))!.text });
    await page.addScriptTag({ content: outputFiles.find((f) => f.path.endsWith(".js"))!.text });
    await page.locator(".pn-shell").waitFor();
  };
  const button = (name: RegExp) => page.getByRole("button", { name });
  const shell = page.locator(".pn-shell");
  const columns = () =>
    page.locator(".pn-grid").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  const snapshot = async (name: string) => {
    if (!process.env.BLOG_SHOTS) return;
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: process.env.BLOG_SHOTS + "/" + name + ".png" });
  };
  await open("/");
  const field = page.getByTestId("input-blog-subdomain");
  const saveAddress = button(/^Save blog address/);
  const url = "https://fern-news.zippmail.net";
  assert.equal(await field.inputValue(), "fern-press");
  await page.getByText("fern-press.zippmail.net is available").waitFor();
  await snapshot("grid");
  await field.fill("www");
  await page.getByText(/This name is reserved/).waitFor();
  assert.ok(await saveAddress.isDisabled());
  await field.fill("taken");
  await page.getByText(/That blog address is taken/).waitFor();
  assert.ok(await saveAddress.isDisabled());
  await field.fill("raced");
  await saveAddress.click();
  await page.getByText("Name just claimed.").waitFor();
  await field.fill("Fern-News");
  await button(/^Journal/).click();
  await saveAddress.click();
  const address = page.getByRole("link", { name: url });
  assert.equal(await address.getAttribute("href"), url);
  assert.ok(await page.evaluate(() => Object.hasOwn(navigator, "clipboard")));
  await button(/^Copy URL/).click();
  assert.equal(await page.locator("body").getAttribute("data-copied"), url);
  assert.equal(await shell.getAttribute("data-template"), "journal");
  assert.equal(design.templateId, undefined);
  await button(/^Reset/).click();
  assert.equal(await field.count(), 0);
  assert.ok(await address.isVisible());
  assert.equal(await shell.getAttribute("data-template"), "grid");
  assert.equal(await columns(), 3);
  const cover = page.locator(".pn-issue .pn-cover").first();
  const poster = await cover.getAttribute("data-poster");
  assert.ok(poster);
  await page.locator(".pn-issue").first().click();
  assert.equal(await page.locator(".pn-post .pn-cover").getAttribute("data-poster"), poster);
  await snapshot("grid-issue");
  await button(/Back to all newsletters/).click();
  await button(/^Journal/).click();
  await page.locator(".pn-shell .pn-landscape").waitFor();
  await snapshot("journal-same");
  assert.equal(await columns(), 1);
  assert.match((await shell.getAttribute("style")) || "", /#335577/i);
  await button(/^Reset/).click();
  assert.equal(await columns(), 3);
  await button(/^Journal/).click();
  await button(/Apply colors and font/).click();
  assert.match((await shell.getAttribute("style")) || "", /Georgia/);
  await snapshot("journal");
  await page.locator(".pn-issue").first().click();
  await snapshot("journal-issue");
  await button(/Back to all newsletters/).click();
  await button(/^Blog content/).click();
  await page.locator("#headerText").fill("Field notes");
  await button(/^Color Scheme/).click();
  await page.locator("#primaryColor").fill("#882244");
  await button(/^Typography/).click();
  await page.locator("#blog-font").click();
  await page.getByRole("option", { name: "Helvetica" }).click();
  await button(/^Templates/).click();
  await button(/^Grid/).click();
  await button(/^Journal/).click();
  await page.getByText("Field notes", { exact: true }).last().waitFor();
  await page.locator(".pn-issue").nth(1).click();
  assert.equal(await page.locator("#newsletter-title").textContent(), "Monthly Industry Roundup");
  await button(/Switch to dark/).click();
  assert.equal(await shell.getAttribute("data-dark"), "true");
  assert.equal(await page.locator("html.dark").count(), 0);
  await snapshot("journal-night");
  await button(/Switch to light/).click();
  await button(/Back to all newsletters/).click();
  await button(/^Mobile/).click();
  await snapshot("journal-phone");
  assert.ok(await shell.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await Promise.all([
    page.waitForResponse((response) => response.request().method() === "PUT" && response.ok()),
    button(/^Save Changes/).click(),
  ]);
  await page.locator(".mr-unsaved").waitFor({ state: "hidden" });
  assert.equal(design.templateId, "journal");
  assert.equal(design.headerText, "Field notes");
  assert.equal(design.primaryColor, "#882244");
  assert.equal(design.fontFamily, "Helvetica, sans-serif");
  assert.deepEqual(design.socialLinks, { instagram: "https://example.org/" });
  await open("/");
  assert.equal(await button(/^Journal/).getAttribute("aria-pressed"), "true");
  await address.waitFor();
  await page.setViewportSize({ width: 375, height: 800 });
  await snapshot("saved-blog-url");
  assert.ok(await address.isVisible());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button(/^Grid/).click();
  await button(/^Preview$/).click();
  await button(/^Mobile/).click();
  assert.equal(await columns(), 1);
  await snapshot("grid-phone");
  await page.locator(".pn-issue").first().click();
  assert.equal(await page.locator("#newsletter-title").textContent(), "Our Latest Product Launch");
  assert.ok(await shell.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1320, height: 900 });
  for (const templateId of ["journal", "grid"]) {
    design.templateId = templateId;
    await open("/n/fern");
    assert.equal(await columns(), templateId === "grid" ? 3 : 1);
    if (templateId === "grid") {
      assert.ok(
        await page.locator(".pn-issue").evaluate((el) => el.clientWidth === el.closest("ul")!.clientWidth),
      );
      await snapshot("single");
    }
    await page.locator(".pn-issue").click();
    await page.getByText("From the editor").waitFor();
    assert.equal(
      await page.locator(".pn-article-head").evaluate((el) => getComputedStyle(el).textAlign),
      templateId === "journal" ? "center" : "start",
    );
    assert.equal(await shell.getAttribute("data-template"), templateId);
    await page.setViewportSize({ width: 375, height: 800 });
    await page.getByTestId("link-back-to-archive").click();
    assert.equal(await columns(), 1);
    assert.ok(await shell.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await page.setViewportSize({ width: 1320, height: 900 });
  }

  issues = Array.from({ length: 6 }, (_, i) => ({
    ...newsletter,
    id: String(i + 1),
    title: "Issue " + (i + 1),
  }));
  await open("/n/fern");
  const posters = await page
    .locator(".pn-cover")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-poster")));
  assert.equal(new Set(posters).size, 6);
  await snapshot("covers");
  issues = issues.slice(0, 2);
  design.headerMode = "banner";
  design.bannerUrl = "http://localhost/images/blog-journal-lake.webp";
  for (const templateId of ["grid", "journal"]) {
    design.templateId = templateId;
    await open("/n/fern");
    assert.equal(await columns(), templateId === "grid" ? 2 : 1);
    await page.locator(".pn-banner").evaluate((el: HTMLImageElement) => el.decode());
    assert.equal(await page.locator(".pn-orbit,.pn-landscape").count(), 0);
    await page.locator(".pn-issue").first().click();
    await page.locator(".pn-post .pn-banner").waitFor();
    assert.equal(await page.locator(".pn-cover,.pn-landscape").count(), 0);
  }

  await t.test("upload, size and align a blog logo without covering navigation", async () => {
    const uploaded = "http://localhost/mark.png";
    const wordmark = "http://localhost/wordmark.svg";
    await page.route(uploaded, (route) => route.fulfill({ path: "attached_assets/logo.png" }));
    const nightMark = "http://localhost/night.svg";
    await page.route(
      (url) => url.href === wordmark || url.href === nightMark,
      (route) =>
        route.fulfill({
          contentType: "image/svg+xml",
          body: `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="240" viewBox="0 0 960 240">
        <rect width="960" height="240" rx="24" fill="${route.request().url() === nightMark ? "#c3eace" : "#164e42"}"/>
        <path d="M60 182Q45 52 204 43Q212 170 60 182" fill="${route.request().url() === nightMark ? "#4e9870" : "#b6e594"}"/>
        <path d="M46 196L163 84" stroke="#164e42" stroke-width="10"/>
        <text x="238" y="170" fill="${route.request().url() === nightMark ? "#103e31" : "#fff8eb"}" font-family="Georgia" font-size="142">Fern Press</text>
      </svg>`,
        }),
    );
    await page.route("**/api/newsletter-images/upload-logo", (route) => {
      assert.equal(route.request().method(), "POST");
      const body = route.request().postDataBuffer()!.toString();
      assert.match(body, /name="file"; filename="(logo|night)\.png"/);
      return route.fulfill({
        json: { success: true, url: body.includes('filename="night.png"') ? nightMark : uploaded },
      });
    });

    const logo = page.locator(".pn-logo");
    const verifyHeader = async (align: string) => {
      await logo.evaluate((el: HTMLImageElement) => el.decode());
      await page.locator(".pn-top").scrollIntoViewIfNeeded();
      const checks = await page.locator(".pn-top").evaluate((header, align) => {
        const rect = header.getBoundingClientRect();
        const brand = header.querySelector(".pn-brand")!.getBoundingClientRect();
        const img = header.querySelector("img")!;
        const mark = img.getBoundingClientRect();
        return {
          noOverflow:
            header.scrollWidth <= header.clientWidth + 1 &&
            mark.left >= rect.left - 1 &&
            mark.right <= rect.right + 1,
          aspectRatio: Math.abs(mark.width / mark.height - img.naturalWidth / img.naturalHeight) < 0.06,
          centered: align !== "center" || Math.abs(mark.left + mark.right - rect.left - rect.right) < 3,
          controls: [...header.querySelectorAll(".pn-theme,.pn-back")].every((control) => {
            const box = control.getBoundingClientRect();
            const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            return (
              control.contains(hit) &&
              (box.right <= brand.left || box.left >= brand.right || box.bottom <= brand.top)
            );
          }),
        };
      }, align);
      assert.deepEqual(checks, { noOverflow: true, aspectRatio: true, centered: true, controls: true });
    };

    design = {
      ...design,
      templateId: "grid",
      headerMode: "logo",
      logoAlignment: "center",
      logoSize: "medium",
    };
    await open("/");
    await button(/^Brand identity/).click();
    await page.locator('input[aria-label="Upload logo"]').setInputFiles("attached_assets/logo.png");
    await logo.waitFor();
    assert.equal(await page.locator("#logoUrl").inputValue(), uploaded);
    for (const [index, height] of [64, 96, 128, 160].entries()) {
      await page.locator(".blog-sizes button").nth(index).click();
      await verifyHeader("center");
      assert.ok(Math.abs((await logo.evaluate((el) => el.clientHeight)) - height) <= 1);
    }
    await button(/^Remove logo$/).click();
    await page.locator(".pn-initial").waitFor();
    await page.locator("#logoUrl").fill(wordmark);
    await button(/^Right$/).click();
    await page.locator("#showCompanyName").click();
    await verifyHeader("right");
    await snapshot("logo-editor");
    await page.locator('input[aria-label="Upload dark mode logo"]').setInputFiles({
      name: "night.png",
      mimeType: "image/png",
      buffer: readFileSync("attached_assets/logo.png"),
    });
    await page.locator('.pn-logo[src$="/night.svg"]').waitFor();
    assert.equal(await shell.getAttribute("data-dark"), "true");
    assert.equal(await page.locator("#darkLogoUrl").inputValue(), nightMark);
    assert.equal(await page.locator("#logoUrl").inputValue(), wordmark);
    await verifyHeader("right");
    await snapshot("logo-dark");
    await button(/^Remove dark mode logo$/).click();
    assert.equal(await logo.getAttribute("src"), wordmark);
    await page.locator("#darkLogoUrl").fill(nightMark);
    await page.getByTestId("button-toggle-theme").click();
    assert.equal(await logo.getAttribute("src"), wordmark);
    await Promise.all([page.waitForResponse("**/api/blog-design"), button(/^Save Changes/).click()]);
    assert.equal(design.logoUrl, wordmark);
    assert.equal(design.darkLogoUrl, nightMark);
    assert.equal(design.logoSize, "xlarge");
    assert.equal(design.logoAlignment, "right");
    await button(/^Mobile/).click();
    await button(/^Article$/).click();
    await verifyHeader("right");
    await page.getByTestId("button-toggle-theme").click();
    assert.equal(await shell.getAttribute("data-dark"), "true");
    assert.equal(await logo.getAttribute("src"), nightMark);
    await snapshot("logo-mobile");
    await page.getByTestId("link-all-newsletters").click();
    await verifyHeader("right");

    design = {
      ...design,
      templateId: "journal",
      logoSize: "large",
      logoAlignment: "center",
      fontFamily: "Georgia, serif",
    };
    await open("/n/fern");
    await verifyHeader("center");
    await snapshot("logo-journal");
    await page.getByTestId("button-toggle-theme").click();
    await open("/n/fern");
    assert.equal(await logo.getAttribute("src"), nightMark);
    await snapshot("logo-journal-dark");
    await page.getByTestId("button-toggle-theme").click();
    assert.equal(await logo.getAttribute("src"), wordmark);

    for (const templateId of ["grid", "journal"]) {
      for (const logoAlignment of ["left", "center", "right"]) {
        design = {
          ...design,
          templateId,
          logoAlignment,
          logoSize: "xlarge",
          showCompanyName: "true",
          companyName: "Long company name ".repeat(10),
        };
        await open("/n/fern/hello");
        for (const width of [1320, 921, 720, 375, 320]) {
          await page.setViewportSize({ width, height: 840 });
          await verifyHeader(logoAlignment);
        }
        await page.getByTestId("button-toggle-theme").click();
        assert.equal(await shell.getAttribute("data-dark"), "true");
        assert.equal(await logo.getAttribute("src"), nightMark);
        await verifyHeader(logoAlignment);
        await page.getByTestId("button-toggle-theme").click();
        assert.equal(await logo.getAttribute("src"), wordmark);
        await page.getByTestId("link-all-newsletters").click();
        await page.locator(".pn-grid").waitFor();
        await verifyHeader(logoAlignment);
        await page.setViewportSize({ width: 1320, height: 900 });
      }
    }
    design.darkLogoUrl = "http://localhost/missing-dark.png";
    await open("/n/fern");
    await page.getByTestId("button-toggle-theme").click();
    await page.locator('.pn-logo[src$="/wordmark.svg"]').waitFor();
    assert.equal(await shell.getAttribute("data-dark"), "true");
    design.logoUrl = "http://localhost/missing-light.png";
    await open("/n/fern");
    await page.locator(".pn-initial").waitFor();
  });
});
