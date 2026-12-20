// node --import tsx --test tests/newsletter-list.browser.ts
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

test("newsletter list sorts available rates, filters, previews, and retains the selected view on mobile", async (t) => {
  const { outputFiles } = await build({
    stdin: {
      contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import "@/i18n";
      import "@/components/newsletter/newsletter.css";
      import NewsletterPage from "@/pages/newsletter";
      createRoot(document.querySelector("main")).render(
        <QueryClientProvider client={new QueryClient()}><NewsletterPage /></QueryClientProvider>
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
                /^@\/(hooks\/(useReduxAuth|usePermissions|useRealtimeNewsletters|useNewsletterTracking)|store|lib\/queryClient|components\/(ShopSelector|EditorPickerModal|SendNewsletterWizardModal))$/,
            },
            () => ({ path: "fixture", namespace: "test" }),
          );
          b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
            contents: `
        export const usePermissions = () => ({hasPermission: () => true});
        export const useReduxAuth = () => ({user: {id:"author"}});
        export const useAppSelector = () => null;
        export const useRealtimeNewsletters = (newsletters=[]) => ({newsletters});
        export const useTenantRecentEvents = () => [];
        export const apiRequest = (method,url) => fetch(url,{method});
        export const ShopSelector = () => null, EditorPickerModal = () => null, SendNewsletterWizardModal = () => null;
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
  const browser = await chromium.launch();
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
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/newsletter")
      return route.fulfill({
        contentType: "text/html",
        body: '<!DOCTYPE html><main class="newsletter-shell nl-home"></main>',
      });
    if (path === "/api/newsletters/page-data") return route.fulfill({ json: { newsletters } });
    if (/^\/(images|fonts|locales)\//.test(path)) return route.fulfill({ path: "client/public" + path });
    return route.abort();
  });
  async function loadPage() {
    await page.goto("http://localhost/newsletter");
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
  }
  await page.getByLabel("Ordenar boletines").selectOption({ label: "Tasa de apertura ↓" });
  await page.getByRole("button", { name: "Vista previa Winter weekend guide" }).click();
  await page.getByRole("dialog").waitFor();
  await button("Close").click();
  const sent = page.locator("tbody tr").first();
  assert.match(await sent.innerText(), /62,8/);
  await sent.getByRole("link").click();
  assert.equal(new URL(page.url()).pathname, "/newsletters/2");
  assert.deepEqual(errors, []);
});
