// Run with node --import tsx --test tests/management-menu.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import { BOOKING_TEMPLATES, COLOR_BOOKING_TEMPLATES, ILLUSTRATED_BOOKING_TEMPLATES, suggestedBookingTemplate } from "../shared/bookingTemplates";

test("hair salons get a salon suggestion without changing nail salons or fashion stylists", () => {
  for (const business of ["Hair salon", "Hair stylist", "Hairdresser", "Barber shop", "Peluquería"]) {
    assert.equal(suggestedBookingTemplate(business), "salon");
  }
  assert.equal(suggestedBookingTemplate("Nail salon"), undefined);
  assert.equal(suggestedBookingTemplate("Wardrobe stylist"), "fashion");
});

test("fashion suggestions take priority over general retail", () => {
  for (const business of ["Clothing boutique", "Fashion designer", "Tailor", "Bridal shop", "Tienda de ropa"]) {
    assert.equal(suggestedBookingTemplate(business), "fashion");
  }
  assert.equal(suggestedBookingTemplate("Retail store"), "retail");
});

const access = { "users.view": true, "shops.view": true, "billing.view": true, "billing.manage_subscription": true };

test("the management menu groups its pages into categories", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClientProvider } from "@tanstack/react-query";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import i18n from "@/i18n";
      import { queryClient } from "@/lib/queryClient";
      import { Route } from "wouter";
      import Appointments from "@/pages/appointments";
      import Management from "@/pages/management";
      import "@/components/newsletter/newsletter.css";
      window.i18n = i18n;
      createRoot(document.querySelector("main")).render(
        <Provider store={store}><QueryClientProvider client={queryClient}>
          <Route path="/management" component={Management} />
          <Route path="/appointments" component={Appointments} />
        </QueryClientProvider></Provider>);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", outdir: "out",
    alias: { "@assets": process.cwd() + "/attached_assets" },
    loader: { ".svg": "empty", ".png": "empty" },
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
    // Keep the booking panels live and stub the other management pages.
    plugins: [{ name: "stub-pages", setup(b) {
      b.onResolve({ filter: /(pages|\.)\/(users|shops(\/.*)?|management-[a-z-]+)$/ }, args =>
        args.importer.endsWith("pages/management.tsx") && !args.path.endsWith("management-bookings") ? { path: args.path.split("/pages/").pop()!.replace("./", ""), namespace: "page" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "page" }, args => ({
        loader: "tsx", resolveDir: process.cwd(),
        contents: `export const downloadContactsTemplate = () => {}; export default () => <p data-page>${args.path}</p>;`,
      }));
    } }],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());

  async function open(query: string, { role = "Owner", permissions = access as Record<string, boolean>, featureSet = "full", width = 1280, language = "en", api = {} as Record<string, unknown> } = {}) {
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    page.setDefaultTimeout(5000);
    const errors: Error[] = [];
    page.on("pageerror", error => errors.push(error));
    await page.route("**/*", route => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (request.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: '<!doctype html><main class="newsletter-shell"></main>' });
      if (/^\/(fonts|images|locales)\//.test(pathname)) return route.fulfill({ path: "client/public" + pathname });
      if (pathname.endsWith("/get-session")) return route.fulfill({ json: {
        session: { id: "s", userId: "u", token: "t", expiresAt: "2099-01-01T00:00:00.000Z" },
        user: { id: "u", role, tenantId: "team", email: "ava@example.org", firstName: "Ava", lastName: "Rios" },
      } });
      if (pathname === "/api/me/permissions") return route.fulfill({ json: { permissions } });
      if (pathname === "/api/subscription/tenant-plan") return route.fulfill({ json: { plan: { name: "Plus", featureSet } } });
      if (pathname in api) return route.fulfill({ json: api[pathname] });
      if (pathname === "/api/company") return route.fulfill({ json: {} });
      return route.fulfill({ status: 500, json: { message: "Not mocked" } });
    });
    await page.goto("http://localhost/management" + query);
    if (process.env.MENU_CSS) await page.addStyleTag({ path: process.env.MENU_CSS });
    for (const file of outputFiles) {
      if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
      if (file.path.endsWith(".js")) await page.addScriptTag({ content: file.text });
    }
    if (language !== "en") await page.evaluate(value => (window as any).i18n.changeLanguage(value), language);
    const shot = async (name: string) => {
      if (!process.env.SHOTS) return;
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    };
    return { page, errors, shot, categories: page.locator(".mg-categories button"), tabs: page.locator(".mg-tabs [role=tab]") };
  }

  await t.test("an owner reaches every page through its category", async () => {
    const { page, errors, shot, categories, tabs } = await open("", { api: {
      "/api/availability/me": { availability: { bookingSlug: "ava", isEnabled: true, isBookable: true } },
    } });
    await page.getByRole("button", { name: "Users & Shops" }).waitFor();
    assert.deepEqual(await categories.allInnerTexts(), ["Account", "Users & Shops", "Email", "Contacts", "Bookings"]);
    const expected = {
      Account: ["Account Usage", "Activity Logs"],
      "Users & Shops": ["Users", "Shops", "Shop Tags"],
      Email: ["Email & Blog Design", "Email Sender", "Review & Send"],
      Bookings: ["Booking link", "Page template"],
      Contacts: ["Custom Fields", "Bulk Import"],
    };
    for (const [name, pages] of Object.entries(expected)) {
      await page.getByRole("button", { name, exact: true }).click();
      await page.getByRole("tab", { name: pages[0], exact: true, selected: true }).waitFor();
      assert.deepEqual(await tabs.allInnerTexts(), pages);
      await shot("menu-" + name.split(" ")[0].toLowerCase());
    }
    await page.getByRole("tab", { name: "Bulk Import" }).click();
    await page.getByText("management-bulk-import").waitFor();
    assert.equal(new URL(page.url()).search, "?tab=bulk-import");
    const menu = (await page.locator(".mg-menu").boundingBox())!;
    assert.ok(menu.height <= 46, `one slim row, got ${menu.height}px`);
    assert.deepEqual(errors, []);
    await page.close();
  });

  await t.test("the signed-in provider can copy their link and see the active template", async () => {
    const { page, shot, errors } = await open("?tab=bookings", {
      role: "Employee", permissions: {},
      api: { "/api/availability/me": { availability: {
        bookingSlug: "ava", bookingTemplate: "classic", isEnabled: true, isBookable: true,
      } } },
    });
    const link = "http://localhost/book/ava";
    const field = page.getByRole("textbox", { name: "Your booking link" });
    assert.equal(await field.inputValue(), link);
    assert.equal(await page.getByRole("link", { name: "Open" }).getAttribute("href"), link);
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", { value: { async writeText(value: string) { (window as any).copied = value; } } });
    });
    await page.getByRole("button", { name: "Copy link" }).click();
    assert.equal(await page.evaluate(() => (window as any).copied), link);
    await shot("booking-link");
    await page.getByRole("tab", { name: "Page template" }).click();
    assert.equal(new URL(page.url()).search, "?tab=booking-template");
    assert.ok(await page.getByRole("radio", { name: "Classic" }).isChecked());
    await page.getByRole("button", { name: "Full preview" }).click();
    assert.equal(await page.locator("iframe").getAttribute("src"), link);
    await page.keyboard.press("Escape");
    await page.locator("iframe").waitFor({ state: "detached" });
    await shot("booking-template");
    assert.deepEqual(errors, []);
    await page.close();
  });

  await t.test("the company type suggests a theme without replacing the provider’s choice", async () => {
    const data = { availability: { bookingSlug: "ava", bookingTemplate: "classic", isEnabled: true, isBookable: true } };
    const { page, shot, errors } = await open("?tab=booking-template", { api: {
      "/api/company": { businessType: "Dentist" }, "/api/availability/me": data,
      "/api/availability/branding": { companyName: "Fern & Company", logoUrl: null },
    } });
    await page.locator("label", { hasText: "Dental office" }).getByText("Suggested").waitFor();
    assert.ok(await page.getByRole("radio", { name: "Classic" }).isChecked());
    const saved: unknown[] = [];
    let failing = false;
    await page.route("**/api/availability/me", route => {
      if (route.request().method() === "PUT") {
        if (failing) return route.fulfill({ status: 500, json: { message: "Try later" } });
        const input = route.request().postDataJSON();
        saved.push(input);
        Object.assign(data.availability, input);
      }
      return route.fulfill({ json: data });
    });
    const designs = BOOKING_TEMPLATES.filter(id => id !== "classic");
    const colors = page.locator(".mg-color-templates");
    assert.equal(await colors.getByRole("radio").count(), COLOR_BOOKING_TEMPLATES.length);
    assert.equal(await colors.locator(".mg-booking-preview :is(img, svg)").count(), 0);
    await colors.getByRole("radio", { name: "Midnight" }).waitFor();
    const save = page.getByRole("button", { name: "Save Changes" });
    const discard = page.getByRole("button", { name: "Discard" });
    assert.ok(await save.isDisabled() && await discard.isDisabled());
    for (const id of [...designs, "classic"]) {
      const radio = page.locator(`input[name="booking-template"][value="${id}"]`);
      await radio.click();
      await page.locator(`.bk-preview[data-template="${id}"]`).waitFor();
      if (id === "drift") {
        await page.getByRole("radio", { name: "Sky Drift Animated", checked: true }).waitFor();
        await page.locator(".bk-preview svg.sky-drift").waitFor();
        assert.equal(await page.locator(".bk-preview button").count(), 0);
        await shot("drift-settings");
      }
      if (id === "forest" && process.env.SHOTS) {
        await page.setViewportSize({ width: 1280, height: 880 });
        await page.evaluate(() => window.scrollTo(0, 0));
        await shot("booking-colors");
      }
    }
    // Trying every design saves nothing, and ending on the saved one leaves nothing to save.
    assert.deepEqual(saved, []);
    assert.ok(await save.isDisabled());
    assert.equal(await page.locator(".mg-booking-preview .bt-art").evaluateAll(art =>
      art.filter(el => el instanceof SVGElement || (el as HTMLImageElement).naturalWidth > 0).length), ILLUSTRATED_BOOKING_TEMPLATES.length - 1);
    await shot("booking-gallery");
    await page.getByText(/You haven’t uploaded a logo/).waitFor();
    await page.getByRole("radio", { name: "Initials" }).click();
    await page.getByText("Unsaved changes").waitFor();
    await discard.click();
    assert.ok(await page.getByRole("radio", { name: "Logo and name" }).isChecked());
    assert.ok(await save.isDisabled());

    await page.getByRole("radio", { name: "Initials" }).click();
    await page.getByText("Extra large", { exact: true }).click();
    await page.locator('.bk-preview .bk-brand[data-size="extra-large"]').waitFor();
    await page.getByText("Transparent", { exact: true }).click();
    await page.locator('.bk-preview .bk-brand[data-background="transparent"]').waitFor();
    await page.locator('input[type="color"]').fill("#ffcc00");
    await page.locator('.mg-options label[data-selected="true"]').waitFor();
    await page.locator('input[value="university"]').click();
    await page.locator('.bk-preview .bt-page[data-template="university"]').waitFor();
    assert.deepEqual(saved, []);

    // The full preview gets the choices that are not saved yet.
    await page.getByRole("button", { name: "Full preview" }).click();
    assert.deepEqual(JSON.parse((await page.locator("iframe").getAttribute("data-booking-design"))!), {
      bookingTemplate: "university", logo: { style: "initials", size: "extra-large", background: "#ffcc00" },
    });
    await page.getByRole("button", { name: "Close" }).click();
    await page.locator("iframe").waitFor({ state: "detached" });
    assert.deepEqual(saved, []);

    // A failed save keeps the choices, so they can be saved again.
    failing = true;
    await save.click();
    await page.locator('input[value="university"]:checked:enabled').waitFor();
    assert.ok(await save.isEnabled());
    failing = false;
    await save.click();
    await page.getByText("Customers see your changes after you save.").waitFor();
    assert.deepEqual(saved, [{
      bookingTemplate: "university", bookingLogoStyle: "initials", bookingLogoSize: "extra-large", bookingLogoBackground: "#ffcc00",
    }]);
    assert.ok(await page.locator('input[value="university"]').isChecked());
    assert.ok(await save.isDisabled());
    await page.locator(".mg-options").last().scrollIntoViewIfNeeded();
    await shot("booking-logo");
    await page.setViewportSize({ width: 375, height: 950 });
    await page.evaluate(() => (window as any).i18n.changeLanguage("es"));
    await page.getByText("Despacho de abogados").waitFor();
    await page.getByRole("radio", { name: "Moda" }).waitFor();
    await page.getByRole("radio", { name: "Peluquería" }).waitFor();
    await page.getByRole("radio", { name: "Paseo en globo Animado" }).waitFor();
    await colors.getByRole("radio", { name: "Medianoche" }).waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    // On a phone, Save stays on screen while there is something to save.
    await colors.getByRole("radio", { name: "Menta" }).click();
    await page.evaluate(() => window.scrollTo(0, 900));
    const bar = (await page.getByRole("button", { name: "Guardar Cambios" }).boundingBox())!;
    assert.ok(bar.y > 0 && bar.y + bar.height <= 950, `Save is off screen at ${bar.y}px`);
    await shot("booking-gallery-mobile");
    assert.deepEqual(errors, []);
    await page.close();
  });

  await t.test("a paused page keeps its URL and explains why customers cannot open it", async () => {
    const { page } = await open("?tab=bookings", { api: {
      "/api/availability/me": { availability: { bookingSlug: "ava", isEnabled: true, isBookable: false } },
    } });
    await page.getByText(/Public booking is off/).waitFor();
    assert.equal(await page.getByRole("textbox", { name: "Your booking link" }).inputValue(), "http://localhost/book/ava");
    assert.equal(await page.getByRole("link", { name: "Open" }).count(), 0);
    await page.close();
  });

  await t.test("before the first save the booking link leads to availability", async () => {
    const { page, shot, errors } = await open("?tab=bookings", { width: 375, api: {
      "/api/availability/me": { availability: {
        bookingSlug: null, timezone: "America/Chicago", isEnabled: true, isBookable: true,
        weeklyHours: Array.from({ length: 7 }, (_, day) => ({ day, enabled: false, ranges: [] })),
        slotLengthMinutes: 30, bufferMinutes: 0, minimumNoticeHours: 24, bookingHorizonDays: 30,
      }, overrides: [] },
      "/api/users/assignable": { users: [] },
      "/api/appointments": { appointments: [] },
      "/api/email-contacts": { contacts: [] },
    } });
    await page.getByText("Save your availability to generate your booking link.").waitFor();
    assert.equal(await page.getByRole("link", { name: "Manage availability" }).getAttribute("href"), "/appointments?tab=availability");
    assert.equal(await page.getByRole("button", { name: "Copy link" }).count(), 0);
    await shot("booking-empty");
    await page.getByRole("link", { name: "Manage availability" }).click();
    await page.getByRole("tab", { name: "Availability", selected: true }).waitFor();
    await page.getByRole("button", { name: "Save Availability" }).waitFor();
    assert.equal(await page.getByRole("tab", { name: "Settings" }).count(), 0);
    await shot("booking-availability");
    await page.getByRole("link", { name: "Booking Settings" }).click();
    await page.getByText("Save your availability to generate your booking link.").waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  });

  await t.test("existing links open their page inside the right category", async () => {
    for (const [query, category, tab] of [
      ["?tab=sender", "Email", "Email Sender"],
      ["?tab=blog-design", "Email", "Email & Blog Design"],
      ["?tab=shops&shop=main", "Users & Shops", "Shops"],
      ["?tab=activity-logs&entityType=user", "Account", "Activity Logs"],
    ]) {
      const { page } = await open(query);
      await page.getByRole("tab", { name: tab, exact: true, selected: true }).waitFor();
      assert.equal(await page.locator('.mg-categories [aria-pressed="true"]').innerText(), category);
      await page.close();
    }
  });

  await t.test("categories hold only what the person may open", async () => {
    const { page, categories, tabs } = await open("?tab=design", { role: "Employee", permissions: {}, featureSet: "light" });
    await page.getByRole("tab", { name: "Email & Blog Design", selected: true }).waitFor();
    await page.waitForFunction(() => document.querySelectorAll(".mg-tabs [role=tab]").length === 1);
    assert.deepEqual(await categories.allInnerTexts(), ["Account", "Email", "Contacts"]);
    assert.deepEqual(await tabs.allInnerTexts(), ["Email & Blog Design"]);
    await page.close();
  });

  await t.test("the row fits down to its breakpoint, in both languages", async () => {
    for (const language of ["en", "es"]) for (const width of [960, 1040, 1280]) {
      const { page, shot, categories } = await open("?tab=design", { width, language });
      await page.locator(".mg-categories button").nth(3).waitFor({ state: "attached" });
      if (language === "es") await page.getByText("Usuarios y tiendas").first().waitFor({ state: "attached" });
      const room = await page.locator(".mg-sections").evaluate(element => element.clientWidth);
      assert.ok(await page.locator(".mg-menu").isVisible(), `the row should show at ${width}px (${room}px of room)`);
      for (const index of [0, 1, 3, 4, 2]) {
        await categories.nth(index).click();
        const over = await page.locator(".mg-menu").evaluate(menu => menu.scrollWidth - menu.clientWidth);
        assert.ok(over <= 0, `${language} ${width} category ${index} overflows by ${over}px of ${room}px`);
      }
      await shot(`menu-${language}-${width}`);
      await page.close();
    }
  });

  await t.test("on a phone the picker lists the pages under their category", async () => {
    const { page, shot } = await open("?tab=tags", { width: 390 });
    const picker = page.getByRole("combobox", { name: "Management" });
    await picker.waitFor();
    assert.equal(await page.locator(".mg-menu").isVisible(), false);
    await page.waitForFunction(() => document.querySelector(".mg-picker")?.textContent === "Shop Tags");
    await picker.click();
    await page.getByRole("group", { name: "Contacts" }).getByRole("option", { name: "Bulk Import" }).waitFor();
    await page.getByRole("group", { name: "Bookings" }).getByRole("option", { name: "Page template" }).waitFor();
    assert.equal(await page.getByRole("option").count(), 12);
    await shot("menu-phone");
    await page.getByRole("option", { name: "Email Sender" }).click();
    await page.getByText("management-sender").waitFor();
    await page.close();
  });

  await t.test("account usage shows the image storage", async () => {
    const count = { current: 1, limit: null };
    const period = { start: "2030-08-01T12:00:00.000Z", end: "2030-09-01T12:00:00.000Z" };
    const usage = {
      subscription: { planId: "pro", planName: "Pro", isYearly: false, status: "active", currentPeriodStart: period.start, currentPeriodEnd: period.end },
      usage: {
        emails: { current: 40, limit: 1000, periodStart: period.start, periodEnd: period.end },
        shops: { current: 1, limit: 3 }, users: { current: 2, limit: 5 },
        contacts: count, lists: count, forms: count, newsletters: count, campaigns: count, appointments: count, tags: count,
      },
    };
    for (const { usedBytes, text, level, width } of [
      { usedBytes: 1_250_000_000, text: "1.25 GB / 100 GB", level: null, width: 1280 },
      { usedBytes: 100_000_000_000, text: "100 GB / 100 GB", level: "full", width: 390 },
    ]) {
      const { page, errors, shot } = await open("", { width, api: {
        "/api/account-usage": usage,
        "/api/subscription/plans": [],
        "/api/subscription/image-storage": { usedBytes, limitBytes: 100_000_000_000 },
      } });
      const card = page.locator(".mg-storage", { hasText: "Image storage" });
      await card.waitFor();
      assert.equal((await card.locator(".mg-value").innerText()).replace(/\s+/g, " "), text);
      assert.equal(await card.getAttribute("data-level"), level);
      assert.equal(await card.getByText("Image storage is full.", { exact: false }).count(), level ? 1 : 0);
      await shot(`storage-${width}`);
      assert.deepEqual(errors, []);
      await page.close();
    }
  });
});
