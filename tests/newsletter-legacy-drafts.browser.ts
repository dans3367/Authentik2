// node --import tsx --test tests/newsletter-legacy-drafts.browser.ts
import assert from "node:assert/strict";
process.env.R2_PUBLIC_URL = "https://assets.example.org";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import { readEditorDocument, renderNewsletterV1 } from "../server/utils/newsletterV1";

const image = (src: string) => `<div class="notion-resizable-image-wrapper" style="text-align: left; margin: 8px 0;"><img src="${src}" alt="Photo"></div>`;
const body = '<h1>Autumn news</h1><p>Hi <span data-type="handlebar-variable" data-variable="first_name">{{first_name}}</span></p>' +
  image("https://assets.example.org/newsletter-images/tenant/photo-1") + image("https://cdn.example.org/shop.png") +
  '<p><a href="https://example.org/sale"><img src="https://cdn.example.org/sale.png"></a></p><p>See you soon</p>';
const drafts: Record<string, object> = {
  notion: { puckData: JSON.stringify({ notionHtml: body }), content: "" },
  stock: { puckData: null, content: image("https://images.unsplash.com/photo-1") + "<p>Keep this text</p>" },
  classic: { puckData: '{"root":{"props":{}},"content":[]}', content: body },
  old: { puckData: null, content: "Only plain text" },
  empty: { puckData: JSON.stringify({ notionHtml: "" }), content: "" },
  huge: { puckData: JSON.stringify({ notionHtml: `<p>${"a".repeat(65_000)}</p>` }), content: "" },
};

test("drafts from retired editors open in v1 and keep their content", async t => {
  const bundle = await build({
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
        </QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" },
    external: ["/fonts/*", "/images/*", "@/components/newsletter/editor-v2/NewsletterEditor"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  page.setDefaultTimeout(5000);
  const errors: Error[] = [];
  page.on("pageerror", e => errors.push(e));
  let saved: any;
  await page.route("**/*", route => {
    const { pathname } = new URL(route.request().url());
    if (pathname.startsWith("/newsletter/create/")) {
      return route.fulfill({ contentType: "text/html", body: "<!DOCTYPE html><main></main>" });
    }
    if (pathname.startsWith("/api/newsletters/")) {
      const id = pathname.split("/").pop()!;
      if (route.request().method() === "PUT") saved = route.request().postDataJSON();
      return route.fulfill({ json: { id, newsletter: { id, title: "Draft", subject: "Draft", status: "draft", ...drafts[id] } } });
    }
    return route.fulfill({ json: {} });
  });
  const open = async (id: string) => {
    saved = undefined;
    await page.goto("http://localhost/newsletter/create/" + id);
    for (const file of bundle.outputFiles) {
      if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
      else await page.addScriptTag({ content: file.text });
    }
  };
  const save = async () => {
    await Promise.all([page.waitForResponse(r => r.request().method() === "PUT"), page.getByTestId("button-save-draft").click()]);
    const doc = readEditorDocument(saved.puckData);
    assert.ok(doc?.editor === "v1");
    return doc;
  };

  for (const id of ["notion", "classic"]) {
    await open(id);
    await page.frameLocator('iframe[title="Newsletter body"]').getByText("Autumn news").waitFor();
    assert.equal(saved, undefined);
    const html = await renderNewsletterV1(await save());
    assert.match(html, /Autumn news.*\{\{first_name\}\}.*assets\.example\.org\/newsletter-images\/tenant\/photo-1.*cdn\.example\.org\/shop\.png.*href="https:\/\/example\.org\/sale".*cdn\.example\.org\/sale\.png.*See you soon/s);
    assert.doesNotMatch(html, /data-v1-block/);
  }

  await open("stock");
  await page.frameLocator('iframe[title="Newsletter body"]').getByText("Keep this text").waitFor();
  assert.equal(saved, undefined);
  const stockHtml = await renderNewsletterV1(await save());
  assert.match(stockHtml, /replace-stock-photo\.svg.*Keep this text/s);
  assert.doesNotMatch(stockHtml, /unsplash/);

  await open("old");
  await page.frameLocator('iframe[title="Newsletter body"]').getByText("Only plain text").waitFor();
  assert.match(await renderNewsletterV1(await save()), /Only plain text/);

  await open("empty");
  assert.deepEqual((await save()).order, []);

  // A draft that can't be converted is reported, never overwritten.
  await open("huge");
  await page.getByRole("alert").getByText("Your saved newsletter is unchanged").waitFor();
  assert.equal(await page.getByTestId("button-save-draft").count(), 0);
  assert.equal(saved, undefined);
  assert.deepEqual(errors, []);
});
