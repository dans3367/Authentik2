// node --import tsx --test tests/dashboard.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("dashboard cards stay usable when newsletter tracking is unavailable", { timeout: 15000 }, async (t) => {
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
          filter: /^(?:@\/(?:hooks\/(?:useReduxAuth|usePermissions|useTenantPlan|useDashboardLayout|useStats)|store|contexts\/PageTitleContext|lib\/queryClient|components\/(?:ShopSelector|DashboardSummary|AddContactDialog|EditorPickerModal|form-builder\/new-form-dialog|appointments))|\.\/useAuth)$/,
        }, () => ({ path: "fixture", namespace: "test" }));
        b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
          contents: `
            export const useAuth = () => ({ user: { id: "user", tenantId: "tenant", name: "Alex" } });
            export const useReduxAuth = useAuth;
            export const useTenantPlan = () => ({isLight: false, hasAppointments: true});
            export const usePermissions = () => ({hasPermission: () => true});
            export const useSetBreadcrumbs = () => {};
            export const useDashboardLayout = () => ({});
            export const useDashboardHighlights = () => ({});
            export const useAppSelector = () => null;
            export const apiRequest = async (method, url) => {
              const res = await fetch(url, {method});
              if (!res.ok) throw new Error(res.statusText);
              return res;
            };
            export const ShopSelector = () => null, DashboardSummary = () => null,
              EditorPickerModal = () => null, AddContactDialog = () => null, NewFormDialog = () => null,
              AppointmentDetailsContainer = () => null, CreateAppointmentDialog = () => null;
          `,
        }));
      },
    }],
  });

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
        { id: "b", title: "Newer", updatedAt: "2026-02-01", status: "draft" },
      ] } });
    }
    return route.fulfill({ json: {} });
  });
  const load = async () => {
    await page.goto("http://localhost/dashboard");
    await page.addScriptTag({ content: outputFiles[0].text });
    await page.getByTestId("dashboard-coming-up").waitFor();
    await page.getByTestId("dashboard-birthdays").waitFor();
  };
  await load();
  // The other cards must mount before the saved list resolves, even if tracking fails.
  await tracking.promise;
  savedList.resolve();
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
