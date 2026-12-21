// Run with node --import tsx --test tests/shops-single.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("plans that cover one shop show it for editing, with an upgrade card", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import "@/i18n";
      import { getQueryFn } from "@/lib/queryClient";
      import Shops from "@/pages/shops";
      const client = new QueryClient({ defaultOptions: { queries: { queryFn: getQueryFn({ on401: "throw" }) } } });
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={client}><Shops /></QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    loader: { ".svg": "empty", ".png": "empty" },
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
    plugins: [{ name: "shop-permissions", setup(b) {
      b.onResolve({ filter: /hooks\/usePermissions$/ }, () => ({ path: "permissions", namespace: "mock" }));
      b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
        contents: "export const usePermissions = () => ({ hasPermission: () => true });",
      }));
    } }],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());

  for (const [planName, maxShops] of [["Light Plan", 0], ["Basic Plan", 0], ["Solo Plan", 1], ["Plus Plan", 3]] as const) {
    const page = await browser.newPage({ locale: "en-US" });
    page.setDefaultTimeout(5000);
    const errors: Error[] = [];
    page.on("pageerror", e => errors.push(e));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.pathname === "/management") return route.fulfill({ contentType: "text/html", body: "<!doctype html><main class='management-page nl-page'></main>" });
      if (url.pathname === "/api/subscription/tenant-plan") return route.fulfill({ json: { plan: { name: planName, maxShops }, usage: {} } });
      if (url.pathname === "/api/shops") {
        // The server only lists the default shop on plans without shops when asked this way
        assert.equal(url.searchParams.get("includeSuspended"), "true");
        return route.fulfill({ json: {
          shops: [
            // As after a downgrade: the newer shop is locked on plans that cover one
            { id: "second", name: "Second Street", status: "active", phone: "", manager: null, suspendedByDowngrade: maxShops <= 1 },
            { id: "main", name: "Main Street", isDefault: true, status: "active", city: "Austin", email: "shop@example.org", phone: "", manager: null },
          ],
          stats: { totalShops: 2, activeShops: 1, shopsByCategory: {} },
          limits: { currentShops: 1, maxShops, canAddShop: maxShops > 1, planName },
        } });
      }
      return route.fulfill({ json: {} });
    });
    await page.goto("http://localhost/management?tab=shops");
    for (const file of outputFiles) {
      if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
      if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
    }
    const table = page.locator(".mu-table");
    await table.getByText("Main Street").waitFor();
    const card = page.getByTestId("card-more-shops");
    const single = maxShops <= 1;
    assert.equal(await card.count(), single ? 1 : 0, planName);
    assert.equal(await page.locator(".mu-summary").count(), single ? 0 : 1, planName);
    if (single) {
      assert.match(await card.innerText(), new RegExp(`Have more shops to manage\\?[^]*${planName}`));
      assert.equal(await card.getByRole("link").getAttribute("href"), "/profile?tab=subscription");
    }
    assert.equal(await page.getByText("Add Shop", { exact: true }).count(), maxShops === 0 ? 0 : 1, planName);
    // The main shop comes first, and can be edited but never deleted
    assert.match(await table.locator("tbody tr").first().innerText(), /Main Street/);
    await table.getByRole("button", { name: "Open menu" }).first().click();
    assert.equal(await page.getByRole("menuitem", { name: "Edit" }).getAttribute("href"), "/management?tab=shops&shop=main&view=edit");
    assert.equal(await page.getByRole("menuitem", { name: "Delete" }).count(), 0, planName);
    await page.keyboard.press("Escape");
    await table.getByRole("button", { name: "Open menu" }).last().click();
    assert.equal(await page.getByRole("menuitem", { name: "Edit" }).count(), single ? 0 : 1, planName);
    assert.equal(await page.getByRole("menuitem", { name: "Delete" }).count(), maxShops === 0 ? 0 : 1, planName);
    await page.keyboard.press("Escape");
    if (process.env.SHOTS) {
      await page.screenshot({ path: `${process.env.SHOTS}/${planName}.png` });
      await page.setViewportSize({ width: 390, height: 800 });
      await page.screenshot({ path: `${process.env.SHOTS}/${planName}-mobile.png`, fullPage: true });
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
});
