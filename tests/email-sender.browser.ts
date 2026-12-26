import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import type { SenderSettings } from "../shared/mail/types";

test("sender page keeps an alias live through DNS setup, activates and disconnects", async (t) => {
  const { outputFiles } = await build({
    stdin: {
      contents: `
      import {createRoot} from "react-dom/client";
      import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
      import "./client/src/components/newsletter/newsletter.css";
      import "./client/src/pages/management.css";
      import Page from "./client/src/pages/management-sender";
      createRoot(document.querySelector("main")).render(<QueryClientProvider client={new QueryClient()}><Page/></QueryClientProvider>);
    `,
      resolveDir: process.cwd(),
      loader: "tsx",
    },
    jsx: "automatic",
    bundle: true,
    write: false,
    outdir: "dist",
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "api",
        setup(b) {
          b.onResolve({ filter: /lib\/queryClient$|hooks\/useAuth$/ }, () => ({ path: "api", namespace: "test" }));
          b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
            contents:
              "export const apiRequest=(method,url,body)=>fetch(url,{method,body:JSON.stringify(body)}); export const useAuth=()=>({user:{tenantId:'t'}});",
          }));
        },
      },
    ],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1240, height: 900 } });
  page.setDefaultTimeout(4000);
  const state: SenderSettings = {
    mode: "default",
    provider: "resend",
    platform: "zendwise.com",
    setup: null,
    alias: null,
  };
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.url() === "http://localhost/")
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
      <style>*{box-sizing:border-box;margin:0;padding:0;border:0 solid}button,input{background:none;color:inherit;font:inherit}</style>
      <main class="newsletter-shell mg-sections" style="padding:24px"></main>`,
      });
    if (!request.url().endsWith("/api/email/sender")) return route.abort();
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      switch (body.action) {
        case "alias":
          state.mode = "alias";
          state.alias = body.local + "@zendwise.com";
          break;
        case "setup":
          state.setup = {
            domain: "bakery.com",
            address: body.address,
            scope: "resend",
            ready: false,
            records: [
              {
                name: "_zendwise.bakery.com",
                value: "zendwise-verification=123",
                purpose: "Ownership",
                type: "TXT",
              },
            ],
          };
          break;
        case "check":
          state.setup!.records[0].status = "matched";
          state.setup!.records.push(
            {
              purpose: "DKIM",
              type: "TXT",
              name: "resend._domainkey.bakery.com",
              value: "p=" + "abc".repeat(133),
              status: "matched",
            },
            {
              purpose: "Return path",
              type: "MX",
              name: "send.bakery.com",
              value: "feedback.example.org",
              priority: 10,
              status: "matched",
            },
          );
          state.setup!.providerStatus = "verified";
          state.setup!.ready = true;
          break;
        case "activate":
          state.mode = "domain";
          break;
        case "disconnect":
          state.mode = "default";
          state.setup = null;
          break;
      }
    }
    return route.fulfill({ json: state });
  });
  await page.goto("http://localhost/");
  await page.addStyleTag({ content: outputFiles.find((f) => f.path.endsWith(".css"))!.text });
  await page.addScriptTag({ content: outputFiles.find((f) => f.path.endsWith(".js"))!.text });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByLabel("Address name").fill("bakeryshop.store1");
  await button("Use this address").click();
  const current = page.locator("h2");
  await current.getByText("bakeryshop.store1@zendwise.com").waitFor();
  await page.getByLabel("Business email address").fill("news@bakery.com");
  await button("Set up domain").click();
  await page.getByText("_zendwise.bakery.com").waitFor();
  assert.ok(await button("Use verified domain").isDisabled());
  await button("Check DNS and MX").click();
  await page.getByText("MX · Priority 10").waitFor();
  assert.equal(await current.textContent(), "bakeryshop.store1@zendwise.com");
  for (const width of [1240, 390]) {
    await page.setViewportSize({ width, height: 920 });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    );
    if (process.env.SENDER_SCREENSHOT) await page.screenshot({ path: `/tmp/sender-${width}.png`, fullPage: true });
  }
  await button("Use verified domain").click();
  await current.getByText("news@bakery.com").waitFor();
  page.once("dialog", (dialog) => dialog.accept());
  await button("Disconnect domain").click();
  await current.getByText("Default Zendwise addresses").waitFor();
});
