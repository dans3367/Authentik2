// Run with node --import tsx --test tests/shops-single.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

const bundle = async (screen = "shops") => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import "@/i18n";
      import { getQueryFn } from "@/lib/queryClient";
      import Shops from "@/pages/${screen}";
      const client = new QueryClient({ defaultOptions: { queries: { queryFn: getQueryFn({ on401: "throw" }), retry: false } } });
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
        contents: `export const usePermissions = () => ({
          hasPermission: () => true,
          permissions: { "billing.view": true, "billing.manage_subscription": true },
        });`,
      }));
    } }],
  });
  return outputFiles;
};

test("plans that cover one shop show it for editing, with an upgrade card", async t => {
  const outputFiles = await bundle();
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
    const list = page.getByRole("list", { name: "Shops" });
    const rows = list.getByRole("listitem");
    await list.getByText("Main Street").waitFor();
    const card = page.getByTestId("card-more-shops");
    const single = maxShops <= 1;
    assert.equal(await card.count(), single ? 1 : 0, planName);
    assert.equal(await page.getByTestId("shop-slots").count(), single ? 0 : 1, planName);
    if (single) {
      assert.match(await card.innerText(), new RegExp(`Have more shops to manage\\?[^]*${planName}`));
      assert.equal(await card.getByRole("link").getAttribute("href"), "/company?tab=subscription");
    }
    // Full plans offer the upgrade instead of a button that cannot add anything
    assert.equal(await page.getByText("Add Shop", { exact: true }).count(), single ? 0 : 1, planName);
    // The main shop comes first, and can be edited but never deleted
    assert.match(await rows.first().innerText(), /Main Street\s+Main shop/);
    assert.match(await rows.last().innerText(), single ? /Locked/ : /Active/);
    await page.getByRole("button", { name: "Actions for Main Street" }).click();
    assert.equal(await page.getByRole("menuitem", { name: "Edit" }).getAttribute("href"), "/management?tab=shops&shop=main&view=edit");
    assert.equal(await page.getByRole("menuitem", { name: "Delete" }).count(), 0, planName);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Actions for Second Street" }).click();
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

test("shops can be searched, filtered, opened and deleted by name", async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: "en-US", viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", e => errors.push(e));
  // More than one page of 100, with only the last page holding Dallas
  let shops = Array.from({ length: 103 }, (_, i) => ({
    id: `s${i}`, name: `Branch ${i}`, status: i === 1 ? "inactive" : "active", category: i === 2 ? "cafe" : "retail",
    city: i === 102 ? "Dallas" : "Austin", state: "TX", email: `s${i}@example.org`, phone: i === 3 ? "+15125550142" : "",
    isDefault: i === 0, manager: i === 4 ? { firstName: "Maya", lastName: "Lopez", email: "maya@example.org" } : null,
  }));
  const writes: string[] = [];
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/management") return route.fulfill({ contentType: "text/html", body: "<!doctype html><main class='management-page newsletter-shell nl-page'></main>" });
    if (url.pathname === "/api/subscription/tenant-plan") return route.fulfill({ json: { plan: { name: "Pro Plan", maxShops: null }, usage: {} } });
    if (url.pathname.startsWith("/api/shops") && request.method() !== "GET") {
      writes.push(`${request.method()} ${url.pathname}`);
      if (request.method() === "DELETE") shops = shops.filter(shop => !url.pathname.endsWith(`/${shop.id}`));
      return route.fulfill({ json: {} });
    }
    if (url.pathname === "/api/shops") {
      const limit = Number(url.searchParams.get("limit") ?? 50);
      const start = (Number(url.searchParams.get("page") ?? 1) - 1) * limit;
      return route.fulfill({ json: {
        shops: shops.slice(start, start + limit),
        pagination: { pages: Math.ceil(shops.length / limit) },
        limits: { currentShops: shops.length, maxShops: null, canAddShop: true, planName: "Pro Plan" },
      } });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto("http://localhost/management?tab=shops");
  for (const file of await bundle()) {
    if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
    if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
  }
  const rows = page.getByRole("list", { name: "Shops" }).getByRole("listitem");
  const search = page.getByRole("searchbox");
  const names = () => rows.locator("h3 a").allInnerTexts();
  const status = (name: RegExp) => page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name });
  await rows.first().waitFor();
  assert.equal(await rows.count(), 103);

  // City, manager and a phone number however it is typed
  for (const [term, name] of [["dallas", "Branch 102"], ["maya lopez", "Branch 4"], ["(512) 555-01", "Branch 3"]]) {
    await search.fill(term);
    assert.deepEqual(await names(), [name], term);
  }
  assert.match(await status(/^All/).innerText(), /1$/);
  assert.match(await page.getByTestId("shop-slots").innerText(), /103/); // Searching does not change what the plan holds
  await search.fill("nowhere");
  await page.getByRole("button", { name: "Clear filters" }).click();
  assert.equal(await rows.count(), 103);

  await page.getByRole("combobox", { name: "Filter by category" }).click();
  await page.getByRole("option", { name: "Café" }).click();
  assert.deepEqual(await names(), ["Branch 2"]);
  await page.getByRole("combobox", { name: "Filter by category" }).click();
  await page.getByRole("option", { name: "All Categories" }).click();
  await status(/^Inactive/).click();
  assert.deepEqual(await names(), ["Branch 1"]);
  await page.getByRole("button", { name: "Actions for Branch 1" }).click();
  await page.getByRole("menuitem", { name: "Set as active" }).click();
  await page.getByRole("button", { name: "Actions for Branch 1" }).click();
  await page.getByRole("menuitem", { name: "Delete Shop" }).click();
  const dialog = page.getByRole("alertdialog");
  assert.match(await dialog.innerText(), /delete Branch 1\?/);
  await dialog.getByRole("button", { name: "Delete" }).click();
  // Its filter goes with the last inactive shop
  await page.waitForFunction(() => document.querySelectorAll(".ms-list li").length === 102);
  assert.deepEqual(writes, ["PATCH /api/shops/s1/toggle-status", "DELETE /api/shops/s1"]);

  // Anywhere on a row opens the shop
  await rows.first().click({ position: { x: 500, y: 12 } });
  assert.equal(new URL(page.url()).search, "?tab=shops&shop=s0");
  assert.deepEqual(errors, []);
});

test("a shop's page shows its details, and tells a failed load from a missing shop", async t => {
  const outputFiles = await bundle("shops/$id");
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: "en-US", timezoneId: "UTC", viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date("2026-12-24T12:00:00Z")); // a Thursday
  const errors: Error[] = [];
  page.on("pageerror", e => errors.push(e));
  const hours = (close: string) => JSON.stringify({ thursday: { open: "09:00", close }, friday: { open: "09:00", close: "18:00" }, sunday: { closed: true } });
  const base = { id: "main", name: "Main Street", status: "active", country: "United States", createdAt: "2026-03-14T15:00:00Z", updatedAt: "2026-03-14T15:00:00Z", manager: null };
  let status = 200;
  let shop: any;
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/management") return route.fulfill({ contentType: "text/html", body: "<!doctype html><main class='management-page nl-page'></main>" });
    if (url.pathname === "/api/shops/main") return route.fulfill({ status, json: status === 200 ? { shop } : { message: "no" } });
    if (url.pathname.startsWith("/api/activity-logs")) return route.fulfill({ json: {
      logs: [{ id: "l", entityType: "shop", entityId: "main", activityType: "updated", createdAt: "2026-12-20T12:00:00Z", user: { email: "o@example.org" },
        changes: { operatingHours: { old: hours("18:00"), new: hours("20:30") } } }],
      pagination: { limit: 5, offset: 0, total: 1, hasMore: false },
    } });
    return route.fulfill({ json: {} });
  });
  async function open() {
    await page.goto("http://localhost/management?tab=shops&shop=main");
    for (const file of outputFiles) {
      if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
      if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
    }
  }

  shop = { ...base, isDefault: true, category: "retail", address: "1 Main St", city: "Austin", state: "TX", zipCode: "78701",
    phone: "+15125550142", email: "shop@example.org", website: "example.org", operatingHours: hours("20:30") };
  await open();
  await page.getByRole("heading", { level: 1, name: "Main Street Main shop" }).waitFor();
  await page.getByText("Retail Store").waitFor();
  const href = (text: string) => page.getByRole("link", { name: text }).getAttribute("href");
  assert.equal(await href("+1 512 555 0142"), "tel:+15125550142");
  assert.equal(await href("shop@example.org"), "mailto:shop@example.org");
  assert.equal(await page.getByRole("link", { name: "example.org", exact: true }).getAttribute("href"), "https://example.org");
  assert.match((await href("1 Main St"))!, /query=1%20Main%20St%2C%20Austin%2C%20TX%2078701%2C%20United%20States$/);
  const week = page.getByRole("region", { name: "Operating Hours" });
  assert.match(await week.innerText(), /Monday\s+Not specified[^]*Thursday\s*Today\s+9:00\sAM – 8:30\sPM[^]*Sunday\s+Closed/);
  // Only the day that changed, not the JSON of the whole week
  await page.getByRole("button", { name: "View 1 change" }).click();
  await page.getByText(/^Thursday 9:00\sAM – 8:30\sPM$/).waitFor();
  assert.equal(await page.getByText("monday", { exact: false }).count(), 1);

  // A script saved as the website must never become a link that runs
  shop = { ...base, website: "javascript:alert(1)" };
  await open();
  await page.getByRole("link", { name: "Add · Address" }).waitFor();
  assert.match((await page.getByRole("link", { name: "javascript:alert(1)" }).getAttribute("href"))!, /^https:\/\//);

  shop = { ...base, suspendedByDowngrade: true };
  await open();
  await page.getByText("Locked", { exact: true }).waitFor();
  assert.equal(await page.getByRole("link", { name: /Edit Shop|Add/ }).count(), 0);

  status = 404;
  await open();
  await page.getByText("Shop not found").waitFor();
  status = 500;
  await open();
  await page.getByText("Couldn’t load this shop.").waitFor();
  status = 200;
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("heading", { level: 1, name: "Main Street" }).waitFor();
  assert.deepEqual(errors, []);
});

test("editing a shop keeps opening hours that differ from the defaults", async t => {
  const outputFiles = await bundle("shops/$id.edit");
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: "en-US" });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", e => errors.push(e));
  const hours = {
    monday: { open: "09:00", close: "18:00" }, tuesday: { open: "07:30", close: "18:00" }, wednesday: { open: "09:00", close: "18:00" },
    thursday: { open: "09:00", close: "20:30" }, friday: { closed: true }, saturday: { open: "10:00", close: "16:00" }, sunday: { open: "12:00", close: "15:00" },
  };
  await page.route("**/*", route => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/management") return route.fulfill({ contentType: "text/html", body: "<!doctype html><main></main>" });
    if (pathname.endsWith("/get-session")) return route.fulfill({ json: {
      session: { id: "s", userId: "u", token: "t", expiresAt: "2099-01-01T00:00:00.000Z" },
      user: { id: "u", tenantId: "t", email: "user@example.org", name: "User" },
    } });
    if (pathname === "/api/shops/managers/list") return route.fulfill({ json: [] });
    if (pathname === "/api/shops/main") return route.fulfill({ json: { shop: {
      id: "main", name: "Main Street", status: "active", isActive: true, country: "United States",
      phone: "+14155550134", email: "shop@example.org", operatingHours: JSON.stringify(hours),
    } } });
    return route.fulfill({ json: {} });
  });
  await page.goto("http://localhost/management?tab=shops&shop=main&view=edit");
  for (const file of outputFiles) if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
  await page.getByTestId("input-thursday-close").getByText("8:30 PM").waitFor();
  const sent = page.waitForRequest(r => r.method() === "PUT");
  await page.getByTestId("button-submit").click();
  assert.deepEqual(JSON.parse((await sent).postDataJSON().operatingHours), hours);
  assert.deepEqual(errors, []);
});
