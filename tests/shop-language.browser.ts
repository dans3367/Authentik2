// Run with node --import tsx --test tests/shop-language.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("shop forms save, reload and clear a content language independently of the dashboard", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import "@/i18n";
      import NewShop from "@/pages/shops/new";
      import EditShop from "@/pages/shops/$id.edit";
      const Page = location.search.includes("view=edit") ? EditShop : NewShop;
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={new QueryClient()}>
          <Page />
        </QueryClientProvider></Provider>);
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
  const page = await browser.newPage({ locale: "en-US" });
  page.setDefaultTimeout(5000);
  let shop: any;
  const errors: Error[] = [];
  page.on("pageerror", e => errors.push(e));
  await page.route("**/*", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/management") return route.fulfill({ contentType: "text/html", body: "<!doctype html><main></main>" });
    if (path.endsWith("/get-session")) return route.fulfill({ json: {
      session: { id: "s", userId: "u", token: "t", expiresAt: "2099-01-01T00:00:00.000Z" },
      user: { id: "u", tenantId: "t", email: "user@example.org", name: "User" },
    } });
    if (path === "/api/shops/managers/list") return route.fulfill({ json: [] });
    if (path === "/api/shops/paris" && request.method() === "GET") return route.fulfill({ json: { shop } });
    if (path === "/api/shops" || path === "/api/shops/paris") {
      shop = { id: "paris", isActive: true, ...request.postDataJSON() };
      return route.fulfill({ json: shop });
    }
    return route.fulfill({ json: {} });
  });
  async function open(query: string) {
    await page.goto("http://localhost/management?tab=shops&shop=" + query);
    for (const file of outputFiles) {
      if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
    }
  }
  const picker = page.getByTestId("select-shop-language");
  async function selectAndSave(label: string, method: string) {
    await picker.click();
    await page.getByRole("option", { name: label, exact: true }).click();
    const sent = page.waitForRequest(req => req.method() === method && req.url().includes("/api/shops"));
    await page.getByTestId("button-submit").click();
    return (await sent).postDataJSON().language;
  }
  await open("new");
  await page.getByTestId("input-shop-name").fill("Paris");
  await page.getByTestId("input-phone").fill("4155550134");
  await page.getByTestId("input-email").fill("shop@example.org");
  assert.equal(await picker.textContent(), "Company default");
  assert.equal(await selectAndSave("French", "POST"), "fr");
  await open("paris&view=edit");
  await picker.getByText("French").waitFor();
  assert.equal(await selectAndSave("English", "PUT"), "en");
  await open("paris&view=edit");
  await picker.getByText("English").waitFor();
  assert.equal(await selectAndSave("Company default", "PUT"), null);
  assert.deepEqual(errors, []);
});

test("ideas and drafts follow the selected shop, including a saved draft opened from All Shops", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { Route } from "wouter";
      import { store } from "@/store";
      import { setSelectedShop } from "@/store/shopSlice";
      import "@/i18n";
      import Newsletter from "@/pages/newsletter/create";
      import { EditorPickerModal } from "@/components/EditorPickerModal";
      window.selectShop = id => store.dispatch(setSelectedShop(id));
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={new QueryClient()}>
          <Route path="/newsletter"><EditorPickerModal open onOpenChange={()=>{}} /></Route>
          <Route path="/newsletter/create/:id?"><Newsletter /></Route>
        </QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" },
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: "en-US", viewport: { width: 1400, height: 950 } });
  page.setDefaultTimeout(5000);
  const france = "11111111-1111-4111-8111-111111111111";
  const usa = "22222222-2222-4222-8222-222222222222";
  const requests: string[] = [];
  const draft = { title: "Bonjour", subject: "Bienvenue", html: "<p>Bienvenue !</p>" };
  await page.route("**/*", route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/newsletter")) return route.fulfill({ contentType: "text/html", body: "<!doctype html><main></main>" });
    if (path === "/api/shops") return route.fulfill({ json: { shops: [
      { id: france, name: "Paris", language: "fr", status: "active" },
      { id: usa, name: "Seattle", language: "en", status: "active" },
    ] } });
    if (path === "/api/newsletters/saved") return route.fulfill({ json: { newsletter: {
      ...draft, id: "saved", shopId: france, status: "draft", puckData: JSON.stringify({ editor: "v3", html: draft.html }),
    } } });
    if (path.startsWith("/api/newsletters/ai/")) {
      requests.push(request.headers()["x-shop-id"]);
      if (path.endsWith("/ideas")) return route.fulfill({ json: {
        id: 1, createdAt: new Date().toISOString(), ideas: Array.from({ length: 5 }, (_, i) => ({
          kind: "newsletter", title: "Bonjour " + i, hook: "Notre équipe", prompt: "Présentez notre boutique.",
        })),
      } });
      return route.fulfill({ json: draft });
    }
    return route.fulfill({ json: {} });
  });
  async function open(path: string) {
    await page.goto("http://localhost" + path);
    for (const file of outputFiles) {
      if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
    }
  }
  await open("/newsletter");
  await page.getByRole("button", { name: /Paris.*French/ }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByText("Paris · French").waitFor();
  await page.getByTestId("editor-picker-v3").click();
  await page.getByRole("button", { name: "Suggest more" }).click();
  await page.getByRole("menuitem", { name: "Newsletter" }).click();
  await page.getByText("Bonjour 0").waitFor();
  await page.evaluate(id => (window as any).selectShop(id), usa);
  await page.getByText("Bonjour 0").waitFor({ state: "detached" });
  await page.getByLabel("Newsletter idea", { exact: true }).fill("Introduce our shop");
  await page.getByRole("button", { name: "Create newsletter" }).click();
  await page.getByLabel("Revision instructions").waitFor();
  await page.evaluate(() => (window as any).selectShop(null));
  await open("/newsletter/create/saved");
  await page.getByLabel("Revision instructions").fill("Make it shorter");
  const finished = page.waitForResponse(r => r.url().endsWith("/ai/editor-v3"));
  await page.getByRole("button", { name: "Apply changes" }).click();
  await finished;
  assert.deepEqual(requests, [france, usa, france]);
});
