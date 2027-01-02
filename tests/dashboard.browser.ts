// node --import tsx --test tests/dashboard.browser.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

async function buildDashboard() {
  const { outputFiles } = await build({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
        import "@/i18n";
        import Dashboard from "@/pages/dashboard";
        import { NewsletterHeader } from "@/components/newsletter/NewsletterHeader";
        import { Route } from "wouter";
        const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
        client.setQueryData(["/api/newsletters", "sample"], {});
        createRoot(document.querySelector("main")).render(
          <QueryClientProvider client={client}>
            <NewsletterHeader onAddContact={() => {}} />
            <Route path="/dashboard" component={Dashboard} />
          </QueryClientProvider>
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
          filter: /^@\/(?:components\/(?:AppSidebar|ui\/sidebar|appointments\/AppointmentDetailsContainer)|lib\/routePrefetch)$/,
        }, () => ({ path: "fixture", namespace: "test" }));
        b.onResolve({
          filter: /^(?:@\/(?:hooks\/(?:useReduxAuth|usePermissions|useTenantPlan|useDashboardLayout|useStats)|store|contexts\/PageTitleContext|lib\/queryClient|components\/(?:ShopSelector|AddContactDialog|EditorPickerModal|form-builder\/new-form-dialog|appointments))|\.\/useAuth)$/,
        }, () => ({ path: "fixture", namespace: "test" }));
        b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
          loader: "tsx",
          resolveDir: process.cwd(),
          contents: `
            import { ChevronDown } from "lucide-react";
            export const useSidebar = () => ({openMobile: false, setOpenMobile: () => {}});
            export const AccountMenu = () => <button aria-haspopup="menu" className="flex items-center gap-2">
              <span className="size-9">A</span><ChevronDown className="size-4" />
            </button>;
            export const prefetchOn = () => ({});
            export const useAuth = () => ({ user: { id: "user", tenantId: "tenant", name: "Alex" } });
            export const useReduxAuth = useAuth;
            export const useTenantPlan = () => ({isLight: location.search === "?light", hasAppointments: location.search !== "?light"});
            export const usePermissions = () => ({permissions: {}, hasPermission: key => (key !== "appointments.view" || location.search !== "?restricted") && (key !== "loyalty.checkout" || location.search !== "?no-stamps")});
            export const useSetBreadcrumbs = () => {};
            export const useDashboardLayout = () => ({showMascot: true});
            const metric = { value: 8, sparkline: [2, 10, 4, 8] };
            export const useDashboardHighlights = () => ({ data: {
              totalContacts: metric, emailsSentThisMonth: metric,
              newslettersSent: metric, upcomingAppointments: metric,
            } });
            export const useAppSelector = () => null;
            export const apiRequest = async (method, url, data) => {
              const res = await fetch(url, {method, body: JSON.stringify(data)});
              if (!res.ok) throw new Error(res.statusText);
              return res;
            };
            export const ShopSelector = () => null,
              EditorPickerModal = () => null, AddContactDialog = () => null, NewFormDialog = () => null,
              AppointmentDetailsContainer = ({ open, appointment }) => open ? appointment.title : null,
              CreateAppointmentDialog = () => null;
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

test("notifications refresh, open bookings and acknowledge only the displayed unread items", async t => {
  const dashboard = await buildDashboard();
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ timezoneId: "America/Chicago", locale: "en-US" });
  page.setDefaultTimeout(5000);
  await page.clock.install({ time: new Date("2026-12-23T14:00:00Z") });
  const base = await postcss([tailwindcss("./tailwind.config.ts")]).process(
    readFileSync("client/src/index.css", "utf8"), { from: undefined },
  );
  const styles = base.css + readFileSync("client/src/components/newsletter/newsletter.css", "utf8")
    + readFileSync("client/src/components/ui/notifications.css", "utf8")
    + readFileSync("client/src/pages/newsletter/detail.css", "utf8")
    + readFileSync("client/src/pages/dashboard.css", "utf8");
  const card = page.getByTestId("dashboard-notifications");
  const bell = page.getByTestId("button-notifications");
  const menu = page.getByRole("dialog", { name: "Notifications" });
  const feed = "/api/appointments/notifications";
  const items = ["Sam Green", "Alex Hernández", "Max White"].map((customerName, i) => ({
    id: String(i), kind: "public_booking", customerName, appointmentId: "visit-" + i,
    createdAt: new Date(Date.UTC(2026, 11, 23, 13, 55 - 15 * i)).toISOString(),
    appointmentDate: "2027-01-15T16:00:00Z", status: "scheduled", unread: i !== 2,
  }));
  const marked: string[][] = [];
  let stampIds = ["existing"];
  let stampPolls = 0;
  const stampLink = menu.getByRole("link", { name: /pending stamp request/ });
  const expectCount = async (count: number) => {
    if (!count) await bell.locator("span").waitFor({ state: "detached" });
    else await bell.getByText(String(count), { exact: true }).waitFor();
    assert.equal(await page.locator(".notification-bell").count(), 1);
  };
  await page.addInitScript(() => {
    const createGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function() {
      (window as any).audio = this;
      return createGain.call(this);
    };
    const start = OscillatorNode.prototype.start;
    (window as any).chimes = 0;
    OscillatorNode.prototype.start = function(when) {
      (window as any).chimes++;
      return start.call(this, when);
    };
  });
  const chimes = () => page.evaluate(() => (window as any).chimes);
  let state = "error";
  let requests = 0;
  await page.route("**/*", async route => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().isNavigationRequest()) return route.fulfill({ contentType: "text/html",
      body: `<!doctype html><main class="newsletter-shell ${path === "/dashboard" ? "dashboard-home" : "nd-shell"}"></main>` });
    if (path.startsWith("/fonts/jakarta/") || path.startsWith("/images/zippy-")) {
      return route.fulfill({ path: "client/public" + path });
    }
    if (path === "/api/loyalty/requests/pending") {
      stampPolls++;
      return route.fulfill({ json: { active: true, ids: stampIds } });
    }
    if (path === feed) {
      requests++;
      if (state === "error") return route.fulfill({ status: 500 });
      return route.fulfill({ json: { notifications: state === "empty" ? [] : items } });
    }
    if (path === feed + "/read") {
      const { ids } = route.request().postDataJSON();
      marked.push(ids);
      for (const item of items) if (ids.includes(item.id)) item.unread = false;
      return route.fulfill({ status: 204 });
    }
    if (path === "/api/appointments/visit-0") return route.fulfill({ json: { appointment: { title: "Visit with Sam" } } });
    return route.fulfill({ json: {} });
  });
  async function load(search = "") {
    await page.goto("http://localhost/dashboard" + search);
    await page.addStyleTag({ content: styles });
    await page.addScriptTag({ content: dashboard });
    await page.getByTestId("text-dashboard-title").waitFor();
  }
  await load();
  assert.equal(await card.count(), 0);
  await bell.click();
  await menu.getByRole("alert").waitFor();
  await stampLink.waitFor();
  state = "empty";
  await menu.getByText("Try again").click();
  await menu.getByRole("alert").waitFor({ state: "detached" });
  assert.equal(await menu.getByText("No notifications yet").count(), 0);
  assert.equal(await stampLink.getAttribute("href"), "/loyalty/requests");
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "detached" });
  assert.equal(await page.getByText("No notifications yet").count(), 0);
  assert.equal(await page.getByText(/New bookings from your website/).count(), 0);
  await expectCount(1);
  assert.equal(await chimes(), 0);
  stampIds = ["existing", "arrival"];
  state = "booked";
  await page.clock.fastForward(31_000);
  await expectCount(4);
  assert.equal(await bell.getAttribute("aria-label"), "Notifications, 2 unread notifications, 2 pending stamp requests");
  assert.equal(await page.getByText("Sam Green booked online").count(), 0);
  assert.equal(requests, 3);
  assert.equal(await stampLink.count(), 0);
  assert.equal(await chimes(), 1);

  for (const width of [1440, 1024, 375]) {
    await page.setViewportSize({ width, height: 920 });
    await page.evaluate(() => document.fonts.ready);
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/dashboard-" + width + ".png", fullPage: true });
  }
  await bell.click();
  await stampLink.getByText("2 pending stamp requests").waitFor();
  assert.match(await menu.getByRole("listitem").first().innerText(), /Jan 15, 2027.*10:00 AM/);
  await menu.getByText("Sam Green booked online").click();
  await page.getByText("Visit with Sam").waitFor();
  await expectCount(3);
  await bell.click();
  await menu.getByRole("button", { name: "Mark bookings read" }).click();
  await expectCount(2);
  assert.equal(await menu.locator(".notification-count [aria-hidden]").innerText(), "2");
  await stampLink.getByText("2 pending stamp requests").waitFor();
  assert.equal(await menu.getByRole("listitem").count(), 3);
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "detached" });
  assert.deepEqual(marked, [["0"], ["1"]]);
  // A new arrival can replace a resolved request without changing the total.
  stampIds = ["arrival", "replacement"];
  await page.clock.fastForward(4500);
  await page.waitForFunction(() => (window as any).chimes === 2);
  await page.clock.fastForward(4500);
  stampIds = ["replacement"];
  await page.clock.fastForward(4500);
  await expectCount(1);
  assert.equal(await chimes(), 2);
  stampIds = [];
  await page.clock.fastForward(4500);
  await expectCount(0);
  assert.equal(await chimes(), 2);
  await page.evaluate(() => (window as any).audio.suspend());
  await page.evaluate(() => history.pushState({}, "", "/loyalty/requests"));
  // Opening the shared bell is also a trusted gesture to resume audio.
  await bell.click();
  await page.waitForFunction(() => (window as any).audio.state === "running");
  await page.keyboard.press("Escape");
  assert.equal(await chimes(), 2);
  const before = requests;
  const beforeStamps = stampPolls;
  await load("?light");
  await page.getByTestId("dashboard-scheduled-emails").waitFor();
  assert.equal(await bell.count(), 0);
  assert.equal(stampPolls, beforeStamps);

  await load("?restricted");
  await bell.click();
  await menu.getByText("No notifications yet").waitFor();
  await menu.getByText("New stamp requests will appear here.").waitFor();
  stampIds = ["pending"];
  await page.clock.fastForward(4500);
  await expectCount(1);
  await stampLink.waitFor();
  assert.equal(await menu.getByRole("listitem").count(), 0);
  assert.equal(requests, before);
  await page.keyboard.press("Escape");

  const polls = stampPolls;
  await load("?no-stamps");
  await bell.click();
  await menu.getByText("Sam Green booked online").waitFor();
  assert.equal(await stampLink.count(), 0);
  assert.equal(stampPolls, polls);
  await page.keyboard.press("Escape");
  items[0].unread = true;
  await page.goto("http://localhost/newsletters/sample");
  await page.addStyleTag({ content: styles });
  await page.addScriptTag({ content: dashboard });
  await expectCount(2);
  assert.equal(await card.count(), 0);
  await page.locator(".nl-brand").click();
  for (const width of [1440, 1101, 375, 320]) {
    await page.setViewportSize({ width, height: 760 });
    await page.evaluate(() => document.fonts.ready);
    await bell.click();
    await menu.getByText("Sam Green booked online").waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "header fits at " + width);
    assert.ok(await menu.evaluate(el => el.getBoundingClientRect().left >= 0 && el.getBoundingClientRect().right <= innerWidth));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/bell-" + width + ".png", animations: "disabled" });
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });
  }
  assert.equal(await bell.innerText(), "2", "opening the list preserves unread status");
  await bell.click();
  await menu.getByText("Sam Green booked online").click();
  await menu.waitFor({ state: "detached" });
  await page.getByText("Visit with Sam").waitFor();
  await expectCount(1);
  assert.equal(new URL(page.url()).pathname, "/newsletters/sample");
  await bell.click();
  await stampLink.click();
  await menu.waitFor({ state: "detached" });
  assert.equal(new URL(page.url()).pathname, "/loyalty/requests");
  assert.equal(await chimes(), 0);
});
