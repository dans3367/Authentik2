// Run with node --import tsx --test tests/schedule-email-template.browser.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

test("Schedule Email applies a saved template to the draft", async t => {
  const { outputFiles } = await build({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClientProvider } from "@tanstack/react-query";
      import { queryClient } from "@/lib/queryClient";
      import "@/i18n";
      import ScheduleEmailModal from "@/components/ScheduleEmailModal";
      createRoot(document.querySelector("main")).render(
        <QueryClientProvider client={queryClient}>
          <ScheduleEmailModal contactId="1" contactEmail="sam@example.org" contactName="Sam Davis" />
        </QueryClientProvider>);
    ` },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    external: ["/fonts/*", "/images/*"], alias: { "@assets": "./attached_assets" },
    loader: { ".svg": "dataurl", ".png": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const base = await postcss([tailwindcss("./tailwind.config.ts")]).process(
    readFileSync("client/src/index.css", "utf8"), { from: undefined },
  );
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const template = {
    id: "welcome", name: "Welcome letter", channel: "single-purpose", category: "welcome",
    subjectLine: "Welcome {{first_name}}", body: "<p>Thanks for <strong>joining</strong> us!</p>",
    usageCount: 1,
  };

  for (const mobile of [false, true]) {
    await t.test(mobile ? "mobile with attachment" : "desktop", async t => {
      const page = await browser.newPage({
        viewport: { width: mobile ? 390 : 1280, height: 820 }, timezoneId: "America/Chicago",
      });
      t.after(() => page.close());
      page.setDefaultTimeout(5000);
      const submissions: string[] = [];
      await page.route("**/*", route => {
        const request = route.request();
        const { pathname, searchParams } = new URL(request.url());
        if (request.isNavigationRequest()) return route.fulfill({
          contentType: "text/html", body: "<!doctype html><main></main>",
        });
        if (pathname.endsWith("/get-session")) return route.fulfill({ json: {
          user: { id: "user", tenantId: "team", role: "Owner" },
          session: { id: "session", userId: "user", expiresAt: "2099-01-01T00:00:00Z" },
        } });
        if (pathname === "/api/me/permissions") return route.fulfill({ json: { permissions: { "templates.view": true } } });
        if (pathname === "/api/subscription/tenant-plan") return route.fulfill({ json: { plan: { featureSet: "full" } } });
        if (pathname === "/api/templates") return route.fulfill({ json: {
          templates: searchParams.get("search") === "welcome" ? [template] : [],
        } });
        if (pathname === "/api/email-contacts/1/schedule") submissions.push(request.postData()!);
        return route.fulfill({ json: {} });
      });
      await page.goto("http://localhost/contacts");
      await page.addStyleTag({ content: base.css + outputFiles.find(file => file.path.endsWith(".css"))!.text });
      await page.addScriptTag({ content: outputFiles.find(file => file.path.endsWith(".js"))!.text });
      const button = (name: string) => page.getByRole("button", { name, exact: true });
      await button("Schedule Email").click();
      const subject = page.getByLabel("Subject", { exact: true });
      await subject.fill("Draft");
      const date = await page.locator("#schedule-date").getAttribute("max");
      await page.locator("#schedule-date").fill(date!);
      await page.locator("#schedule-time").fill("00:00");
      if (mobile) await page.locator('input[type="file"]').setInputFiles({
        name: "welcome.txt", mimeType: "text/plain", buffer: Buffer.from("Hello"),
      });

      const picker = page.getByRole("dialog", { name: "Select Email Template" });
      const choose = async () => {
        await button("Use Template").click();
        await picker.getByLabel("Search templates").fill("welcome");
        await picker.getByRole("button", { name: /Welcome letter/ }).click();
        await picker.getByText("joining").waitFor();
      };
      await choose();
      await picker.getByRole("button", { name: "Cancel" }).click();
      await picker.waitFor({ state: "detached" });
      assert.equal(await subject.inputValue(), "Draft");
      await choose();
      await button("Use This Template").click();
      await picker.waitFor({ state: "detached" });
      assert.equal(await subject.inputValue(), template.subjectLine);
      assert.equal(await page.locator(".ProseMirror strong").textContent(), "joining");
      await subject.fill("Edited {{first_name}}");
      await page.locator(".ProseMirror").press("ControlOrMeta+End");
      await page.keyboard.type(" See you soon.");
      await button("Preview").click();
      await page.frameLocator('iframe[title="Email Preview"]').getByText("See you soon.", { exact: false }).waitFor();
      await page.keyboard.press("Escape");
      assert.equal(submissions.length, 0);
      await button("Schedule").click();
      await page.locator("#schedule-subject").waitFor({ state: "detached" });
      assert.equal(submissions.length, 1);
      for (const value of ["Edited {{first_name}}", "<strong>joining</strong>", "See you soon.", date!, "00:00", "America/Chicago"]) {
        assert.ok(submissions[0].includes(value), value);
      }
      if (mobile) assert.match(submissions[0], /welcome\.txt/);
    });
  }
});
