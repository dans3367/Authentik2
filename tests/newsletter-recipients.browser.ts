// Run with node --import tsx --test tests/newsletter-recipients.browser.ts
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

test("newsletter audience selection, paging, search and review", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { useState } from "react";
      import { createRoot } from "react-dom/client";
      import { QueryClientProvider } from "@tanstack/react-query";
      import { queryClient } from "@/lib/queryClient";
      import i18n from "./client/src/i18n";
      window.i18n = i18n;
      import "./client/src/components/newsletter/newsletter.css";
      import { SendNewsletterWizardModal } from "@/components/SendNewsletterWizardModal";
      function Draft() {
        const [reactionsEnabled, onReactionsEnabledChange] = useState(true);
        const [publishToBlog, onPublishToBlogChange] = useState(true);
        return <SendNewsletterWizardModal isOpen newsletterId="draft" onClose={()=>{}}
          {...{reactionsEnabled, onReactionsEnabledChange, publishToBlog, onPublishToBlogChange}}
          newsletterTitle="Community garden planting day newsletter" />;
      }
      createRoot(document.querySelector("main")).render(
        <QueryClientProvider client={queryClient}>
          <Draft />
        </QueryClientProvider>
      );
    `, resolveDir: process.cwd(), loader: "tsx" },
    jsx: "automatic", bundle: true, write: false, outdir: "dist", external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "wizard-fixtures", setup(b) {
      b.onResolve({ filter: /^@\/(lib\/queryClient|hooks\/useLanguage|store)$/ }, () => ({ path: "fixtures", namespace: "test" }));
      b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
        contents: `
          import { QueryClient } from "@tanstack/react-query";
          export { useTranslation as useLanguage } from "react-i18next";
          export const queryClient = new QueryClient({defaultOptions:{queries:{retry:false}}});
          export const useAppSelector = () => null;
          export const apiRequest = async (method, url, body, options) => {
            const response = await fetch(url, {method, ...options, body: JSON.stringify(body)});
            if (!response.ok) throw Error(response.statusText);
            return response;
          };
        `, resolveDir: process.cwd(),
      }));
    } }],
  });
  const styles = await postcss([tailwindcss({ config: "./tailwind.config.ts" })])
    .process(await readFile("client/src/index.css", "utf8"), { from: "client/src/index.css" });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1339, height: 755 } });
  page.setDefaultTimeout(5000);
  const lists = [
    { id: "1", type: "selected", name: "Red Velvet", contactCount: 3 },
    { id: "2", type: "selected", name: "3 shops", description: "3 shops included", contactCount: 15 },
    { id: "3", type: "all", name: "4", description: "4", contactCount: 8 },
    { id: "4", type: "tags", name: "Garden volunteers", contactCount: 1 },
    { id: "5", type: "selected", name: "New subscribers", contactCount: 0 },
  ];
  const contacts = Array.from({length: 26}, (_, i) => ({
    id: String(i), firstName: ["Sophia", "James", "Maya", "Alex", "Sam"][i % 5],
    lastName: i === 25 ? "Gardner" : ["Rodriguez", "Lee", "Chen", "Smith", "Baker"][i % 5],
    email: `contact${i}@example.org`,
  }));
  const updates: unknown[] = [];
  let failFirstLoad = true;
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><main></main>" });
    if (url.pathname === "/locales/es/translation.json") return route.fulfill({ path: "client/public/locales/es/translation.json" });
    if (url.pathname.startsWith("/fonts/jakarta/")) return route.fulfill({ path: "client/public" + url.pathname });
    if (url.pathname === "/api/segment-lists") {
      if (failFirstLoad) {
        failFirstLoad = false;
        return route.fulfill({ status: 503 });
      }
      return route.fulfill({ json: { lists } });
    }
    if (url.pathname === "/api/contact-tags") return route.fulfill({ json: { tags: [
      { id: "none", name: "Unused", contactCount: 0 },
      { id: "one", name: "Local", color: "#aec", contactCount: 3 },
      { id: "two", name: "Volunteers", color: "#eab", contactCount: 2 },
    ] } });
    if (url.pathname === "/api/email-contacts") {
      if (url.searchParams.has("statsOnly")) return route.fulfill({ json: { stats: { activeContacts: 26 } } });
      const search = url.searchParams.get("search");
      const filtered = contacts.filter(c => !search || `${c.firstName} ${c.lastName}`.toLowerCase().includes(search));
      const start = (Number(url.searchParams.get("page")) - 1) * 25;
      return route.fulfill({ json: { contacts: filtered.slice(start, start + 25), pagination: { pages: Math.ceil(filtered.length / 25) } } });
    }
    if (route.request().method() !== "GET") updates.push(route.request().postDataJSON());
    return route.fulfill({ json: { passed: true } });
  });
  await page.goto("http://localhost/");
  await page.addStyleTag({ content: styles.css + outputFiles.find(f => f.path.endsWith(".css"))!.text });
  await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith(".js"))!.text });
  const dialog = page.getByRole("dialog");
  const next = page.getByTestId("button-continue-wizard");
  const back = page.getByTestId("button-back-to-step1");
  const summary = page.getByTestId("text-recipient-count");
  await page.getByRole("alert").waitFor();
  assert.ok(await next.isDisabled());
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByText("Red Velvet").waitFor();
  assert.ok(await next.isDisabled());
  assert.ok(await page.getByRole("radio", { name: /New subscribers/ }).isDisabled());
  await page.getByTestId("input-search-segments").fill("none");
  await page.getByText("No segments found").waitFor();
  await page.getByRole("button", { name: "Clear search" }).last().click();
  await page.getByRole("radio", { name: /Red Velvet/ }).press("Space");
  await page.keyboard.press("ArrowDown");
  assert.ok(await page.getByRole("radio", {name: /3 shops/}).isChecked());
  await next.click();
  await summary.waitFor();
  assert.equal(await summary.textContent(), "15 recipients");
  await back.click();
  await page.getByText("Custom selection").click();
  await page.getByText("contact0@example.org").waitFor();
  assert.ok(await next.isDisabled());
  await page.getByRole("checkbox", {name: /contact0@example.org/}).press("Space");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByText("Sophia Gardner").click();
  await page.getByTestId("input-search-customers").fill("James Lee");
  await page.getByText("James Lee").first().waitFor();
  await page.getByRole("button", { name: "Select all" }).click();
  await next.click();
  await summary.waitFor();
  assert.equal(await summary.textContent(), "7 recipients");
  await back.click();

  await page.setViewportSize({ width: 375, height: 667 });
  await page.getByText("Tags", {exact:true}).click();
  await page.getByText("Volunteers", {exact:true}).waitFor();
  assert.ok(await next.isDisabled());
  assert.ok(await page.getByRole("checkbox", {name: /Unused/}).isDisabled());
  await page.getByText("Volunteers", {exact:true}).click();
  await next.click();
  await summary.waitFor();
  assert.equal(await summary.textContent(), "1 tag selected");
  await page.getByTestId("button-schedule-send").click();
  await page.getByLabel("Date", {exact:true}).waitFor();
  assert.ok(await page.getByTestId("button-confirm-schedule").isDisabled());
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await back.click();
  await page.getByText("Everyone").click();
  await page.getByText("All active contacts", { exact: true }).waitFor();
  await next.click();
  await summary.waitFor();
  assert.equal(await summary.textContent(), "26 recipients");
  await back.click();
  await page.getByText("Saved segments").click();
  assert.ok(await page.getByRole("radio", {name: /3 shops/}).isChecked());
  await page.getByText("Custom selection").click();
  await page.getByText("Contacts", { exact: true }).click();
  await page.getByText("contact0@example.org").waitFor();
  await page.evaluate(async () => {
    document.documentElement.classList.add("dark");
    await (window as any).i18n.changeLanguage("es");
  });
  await page.getByText("Segmentos guardados").waitFor();
  await page.setViewportSize({ width: 320, height: 568 });
  const clear = await page.getByRole("button", {name: "Limpiar"}).boundingBox();
  const results = await page.locator(".recipient-results").boundingBox();
  assert.ok(clear && results && clear.y + clear.height <= results.y);
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 375, height: 667 });
  await page.getByText("Segmentos guardados").click();
  await page.getByText("Selección manual").click();
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await next.click();
  await page.getByTestId("toggle-publish-to-blog").click();
  await page.getByTestId("button-send-later").click();
  await page.waitForURL("**/newsletter");
  assert.deepEqual(updates, [{ recipientType: "selected", selectedContactIds: ["0","25","1","6","11","16","21"],
    selectedTagIds: [], status: "ready_to_send", reactionsEnabled: true, publishToBlog: false }]);
});
