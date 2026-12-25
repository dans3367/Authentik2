// Run with node --import tsx --test tests/appointment-time.browser.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

test("appointment panels preserve the selected time when viewing customer details", async t => {
  const { outputFiles } = await build({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClientProvider } from "@tanstack/react-query";
      import { queryClient } from "@/lib/queryClient";
      import "@/i18n";
      import "@/components/audience.css";
      import "@/pages/appointments.css";
      import { AppointmentFormDialog } from "@/components/appointments/AppointmentFormDialog";
      import { AppointmentEditDialog } from "@/components/appointments/AppointmentEditDialog";
      const customer = { id: "1", email: "customer@example.org", firstName: "Sam" };
      const other = { id: "2", email: "other@example.org", firstName: "Ava" };
      const defaults = {
        customerId: customer.id, title: "Consultation", duration: 60,
        appointmentDate: new Date(2035, 5, 12, 10, 30), status: "scheduled",
      };
      const props = {
        open: true, customers: [customer, other], userTimezone: "America/Chicago",
        onSubmit: data => window.saved = data.appointmentDate.toISOString(),
      };
      if (window.empty) defaults.customerId = "";
      createRoot(document.querySelector("main")).render(
        <QueryClientProvider client={queryClient}>
          {window.edit
            ? <AppointmentEditDialog {...props} appointment={{ ...defaults, id: "3", customer }} reminders={[]} />
            : <AppointmentFormDialog {...props} defaults={defaults} hideTrigger />}
        </QueryClientProvider>);
    ` },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    external: ["/fonts/*", "/images/*"],
    alias: { "@assets": "./attached_assets" },
    loader: { ".svg": "dataurl", ".png": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const base = await postcss([tailwindcss("./tailwind.config.ts")]).process(
    readFileSync("client/src/index.css", "utf8"), { from: undefined },
  );
  const browser = await chromium.launch();
  t.after(() => browser.close());

  for (const panel of ["new", "edit"]) {
    for (const hasTouch of [false, true]) {
      await t.test(`${panel} appointment with ${hasTouch ? "touch" : "mouse and keyboard"}`, async () => {
        const page = await browser.newPage({
          hasTouch, viewport: { width: hasTouch ? 390 : panel === "new" ? 1280 : 480, height: 820 },
          timezoneId: "America/Chicago", locale: "en-US",
        });
        page.setDefaultTimeout(5000);
        const empty = panel === "new" && !hasTouch;
        await page.route("**/*", route => {
          const path = new URL(route.request().url()).pathname;
          if (route.request().isNavigationRequest()) return route.fulfill({
            contentType: "text/html",
            body: `<!doctype html><main></main><script>window.edit = ${panel === "edit"}; window.empty = ${empty}</script>`,
          });
          const id = path.match(/^\/api\/email-contacts\/([12])$/)?.[1];
          if (id) return route.fulfill({ json: { contact: {
            id, firstName: id === "1" ? "Sam" : "Ava", lastName: "Davis",
            email: "customer" + id + "@example.org", address: id + " Main Street", status: "active",
          } } });
          if (path.endsWith("/custom-fields")) return route.fulfill({ json: {
            customFields: [{ id: "ref", label: "Reference", value: "Customer reference" }],
          } });
          return route.fulfill({ json: path.endsWith("/get-session") ? null : {} });
        });
        await page.goto("http://localhost/appointments");
        await page.addStyleTag({ content: base.css + outputFiles.find(file => file.path.endsWith(".css"))!.text });
        await page.addScriptTag({ content: outputFiles.find(file => file.path.endsWith(".js"))!.text });

        const time = page.locator(`#${panel}-appointment-time`);
        await time.waitFor();
        const details = page.getByRole("button", { name: "Customer Details" });
        const choose = async (name: string) => {
          await page.locator("#new-appointment-customer").click();
          await page.getByRole("option", { name: new RegExp(name) }).click();
        };
        if (empty) {
          assert.equal(await details.count(), 0);
          await choose("Sam");
        }
        const width = (await time.boundingBox())!.width;
        const dateWidth = (await page.locator(`#${panel}-appointment-date`).boundingBox())!.width;
        assert.ok(Math.abs(width - dateWidth) < 1, `${panel} time is ${width}px, date is ${dateWidth}px`);
        if (hasTouch) {
          assert.equal(await time.getAttribute("type"), "time");
          await time.fill("14:37");
        } else {
          await time.click();
          assert.equal(await time.inputValue(), "10:30 AM");
          await page.getByRole("option", { name: "10:45 AM", exact: true }).click();
          assert.equal(await time.inputValue(), "10:45 AM");
          await time.click();
          await time.press("ArrowDown");
          await time.press("Enter");
          assert.equal(await time.inputValue(), "11:00 AM");
          await time.fill("2:37 pm");
          await time.press("Tab");
          assert.equal(await time.inputValue(), "2:37 PM");
        }
        await details.click();
        const profile = page.getByRole("dialog", { name: "Sam Davis" });
        await profile.getByText("1 Main Street").waitFor();
        await profile.getByText("Customer reference").waitFor();
        await page.keyboard.press("Escape");
        await profile.waitFor({ state: "detached" });
        assert.ok(await details.evaluate(el => el === document.activeElement));
        if (empty) {
          await choose("Ava");
          await details.click();
          const other = page.getByRole("dialog", { name: "Ava Davis" });
          await other.getByText("2 Main Street").waitFor();
          await other.locator(".ap-sheet-actions").getByRole("button", { name: "Close" }).click();
          await other.waitFor({ state: "detached" });
        }
        await page.locator(".ap-form-actions button").first().click();
        assert.equal(await page.evaluate(() => (window as any).saved), "2035-06-12T19:37:00.000Z");
        await page.close();
      });
    }
  }
});
