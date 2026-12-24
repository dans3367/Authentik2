// node --import tsx --test tests/dashboard.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

async function buildDashboard() {
  const { outputFiles } = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
        import "@/i18n";
        import Dashboard from "@/pages/dashboard";
        const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
        createRoot(document.querySelector("main")).render(
          <QueryClientProvider client={client}><Dashboard /></QueryClientProvider>
        );
      `,
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    jsx: "automatic",
    bundle: true,
    write: false,
    loader: { ".css": "empty" },
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
    plugins: [{
      name: "dashboard-fixtures",
      setup(b) {
        b.onResolve({
          filter: /^(?:@\/(?:hooks\/(?:useReduxAuth|usePermissions|useTenantPlan|useDashboardLayout|useStats)|store|contexts\/PageTitleContext|lib\/queryClient|components\/(?:ShopSelector|AddContactDialog|EditorPickerModal|form-builder\/new-form-dialog|appointments))|\.\/useAuth)$/,
        }, () => ({ path: "fixture", namespace: "test" }));
        b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
          contents: `
            export const useAuth = () => ({ user: { id: "user", tenantId: "tenant", name: "Alex" } });
            export const useReduxAuth = useAuth;
            export const useTenantPlan = () => ({isLight: location.search === "?light", hasAppointments: location.search !== "?light"});
            export const usePermissions = () => ({hasPermission: () => true});
            export const useSetBreadcrumbs = () => {};
            export const useDashboardLayout = () => ({showMascot: true});
            const metric = { value: 8, sparkline: [2, 10, 4, 8] };
            export const useDashboardHighlights = () => ({ data: {
              totalContacts: metric, emailsSentThisMonth: metric,
              newslettersSent: metric, upcomingAppointments: metric,
            } });
            export const useAppSelector = () => null;
            export const apiRequest = async (method, url) => {
              const res = await fetch(url, {method});
              if (!res.ok) throw new Error(res.statusText);
              return res;
            };
            export const ShopSelector = () => null,
              EditorPickerModal = () => null, AddContactDialog = () => null, NewFormDialog = () => null,
              AppointmentDetailsContainer = () => null, CreateAppointmentDialog = () => null;
          `,
        }));
      },
    }],
  });
  return outputFiles[0].text;
}

test("dashboard curves the contacts, emails sent and newsletters sparklines", async t => {
  const dashboard = await buildDashboard();
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: "text/html", body: "<main></main>" })
    : route.fulfill({ json: {} }));
  await page.goto("http://localhost/dashboard");
  await page.addScriptTag({ content: dashboard });
  const paths = page.locator(".db-stats .nl-figure svg path");
  await paths.nth(3).waitFor({ state: "attached" });
  assert.deepEqual(await paths.evaluateAll(lines => lines.map(line => /C/i.test(line.getAttribute("d")!))),
    [true, true, true, false]);
});

test("dashboard cards stay usable when newsletter tracking is unavailable", { timeout: 15000 }, async (t) => {
  const dashboard = await buildDashboard();
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const tracking = Promise.withResolvers<void>();
  const savedList = Promise.withResolvers<void>();
  let list: "saved" | "failed" | "empty" = "saved";
  await page.route("**/*", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/dashboard") return route.fulfill({ contentType: "text/html", body: "<main></main>" });
    if (path === "/api/newsletters/tracking") {
      tracking.resolve();
      return route.fulfill({ status: 503 });
    }
    if (path === "/api/newsletters") {
      if (new URL(route.request().url()).searchParams.get("view") !== "dashboard") return route.fulfill({ status: 400 });
      await savedList.promise;
      if (list === "failed") return route.fulfill({ status: 500 });
      return route.fulfill({ json: { newsletters: list === "empty" ? [] : [
        { id: "a", title: "Older", updatedAt: "2026-01-01", status: "draft" },
        { id: "b", title: "Newer", updatedAt: "2026-02-01", status: "sending" },
      ] } });
    }
    return route.fulfill({ json: {} });
  });
  const load = async () => {
    await page.goto("http://localhost/dashboard");
    await page.addScriptTag({ content: dashboard });
    await page.getByTestId("dashboard-coming-up").waitFor();
    await page.getByTestId("dashboard-birthdays").waitFor();
  };
  await load();
  // The other cards must mount before the saved list resolves, even if tracking fails.
  savedList.resolve();
  // Tracking starts only once the saved list identifies a live campaign.
  await tracking.promise;
  await page.getByText("Newer", { exact: true }).waitFor();
  assert.deepEqual(await page.locator(".db-subject strong").allTextContents(), ["Newer", "Older"]);
  list = "failed";
  await load();
  const alert = page.getByRole("alert");
  await alert.waitFor();
  assert.equal(await page.getByTestId("button-create-newsletter").count(), 0);
  list = "empty";
  await alert.getByRole("button").click();
  await page.getByTestId("button-create-newsletter").waitFor();
  assert.equal(await page.getByRole("link", { name: "Generate my first newsletters" }).getAttribute("href"), "/newsletter?generate=1");
});

test("the mascot and agenda agree on remaining appointments, emails and their combined total", async t => {
  const dashboard = await buildDashboard();
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "America/Chicago" });
  page.setDefaultTimeout(5000);
  await page.clock.install({ time: new Date("2026-12-23T14:00:00Z") }); // 8 AM local
  const appointments = ["scheduled", "cancelled", "confirmed", "confirmed", "scheduled", "scheduled",
    "completed", "no_show", "scheduled"].map((status, i) => ({
    id: String(i), title: "Visit " + i, status,
    appointmentDate: new Date(Date.UTC(2026, 11, 23, i === 8 ? 13 : 15 + i)).toISOString(),
  }));
  const scheduled = [
    { id: "past", scheduledAt: "2026-12-23T13:00:00Z" },
    { id: "evening", scheduledAt: "2026-12-24T05:30:00Z" }, // 11:30 PM local
    { id: "tomorrow", scheduledAt: "2026-12-24T06:30:00Z" },
  ].map(email => ({ ...email, status: "pending", to: ["alex@example.org"], subject: email.id }));
  let includeEmails = false;
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/dashboard") return route.fulfill({ contentType: "text/html", body: "<main></main>" });
    if (path === "/api/appointments") return route.fulfill({ json: { appointments } });
    if (path === "/api/scheduled-emails/upcoming") return route.fulfill({ json: { scheduled: includeEmails ? scheduled : [] } });
    return route.fulfill({ json: {} });
  });
  const summary = page.getByTestId("dashboard-summary");
  const card = page.getByTestId("dashboard-coming-up");
  const today = card.locator("section").filter({ has: page.getByText("Today", { exact: true }) });
  async function checkToday(count: number) {
    await today.getByText(count + " left", { exact: true }).waitFor();
    assert.equal(await today.getByRole("listitem").count(), count);
  }
  async function load() {
    await page.goto("http://localhost/dashboard");
    await page.addScriptTag({ content: dashboard });
    await summary.waitFor();
  }

  await load();
  assert.equal(await summary.textContent(), "5 things left today5 appointments");
  await checkToday(5);
  includeEmails = true;
  await load();
  assert.equal(await summary.textContent(), "6 things left today5 appointments and 1 scheduled email");
  await checkToday(6);
  await card.getByRole("button", { name: "Appointments 5" }).click();
  await checkToday(5);
  await card.getByRole("button", { name: "Emails 2" }).click();
  await checkToday(1);
  await card.getByRole("button", { name: "All", exact: true }).click();
  await page.clock.fastForward("13:00:00");
  await summary.getByText("1 email today").waitFor();
  await checkToday(1);
  await page.clock.fastForward("02:45:00");
  await summary.getByText("You’re all clear today").waitFor();
  assert.equal(await today.count(), 0);
  await page.clock.fastForward("00:20:00");
  await summary.getByText("1 email today").waitFor();
  await checkToday(1);
});

test("an email-only dashboard counts the whole local day beyond the 20-email preview", async t => {
  const dashboard = await buildDashboard();
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "America/Chicago" });
  page.setDefaultTimeout(5000);
  await page.clock.install({ time: new Date("2026-12-23T14:00:00Z") });
  const scheduled = Array.from({ length: 22 }, (_, i) => ({
    id: String(i), to: ["alex@example.org"], subject: "Reminder " + i, status: "pending",
    scheduledAt: i < 21 ? "2026-12-24T05:00:00Z" : "2026-12-24T06:00:00Z",
  }));
  await page.route("**/*", route => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (pathname === "/dashboard") return route.fulfill({ contentType: "text/html", body: "<main></main>" });
    if (pathname === "/api/scheduled-emails/upcoming") {
      const offset = Number(searchParams.get("taskOffset")) + Number(searchParams.get("yearlyOffset"));
      return route.fulfill({ json: {
        scheduled: scheduled.slice(offset, offset + 20),
        next: offset ? null : { taskOffset: 12, yearlyOffset: 8 },
      } });
    }
    return route.fulfill({ json: {} });
  });
  await page.goto("http://localhost/dashboard?light");
  await page.addScriptTag({ content: dashboard });
  await page.getByTestId("dashboard-summary").getByText("21 emails today").waitFor();
  const card = page.getByTestId("dashboard-scheduled-emails");
  await card.getByText("21 left", { exact: true }).waitFor();
  assert.equal(await card.getByRole("listitem").count(), 21);
});
