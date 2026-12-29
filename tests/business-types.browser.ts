import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("switching business type updates navigation and scheduling copy in both languages", async t => {
  const { outputFiles } = await build({
    stdin: {
      loader: "tsx", resolveDir: process.cwd(),
      contents: `
        import { useState } from "react";
        import { createRoot } from "react-dom/client";
        import { useTranslation } from "react-i18next";
        import { ScheduleLanguage } from "@/i18n/ScheduleLanguage";
        import { useAppNavigation } from "@/components/AppNavigation";
        import { BusinessTypeField } from "@/components/BusinessTypeField";

        function Schedule() {
          const { t, i18n } = useTranslation();
          const nav = useAppNavigation(() => {});
          return <>
            <nav>{nav.primary.find(item => item.href === "/appointments")?.name}</nav>
            <h1>{t("reminders.pageTitle")}</h1>
            <h2>{t("reminders.appointments.newAppointment")}</h2>
            <p>{t("reminders.nextUp.viewDetailsFor", { name: "Appointment Smith" })}</p>
            <button onClick={() => i18n.changeLanguage("es")}>{t("navigation.dashboard")}</button>
          </>;
        }
        function Demo() {
          const [type, setType] = useState("");
          return <ScheduleLanguage businessType={type}>
            <BusinessTypeField value={type} onChange={setType} />
            <Schedule />
          </ScheduleLanguage>;
        }
        createRoot(document.body).render(<Demo/>);
      `,
    },
    jsx: "automatic", bundle: true, write: false,
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{
      name: "navigation-fixtures",
      setup(b) {
        b.onResolve({ filter: /^@\/(hooks\/(usePermissions|useTenantPlan)|lib\/routePrefetch)$/ },
          () => ({ path: "fixture", namespace: "test" }));
        b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
          contents: `
            export const usePermissions = () => ({ hasPermission: () => true });
            export const useTenantPlan = () => ({ isLight: false });
            export const prefetchOn = () => ({});
          `,
        }));
      },
    }],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: "en" });
  page.setDefaultTimeout(4000);
  await page.route("**/*", async route => {
    const path = new URL(route.request().url()).pathname;
    if (["/locales/es/translation.json", "/locales/es/bookings.json"].includes(path)) {
      return route.fulfill({ contentType: "application/json", body: await readFile("client/public" + path) });
    }
    return route.fulfill({ contentType: "text/html", body: "<body></body>" });
  });
  await page.goto("http://localhost/appointments");
  await page.addScriptTag({ content: outputFiles[0].text });
  const field = page.getByTestId("input-business-type");
  const check = async (menu: string, create: string) => {
    await page.locator("nav").getByText(menu, { exact: true }).waitFor();
    assert.equal(await page.locator("h1").innerText(), menu);
    assert.equal(await page.locator("h2").innerText(), create);
  };
  await check("Appointments", "New Appointment");
  await field.fill("resta");
  await page.getByRole("option", { name: "Restaurant", exact: true }).click();
  assert.equal(await field.inputValue(), "Restaurant");
  await check("Bookings", "New Booking");
  await page.getByText("Your menu will show Bookings.").waitFor();
  await page.getByText("View booking details for Appointment Smith").waitFor();
  await page.getByRole("button", { name: "Dashboard" }).click();
  await check("Reservas", "Nueva Reserva");
  await page.getByText("En el menú aparecerá Reservas.").waitFor();
  await field.fill("tire");
  await field.press("ArrowDown");
  await field.press("Enter");
  assert.equal(await field.inputValue(), "Tire shop");
  await check("Citas", "Nueva Cita");
  await field.fill("Piano restoration");
  await field.blur();
  assert.equal(await field.inputValue(), "Piano restoration");
});
