// node --import tsx --test tests/segmentation.browser.ts
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

test("segments can be compared, filtered, sorted, created by type, edited, copied and deleted", async (t) => {
  const { outputFiles } = await build({
    stdin: {
      contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import "@/i18n";
      import "@/components/newsletter/newsletter.css";
      import SegmentationPage from "@/pages/segmentation";
      createRoot(document.querySelector("main")).render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SegmentationPage />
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
        name: "segment-fixtures",
        setup(b) {
          b.onResolve({ filter: /^@\/(store|lib\/queryClient|components\/ShopSelector)$/ }, () => ({
            path: "fixture",
            namespace: "test",
          }));
          b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
            contents: `
        export const useAppSelector = (select) => select({ shop: { selectedShopId: localStorage.getItem("shop") } });
        export const useAppDispatch = () => () => {};
        export const ShopSelector = () => null;
        export const apiRequest = async (method, url, data) => {
          const response = await fetch(url, { method, body: data && JSON.stringify(data) });
          if (!response.ok) throw new Error("Request failed");
          return response;
        };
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
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));

  const segments = [
    { name: "Everyone", description: "Company news", contactCount: 1000 },
    { name: "VIP customers", type: "tags", selectedTagIds: ["vip", "regular", "local"], contactCount: 140 },
    { name: "Both shops", isUniversal: true, selectedShopIds: ["downtown", "riverside"], contactCount: 600 },
    { name: "Preview guests", type: "selected", selectedContactIds: ["a", "b"], contactCount: 2 },
    { name: "Retired tag", type: "tags", selectedTagIds: ["gone"], contactCount: 0 },
  ].map((segment, i) => ({
    id: String(i),
    description: null,
    type: "all",
    selectedContactIds: [],
    selectedTagIds: [],
    isUniversal: false,
    selectedShopIds: [],
    createdAt: "2026-11-01T12:00:00Z",
    updatedAt: `2026-12-${20 - i}T12:00:00Z`,
    ...segment,
  }));
  let lists: typeof segments = segments;
  const writes: { method: string; path: string; body: any }[] = [];
  await page.route("**/*", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/segmentation")
      return route.fulfill({
        contentType: "text/html",
        body: '<!DOCTYPE html><main class="newsletter-shell segmentation-home"></main>',
      });
    if (path.startsWith("/api/segment-lists") && request.method() !== "GET") {
      writes.push({ method: request.method(), path, body: request.postDataJSON() });
      if (request.method() === "DELETE") lists = lists.filter((list) => !path.endsWith("/" + list.id));
      return route.fulfill({ json: {} });
    }
    if (path === "/api/segment-lists") return route.fulfill({ json: { lists } });
    if (path === "/api/segment-lists/stats")
      return route.fulfill({ json: { stats: { totalContacts: 1000 } } });
    if (path === "/api/segment-lists/shop-contact-counts")
      return route.fulfill({ json: { counts: { downtown: 400, riverside: 200 } } });
    if (path === "/api/shops")
      return route.fulfill({
        json: {
          shops: [
            { id: "downtown", name: "Downtown", status: "active" },
            { id: "riverside", name: "Riverside", status: "active" },
          ],
        },
      });
    if (path === "/api/contact-tags")
      return route.fulfill({
        json: {
          tags: [
            { id: "vip", name: "VIP", color: "#8950ce", contactCount: 90 },
            { id: "regular", name: "Regular", color: "#3f995a", contactCount: 50 },
            { id: "local", name: "Local", color: null, contactCount: 10 },
          ],
        },
      });
    if (/^\/(images|fonts|locales)\//.test(path)) return route.fulfill({ path: "client/public" + path });
    return route.abort();
  });
  async function loadPage() {
    await page.goto("http://localhost/segmentation");
    await page.addStyleTag({ content: base.css });
    await page.addStyleTag({ content: outputFiles.find((f) => f.path.endsWith(".css"))!.text });
    await page.addScriptTag({ content: outputFiles.find((f) => f.path.endsWith(".js"))!.text });
  }
  await loadPage();

  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const list = page.getByRole("list", { name: "Segment Lists" });
  const names = list.locator(".sg-who button");
  const row = (name: string) => list.getByRole("listitem").filter({ hasText: name });
  const editor = page.getByRole("dialog", { name: /Segment List$/ });
  const picker = page.getByRole("dialog", { name: "Customer Segmentation" });

  // Rows name the tags and shops behind a segment and show its share of contacts.
  await row("VIP customers").getByText("Regular", { exact: true }).waitFor();
  assert.match(await row("VIP customers").innerText(), /VIP\s+Regular\s+\+1\s+140 contacts\s+14% of active contacts/);
  assert.match(await row("Both shops").innerText(), /Downtown\s+Riverside/);
  assert.match(await row("Preview guests").innerText(), /<1% of active contacts/);
  // A deleted tag has no name, so the row counts tags instead.
  assert.match(await row("Retired tag").innerText(), /1 selected tag/);

  await button("Tag-based 2").click();
  assert.deepEqual(await names.allInnerTexts(), ["VIP customers", "Retired tag"]);
  await page.getByPlaceholder("Search segments...").fill("news");
  await page.getByText("No segments found").waitFor();
  await button("Clear filters").click();
  assert.equal(await names.count(), segments.length);
  const sortBy = async (name: string) => {
    await page.getByRole("combobox", { name: "Sort segments" }).click();
    await page.getByRole("option", { name }).click();
  };
  await sortBy("Largest first");
  assert.deepEqual((await names.allInnerTexts()).slice(0, 3), ["Everyone", "Both shops", "VIP customers"]);
  await sortBy("Name (A–Z)");
  assert.equal(await names.first().innerText(), "Both shops");

  // Clicking anywhere on a row opens it.
  await row("VIP customers").locator(".sg-reach").click({ force: true });
  await editor.waitFor();
  assert.equal(await editor.getByLabel("Name *").inputValue(), "VIP customers");
  assert.equal(await editor.getByRole("button", { pressed: true }).innerText(), "Tag-based\n3 Selected Tags");
  // Choosing a type goes straight to its options. Cancelling keeps the saved criteria.
  await editor.getByRole("button", { name: /^Cross-Store/ }).click();
  await picker.getByRole("tab", { name: "Shops", selected: true }).waitFor();
  await picker.getByRole("button", { name: "Cancel" }).click();
  await picker.waitFor({ state: "detached" });
  assert.match(await editor.getByRole("button", { pressed: true }).innerText(), /^Tag-based/);
  await editor.getByRole("button", { name: /^All Customers/ }).click();
  await editor.getByRole("button", { name: "Save Changes" }).click();
  await editor.waitFor({ state: "detached" });
  assert.equal(writes[0].method + writes[0].path, "PATCH/api/segment-lists/1");
  assert.equal(writes[0].body.type, "all");
  assert.deepEqual(writes[0].body.selectedTagIds, []);

  await button("Actions for Both shops").click();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  await page.waitForFunction(() => !document.querySelector(".sg-more:disabled"));
  assert.equal(writes[1].body.name, "Both shops (Copy)");
  assert.equal(writes[1].body.isUniversal, true);
  assert.deepEqual(writes[1].body.selectedShopIds, ["downtown", "riverside"]);

  // Deleting the last segment of the filtered type falls back to all of them.
  await button("Selected Customers 1").click();
  await button("Actions for Preview guests").click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await editor.getByRole("button", { name: "Delete" }).click();
  await editor.waitFor({ state: "detached" });
  await row("Everyone").waitFor();
  assert.equal(writes[2].method, "DELETE");
  assert.equal(await names.count(), segments.length - 1);

  // One shop's contacts can't be compared with a segment that spans several.
  await page.evaluate(() => localStorage.setItem("shop", "downtown"));
  await loadPage();
  await row("Everyone").getByText(/of active contacts/).waitFor();
  assert.equal(await row("Both shops").getByText(/of active contacts/).count(), 0);
  await page.evaluate(() => localStorage.removeItem("shop"));

  for (const lang of ["en", "es"]) {
    await page.evaluate((l) => localStorage.setItem("preferred-language", l), lang);
    await loadPage();
    await page.locator(".sg-who button").first().waitFor();
    for (const width of [1440, 1100, 1000, 800, 640, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${lang} page overflows at ${width}`,
      );
      assert.ok(
        await page.locator(".sg-list > li").evaluateAll((rows) =>
          rows.every((el) => {
            const boxes = [...el.children]
              .filter((child) => child.checkVisibility())
              .map((child) => child.getBoundingClientRect());
            return boxes.every((a, i) =>
              boxes
                .slice(i + 1)
                .every(
                  (b) =>
                    a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1,
                ),
            );
          }),
        ),
        `${lang} row contents overlap at ${width}`,
      );
    }
  }

  // With no segments, choosing who to include starts a new one.
  await page.evaluate(() => localStorage.setItem("preferred-language", "en"));
  await page.setViewportSize({ width: 1440, height: 1000 });
  lists = [];
  await loadPage();
  await page.getByRole("heading", { name: "Create your first segment" }).waitFor();
  assert.equal(await page.locator(".ct-overview, .ct-toolbar").count(), 0);
  await button(/^Tag-based/).click();
  const save = picker.getByRole("button", { name: "Save Selection" });
  assert.ok(await save.isDisabled(), "an empty selection can be saved");
  await picker.getByRole("button", { name: /^VIP/ }).click();
  await save.click();
  await picker.waitFor({ state: "detached" });
  await editor.getByLabel("Name *").fill("Best customers");
  await editor.getByRole("button", { name: "Create Segment" }).click();
  await editor.waitFor({ state: "detached" });
  const created = writes.at(-1)!;
  assert.equal(created.method, "POST");
  assert.equal(created.body.name, "Best customers");
  assert.equal(created.body.type, "tags");
  assert.deepEqual(created.body.selectedTagIds, ["vip"]);
  assert.deepEqual(errors, []);
});
