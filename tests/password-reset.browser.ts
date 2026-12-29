// node --import tsx --test tests/password-reset.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("a reset link only submits a matching password and offers recovery for expired links", async (t) => {
  const { outputFiles } = await build({
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
        import { createRoot } from "react-dom/client";
        import ResetPassword from "@/pages/reset-password";
        createRoot(document.body).render(<ResetPassword />);
      `,
    },
    jsx: "automatic",
    bundle: true,
    write: false,
    outdir: "out",
    external: ["/fonts/*"],
    define: { "import.meta.env": "{}", "process.env.NODE_ENV": '"production"' },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  page.setDefaultTimeout(5000);
  const requests: unknown[] = [];
  await page.route("**/*", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/reset-password") return route.fulfill({ contentType: "text/html", body: "<!doctype html><body>" });
    if (path !== "/api/auth/reset-password" || request.method() !== "POST") return route.abort();
    const body = request.postDataJSON();
    requests.push(body);
    return body.token === "expired"
      ? route.fulfill({ status: 400, json: { message: "Invalid or expired reset token" } })
      : route.fulfill({ json: { success: true } });
  });
  const open = async (query: string) => {
    await page.goto("http://localhost/reset-password" + query);
    await page.addStyleTag({
      content: "* { box-sizing:border-box }" + outputFiles.find((f) => f.path.endsWith(".css"))!.text,
    });
    await page.addScriptTag({ content: outputFiles.find((f) => f.path.endsWith(".js"))!.text });
    await page.locator("h1").waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  const password = "Demo-password!123";
  const submit = () => page.getByRole("button", { name: "Update password" }).click();
  await open("");
  assert.equal(await page.getByRole("link").getAttribute("href"), "/auth#forgot");
  await open("?token=test%2Bvalue");
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill("different");
  await submit();
  await page.getByRole("alert").waitFor();
  assert.deepEqual(requests, []);
  await page.getByLabel("Confirm password").fill(password);
  await submit();
  await page.getByTestId("reset-done").waitFor();
  assert.deepEqual(requests, [{ token: "test+value", password }]);
  assert.equal(await page.getByRole("link").getAttribute("href"), "/auth");
  await open("?token=expired");
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await submit();
  await page.getByTestId("reset-expired").waitFor();
  assert.equal(await page.getByRole("link").getAttribute("href"), "/auth#forgot");
});
