// Run with node --import tsx --test tests/management-menu.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

const access = { "users.view": true, "shops.view": true, "billing.view": true, "billing.manage_subscription": true };

test("the management menu groups its pages into categories", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import i18n from "@/i18n";
      import { queryClient } from "@/lib/queryClient";
      import Management from "@/pages/management";
      import "@/components/newsletter/newsletter.css";
      window.i18n = i18n;
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={queryClient}><Management /></QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" },
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
    // The menu is what is tested, so each page is only its own file name.
    plugins: [{ name: "stub-pages", setup(b) {
      b.onResolve({ filter: /(pages|\.)\/(users|shops(\/.*)?|management-[a-z-]+)$/ }, args =>
        args.importer.endsWith("pages/management.tsx") ? { path: args.path.split("/pages/").pop()!.replace("./", ""), namespace: "page" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "page" }, args => ({
        loader: "tsx", resolveDir: process.cwd(),
        contents: `export const downloadContactsTemplate = () => {}; export default () => <p data-page>${args.path}</p>;`,
      }));
    } }],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());

  async function open(query: string, { role = "Owner", permissions = access as Record<string, boolean>, featureSet = "full", width = 1280, language = "en" } = {}) {
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    page.setDefaultTimeout(5000);
    const errors: Error[] = [];
    page.on("pageerror", error => errors.push(error));
    await page.route("**/*", route => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (request.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: '<!doctype html><main class="newsletter-shell"></main>' });
      if (/^\/(fonts|images|locales)\//.test(pathname)) return route.fulfill({ path: "client/public" + pathname });
      if (pathname.endsWith("/get-session")) return route.fulfill({ json: {
        session: { id: "s", userId: "u", token: "t", expiresAt: "2099-01-01T00:00:00.000Z" },
        user: { id: "u", role, tenantId: "team", email: "ava@example.org", firstName: "Ava", lastName: "Rios" },
      } });
      if (pathname === "/api/me/permissions") return route.fulfill({ json: { permissions } });
      if (pathname === "/api/subscription/tenant-plan") return route.fulfill({ json: { plan: { name: "Plus", featureSet } } });
      return route.fulfill({ status: 500, json: { message: "Not mocked" } });
    });
    await page.goto("http://localhost/management" + query);
    if (process.env.MENU_CSS) await page.addStyleTag({ path: process.env.MENU_CSS });
    for (const file of outputFiles) {
      if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
      if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
    }
    if (language !== "en") await page.evaluate(value => (window as any).i18n.changeLanguage(value), language);
    const shot = async (name: string) => {
      if (!process.env.SHOTS) return;
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    };
    return { page, errors, shot, categories: page.locator(".mg-categories button"), tabs: page.locator(".mg-tabs [role=tab]") };
  }

  await t.test("an owner reaches every page through its category", async () => {
    const { page, errors, shot, categories, tabs } = await open("");
    await page.getByRole("button", { name: "Users & Shops" }).waitFor();
    assert.deepEqual(await categories.allInnerTexts(), ["Account", "Users & Shops", "Email", "Contacts"]);
    const expected = {
      Account: ["Account Usage", "Activity Logs"],
      "Users & Shops": ["Users", "Shops", "Shop Tags"],
      Email: ["Email & Blog Design", "Email Sender", "Review & Send"],
      Contacts: ["Custom Fields", "Bulk Import"],
    };
    for (const [name, pages] of Object.entries(expected)) {
      await page.getByRole("button", { name, exact: true }).click();
      await page.getByRole("tab", { name: pages[0], exact: true, selected: true }).waitFor();
      assert.deepEqual(await tabs.allInnerTexts(), pages);
      await shot("menu-" + name.split(" ")[0].toLowerCase());
    }
    await page.getByRole("tab", { name: "Bulk Import" }).click();
    await page.getByText("management-bulk-import").waitFor();
    assert.equal(new URL(page.url()).search, "?tab=bulk-import");
    const menu = (await page.locator(".mg-menu").boundingBox())!;
    assert.ok(menu.height <= 46, `one slim row, got ${menu.height}px`);
    assert.deepEqual(errors, []);
    await page.close();
  });

  await t.test("existing links open their page inside the right category", async () => {
    for (const [query, category, tab] of [
      ["?tab=sender", "Email", "Email Sender"],
      ["?tab=blog-design", "Email", "Email & Blog Design"],
      ["?tab=shops&shop=main", "Users & Shops", "Shops"],
      ["?tab=activity-logs&entityType=user", "Account", "Activity Logs"],
    ]) {
      const { page } = await open(query);
      await page.getByRole("tab", { name: tab, exact: true, selected: true }).waitFor();
      assert.equal(await page.locator('.mg-categories [aria-pressed="true"]').innerText(), category);
      await page.close();
    }
  });

  await t.test("categories hold only what the person may open", async () => {
    const { page, categories, tabs } = await open("?tab=design", { role: "Employee", permissions: {}, featureSet: "light" });
    await page.getByRole("tab", { name: "Email & Blog Design", selected: true }).waitFor();
    await page.waitForFunction(() => document.querySelectorAll(".mg-tabs [role=tab]").length === 1);
    assert.deepEqual(await categories.allInnerTexts(), ["Account", "Email", "Contacts"]);
    assert.deepEqual(await tabs.allInnerTexts(), ["Email & Blog Design"]);
    await page.close();
  });

  await t.test("the row fits down to its breakpoint, in both languages", async () => {
    for (const language of ["en", "es"]) for (const width of [960, 1040, 1280]) {
      const { page, shot, categories } = await open("?tab=design", { width, language });
      await page.locator(".mg-categories button").nth(3).waitFor({ state: "attached" });
      if (language === "es") await page.getByText("Usuarios y tiendas").first().waitFor({ state: "attached" });
      const room = await page.locator(".mg-sections").evaluate(element => element.clientWidth);
      assert.ok(await page.locator(".mg-menu").isVisible(), `the row should show at ${width}px (${room}px of room)`);
      for (const index of [0, 1, 3, 2]) {
        await categories.nth(index).click();
        const over = await page.locator(".mg-menu").evaluate(menu => menu.scrollWidth - menu.clientWidth);
        assert.ok(over <= 0, `${language} ${width} category ${index} overflows by ${over}px of ${room}px`);
      }
      await shot(`menu-${language}-${width}`);
      await page.close();
    }
  });

  await t.test("on a phone the picker lists the pages under their category", async () => {
    const { page, shot } = await open("?tab=tags", { width: 390 });
    const picker = page.getByRole("combobox", { name: "Management" });
    await picker.waitFor();
    assert.equal(await page.locator(".mg-menu").isVisible(), false);
    await page.waitForFunction(() => document.querySelector(".mg-picker")?.textContent === "Shop Tags");
    await picker.click();
    await page.getByRole("group", { name: "Contacts" }).getByRole("option", { name: "Bulk Import" }).waitFor();
    assert.equal(await page.getByRole("option").count(), 10);
    await shot("menu-phone");
    await page.getByRole("option", { name: "Email Sender" }).click();
    await page.getByText("management-sender").waitFor();
    await page.close();
  });
});
