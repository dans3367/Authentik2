import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("onboarding supports sender suggestions, customization, skipping and domain verification on mobile and desktop", async (t) => {
  const { outputFiles } = await build({
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import "@/i18n";
      import Onboarding from "@/pages/onboarding";
      const client = new QueryClient({defaultOptions:{queries:{queryFn: () => ({plan:{featureSet:location.search.slice(1)}})}}});
      createRoot(document.body).render(<QueryClientProvider client={client}><Onboarding/></QueryClientProvider>);
    `,
    },
    alias: { "@assets": "./attached_assets" },
    jsx: "automatic",
    bundle: true,
    write: false,
    outdir: "out",
    loader: { ".png": "dataurl" },
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
    plugins: [
      {
        name: "onboarding-fixtures",
        setup(b) {
          b.onResolve({ filter: /^@\/lib\/clearAuthState$/ }, () => ({ path: "auth", namespace: "test" }));
          b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
            contents: "export const clearAllAuthState = () => {}, setIntentionalLogout = () => {};",
          }));
        },
      },
    ],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const logoUrl = "https://example.com/newsletter-logos/tenant/logo.png";
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
    "base64",
  );
  const platform = "fly1.zendwise.com";
  const initial = {
    mode: "default",
    alias: null,
    setup: null,
    platform,
    provider: "ses",
    suggestion: "cafesol1",
  };
  let sender: any = { ...initial };
  let unavailable = false;
  const writes: object[] = [];
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/onboarding")
      return route.fulfill({ contentType: "text/html", body: "<!DOCTYPE html><body></body>" });
    if (url.pathname === "/api/email/sender/onboarding") {
      if (unavailable) return route.fulfill({ status: 503, json: { message: "Unavailable" } });
      return route.fulfill({ json: sender });
    }
    if (url.pathname === "/api/email/sender/availability") {
      const local = url.searchParams.get("local");
      return route.fulfill({
        json:
          local === "taken" ? { available: false, message: "That address is taken." } : { available: true },
      });
    }
    if (url.pathname === "/api/email/sender") {
      const body = route.request().postDataJSON();
      writes.push(body);
      if (body.action === "alias") {
        if (body.local === "justclaimed")
          return route.fulfill({ status: 409, json: { message: "Address already claimed." } });
        sender = { ...sender, mode: "alias", alias: body.local + "@" + platform, suggestion: body.local };
      }
      if (body.action === "setup")
        sender.setup = {
          address: body.address,
          domain: "bakery.com",
          ready: false,
          records: [
            {
              purpose: "Ownership",
              type: "TXT",
              name: "_zendwise.bakery.com",
              value: "zendwise-verification=abcdef",
            },
          ],
        };
      if (body.action === "check") {
        sender.setup.ready = true;
        sender.setup.records[0].status = "matched";
      }
      if (body.action === "activate" && sender.setup.ready) sender.mode = "domain";
      return route.fulfill({ json: sender });
    }
    if (url.pathname.endsWith("/upload-logo"))
      return route.fulfill({ json: { success: true, url: logoUrl } });
    if (url.href === logoUrl) return route.fulfill({ contentType: "image/png", body: png });
    return route.fulfill({ json: {} });
  });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  for (const flow of ["suggestion", "edit", "skip", "domain", "unavailable"]) {
    const plan = flow === "edit" || flow === "domain" ? "full" : "light";
    sender = { ...initial };
    writes.length = 0;
    unavailable = flow === "unavailable";
    await page.setViewportSize({ width: flow === "edit" ? 1280 : flow === "skip" ? 320 : 390, height: 844 });
    await page.goto("http://localhost/onboarding?" + plan);
    await page.addStyleTag({ content: outputFiles.find((f) => f.path.endsWith(".css"))!.text });
    await page.addScriptTag({ content: outputFiles.find((f) => f.path.endsWith(".js"))!.text });
    await page.getByTestId("select-region").click();
    await page.getByRole("option", { name: /North America/ }).click();
    await page.getByTestId("select-language").click();
    await page.getByRole("option", { name: "English" }).click();
    await page.getByTestId("button-continue").click();
    await page.getByTestId("input-business-type").fill("Coffee shop");
    await page.getByTestId("input-business-description").fill("Coffee roasting and classes");
    const file = page.locator('input[type="file"]');
    if (plan === "full") {
      await file.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
      await page.locator(".me-upload img").waitFor();
    } else assert.equal(await file.count(), 0);
    await page.getByTestId("button-continue").click();
    await page.getByText("Step 3 of 4").waitFor({ state: "attached" });
    if (unavailable) {
      await btn("Retry").waitFor();
      await btn("Skip for now").click();
      assert.deepEqual(writes, []);
    } else {
      const field = page.getByLabel("Address name");
      assert.equal(await field.inputValue(), "cafesol1");
      await page.getByText("Available", { exact: true }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (process.env.SENDER_SCREENSHOT) {
        await page.locator(".ob-panel.is-in").waitFor();
        await page.screenshot({
          path: `/tmp/zw-onboarding-${flow}.png`,
          fullPage: true,
          animations: "disabled",
        });
      }
      if (flow === "skip") {
        await btn("Skip for now").click();
        await page.getByText("noreply@" + platform, { exact: true }).waitFor();
        assert.deepEqual(writes, []);
      } else if (flow === "domain") {
        await page.getByRole("radio", { name: /Your domain/ }).check();
        await page.getByLabel("Business email address").fill("news@bakery.com");
        await btn("Set up domain").click();
        await page.getByText("_zendwise.bakery.com").waitFor();
        assert.ok(await btn("Use verified domain").isDisabled());
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await btn("Finish later").click();
        await page.getByText(/Finish domain setup in Email Sender/).waitFor();
        assert.deepEqual(writes, [{ action: "setup", address: "news@bakery.com" }]);
        await page.getByTestId("button-back").click();
        await btn("Check DNS and MX").click();
        await btn("Use verified domain").click();
        await page.getByText("news@bakery.com", { exact: true }).waitFor();
        assert.deepEqual(writes.slice(1), [{ action: "check" }, { action: "activate" }]);
      } else {
        if (flow === "edit") {
          await field.fill("taken");
          await page.getByText("That address is taken.").waitFor();
          assert.ok(await btn("Use this address").isDisabled());
          await field.fill("justclaimed");
          await btn("Use this address").click();
          await page.getByText("Address already claimed.").waitFor();
          await field.fill("CafeSol.Store1");
        }
        await btn("Use this address").click();
        const local = flow === "edit" ? "cafesol.store1" : "cafesol1";
        await page.getByText(local + "@" + platform, { exact: true }).waitFor();
        assert.deepEqual(writes.at(-1), { action: "alias", local });
      }
    }
    await page.getByText("Step 4 of 4").waitFor({ state: "attached" });
    if (plan === "full") await page.getByAltText("Company logo").waitFor();
    const request = page.waitForRequest("**/api/company/complete-onboarding");
    await page.getByTestId("button-complete-setup").click();
    assert.deepEqual((await request).postDataJSON(), {
      geographicalLocation: "north-america",
      language: "en",
      businessType: "Coffee shop",
      businessDescription: "Coffee roasting and classes",
      ...(plan === "full" && { logoUrl }),
    });
  }
});
