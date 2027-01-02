// node --import tsx --test tests/newsletter-list.browser.ts
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { securityConfig } from "../server/config/security";

test("newsletter list sorts, filters, previews, clones, and retains the selected view on mobile", async (t) => {
  const { outputFiles } = await build({
    stdin: {
      contents: `
      import { createRoot } from "react-dom/client";
      import { Toaster } from "sonner";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import "@/i18n";
      import "@/components/newsletter/newsletter.css";
      import NewsletterPage from "@/pages/newsletter";
      import Templates from "@/pages/promotions";
      import PromoStudio from "@/pages/promotions/generate";
      import { NavigationDropdown, useAppNavigation } from "@/components/AppNavigation";
      import { Route } from "wouter";
      function Menu() {
        const group = useAppNavigation(() => {}).primary.find(item => item.name === "Campaigns");
        return group ? <NavigationDropdown group={group}><button>Campaigns</button></NavigationDropdown> : null;
      }
      createRoot(document.querySelector("main")).render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { queryFn: ({ queryKey }) => fetch(queryKey[0]).then(r => r.json()) } } })}>
          <Menu />
          <Toaster theme="dark" />
          <Route path="/promotions"><Templates /></Route>
          <Route path="/promotions/generate"><PromoStudio /></Route>
          <Route path="/promotion-campaigns"><NewsletterPage /></Route>
          <Route path="/newsletter"><NewsletterPage /></Route>
        </QueryClientProvider>
      );
    `,
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    jsx: "automatic",
    bundle: true,
    write: false,
    outdir: "out",
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
    plugins: [
      {
        name: "library-fixtures",
        setup(b) {
          b.onResolve(
            {
              filter:
                /^@\/(hooks\/(useTenantPlan|useReduxAuth|usePermissions|useRealtimeNewsletters|useNewsletterTracking)|store|lib\/(queryClient|routePrefetch)|components\/(ShopSelector|SendNewsletterWizardModal))$/,
            },
            () => ({ path: "fixture", namespace: "test" }),
          );
          b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
            contents: `
        export const useTenantPlan = () => ({isLight:false});
        export const prefetchOn = () => ({});
        export const useAppDispatch = () => () => {};
        export const usePermissions = () => ({hasPermission: () => !localStorage.getItem("read-only")});
        export const useReduxAuth = () => ({user: {id:"author"}});
        export const useAppSelector = () => null;
        export const store = {}, persistor = {}, queryClient = {};
        export const useRealtimeNewsletters = (newsletters=[]) => ({newsletters});
        export const useTenantRecentEvents = () => [];
        export const apiRequest = (method,url,data,options) =>
          fetch(url,{method, body: data instanceof FormData ? data : undefined, signal:options?.signal});
        export const ShopSelector = () => null, SendNewsletterWizardModal = () => null;
      `,
          }));
        },
      },
    ],
  });
  const base = await postcss([tailwindcss("./tailwind.config.ts")]).process(
    await readFile("client/src/index.css", "utf8"),
    { from: undefined },
  );
  const browser = await chromium.launch({ executablePath: process.env.TEST_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1150 } });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const newsletters = [
    {
      title: "January collection preview",
      subject: "Get a first look at our new arrivals for spring",
      status: "scheduled",
      scheduledAt: "2026-12-28T18:00:00Z",
      recipientCount: 2410,
      content: '<img width="1" src="/images/pixel.gif"><img src="/images/birthday/cake.jpg">',
    },
    {
      title: "A note from the studio",
      subject: "Looking back at a year of small moments",
      status: "draft",
      recipientCount: 0,
    },
    {
      title: "Winter weekend guide",
      subject: "Five favorite places for your next getaway",
      status: "sent",
      sentAt: "2026-12-17T17:30:00Z",
      recipientCount: 2940,
      delivered: 2900,
      opens: 1821,
      clickCount: 342,
    },
    {
      title: "Holiday gift guide",
      subject: "Thoughtful finds for the whole family",
      status: "ready_to_send",
      recipientCount: 834,
      shop: { name: "Grand Avenue" },
    },
    {
      title: "The Sunday edit",
      subject: "Fresh coffee and our new seasonal menu",
      status: "sent",
      sentAt: "2026-12-13T18:00:00Z",
      recipientCount: 1320,
      delivered: 1300,
      opens: 516,
      clickCount: 63,
    },
    {
      title: "A very long newsletter title that should never push the other columns out of view",
      subject: "Behind the scenes",
      status: "pending_review",
      recipientCount: 1000,
    },
    {
      title: "November highlights",
      subject: "Finishing the year together",
      status: "sent",
      sentAt: "2026-11-22T18:00:00Z",
      recipientCount: 324,
      opens: 4,
    },
  ].map((n, i) => ({
    id: String(i),
    content: "",
    user: { firstName: "Maya", lastName: "Chen" },
    updatedAt: new Date(2026, 11, 20 - i * 2).toISOString(),
    ...n,
  }));
  const clones: string[] = [];
  let emptyOffers = false;
  let failedStarters = false;
  let emptyLibrary = false;
  const promoName = "9000000000000000-sample.jpg";
  const promoSrc = "https://assets.example.org/" + promoName;
  const editedSrc = "https://assets.example.org/8999999999999999-revision.webp";
  const variationSrc = "https://assets.example.org/8999999999999998-variation.jpg";
  let editRequests = 0;
  const deletions: string[] = [];
  let failDelete = true;
  let promoBody = "";
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/newsletters/ai/promo") {
      promoBody = route.request().postDataBuffer()?.toString() ?? "";
      if (promoBody.includes('name="sourceImage"')) {
        if (++editRequests === 1) return route.abort();
        if (editRequests === 5) return route.fulfill({ json: { src: variationSrc } });
        return route.fulfill({ json: { src: editedSrc } });
      }
      return route.fulfill({ json: { src: promoSrc } });
    }
    if (path.startsWith("/api/newsletter-images/generated/") && route.request().method() === "DELETE") {
      if (failDelete) return route.fulfill({ status: 503 });
      deletions.push(path.split("/").pop()!);
      return route.fulfill({ status: 204 });
    }
    if (path === "/api/newsletter-images/generated") return route.fulfill({ json: {
      images: (editRequests > 1 ? [editedSrc, promoSrc] : [promoSrc])
        .filter(src => !deletions.includes(src.split("/").pop()!)).map(src => ({ src })),
    } });
    if (route.request().url() === editedSrc || path === "/api/newsletter-images/generated/8999999999999999-revision.webp/download") return route.fulfill({ path: "client/public/images/newsletter-themes/market.webp" });
    if (route.request().url() === variationSrc) return route.fulfill({ path: "client/public/images/newsletter-themes/folio.webp" });
    if (route.request().url() === promoSrc || path === "/api/newsletter-images/generated/" + promoName + "/download")
      return route.fulfill({ path: "client/public/images/birthday/cake.jpg", contentType: "image/jpeg" });
    if (path === "/newsletter")
      return route.fulfill({
        contentType: "text/html",
        headers: { "Content-Security-Policy": "img-src " + securityConfig.csp.directives.imgSrc.join(" ") },
        body: '<!DOCTYPE html><main class="newsletter-shell nl-home"></main>',
      });
    if (path === "/api/shops") return route.fulfill({ json: { shops: [] } });
    if (path === "/api/promotions") return route.fulfill({ json: { promotions: [] } });
    if (path === "/api/master-email-design") return route.fulfill({ json: {} });
    if (path === "/api/promotion-stats") return route.fulfill({ json: {} });
    if (new URL(route.request().url()).searchParams.get("emailType") === "promotion") {
      if (emptyOffers) return route.fulfill({ json: { newsletters: [], archivedCount: 0 } });
      const offer = { ...newsletters[1], id: "offer", title: "Weekend sale", emailType: "promotion" };
      if (path.endsWith("/archived")) return route.fulfill({ json: { archivedNewsletters: [{ ...offer, id: "past" }] } });
      return route.fulfill({ json: { newsletters: [offer], archivedCount: 1 } });
    }
    if (path === "/api/newsletters/ai/starters" && route.request().method() === "POST") {
      failedStarters = false;
      return route.fulfill({ status: 202, json: { status: "working" } });
    }
    if (path === "/api/newsletters/page-data" && failedStarters) return route.fulfill({
      json: { newsletters: [newsletters[1]], archivedCount: "0", starters: { ready: 1, failed: true } },
    });
    if (path === "/api/newsletters/page-data" && emptyLibrary) return route.fulfill({ json: { newsletters: [], archivedCount: 0 } });
    if (path === "/api/newsletters/page-data") return route.fulfill({ json: { newsletters, archivedCount: 1 } });
    if (path === "/api/newsletters/page-data/archived")
      return route.fulfill({ json: { archivedNewsletters: [{ ...newsletters[2], id: "archived" }] } });
    if (path.endsWith("/clone") && route.request().method() === "POST") {
      clones.push(path);
      return route.fulfill({ status: 201, json: { id: "copy-" + clones.length, status: "draft" } });
    }
    if (/^\/(images|fonts|locales)\//.test(path)) return route.fulfill({ path: "client/public" + path });
    return route.abort();
  });
  async function loadPage(search = "") {
    await page.goto("http://localhost/newsletter" + search);
    await page.addStyleTag({ content: base.css });
    await page.addStyleTag({ content: outputFiles.find((f) => f.path.endsWith(".css"))!.text });
    await page.addScriptTag({ content: outputFiles.find((f) => f.path.endsWith(".js"))!.text });
  }
  await loadPage();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Board view").click();
  await page.locator(".nl-board").waitFor();
  await button("Card view").click();
  await page.locator(".nl-tile").first().waitFor();
  await button("List view").click();
  const list = page.getByRole("table", { name: "Newsletter library" });
  const titles = list.getByRole("link");
  const winter = list.getByRole("row").filter({ hasText: "Winter weekend guide" });
  await list.waitFor();
  assert.equal(await titles.count(), newsletters.length);
  assert.equal(await titles.first().innerText(), newsletters[0].title);
  assert.equal(
    await list.getByRole("link", { name: newsletters[1].title }).getAttribute("href"),
    "/newsletter/create/1",
  );
  assert.equal(await winter.getByRole("link").getAttribute("href"), "/newsletters/2");
  assert.match(await winter.innerText(), /62\.8%/);
  assert.match(await winter.innerText(), /11\.8%/);
  assert.equal(
    await list.getByRole("row").filter({ hasText: "November highlights" }).locator(".nl-unavailable").count(),
    2,
  );
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await list.locator("img").first().getAttribute("src"), "/images/birthday/cake.jpg");
  await button("Open rate").click();
  assert.equal(await titles.first().innerText(), newsletters[2].title);
  await button("Open rate").click();
  assert.equal(await titles.first().innerText(), newsletters[4].title);
  assert.equal(
    await list.getByRole("columnheader", { name: "Open rate" }).getAttribute("aria-sort"),
    "ascending",
  );
  await button("Recipients").click();
  assert.equal(await titles.first().innerText(), newsletters[2].title);
  await page.getByLabel("Sort newsletters").selectOption({ label: "Oldest" });
  assert.equal(await titles.first().innerText(), newsletters[6].title);
  await button("Date").click();
  assert.equal(await titles.first().innerText(), newsletters[0].title);
  await button("Preview Winter weekend guide").click();
  await page.getByRole("dialog").waitFor();
  await button("Close").click();
  await button("Actions for Winter weekend guide").click();
  await page.getByRole("menuitem", { name: "Archive" }).waitFor();
  await page.getByRole("menuitem", { name: "Preview", exact: true }).click();
  await button("Close").click();
  assert.equal(new URL(page.url()).pathname, "/newsletter");
  await button("Sent 3").click();
  assert.equal(await titles.count(), 3);
  const search = page.getByRole("searchbox");
  await search.fill("Grand Avenue");
  await button("Clear filters").click();
  await search.fill("Grand Avenue");
  assert.deepEqual(await titles.allTextContents(), [newsletters[3].title]);
  await search.fill("  maya CHEN  ");
  assert.equal(await titles.count(), newsletters.length);
  await search.fill("");
  await button("Dates").click();
  const calendar = page.locator(".nl-date-menu");
  const pickDay = async (day: string) => {
    const [month, , year] = day.split(/,? /);
    await calendar.getByLabel("Year", { exact: true }).selectOption(year);
    await calendar.getByLabel("Month", { exact: true }).selectOption({ label: month });
    await calendar.getByRole("gridcell", { name: day, exact: true }).click();
  };
  const place = () =>
    calendar.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((a) => a.finished));
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const { left, right, top } = el.getBoundingClientRect();
      return { left, right, top };
    });
  const opened = await place();
  await pickDay("December 17, 2026");
  await page.getByText("From Dec 17, 2026", { exact: true }).waitFor();
  assert.deepEqual(await place(), opened);
  // An end before the start begins a new range.
  await pickDay("December 13, 2026");
  await page.getByText("From Dec 13, 2026", { exact: true }).waitFor();
  await pickDay("December 17, 2026");
  assert.equal(await calendar.locator("[aria-selected=true]").count(), 5);
  await button("Done").click();
  await button("Sent 2").click();
  // Both ends of the range are included.
  assert.deepEqual(await titles.allTextContents(), [newsletters[2].title, newsletters[4].title]);
  await button("Board view").click();
  assert.equal(await page.locator(".nl-lane[data-status=sent] .nl-lane-item").count(), 2);
  await page.locator(".nl-date").click();
  await button("Clear dates").click();
  // The end can be set without a start.
  await calendar.getByRole("button", { name: /^To/ }).click();
  await pickDay("January 2, 2025");
  await page.getByText("Until Jan 2, 2025", { exact: true }).waitFor();
  await button("Done").click();
  await button("Clear filters").click();
  await button("Dates").waitFor();
  await button("List view").click();
  assert.equal(await titles.count(), newsletters.length);
  const clone = page.getByRole("menuitem", { name: "Clone", exact: true });
  await button("Actions for A note from the studio").click();
  await clone.waitFor();
  await page.keyboard.press("Escape");
  await clone.waitFor({ state: "detached" });
  await button("Actions for Winter weekend guide").click();
  await clone.click();
  await page.waitForURL("**/newsletter/create/copy-1");
  await loadPage();
  await button("Archive 1").click();
  await button("Clone").click();
  await page.waitForURL("**/newsletter/create/copy-2");
  assert.deepEqual(clones, ["/api/newsletters/2/clone", "/api/newsletters/archived/clone"]);

  await page.evaluate(() => localStorage.setItem("read-only", "true"));
  await loadPage();
  await button("Actions for Winter weekend guide").click();
  await page.getByRole("menuitem", { name: "Preview", exact: true }).waitFor();
  assert.equal(await clone.count(), 0);
  await page.evaluate(() => localStorage.removeItem("read-only"));
  await page.evaluate(() => localStorage.setItem("preferred-language", "es"));
  await loadPage();
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await button("Vista de lista").waitFor();
  assert.equal(await button("Vista de lista").getAttribute("aria-pressed"), "true");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1366, 980, 800, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const library = page.locator(".nl-library");
    assert.ok(
      await library.evaluate((el) => el.scrollWidth <= el.clientWidth),
      "library overflow at " + width,
    );
    assert.ok(
      await library
        .locator("tbody tr")
        .evaluateAll((rows) =>
          rows.every(
            (row) =>
              row.querySelector("a")!.getBoundingClientRect().right <=
              row.querySelector("button")!.getBoundingClientRect().left,
          ),
        ),
      "title overlaps actions at " + width,
    );
    await page.locator(".nl-date").click();
    const { left, right } = await place();
    assert.ok(left >= 0 && right <= width, `calendar runs off screen at ${width}: ${left}-${right}`);
    await page.keyboard.press("Escape");
    await page.locator(".nl-date-menu").waitFor({ state: "detached" });
  }
  await page.getByLabel("Ordenar boletines").selectOption({ label: "Tasa de apertura ↓" });
  await page.getByRole("button", { name: "Vista previa Winter weekend guide" }).click();
  await page.getByRole("dialog").waitFor();
  await button("Close").click();
  const sent = page.locator("tbody tr").first();
  assert.match(await sent.innerText(), /62,8/);
  await button("Acciones de Winter weekend guide").click();
  await page.getByRole("menuitem", { name: "Clonar" }).waitFor();
  await page.keyboard.press("Escape");
  await sent.getByRole("link").click();
  assert.equal(new URL(page.url()).pathname, "/newsletters/2");
  await page.evaluate(() => localStorage.setItem("preferred-language", "en"));
  await loadPage();
  await button("Campaigns").click();
  const items = page.getByRole("menuitem");
  assert.deepEqual(await items.allTextContents(), ["Newsletters", "Promotional emails", "Promo Studio", "Offers", "Loyalty cards", "e-Cards", "Email templates"]);
  assert.equal(await items.filter({ hasText: "Loyalty cards" }).getAttribute("href"), "/loyalty");
  assert.equal(await items.filter({ hasText: "Promo Studio" }).getAttribute("href"), "/promotions/generate");
  await page.getByRole("menuitem", { name: "Promotional emails", exact: true }).click();
  await page.getByRole("heading", { name: "Promotional emails", exact: true }).waitFor();
  await page.getByText("Weekend sale", { exact: true }).first().waitFor();
  assert.equal(await page.getByText("Winter weekend guide").count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button("List view").click();
  const offers = page.getByRole("table", { name: "Promotional email library" });
  assert.equal(await offers.getByRole("link").getAttribute("href"), "/promotion-campaigns/create/offer");
  await button("Archive 1").click();
  await page.getByText("Archived promotional emails", { exact: true }).waitFor();
  await button("Clone").click();
  await page.waitForURL("**/promotion-campaigns/create/copy-3");
  await page.setViewportSize({ width: 1400, height: 960 });
  await button("Campaigns").click();
  assert.equal(await page.getByRole("menuitem", { name: "Email templates", exact: true }).getAttribute("href"), "/templates");
  await page.getByRole("menuitem", { name: "Offers", exact: true }).click();
  await page.getByRole("heading", { name: "Offers", exact: true }).waitFor();
  await page.getByText("No offers yet").waitFor();
  emptyOffers = true;
  await page.waitForFunction(() => !document.querySelector("[role=menu]"));
  await button("Campaigns").click();
  await page.getByRole("menuitem", { name: "Promotional emails", exact: true }).click();
  await page.getByRole("heading", { name: "What would you like to promote?" }).waitFor();
  assert.equal(await button("Generate my first newsletters").count(), 0);
  assert.equal(await page.locator(".nl-summary").count(), 0);
  await t.test("Promo Studio generates with a reference, previews, downloads and reopens a saved image", async () => {
    await page.getByRole("link", { name: "Promo Studio" }).click();
    await page.getByRole("heading", { name: "Promo Studio" }).waitFor();
    assert.ok(await button("Generate promo").isDisabled());
    for (const width of [1360, 320, 390, 960]) {
      await page.setViewportSize({ width, height: 900 });
      if (process.env.PROMO_SHOTS) await page.screenshot({ path: process.env.PROMO_SHOTS + "/studio-" + width + ".png", fullPage: true });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    for (const [name, ratio] of [["Square", 1], ["Portrait", 2 / 3]] as const) {
      await page.getByRole("button", { name: new RegExp(name) }).click();
      const sample = page.locator(".promo-sample");
      const box = (await sample.boundingBox())!;
      assert.ok(Math.abs(box.width / box.height - ratio) < 0.01);
      if (process.env.PROMO_SHOTS) await sample.screenshot({ path: process.env.PROMO_SHOTS + "/studio-" + name + ".png" });
    }
    await button("Try this example").click();
    await button("Remove sneaker.webp").waitFor();
    const thumbnail = page.getByAltText("sneaker.webp");
    await thumbnail.waitFor();
    await thumbnail.evaluate((img: HTMLImageElement) => img.decode());
    assert.ok(await thumbnail.evaluate((img: HTMLImageElement) => img.naturalWidth > 0 && img.clientWidth > 0));
    const input = page.getByLabel("Reference images", { exact: true });
    await input.setInputFiles({ name: "broken.jpg", mimeType: "image/jpeg", buffer: Buffer.from("bad image") });
    await page.getByText(/Couldn’t read “broken.jpg”/).waitFor();
    assert.equal(await page.getByAltText("broken.jpg").count(), 0);
    await input.setInputFiles("client/public/images/birthday/cake.jpg");
    await page.getByAltText("cake.jpg").evaluate((img: HTMLImageElement) => img.decode());
    await button("Remove cake.jpg").click();
    await thumbnail.evaluate((img: HTMLImageElement) => img.decode());
    await button("Generate promo").click();
    await page.getByAltText("Generated promotional graphic").waitFor();
    assert.match(promoBody, /WEEKEND DROP/);
    assert.match(promoBody, /name="format"\s+portrait/);
    assert.match(promoBody, /filename="sneaker.webp"/);
    await button("Expand").click();
    await page.getByAltText("Full promotional graphic").waitFor();
    await page.keyboard.press("Escape");
    const download = page.waitForEvent("download");
    await button("Download JPG").click();
    assert.equal((await download).suggestedFilename(), "promo-" + promoName);
    await button("Edit image").click();
    const changes = page.getByLabel("What should change?");
    assert.equal(await changes.inputValue(), "");
    await button("Polish design").click();
    assert.match(await changes.inputValue(), /alignment/);
    assert.match(await changes.inputValue(), /visibly different layout/);
    await button("New design").click();
    assert.match(await changes.inputValue(), /completely new design/);
    assert.doesNotMatch(await changes.inputValue(), /visibly different layout/);
    await button("Cancel").click();
    assert.match(await page.getByLabel("Describe your product or promotion").inputValue(), /WEEKEND DROP/);
    await thumbnail.waitFor();
    await button("Show recent image 1").click();
    const newVersion = button("Generate new version");
    assert.ok(await newVersion.isDisabled());
    assert.equal(await thumbnail.count(), 0);
    const refs = ["client/public/images/zippy-clear.webp", "client/public/images/birthday/cake.jpg"];
    await input.setInputFiles(refs);
    await input.setInputFiles([...refs, ...refs]);
    await page.getByText("Choose up to 4 reference images.").waitFor();
    await input.setInputFiles("client/public/images/newsletter-themes/market.webp");
    await button("Remove market.webp").click();
    assert.deepEqual(await page.locator(".promo-reference-number").allTextContents(), ["1", "2"]);
    await changes.fill("Use the logo from reference 1 and the product from reference 2.");
    await page.getByRole("button", { name: /Square/ }).click();
    for (const width of [320, 1360]) {
      await page.setViewportSize({ width, height: 900 });
      if (process.env.PROMO_SHOTS) await page.screenshot({ path: process.env.PROMO_SHOTS + "/edit-" + width + ".png", fullPage: true });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await newVersion.click();
    await page.getByRole("alert").filter({ hasText: "Couldn’t create" }).waitFor();
    assert.match(await changes.inputValue(), /logo from reference 1/);
    await button("Remove zippy-clear.webp").waitFor();
    await button("Remove cake.jpg").waitFor();
    assert.equal(await page.getByAltText("Image to edit").getAttribute("src"), promoSrc);
    await newVersion.click();
    await page.getByText("New version saved. You can edit it again.").waitFor();
    assert.match(promoBody, /name="sourceImage"\s+9000000000000000-sample.jpg/);
    assert.match(promoBody, /name="format"\s+square/);
    assert.match(promoBody, /logo from reference 1/);
    assert.deepEqual(Array.from(promoBody.matchAll(/name="images"; filename="([^"]+)"/g), match => match[1]),
      ["zippy-clear.webp", "cake.jpg"]);
    assert.doesNotMatch(promoBody, /WEEKEND DROP|sneaker.webp/);
    assert.equal(await page.locator(".ev-promo-reference").count(), 0);
    assert.equal(await page.getByAltText("Image to edit").getAttribute("src"), editedSrc);
    assert.equal(await changes.inputValue(), "");
    const originalDownload = page.waitForEvent("download");
    await button("Download WEBP").click();
    const original = await originalDownload;
    assert.equal(original.suggestedFilename(), "promo-8999999999999999-revision.webp");
    assert.deepEqual(await readFile(await original.path()), await readFile("client/public/images/newsletter-themes/market.webp"));
    await button("Show recent image 2").waitFor();
    await button("Next design").click();
    assert.equal(await page.getByAltText("Image to edit").getAttribute("src"), promoSrc);
    await button("Previous design").click();
    assert.equal(await page.getByAltText("Image to edit").getAttribute("src"), editedSrc);
    await button("Done").click();
    await thumbnail.waitFor();
    const newPromo = button("New promo");
    assert.equal(await button("Start over").count(), 0);
    await button("Edit image").click();
    await input.setInputFiles(refs);
    await button("Next design").click();
    assert.equal(await page.locator(".ev-promo-reference").count(), 0);
    await button("Previous design").click();
    await changes.fill("Abandon this edit");
    for (const width of [320, 1360]) {
      await page.setViewportSize({ width, height: 900 });
      if (process.env.PROMO_SHOTS) await page.screenshot({ path: process.env.PROMO_SHOTS + "/new-" + width + ".png", fullPage: true });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    const pending = page.waitForRequest("**/api/newsletters/ai/promo");
    let release!: () => void;
    const paused = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/newsletters/ai/promo", async route => {
      await paused;
      await route.fulfill({ json: { src: variationSrc } });
    }, { times: 1 });
    await newVersion.click();
    await pending;
    await newPromo.click();
    release();
    const description = page.getByLabel("Describe your product or promotion");
    await page.waitForFunction(() => document.activeElement?.id === "ev-promo-description");
    assert.equal(await description.inputValue(), "");
    assert.equal(await thumbnail.count(), 0);
    assert.equal(await changes.count(), 0);
    assert.equal(await page.getByAltText("Generated promotional graphic").count(), 0);
    assert.equal(await page.getByAltText("Red sneaker").count(), 0);
    await page.getByText("Your new promo will appear here.").waitFor();
    assert.equal(await newPromo.count(), 0);
    assert.ok(await button("Generate promo").isDisabled());
    // Without a finished image, the draft can still be cleared.
    await description.fill("Unfinished draft");
    await button("Start over").click();
    assert.equal(await description.inputValue(), "");
    await description.fill("Coffee shop opening");
    await button("Generate promo").click();
    await page.getByAltText("Generated promotional graphic").waitFor();
    assert.match(promoBody, /Coffee shop opening/);
    assert.doesNotMatch(promoBody, /sourceImage|filename=|Abandon this edit|sneaker/);
    await newPromo.click();
    await button("Image library").click();
    await button("Preview image 1").click();
    assert.equal(await page.getByAltText("Generated promotional graphic").getAttribute("src"), promoSrc);
    await changes.fill("Make the headline bigger");
    await newVersion.click();
    await page.getByText("New version saved. You can edit it again.").waitFor();
    assert.match(promoBody, /Make the headline bigger/);
    assert.doesNotMatch(promoBody, /filename=|https:/);
    await button("Done").click();
    await button("Edit this preview").click();
    await button("Make text clearer").click();
    await newVersion.click();
    await page.getByRole("alert").filter({ hasText: "same image" }).waitFor();
    assert.match(await changes.inputValue(), /contrast/);
    assert.equal(await button("Show recent image 3").count(), 0);
    assert.match(promoBody, /name="sourceImage"\s+8999999999999999-revision.webp/);
    assert.match(promoBody, /name="format"\s+landscape/);
    await button("Polish design").click();
    await newVersion.click();
    await page.getByText("New version saved. You can edit it again.").waitFor();
    assert.match(promoBody, /visibly different layout/);
    assert.equal(await page.getByAltText("Generated promotional graphic").getAttribute("src"), variationSrc);
    assert.equal(await button("Show recent image 1").getAttribute("aria-pressed"), "true");
    await button("Next design").click();
    assert.equal(await page.getByAltText("Image to edit").getAttribute("src"), editedSrc);
    failDelete = false;
    await button("Delete recent image 1").click();
    await button("Delete image").click();
    await page.getByRole("alertdialog").waitFor({ state: "detached" });
    assert.deepEqual(deletions.splice(0), ["8999999999999998-variation.jpg"]);
    failDelete = true;
    await button("Done").click();
    await page.getByLabel("Describe your product or promotion").fill("Keep this draft");
    await button("Show recent image 1").click();
    await changes.fill("Keep this edit");
    await button("Delete recent image 2").click();
    const confirmation = page.getByRole("alertdialog");
    assert.equal(await confirmation.getByAltText("Image to delete").getAttribute("src"), promoSrc);
    await confirmation.getByRole("button", { name: "Cancel" }).click();
    await confirmation.waitFor({ state: "detached" });
    assert.deepEqual(deletions, []);
    assert.equal(await changes.inputValue(), "Keep this edit");
    await button("Image library").click();
    if (process.env.PROMO_SHOTS) await page.getByRole("dialog").screenshot({ path: process.env.PROMO_SHOTS + "/delete-library.png" });
    await button("Delete library image 2").click();
    await button("Delete image").click();
    await confirmation.getByRole("alert").waitFor();
    failDelete = false;
    await button("Delete image").click();
    await confirmation.waitFor({ state: "detached" });
    assert.deepEqual(deletions, [promoName]);
    assert.equal(await button("Preview image 2").count(), 0);
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    assert.equal(await button("Show recent image 2").count(), 0);
    assert.equal(await changes.inputValue(), "Keep this edit");
    await page.setViewportSize({ width: 360, height: 900 });
    if (process.env.PROMO_SHOTS) await page.screenshot({ path: process.env.PROMO_SHOTS + "/delete-preview.png", fullPage: true });
    await button("Delete preview image").click();
    assert.equal(await confirmation.getByAltText("Image to delete").getAttribute("src"), editedSrc);
    if (process.env.PROMO_SHOTS) await confirmation.screenshot({ path: process.env.PROMO_SHOTS + "/delete-confirm.png" });
    await button("Delete image").click();
    await confirmation.waitFor({ state: "detached" });
    assert.deepEqual(deletions, [promoName, "8999999999999999-revision.webp"]);
    assert.equal(await page.getByLabel("Describe your product or promotion").inputValue(), "Keep this draft");
    assert.equal(await button("Show recent image 1").count(), 0);
    assert.equal(await button("Delete preview image").count(), 0);
    await button("Image library").click();
    await page.getByText("No images yet").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.goBack();
    await page.getByRole("heading", { name: "What would you like to promote?" }).waitFor();
  });
  await page.setViewportSize({ width: 360, height: 900 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button("Create your first promotional email").click();
  await page.getByTestId("editor-picker-v1").waitFor();
  await page.getByTestId("editor-picker-v3").waitFor();
  const htmlEditor = page.getByTestId("editor-picker-v2");
  assert.match(await htmlEditor.innerText(), /HTML/);
  assert.ok(await page.getByRole("dialog").evaluate(el => el.scrollWidth <= el.clientWidth));
  if (process.env.PROMO_SHOTS) {
    for (const width of [360, 1350]) {
      await page.setViewportSize({ width, height: 900 });
      await page.getByRole("dialog").screenshot({ path: process.env.PROMO_SHOTS + "/picker-" + width + ".png" });
    }
    await page.setViewportSize({ width: 360, height: 900 });
  }
  await htmlEditor.click();
  await page.waitForURL("**/promotion-campaigns/create?editor=manual-v2");
  await page.goBack();
  await button("Create your first promotional email").click();
  await page.getByTestId("editor-picker-v3").click();
  await page.waitForURL("**/promotion-campaigns/create?editor=v3");
  failedStarters = true;
  await loadPage();
  const tasky = page.locator(".tasky-pill");
  await tasky.filter({ hasText: "We couldn’t finish your newsletters." }).waitFor();
  assert.equal(await tasky.locator(".tasky-count").innerText(), "1/4");
  assert.equal(await tasky.locator(".tasky-typing").count(), 0);
  const size = async () => (await tasky.boundingBox())!;
  await page.locator("[data-sonner-toast]").evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const full = await size();
  await tasky.click();
  await tasky.locator(".tasky-copy").waitFor({ state: "detached" });
  await tasky.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  const small = await size();
  assert.ok(small.width < full.width / 2 && small.height < full.height);
  assert.ok(Math.abs(small.x + small.width - full.x - full.width) < 1, "Compact pill stays in the right corner");
  assert.ok(Math.abs(small.y + small.height - full.y - full.height) < 1, "Compact pill stays at the bottom");
  assert.equal(await tasky.getAttribute("title"), "Expand notification");
  assert.equal(await tasky.locator(".tasky-count").innerText(), "1/4");
  assert.equal(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("[data-sonner-toast]"),
    [full.x + 20, full.y + full.height / 2]), false, "The space it leaves is clickable");
  await tasky.click();
  await tasky.filter({ hasText: "We couldn’t finish your newsletters." }).locator(".tasky-copy").waitFor();
  await tasky.click();
  await page.mouse.move(0, 0);
  await button("Retry unfinished drafts").click();
  await button("Retry unfinished drafts").waitFor({ state: "detached" });
  assert.equal(failedStarters, false);
  await tasky.filter({ hasText: "All done!" }).waitFor();
  assert.equal(await tasky.locator(".tasky-copy").count(), 0, "Finishing keeps the pill compact");
  assert.equal(await tasky.locator(".tasky-count").innerText(), "4/4");
  assert.equal(await tasky.locator("img").getAttribute("src"), "/images/zippy-clear.webp");
  await tasky.waitFor({ state: "detached", timeout: 10000 });
  // The dashboard's generate link opens the style gallery once.
  emptyLibrary = true;
  await loadPage("?generate=1");
  const gallery = page.getByRole("dialog", { name: "Choose a newsletter style" });
  await gallery.waitFor();
  await page.waitForURL("http://localhost/newsletter");
  if (process.env.TEST_PREVIEW_DIR) await page.screenshot({ path: `${process.env.TEST_PREVIEW_DIR}/generate-link.png` });
  await page.keyboard.press("Escape");
  await gallery.waitFor({ state: "hidden" });
  await button("Generate my first newsletters").waitFor();
  await loadPage();
  await button("Generate my first newsletters").waitFor();
  assert.equal(await gallery.count(), 0);
  assert.deepEqual(errors, []);
});
