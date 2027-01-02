// node --import tsx --test tests/appointment-qr.browser.ts
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { getTableColumns, getTableName } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { build } from "esbuild";
import express from "express";
import { chromium } from "playwright";
import postcss from "postcss";
import QRCode from "qrcode";
import tailwindcss from "tailwindcss";
import * as schema from "../shared/schema";
import { COLOR_BOOKING_TEMPLATES, isColorBookingTemplate } from "../shared/bookingTemplates";

test("verified public booking and read-only appointment QR without a session", async t => {
  process.env.DATABASE_URL = "postgres://nobody@127.0.0.1:1/none";
  process.env.BETTER_AUTH_SECRET = "isolated-booking-share-browser-test";
  delete process.env.REDIS_URL;
  const { db } = await import("../server/db");
  const { storage } = await import("../server/storage");
  const { default: availabilityRoutes } = await import("../server/routes/availabilityRoutes");
  const { auth } = await import("../server/auth");
  const { publicBookingRoutes } = await import("../server/routes/publicBookingRoutes");
  const { default: appointmentRoutes } = await import("../server/routes/appointmentRoutes");
  const { filterByShop } = await import("../server/middleware/shop-filter");
  const { default: confirmation } = await import("../server/routes/appointmentConfirmationRoutes");
  const memory = new PGlite();
  t.after(() => memory.close());
  const local = drizzle(memory, { schema });
  for (const table of [schema.tenants, schema.companies, schema.blogDesign, schema.masterEmailDesign,
    schema.betterAuthUser, schema.userAvailability, schema.userAvailabilityOverrides, schema.shops,
    schema.appointments, schema.emailContacts, schema.activityLogs, schema.rolePermissions]) {
    const columns = Object.values(getTableColumns(table)).map(c =>
      `"${c.name}" ${c.getSQLType()}${c.name === "id" ? " PRIMARY KEY DEFAULT gen_random_uuid()" : ""}`);
    await memory.exec(`CREATE TABLE "${getTableName(table)}" (${columns.join(", ")})`);
  }
  await memory.exec("CREATE UNIQUE INDEX availability_provider ON user_availability (user_id)");
  await memory.exec("CREATE UNIQUE INDEX contact_email ON email_contacts (tenant_id, email)");
  await memory.exec(readFileSync("migrations/069_dashboard_notifications.sql", "utf8"));
  for (const method of ["select", "insert", "update", "transaction"] as const) (db as any)[method] = local[method].bind(local);
  (db as any).query = local.query;
  t.mock.method(storage, "isLightTenant", async () => false);
  const tenantId = "11111111-1111-4111-8111-111111111111";
  await local.insert(schema.tenants).values({ id: tenantId, slug: tenantId, name: "Fern Studio", isActive: true });
  await local.insert(schema.companies).values({ tenantId, name: "Fern Studio", businessType: "Photography studio" });
  await local.insert(schema.betterAuthUser).values({
    id: "provider", tenantId, role: "Employee", isActive: true, name: "Ana", email: "ana@example.test", emailVerified: true, createdAt: new Date(), updatedAt: new Date(),
  });
  await local.insert(schema.userAvailability).values({
    userId: "provider", tenantId, timezone: "UTC", bookingSlug: "ana", isBookable: true, isEnabled: true,
    slotLengthMinutes: 30, bufferMinutes: 0, minimumNoticeHours: 24, bookingHorizonDays: 3,
    weeklyHours: JSON.stringify(Array.from({ length: 7 }, (_, day) => ({
      day, enabled: true, ranges: [{ start: "10:00", end: "11:00" }],
    }))),
  });

  const { outputFiles } = await build({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import PublicBookingPage from "@/pages/public-booking";
      createRoot(document.getElementById("root")).render(<PublicBookingPage />);
    ` },
    bundle: true, write: false, jsx: "automatic", outdir: "out", external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const base = await postcss([tailwindcss("./tailwind.config.ts")]).process(
    readFileSync("client/src/index.css", "utf8"), { from: undefined },
  );
  const app = express();
  app.use(express.json());
  app.use("/api/public/booking", publicBookingRoutes);
  app.use("/api/availability", availabilityRoutes);
  app.use("/api/appointments", confirmation);
  const feed = "/api/appointments/notifications";
  app.use("/api/appointments", filterByShop, appointmentRoutes);
  app.use("/fonts", express.static("client/public/fonts"));
  app.use("/images/booking", express.static("client/public/images/booking"));
  app.get("/app.js", (_, res) => res.type("js").send(outputFiles.find(f => f.path.endsWith(".js"))!.text));
  app.get("/app.css", (_, res) => res.type("css").send(base.css + outputFiles.find(f => f.path.endsWith(".css"))!.text));
  app.use("/book", (_, res) => res.send('<!doctype html><link rel="stylesheet" href="/app.css"><div id="root"></div><script src="/app.js"></script>'));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseURL = `http://127.0.0.1:${address.port}`;
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(5000);
  const tokens: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    const body = new URLSearchParams(String(init.body));
    assert.equal(body.get("secret"), "test-secret");
    const token = body.get("response")!;
    tokens.push(token);
    if (token === "outage") return new Response(null, { status: 503 });
    return Response.json({
      success: token === "valid" || token === "other-form" || token === "other-host",
      action: token === "other-form" ? "contact" : "public_booking",
      hostname: token === "other-host" ? "other.example.test" : "book.example.test",
      "error-codes": token === "invalid" ? ["invalid-input-response"] : [],
    });
  });
  process.env.BASE_URL = "https://book.example.test";
  await t.test("public booking requires a fresh, verified token before any writes", async () => {
    const api = "/api/public/booking/ana";
    delete process.env.TURNSTILE_SITE_KEY;
    delete process.env.TURNSTILE_SECRET_KEY;
    const slots = await (await page.request.get(api)).json();
    assert.equal(slots.turnstileSiteKey, null);
    const details = { name: "Sam", email: "sam@example.test", startUtc: slots.slotsByDate[0].slots[0].startUtc };
    const submit = async (token?: string) =>
      (await page.request.post(api, { data: { ...details, _turnstile_token: token } })).status();
    process.env.TURNSTILE_SITE_KEY = "test-site";
    assert.equal(await submit(), 503);
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    const publicData = await (await page.request.get(api)).json();
    assert.equal(publicData.turnstileSiteKey, "test-site");
    assert.ok(!JSON.stringify(publicData).includes("test-secret"));
    assert.equal(await submit(), 403);
    assert.equal(await submit("x".repeat(2049)), 400);
    assert.deepEqual(tokens, []);
    assert.equal(await submit("other-form"), 403);
    assert.equal(await submit("other-host"), 403);
    assert.equal(await submit("outage"), 503);
    assert.equal((await local.select().from(schema.appointments)).length, 0);
    assert.equal((await local.select().from(schema.dashboardNotifications)).length, 0);
    assert.equal((await local.select().from(schema.emailContacts)).length, 0);
  });

  await t.test("illustrated and color themes keep the provider, time selection and details form on desktop and mobile", async t => {
    const user = { id: "provider", email: "ana@example.test" };
    t.mock.method(auth.api, "getSession", async () => ({ user, session: { id: "s" } }));
    const save = (bookingTemplate: string) => page.request.put("/api/availability/me", { data: { bookingTemplate } });
    assert.equal((await save("unknown")).status(), 400);
    // Stub the final submission here so each layout can use the same open times.
    await page.route("https://challenges.cloudflare.com/turnstile/**", route => route.fulfill({
      contentType: "application/javascript",
      body: 'window.turnstile = { render(_, options) { options.callback("test"); return "test"; }, remove() {} };',
    }));
    await page.route("**/api/public/booking/ana", route => {
      if (route.request().method() !== "POST") return route.continue();
      return route.fulfill({ status: 201, json: { appointment: {
        id: "sample", startUtc: route.request().postDataJSON().startUtc, durationMinutes: 30, providerName: "Ana",
      } } });
    });
    for (const [bookingTemplate, name] of [
      ["dental", "Fern Dental Care"], ["construction", "Fern Construction"], ["law", "Fern & Porter LLP"],
      ["bakery", "Fern Bread Co."], ["university", "Fern University"], ["retail", "Fern & Thread"],
      ["fashion", "Atelier Rose"], ["salon", "Willow Hair Studio"],
      ["drift", "Fern Studio"],
      ...COLOR_BOOKING_TEMPLATES.map(id => [id, "Fern Studio"] as const),
    ] as const) {
      const result = await save(bookingTemplate);
      assert.equal(result.status(), 200, await result.text());
      const { availability } = await (await page.request.get("/api/availability/me")).json();
      assert.equal(availability.bookingTemplate, bookingTemplate);
      assert.equal(availability.bookingSlug, "ana");
      assert.equal(availability.timezone, "UTC");
      assert.equal(availability.weeklyHours[1].ranges[0].start, "10:00");
      await local.update(schema.companies).set({ name });
      for (const width of [1280, 375]) {
        await page.setViewportSize({ width, height: 820 });
        if (width === 1280) await page.goto("/book/ana");
        const header = page.locator(`[data-template="${bookingTemplate}"] .bt-header`);
        await header.getByText(name).waitFor();
        if (isColorBookingTemplate(bookingTemplate)) {
          await header.getByRole("heading", { name: "Book with Ana" }).waitFor();
          assert.equal(await header.locator("img, svg").count(), 0);
        } else if (bookingTemplate === "drift") {
          await header.getByRole("heading", { name: "Book a time" }).waitFor();
          await header.getByText("with Ana").waitFor();
          const scene = header.locator("svg.sky-drift");
          const states = () => scene.evaluate(svg => svg.getAnimations({ subtree: true }).map(a => a.playState));
          const pause = header.getByRole("button", { name: "Pause animation" });
          assert.ok((await states()).includes("running"));
          await pause.click();
          assert.deepEqual([...new Set(await states())], ["paused"]);
          await header.getByRole("button", { name: "Play animation" }).click();
          assert.ok((await states()).includes("running"));
          await page.emulateMedia({ reducedMotion: "reduce" });
          await pause.waitFor({ state: "hidden" });
          assert.deepEqual(await states(), []);
          await page.emulateMedia({ reducedMotion: "no-preference" });
          await pause.waitFor();
        } else {
          await header.getByText("with Ana").waitFor();
          await header.locator("img.bt-art").evaluate((img: HTMLImageElement) => img.decode());
        }
        await page.evaluate(() => document.fonts.ready);
        if (process.env.SHOTS) {
          await page.mouse.move(0, 0);
          await page.screenshot({
            path: `${process.env.SHOTS}/${bookingTemplate}-${width}.png`,
            animations: bookingTemplate === "drift" ? "allow" : "disabled",
          });
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const days = page.locator(".bt-day");
        const dayPicker = !["construction", "law"].includes(bookingTemplate);
        assert.equal(await days.count(), dayPicker ? 3 : 0);
        if (dayPicker) await days.nth(1).click();
        await page.locator(".ap-slots button").first().click();
        await page.getByLabel("Your name").waitFor();
        if (bookingTemplate === "fashion") {
          await header.getByRole("heading", { name: "Style session" }).waitFor();
          await page.getByLabel("What are you dressing for?").fill("A summer wedding");
        }
        if (bookingTemplate === "salon") {
          await header.getByRole("heading", { name: "Salon visit" }).waitFor();
          await page.getByLabel("Which service would you like?").fill("Haircut and blowout");
        }
        assert.equal(await header.count(), 1);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (width === 375) {
          await page.getByLabel("Your name").fill("Sam");
          await page.getByLabel("Email").fill("sam@example.test");
          await page.getByRole("button", { name: "Confirm booking" }).click();
          await page.getByText("You're booked!").waitFor();
          assert.equal(await header.count(), 1);
        } else {
          await page.getByRole("button", { name: "Back to times" }).click();
          if (dayPicker) {
            assert.equal(await days.nth(1).getAttribute("aria-pressed"), "true");
            await days.first().click();
          }
        }
      }
    }
    // 10:00 UTC is already the next day for this visitor, so the day they pick must be too.
    assert.equal((await save("dental")).status(), 200);
    const abroad = await browser.newPage({ baseURL, timezoneId: "Pacific/Kiritimati", locale: "en-US" });
    await abroad.goto("/book/ana");
    const day = await abroad.locator('.bt-day[aria-pressed="true"]').getAttribute("aria-label");
    await abroad.locator(".ap-slots button").first().click();
    assert.ok((await abroad.locator(".bt-picked").innerText()).startsWith(day!));
    await abroad.close();

    const image = (width: number, color: string) => "data:image/svg+xml," + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="100"><rect width="${width}" height="100" fill="${color}"/></svg>`);
    const [square, wide, white] = [image(100, "navy"), image(500, "navy"), image(100, "white")];
    await local.insert(schema.blogDesign).values({ tenantId, companyName: "Fern", logoUrl: square });
    const brand = page.locator(".bt-company");
    const logo = brand.locator("img");
    const show = async (template: string, design: Partial<typeof schema.blogDesign.$inferInsert>) => {
      assert.equal((await save(template)).status(), 200);
      await local.update(schema.blogDesign).set(design);
      await page.goto("/book/ana");
      await brand.waitFor();
    };
    await show("dental", { logoUrl: square });
    await brand.getByText("Fern").waitFor();
    assert.equal(await logo.getAttribute("data-panel"), null);
    await show("dental", { showCompanyName: "false" });
    await page.getByRole("img", { name: "Fern" }).waitFor();
    assert.equal(await brand.innerText(), "");
    await show("dental", { showCompanyName: "true", logoUrl: wide });
    await page.getByRole("img", { name: "Fern" }).waitFor();
    assert.equal(await brand.innerText(), "");
    // A dark banner takes the white logo, or puts the standard one on a light panel.
    await show("law", { logoUrl: square });
    assert.equal(await logo.getAttribute("data-panel"), "true");
    await show("law", { darkLogoUrl: white });
    assert.equal(await logo.getAttribute("src"), white);
    assert.equal(await logo.getAttribute("data-panel"), null);
    await show("dental", { logoUrl: "/images/booking/missing.png" });
    await brand.locator("svg").waitFor();
    assert.equal(await brand.innerText(), "Fern");

    // The provider can swap the logo for an icon, initials or plain text, in four sizes.
    assert.equal((await page.request.put("/api/availability/me", { data: { bookingLogoStyle: "neon" } })).status(), 400);
    await local.update(schema.blogDesign).set({ companyName: "Fern & Company", logoUrl: square });
    const style = async (bookingLogoStyle: string, bookingLogoSize: string) => {
      const result = await page.request.put("/api/availability/me", { data: { bookingLogoStyle, bookingLogoSize } });
      assert.equal(result.status(), 200);
      await page.goto("/book/ana");
      await brand.getByText("Fern & Company").waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      return (await brand.boundingBox())!.height;
    };
    await style("icon", "medium");
    assert.deepEqual([await brand.locator("svg").count(), await logo.count()], [1, 0]);
    await style("text", "medium");
    assert.deepEqual([await brand.locator("svg").count(), await logo.count()], [0, 0]);
    const heights = [await style("initials", "small"), await style("initials", "medium"), await style("initials", "large"), await style("initials", "extra-large")];
    assert.equal(await brand.locator(".bk-initials").innerText(), "FC");
    assert.ok(heights.every((height, i) => i === 0 || height > heights[i - 1]), heights.join());
    const logos = [await style("logo", "small"), await style("logo", "medium"), await style("logo", "large"), await style("logo", "extra-large")];
    assert.ok(logos.every((height, i) => i === 0 || height > logos[i - 1]), logos.join());
    // The file is 100px wide, and on a desktop the largest size still grows past it.
    const phone = page.viewportSize()!;
    await page.setViewportSize({ width: 1280, height: 900 });
    assert.ok((await logo.boundingBox())!.width > 100);
    await page.setViewportSize(phone);
    // Management frames this page to preview a design before it is saved. Nobody can book there.
    await page.evaluate(design => {
      const frame = document.createElement("iframe");
      frame.src = "/book/ana";
      frame.dataset.bookingDesign = JSON.stringify(design);
      document.body.append(frame);
    }, { bookingTemplate: "midnight", logo: { style: "initials", size: "small", background: "auto" } });
    const framed = page.frameLocator("iframe");
    await framed.locator('.bt-page[data-template="midnight"] .bk-brand[data-style="initials"][data-size="small"]').waitFor();
    await framed.locator(".ap-slot").first().click();
    await framed.getByLabel("Your name").fill("Sam");
    await framed.getByLabel("Email").fill("sam@example.test");
    assert.ok(await framed.getByRole("button", { name: "Confirm booking" }).isDisabled());
    await page.goto("/book/ana");
    await logo.waitFor();
    assert.equal(await page.locator('[data-template="midnight"]').count(), 0);
    const branding = await (await page.request.get("/api/availability/branding")).json();
    assert.deepEqual(Object.keys(branding).sort(), ["companyName", "darkLogoUrl", "logoUrl", "showCompanyName"]);
    const design = async (data: object) => {
      const result = await page.request.put("/api/availability/me", { data });
      if (result.status() === 200) { await page.goto("/book/ana"); await brand.waitFor(); }
      return result.status();
    };
    const color = (selector: string) => brand.locator(selector).evaluate(el => getComputedStyle(el).backgroundColor);
    for (const bookingLogoBackground of ["red", "#fff", "#12345g", "url(x)"]) {
      assert.equal(await design({ bookingLogoBackground }), 400);
    }
    // The logo alone, with no name even when names are on.
    assert.equal(await design({ bookingLogoStyle: "logo-only", bookingLogoBackground: "#102030" }), 200);
    await page.getByRole("img", { name: "Fern & Company" }).waitFor();
    assert.equal(await brand.innerText(), "");
    assert.equal(await color("img"), "rgb(16, 32, 48)");
    assert.equal(await design({ bookingLogoBackground: "transparent" }), 200);
    assert.equal(await color("img"), "rgba(0, 0, 0, 0)");
    assert.equal(await design({ bookingLogoStyle: "initials" }), 200);
    assert.equal(await color(".bk-initials"), "rgba(0, 0, 0, 0)");
    assert.equal(await design({ bookingLogoBackground: "#ffffff" }), 200);
    assert.equal(await color(".bk-initials"), "rgb(255, 255, 255)");
    assert.equal(await design({ bookingLogoStyle: "logo", bookingLogoSize: "medium", bookingLogoBackground: "auto" }), 200);
    await local.delete(schema.blogDesign);
    await page.unroute("**/api/public/booking/ana");
    await page.unroute("https://challenges.cloudflare.com/turnstile/**");
    assert.equal((await save("classic")).status(), 200);
    await local.update(schema.companies).set({ name: "Fern Studio" });

    user.id = "new-provider";
    user.email = "new@example.test";
    await local.insert(schema.betterAuthUser).values({
      ...user, tenantId, role: "Employee", isActive: true, name: "New", timezone: "Europe/Madrid",
      emailVerified: true, createdAt: new Date(), updatedAt: new Date(),
    });
    const draft = await (await save("law")).json();
    // Choosing a logo style is part of the design, so it doesn't publish a link either.
    const styled = await page.request.put("/api/availability/me", { data: { bookingLogoStyle: "initials" } });
    assert.equal((await styled.json()).availability.bookingSlug, null);
    assert.equal(draft.availability.bookingSlug, null);
    assert.equal(draft.availability.timezone, "Europe/Madrid");
    const published = await (await page.request.put("/api/availability/me", { data: { slotLengthMinutes: 60 } })).json();
    assert.equal(published.availability.bookingSlug, "new");
    assert.equal(published.availability.bookingTemplate, "law");
  });

  // Simulate Cloudflare callbacks in the isolated browser, including a blocked first load.
  let loads = 0;
  await page.route("https://challenges.cloudflare.com/turnstile/**", route => {
    if (++loads === 1) return route.abort();
    return route.fulfill({ contentType: "application/javascript", body: `
      window.turnstile = {
        render(container, options) {
          if (options.sitekey !== "test-site" || options.action !== "public_booking") throw Error();
          window.challenge = options;
          container.textContent = "Test challenge";
          return "test-widget";
        },
        remove() { delete window.challenge; },
      };
    ` });
  });
  await page.addInitScript(`
    Object.defineProperties(navigator, {
      canShare: { value: ({ files }) => files?.[0].type === "image/png" },
      share: { value: async ({ files }) => { window.shared = files?.[0].name; } },
      clipboard: { value: { writeText: async url => { window.copied = url; } } },
    });
  `);
  await page.goto("/book/ana");
  await page.locator(".ap-slots button").first().click();
  const confirm = page.getByRole("button", { name: "Confirm booking" });
  const retry = page.getByRole("button", { name: "Retry verification" });
  const verify = async (token: string) => {
    await page.getByText("Test challenge").waitFor();
    await page.evaluate(value => (window as any).challenge.callback(value), token);
  };
  await retry.click();
  assert.ok(await confirm.isDisabled());
  await verify("first");
  await page.getByRole("button", { name: "Back to times" }).click();
  await page.locator(".ap-slots button").first().click();
  assert.ok(await confirm.isDisabled());
  await verify("expired");
  await page.evaluate(() => (window as any).challenge["expired-callback"]());
  await retry.click();
  assert.ok(await confirm.isDisabled());
  await page.getByLabel("Your name").fill("Sam Green");
  await page.getByLabel("Email").fill("sam@example.test");
  await page.getByLabel("Note").fill("Private note");
  await verify("invalid");
  await confirm.click();
  await page.getByText(/complete verification again/).waitFor();
  assert.ok(await confirm.isDisabled());
  assert.equal(await page.getByLabel("Your name").inputValue(), "Sam Green");
  assert.equal((await local.select().from(schema.emailContacts)).length, 0);
  await verify("valid");
  await confirm.click();
  await page.getByRole("button", { name: "Share QR code" }).click();
  assert.deepEqual(tokens, ["other-form", "other-host", "outage", "invalid", "valid"]);
  assert.equal(await page.evaluate(() => (window as any).shared), "booking-qr.png");
  await page.getByRole("button", { name: "Copy link" }).click();
  const url = new URL(await page.evaluate(() => (window as any).copied));
  assert.equal(await page.getByRole("link", { name: "Open booking" }).getAttribute("href"), url.href);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const [appointment] = await local.select().from(schema.appointments);
  await t.test("the dashboard shows only website bookings, with private per-user read state", async t => {
    const main = "22222222-2222-4222-8222-222222222222";
    const other = "33333333-3333-4333-8333-333333333333";
    let viewer = "";
    t.mock.method(auth.api, "getSession", async () => viewer
      ? { user: { id: viewer, email: viewer + "@example.test" }, session: { id: "s" } } : null);
    assert.equal((await page.request.get(feed)).status(), 401);
    await local.insert(schema.tenants).values({ id: other, slug: other, name: "Other", isActive: true });
    for (const id of ["colleague", "outsider"]) {
      await local.insert(schema.betterAuthUser).values({
        id, tenantId: id === "outsider" ? other : tenantId, name: id, role: "Employee", isActive: true,
        email: id + "@example.test", emailVerified: true, createdAt: new Date(), updatedAt: new Date(),
      });
    }
    viewer = "provider";
    await local.insert(schema.shops).values({ id: main, tenantId, name: "Studio", isDefault: true });
    await local.insert(schema.appointments).values({ ...appointment, id: "manual" });
    const list = async (shopId?: string) => {
      const result = await page.request.get(feed, { headers: shopId ? { "x-shop-id": shopId } : {} });
      assert.equal(result.status(), 200);
      assert.match(result.headers()["cache-control"], /no-store/);
      return (await result.json()).notifications;
    };
    const notifications = await list(main);
    assert.equal(notifications.length, 1);
    const [item] = notifications;
    assert.equal(item.kind, "public_booking");
    assert.equal(item.appointmentId, appointment.id);
    assert.equal(item.appointmentDate, appointment.appointmentDate.toISOString());
    assert.equal(item.customerName, "Sam Green");
    assert.equal(item.unread, true);
    const details = await page.request.get("/api/appointments/" + item.appointmentId);
    assert.equal((await details.json()).appointment.provider.name, "Ana");
    assert.doesNotMatch(JSON.stringify(item), /Private note|sam@example.test|confirmationToken/);
    const mark = async (shopId: string) => {
      const result = await page.request.patch(feed + "/read", {
        headers: { "x-shop-id": shopId }, data: { ids: [item.id] },
      });
      assert.equal(result.status(), 204);
    };
    assert.deepEqual(await list(other), []);
    await mark(other);
    viewer = "outsider";
    assert.deepEqual(await list(), []);
    await mark(main);
    viewer = "provider";
    assert.equal((await list())[0].unread, true);
    await local.insert(schema.appointments).values({ ...appointment, id: "later" });
    await local.insert(schema.dashboardNotifications).values({ tenantId, kind: "public_booking", appointmentId: "later" });
    await mark(main);
    await mark(main);
    assert.deepEqual((await list()).map((row: any) => [row.appointmentId, row.unread]), [["later", true], [appointment.id, false]]);
    viewer = "colleague";
    assert.equal((await list())[1].unread, true);
    await local.insert(schema.rolePermissions).values({ tenantId, role: "Employee", permissions: '{"appointments.view":false}' });
    assert.equal((await page.request.get(feed)).status(), 403);
    await memory.exec("DELETE FROM appointments WHERE id IN ('manual', 'later')");
    assert.equal((await local.select().from(schema.dashboardNotifications)).length, 1);
  });
  assert.equal(url.pathname, "/book/view/" + appointment.id);
  assert.ok(!url.href.includes(appointment.confirmationToken!));
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download QR" }).click();
  assert.equal((await download).suggestedFilename(), "booking-qr.png");

  // Sample every module of the actual rendered PNG against the expected URL.
  const { modules } = QRCode.create(url.href, { errorCorrectionLevel: "M" });
  const bits = await page.getByRole("img", { name: /Scan to view/ }).evaluate((img: HTMLImageElement, size) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = img.naturalWidth;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const scale = canvas.width / (size + 8);
    return Array.from({ length: size * size }, (_, i) =>
      Number(ctx.getImageData((i % size + 4.5) * scale, (Math.floor(i / size) + 4.5) * scale, 1, 1).data[0] < 128));
  }, modules.size);
  assert.deepEqual(bits, Array.from(modules.data));

  const api = "/api/public/booking/view/" + appointment.id;
  const headers = { "X-Appointment-View": url.hash.slice(1) };
  assert.equal((await page.request.get(api)).status(), 404);
  assert.equal((await page.request.get(api, { headers: { "X-Appointment-View": "a".repeat(43) } })).status(), 404);
  assert.equal((await page.request.get(api, { headers: { "X-Appointment-View": appointment.confirmationToken! } })).status(), 404);
  const view = await page.request.get(api, { headers });
  assert.match(view.headers()["cache-control"], /no-store/);
  assert.deepEqual(Object.keys((await view.json()).appointment).sort(), ["durationMinutes", "id", "location", "startUtc", "status", "title"]);
  assert.equal((await page.request.post(`/api/appointments/${appointment.id}/decline`, { data: { token: url.hash.slice(1) } })).status(), 404);

  await local.update(schema.userAvailability).set({ isEnabled: false });
  await local.update(schema.appointments).set({ appointmentDate: new Date("2040-03-02T11:30:00Z"), location: "Studio B" });
  const visitor = await browser.newPage({ baseURL, timezoneId: "UTC", locale: "en-US" });
  visitor.setDefaultTimeout(5000);
  await visitor.goto(url.href);
  await visitor.getByRole("heading", { name: "Booking with Ana" }).waitFor();
  await visitor.getByText("Studio B").waitFor();
  await visitor.getByText(/11:30 AM/).waitFor();
  assert.doesNotMatch(await visitor.locator("body").innerText(), /Private note|Sam Green|sam@example.test/);
  assert.equal((await local.select().from(schema.appointments))[0].status, "scheduled");
  await visitor.goto(url.pathname + "#invalid");
  await visitor.getByText(/invalid or has expired/).waitFor();
  assert.equal(await visitor.getByText("Studio B").count(), 0);
  await local.update(schema.appointments).set({ status: "cancelled" });
  await visitor.goto(url.href);
  await visitor.getByText("cancelled", { exact: true }).waitFor();
  assert.equal(await visitor.getByText("Add to calendar").count(), 0);
  await local.update(schema.appointments).set({ customerId: "someone-else" });
  assert.equal((await page.request.get(api, { headers })).status(), 404);
  await local.update(schema.appointments).set({ customerId: appointment.customerId, appointmentDate: new Date(0) });
  await visitor.reload();
  await visitor.getByText(/invalid or has expired/).waitFor();
  assert.equal(await visitor.getByRole("img", { name: /Scan to view/ }).count(), 0);
});
