import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("onboarding supports an optional logo, review, and setup on mobile", async t => {
  const { outputFiles } = await build({
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import "@/i18n";
      import Onboarding from "@/pages/onboarding";
      const client = new QueryClient({defaultOptions:{queries:{queryFn: () => ({plan:{featureSet:location.search.slice(1)}})}}});
      createRoot(document.body).render(<QueryClientProvider client={client}><Onboarding/></QueryClientProvider>);
    ` },
    alias: { "@assets": "./attached_assets" },
    jsx: "automatic", bundle: true, write: false, outdir: "out",
    loader: { ".png": "dataurl" }, external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
    plugins: [{
      name: "onboarding-fixtures",
      setup(b) {
        b.onResolve({ filter: /^@\/lib\/clearAuthState$/ }, () => ({ path: "auth", namespace: "test" }));
        b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
          contents: "export const clearAllAuthState = () => {}, setIntentionalLogout = () => {};",
        }));
      },
    }],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const logoUrl = "https://example.com/newsletter-logos/tenant/logo.png";
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/onboarding") return route.fulfill({ contentType: "text/html", body: "<!DOCTYPE html><body></body>" });
    if (url.pathname.endsWith("/upload-logo")) return route.fulfill({ json: { success: true, url: logoUrl } });
    if (url.href === logoUrl) return route.fulfill({ contentType: "image/png", body: png });
    return route.fulfill({ json: {} });
  });
  for (const plan of ["full", "light"]) {
    await page.goto("http://localhost/onboarding?" + plan);
    await page.addStyleTag({ content: outputFiles.find(f => f.path.endsWith(".css"))!.text });
    await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith(".js"))!.text });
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
    if (plan === "full") await page.getByAltText("Company logo").waitFor();
    const request = page.waitForRequest("**/api/company/complete-onboarding");
    await page.getByTestId("button-complete-setup").click();
    assert.deepEqual((await request).postDataJSON(), {
      geographicalLocation: "north-america", language: "en", businessType: "Coffee shop",
      businessDescription: "Coffee roasting and classes", ...(plan === "full" && { logoUrl }),
    });
  }
});
