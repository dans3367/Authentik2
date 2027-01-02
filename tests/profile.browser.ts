// Run with node --import tsx --test tests/profile.browser.ts
import assert from "node:assert/strict";
import { securityConfig } from "../server/config/security";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("team members have personal settings and separate permission-gated company controls", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { Route } from "wouter";
      import { store } from "@/store";
      import "@/i18n";
      import { queryClient } from "@/lib/queryClient";
      import { PageTitleProvider } from "@/contexts/PageTitleContext";
      import { ThemeProvider } from "@/contexts/ThemeContext";
      import { AccountMenu } from "@/components/AppSidebar";
      import Profile from "@/pages/profile";
      import Dashboard from "@/pages/dashboard";
      import Company from "@/pages/company";
      import "@/components/newsletter/newsletter.css";
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={queryClient}><ThemeProvider><PageTitleProvider>
          <header className="nl-header nl-width"><div/><div/><div className="nl-tools"><AccountMenu /></div></header>
          <Route path="/profile" component={Profile} />
          <Route path="/company" component={Company} />
          <Route path="/dashboard"><div className="dashboard-home"><Dashboard /></div></Route>
        </PageTitleProvider></ThemeProvider></QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" },
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
    plugins: [{ name: "skip-unrelated-routes", setup(b) {
      b.onResolve({ filter: /lib\/routePrefetch$/ }, () => ({ path: "prefetch", namespace: "mock" }));
      b.onResolve({ filter: /^convex\/react$/ }, () => ({ path: "convex", namespace: "mock" }));
      b.onLoad({ filter: /^convex$/, namespace: "mock" }, () => ({ contents: "export const useQuery = () => []; export const useConvex = () => ({});" }));
      b.onLoad({ filter: /^prefetch$/, namespace: "mock" }, () => ({ contents: "export const prefetchOn = () => ({});" }));
    } }],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const role of ["Employee", "Owner"]) {
    const owner = role === "Owner";
    const page = await browser.newPage({ viewport: { width: owner ? 1360 : 390, height: 880 } });
    page.setDefaultTimeout(5000);
    const errors: Error[] = [];
    page.on("pageerror", error => errors.push(error));
    const logoUrl = "http://localhost/logo.png";
    const logos: { logoUrl: string | null; darkLogoUrl: string | null } = { logoUrl, darkLogoUrl: null };
    const changes: unknown[] = [];
    let uploads = 0;
    const user = {
      id: role, role, tenantId: "team", email: role + "@example.org",
      firstName: owner ? "Ava" : "Sam", lastName: "Rios", avatarUrl: owner ? logoUrl + "?v=2" : null,
    };
    const company = { tenantId: "team", name: "Blue Bakery", companyEmail: "team@example.org", isActive: true };
    const requests: string[] = [];
    const profileEdits: unknown[] = [];
    let passwordChanges = 0;
    const layout = { cardVisibility: { birthdays: false }, showMascot: undefined as boolean | undefined };
    let failSave = true;
    await page.route("**/*", route => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (request.isNavigationRequest()) return route.fulfill({ contentType: "text/html",
        headers: { "Content-Security-Policy": "img-src " + securityConfig.csp.directives.imgSrc.join(" ") },
        body: '<!doctype html><main class="newsletter-shell"></main>' });
      if (pathname.startsWith("/fonts/")) return route.fulfill({ path: "client/public" + pathname });
      if (request.resourceType() === "image") return route.fulfill({ path: "attached_assets/logo.png" });
      requests.push(request.method() + " " + pathname);
      if (pathname.endsWith("/get-session")) return route.fulfill({ json: {
        session: { id: "s", userId: user.id, token: "t", expiresAt: "2099-01-01T00:00:00.000Z" }, user,
      } });
      if (pathname === "/api/users/dashboard-layout") {
        if (request.method() === "PATCH") {
          if (failSave) return route.fulfill({ status: 500, json: { message: "Save failed" } });
          const patch = request.postDataJSON();
          assert.deepEqual(Object.keys(patch), ["showMascot"]);
          Object.assign(layout, patch);
        }
        return route.fulfill({ json: { layout } });
      }
      if (pathname === "/api/company") {
        if (request.method() === "PATCH") Object.assign(company, request.postDataJSON());
        return route.fulfill({ json: company });
      }
      if (pathname === "/api/master-email-design") return route.fulfill({ json: { logoUrl: logos.logoUrl } });
      if (pathname === "/api/company/logos") {
        assert.ok(owner);
        if (request.method() === "PATCH") {
          const patch = request.postDataJSON();
          changes.push(patch);
          Object.assign(logos, patch);
        }
        return route.fulfill({ json: logos });
      }
      if (pathname === "/api/newsletter-images/upload-logo") {
        assert.match(request.headers()["content-type"], /multipart\/form-data/);
        return route.fulfill({ json: { success: true, url: "https://images.example/mark-" + (++uploads) + ".png" } });
      }
      if (pathname === "/api/me/permissions") return route.fulfill({ json: { permissions: {
        "billing.view": owner, "billing.delete_account": owner, "emails.manage_design": owner, "settings.edit": owner,
      } } });
      if (pathname === "/api/subscription/tenant-plan") return route.fulfill({ json: { plan: { name: "Plus" } } });
      if (pathname === "/api/subscription/plans") return route.fulfill({ json: [] });
      if (pathname === "/api/user/avatar") {
        user.avatarUrl = request.method() === "DELETE" ? null : "http://localhost/photo.png";
        return route.fulfill({ json: { success: true, url: user.avatarUrl } });
      }
      if (pathname === "/api/auth/change-password") {
        assert.equal(request.method(), "POST");
        assert.deepEqual(Object.keys(request.postDataJSON()).sort(), ["currentPassword", "newPassword"]);
        passwordChanges++;
        return route.fulfill({ json: { success: true } });
      }
      if (pathname === "/api/users/profile") {
        profileEdits.push(request.postDataJSON());
        Object.assign(user, request.postDataJSON());
      }
      return route.fulfill({ json: {} });
    });
    async function loadPage(path: string) {
      await page.goto("http://localhost" + path);
      if (process.env.PROFILE_CSS) await page.addStyleTag({ path: process.env.PROFILE_CSS });
      for (const file of outputFiles) {
        if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
        if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
      }
    }
    await loadPage("/profile");
    const menu = page.getByRole("button", { name: "User Menu" });
    const item = (name: string) => page.getByRole("menuitem", { name, exact: true });
    await page.locator("#firstName").waitFor();
    assert.deepEqual((await page.getByRole("tab").allTextContents()).slice(0, 3), ["Profile", "Preferences", "Security"]);
    assert.equal(await page.getByRole("tab").count(), 4);
    await page.getByRole("tab", { name: "Security" }).click();
    await page.locator("#currentPassword").fill("Previous1!");
    await page.locator("#newPassword").fill("Replacement2!");
    await page.locator("#confirmPassword").fill("Replacement2!");
    await page.getByRole("button", { name: "Change Password" }).click();
    await page.waitForFunction(() => document.querySelector<HTMLInputElement>("#currentPassword")?.value === "");
    assert.equal(passwordChanges, 1);
    await page.getByRole("tab", { name: "Profile", exact: true }).click();
    await page.getByRole("menu").waitFor({ state: "detached" });
    await menu.click();
    await page.getByRole("menu").getByText("Blue Bakery").waitFor();
    await page.locator('[role=menu] img[src$="logo.png"]').waitFor();
    assert.equal(await menu.innerText(), owner ? "AR" : "SR");
    assert.equal(await item("Billing").count(), owner ? 1 : 0);
    assert.equal(await item("Email Sender").count(), owner ? 1 : 0);
    if (process.env.SHOTS) await page.screenshot({ animations: "disabled", path: process.env.SHOTS + "/" + role + "-menu.png" });
    // The theme switch lives in this menu, and using it keeps the menu open.
    const darkMode = (checked: boolean) => page.getByRole("menuitemcheckbox", { name: "Dark mode", checked });
    await darkMode(false).click();
    await darkMode(true).waitFor();
    await page.locator("html.dark:not(.theme-switching)").waitFor();
    if (process.env.SHOTS) await page.screenshot({ animations: "disabled", path: process.env.SHOTS + "/" + role + "-menu-dark.png" });
    await darkMode(true).click();
    await darkMode(false).waitFor();
    await page.locator("html.light:not(.theme-switching)").waitFor();
    assert.deepEqual(profileEdits.splice(0), [{ theme: "dark" }, { theme: "light" }]);
    await item("Personal settings").click();
    await page.getByRole("tab", { name: "Preferences", selected: true }).waitFor();
    assert.equal(await page.locator('a[href="/management?tab=sender"]').count(), owner ? 1 : 0);
    await page.getByRole("combobox").last().click();
    await page.getByRole("option", { name: "UTC" }).click();
    await page.getByRole("combobox").last().getByText("UTC").waitFor();
    await page.waitForFunction(() => !document.querySelector('[role=combobox][disabled]'));
    assert.deepEqual(profileEdits, [{ timezone: "UTC" }]);

    const mascot = page.getByRole("switch", { name: "Show Zippy on my dashboard" });
    assert.equal(await mascot.isChecked(), true);
    if (process.env.SHOTS) await page.screenshot({ animations: "disabled", path: process.env.SHOTS + "/" + role + "-settings.png", fullPage: true });
    await mascot.click();
    await page.getByText("Couldn’t save this change. Try again.").waitFor();
    assert.equal(await mascot.isChecked(), true);
    failSave = false;
    await mascot.click();
    await page.locator('#dashboard-mascot[aria-checked=false]:enabled').waitFor();
    assert.equal(layout.showMascot, false);
    // A fresh page must read the saved preference, independent of the query cache.
    await loadPage("/dashboard");
    await page.getByTestId("text-dashboard-title").waitFor();
    await page.getByTestId("dashboard-refresh").click();
    // The button stays disabled for its cooldown, so wait for the spinner instead.
    await page.locator('[data-testid=dashboard-refresh] .animate-spin').waitFor({ state: "detached" });
    assert.equal(await page.locator(".db-zippy, [data-testid=dashboard-summary]").count(), 0);
    await page.getByTestId("menu-quick-add").waitFor();
    if (process.env.SHOTS) await page.screenshot({ animations: "disabled", path: process.env.SHOTS + "/" + role + "-hidden.png" });
    await menu.click();
    await item("Personal settings").click();
    await page.locator('#dashboard-mascot[aria-checked=false]:enabled').waitFor();
    await mascot.click();
    await page.locator('#dashboard-mascot[aria-checked=true]:enabled').waitFor();
    assert.equal(layout.showMascot, true);
    await page.evaluate(() => history.pushState(null, "", "/dashboard"));
    await page.locator('.db-zippy img').waitFor();
    await page.getByTestId("dashboard-summary").waitFor();
    await page.getByRole("menu").waitFor({ state: "detached" });
    await menu.click();
    await item("My profile").click();
    await page.getByRole("button", { name: "Upload Photo" }).waitFor();
    await page.locator("#firstName").fill("Alex");
    await page.locator('input[type=file]').setInputFiles("attached_assets/logo.png");
    await page.locator('img[src^="blob:"]').evaluate((img: HTMLImageElement) => img.decode());
    await page.getByRole("button", { name: "Save Avatar" }).click();
    await menu.locator('img[src$="photo.png"]').waitFor();
    assert.equal(await page.locator("#firstName").inputValue(), "Alex");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await page.getByRole("button", { name: "Remove photo" }).click();
    await menu.getByText("AR").waitFor();
    assert(requests.includes("PATCH /api/users/profile"));
    assert(!requests.some(r => r === "PATCH /api/company" || r.includes("my-subscription") || r.includes("deletion-status")));
    await page.getByRole("menu").waitFor({ state: "detached" });
    await menu.click();
    await page.getByRole("menu").getByText("Alex Rios").waitFor();
    await item("Company profile").click();
    await page.getByRole("heading", { name: "Blue Bakery" }).waitFor();
    await page.locator('.cp-profile img[src$="logo.png"]').waitFor();
    await page.getByRole("menu").waitFor({ state: "detached" });
    assert.equal(await page.locator(".company-page").getByText(user.email).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Edit Information" }).count(), owner ? 1 : 0);
    if (process.env.SHOTS) await page.screenshot({ animations: "disabled", path: process.env.SHOTS + "/" + role + "-company.png" });
    const logoPanel = page.getByRole("region", { name: "Company logos" });
    assert.equal(await logoPanel.count(), owner ? 1 : 0);
    if (owner) {
      const button = (name: string) => logoPanel.getByRole("button", { name, exact: true });
      await button("Upload white logo").waitFor();
      await logoPanel.locator('input[aria-label="Upload white logo"]').setInputFiles("attached_assets/logo.png");
      await button("Replace white logo").waitFor();
      await logoPanel.locator('input[aria-label="Replace dark logo"]').setInputFiles("attached_assets/logo.png");
      await logoPanel.locator('img[src$="mark-2.png"]').waitFor();
      assert.equal(changes.length, 0);
      await button("Save logos").click();
      await button("Save logos").waitFor({ state: "hidden" });
      assert.deepEqual(changes, [{ logoUrl: "https://images.example/mark-2.png", darkLogoUrl: "https://images.example/mark-1.png" }]);
      await page.locator('.cp-profile img[src$="mark-2.png"]').waitFor();
      await loadPage("/company");
      await logoPanel.locator('img[src$="mark-1.png"]').waitFor();
      await page.setViewportSize({ width: 375, height: 812 });
      assert.ok(await logoPanel.evaluate(el => el.scrollWidth <= el.clientWidth));
      if (process.env.SHOTS) await logoPanel.screenshot({ path: process.env.SHOTS + "/logos-mobile.png" });
      await button("Remove dark logo").click();
      await button("Cancel").click();
      await button("Replace dark logo").waitFor();
      await button("Remove white logo").click();
      await button("Save logos").click();
      await button("Save logos").waitFor({ state: "hidden" });
      assert.deepEqual(changes[1], { darkLogoUrl: null });
      await page.setViewportSize({ width: 1360, height: 880 });
      await page.getByRole("button", { name: "Edit Information" }).click();
      await page.getByLabel("Company Name").fill("New Bakery");
      await page.getByLabel("Instagram", { exact: true }).fill("https://instagram.com/bakery");
      await page.getByLabel("YouTube", { exact: true }).fill("https://youtube.com/@bakery");
      await page.getByRole("button", { name: "Save Company Information" }).click();
      await page.getByRole("heading", { name: "New Bakery" }).waitFor();
      const instagram = page.getByRole("link", { name: "Instagram" });
      assert.equal(await instagram.getAttribute("href"), "https://instagram.com/bakery");
      await page.getByRole("button", { name: "Edit Information" }).click();
      await page.getByLabel("Instagram", { exact: true }).fill("");
      await page.getByRole("button", { name: "Save Company Information" }).click();
      await page.getByRole("link", { name: "YouTube" }).waitFor();
      await instagram.waitFor({ state: "detached" });
      await menu.click();
      await page.getByRole("menu").getByText("New Bakery").waitFor();
      await page.getByRole("menu").getByText("Alex Rios").waitFor();
      await page.keyboard.press("Escape");
      assert.equal(profileEdits.length, 2);
    }
    await page.evaluate(() => history.pushState(null, "", "/profile?tab=subscription&plan=plus"));
    await page.waitForURL("**/company?tab=subscription&plan=plus");
    if (owner) {
      await page.getByRole("tab", { name: "Billing", selected: true }).waitFor();
      await page.setViewportSize({ width: 390, height: 840 });
      await page.getByRole("tab", { name: "Company account" }).click();
      await page.getByRole("button", { name: "Delete company account" }).waitFor();
      if (process.env.SHOTS) await page.screenshot({ animations: "disabled", path: process.env.SHOTS + "/company-account.png", fullPage: true });
    } else {
      await page.getByRole("heading", { name: "Blue Bakery" }).waitFor();
      assert(!requests.some(r => r.includes("my-subscription") || r.includes("deletion-status")));
      assert.equal(await page.getByRole("tab").count(), 0);
    }
    if (owner) {
      Object.assign(company, { accountType: "individual", name: "Alex Rios", profession: "Mechanic" });
      await loadPage("/company");
      await page.locator(".cp-profile").getByText("Mechanic").waitFor();
      await page.getByRole("button", { name: "Edit Information" }).click();
      assert.equal(await page.getByLabel("Company Name").count(), 0);
      assert.equal(await page.getByTestId("input-business-type").count(), 0);
      await page.getByLabel("Profession", { exact: true }).fill("Real estate agent");
      await page.getByRole("button", { name: "Save Account Information" }).click();
      await page.locator(".cp-profile").getByText("Real estate agent").waitFor();
      await menu.click();
      await item("Professional profile").waitFor();
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
});
