// node --import tsx --test tests/loyalty.browser.ts
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { generateVAPIDKeys, generateRequestDetails } from "web-push";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { getTableColumns, getTableName } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { build } from "esbuild";
import express from "express";
import cookieParser from "cookie-parser";
import { chromium, devices, webkit, type Page } from "playwright";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import QRCode from "qrcode";
import jsQR from "jsqr";
import sharp from "sharp";
import * as schema from "../shared/schema";
import { loyaltyTermsVersion } from "../shared/loyalty";
import { resolvePermissions } from "../shared/rolePermissions";
import { resend } from "../shared/mail/resend";

test("loyalty from publishing a QR to earning and redeeming a reward", async t => {
  process.env.DATABASE_URL = "postgres://nobody@127.0.0.1:1/none";
  process.env.BETTER_AUTH_SECRET = "isolated-loyalty-test-secret-with-enough-length";
  process.env.COOKIES_SECURE = "false";
  process.env.EMAIL_PROVIDER = "resend";
  delete process.env.REDIS_URL;
  const vapid = generateVAPIDKeys();
  process.env.VAPID_SUBJECT = "mailto:owner@example.test";
  process.env.VAPID_PUBLIC_KEY = vapid.publicKey;
  process.env.VAPID_PRIVATE_KEY = vapid.privateKey;
  const { db } = await import("../server/db");
  const { storage } = await import("../server/storage");
  const { auth } = await import("../server/auth");
  const { loyaltyPage, loyaltyRoutes, publicLoyaltyRoutes } = await import("../server/routes/loyaltyRoutes");
  const { contactRoutes } = await import("../server/routes/email/contactRoutes");
  const { filterByShop } = await import("../server/middleware/shop-filter");
  const { pushTransport } = await import("../server/services/loyaltyPush");
  const messages: string[] = [];
  let expiredPush = false;
  t.mock.method(pushTransport, "send", async (sub, payload, options) => {
    const details = generateRequestDetails(sub, payload, options);
    assert.equal(details.headers["Content-Encoding"], "aes128gcm");
    assert.equal(details.headers.TTL, 120);
    messages.push(payload);
    if (expiredPush) throw Object.assign(new Error("gone"), { statusCode: 410 });
    return { statusCode: 201 };
  });
  const memory = new PGlite();
  t.after(() => memory.close());
  const local = drizzle(memory, { schema });
  for (const table of [schema.tenants, schema.betterAuthUser, schema.betterAuthSession, schema.companies, schema.rolePermissions, schema.emailContacts, schema.bouncedEmails,
    schema.shops, schema.emailLists, schema.contactListMemberships, schema.contactTags, schema.contactTagAssignments]) {
    const columns = Object.values(getTableColumns(table)).map(c =>
      `"${c.name}" ${c.getSQLType()}${c.name === "id" ? " PRIMARY KEY DEFAULT gen_random_uuid()" : ""}`);
    await memory.exec(`CREATE TABLE "${getTableName(table)}" (${columns.join(", ")})`);
  }
  await memory.exec(readFileSync("migrations/072_loyalty.sql", "utf8"));
  await memory.exec(readFileSync("migrations/073_loyalty_stamp_requests.sql", "utf8"));
  await memory.exec(readFileSync("migrations/074_loyalty_push.sql", "utf8"));
  await memory.exec(readFileSync("migrations/075_loyalty_guest_visits.sql", "utf8"));
  await memory.exec(readFileSync("migrations/076_loyalty_offline_checkout.sql", "utf8"));
  await memory.exec(`
    CREATE UNIQUE INDEX email_contacts_tenant_email_unique ON email_contacts(tenant_id,email);
    ALTER TABLE email_contacts ALTER COLUMN status SET DEFAULT 'active',
      ALTER COLUMN created_at SET DEFAULT now(), ALTER COLUMN added_date SET DEFAULT now();
  `);
  for (const method of ["select", "insert", "update", "delete", "transaction"] as const) {
    (db as any)[method] = local[method].bind(local);
  }
  (db as any).query = local.query;
  let light = false;
  t.mock.method(storage, "isLightTenant", async () => light);
  const tenantId = "11111111-1111-4111-8111-111111111111";
  const otherId = "22222222-2222-4222-8222-222222222222";
  const shopId = "33333333-3333-4333-8333-333333333333";
  await local.insert(schema.shops).values({ id: shopId, tenantId, isDefault: true, name: "Main" });
  const user = { id: "owner", email: "owner@example.test", tenantId, role: "Owner" };
  for (const id of [tenantId, otherId]) {
    await local.insert(schema.tenants).values({ id, slug: id, name: "Test", isActive: true });
  }
  for (const u of [user, { ...user, id: "staff", role: "Employee" }, { ...user, id: "other", tenantId: otherId }]) {
    await local.insert(schema.betterAuthUser).values({ ...u, name: u.id, isActive: true, emailVerified: true, createdAt: new Date(), updatedAt: new Date() });
  }
  await local.insert(schema.companies).values({ tenantId, name: "Orchard Café", ownerId: user.id });
  const session = { user, session: { id: "s", userId: user.id, expiresAt: "2099-01-01T00:00:00Z", token: "t" } };
  await local.insert(schema.betterAuthSession).values({ ...session.session,
    expiresAt: new Date(session.session.expiresAt), createdAt: new Date(), updatedAt: new Date() });
  t.mock.method(auth.api, "getSession", async ({ headers }: { headers: Headers }) => {
    const id = headers.get("x-test-user");
    return id ? { ...session, user: { ...user, id } } : null;
  });
  const tunnelURL = "https://apiz.tabrik.app";
  process.env.LOYALTY_CARD_ORIGIN = tunnelURL;
  const receipts: { to: string; text: string; key: string }[] = [];
  let failReceipt = false;
  let emailCode = "";
  t.mock.method(resend, "send", async (mail, key) => {
    if (mail.tags[0].value === "loyalty-stamp") {
      if (failReceipt) throw new Error("Outage");
      receipts.push({ to: mail.to, text: mail.text, key });
    } else {
      assert.equal(mail.tags[0].value, "loyalty-sign-in");
      emailCode = mail.text.match(/\d{6}/)![0];
    }
    return { data: { id: "sent" }, error: null };
  });

  const { outputFiles } = await build({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClientProvider } from "@tanstack/react-query";
      import { queryClient } from "@/lib/queryClient";
      import "@/i18n";
      import "@/components/newsletter/newsletter.css";
      import "@/components/ui/notifications.css";
      import { NotificationBell } from "@/components/ui/notification-bell";
      import Requests from "@/pages/loyalty-requests";
      import Loyalty from "@/pages/loyalty";
      import Contacts from "@/pages/email-contacts";
      import { Provider } from "react-redux";
      import { store } from "@/store";
      import Public from "@/pages/public-loyalty";
      createRoot(document.getElementById("root")).render(<QueryClientProvider client={queryClient}>
        {location.pathname === "/contacts" ? <Provider store={store}><Contacts /></Provider> :
        location.pathname.startsWith("/loyalty") ? <Provider store={store}>
          <div style={{display:"flex", justifyContent:"end", padding:"12px 30px 0"}}>
            <NotificationBell />
          </div>
          {location.pathname === "/loyalty" ? <Loyalty /> : <Requests />}
        </Provider> : <Public />}
      </QueryClientProvider>);
    ` },
    alias: { "@assets": process.cwd() + "/attached_assets" }, loader: { ".svg": "dataurl" },
    bundle: true, write: false, jsx: "automatic", outdir: "out", external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": JSON.stringify({ DEV: true, VITE_LOYALTY_CARD_ORIGIN: tunnelURL }) },
  });
  const base = await postcss([tailwindcss("./tailwind.config.ts")]).process(
    readFileSync("client/src/index.css", "utf8"), { from: undefined },
  );
  const app = express();
  app.use(express.json(), cookieParser());
  app.get("/api/auth/get-session", (_, res) => res.json(session));
  app.get("/api/subscription/tenant-plan", (_, res) => res.json({ plan: { featureSet: "full" } }));
  app.get("/api/appointments/notifications", (_, res) => res.json({ notifications: [] }));
  app.get("/api/me/permissions", (_, res) => res.json({ permissions: resolvePermissions("Owner") }));
  app.use("/api/loyalty", loyaltyRoutes);
  app.use("/api/public/loyalty", publicLoyaltyRoutes);
  app.use("/api", filterByShop, contactRoutes);
  app.use(express.static("client/public"));
  app.use("/locales", express.static("client/public/locales"));
  app.get("/app.js", (_, res) => res.type("js").send(outputFiles.find(f => f.path.endsWith(".js"))!.text));
  app.get("/app.css", (_, res) => res.type("css").send(base.css + outputFiles.find(f => f.path.endsWith(".css"))!.text));
  app.get("/rewards/:id", loyaltyPage);
  app.get(["/contacts", "/loyalty", "/loyalty/requests", "/rewards/:id"], (req, res) => res.send(`<!doctype html><head>${res.locals.loyaltyHead ?? ""}<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"></head><main id="root" class="${!req.path.startsWith("/rewards") ? "newsletter-shell" : ""}"></main><script src="/app.js"></script>`));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseURL = `http://127.0.0.1:${address.port}`;
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const admin = await browser.newPage({ baseURL, viewport: { width: 1280, height: 850 }, extraHTTPHeaders: { "x-test-user": "owner" } });
  const mobileBrowser = process.env.TEST_WEBKIT_PATH
    ? await webkit.launch({ executablePath: process.env.TEST_WEBKIT_PATH }) : browser;
  if (mobileBrowser !== browser) t.after(() => mobileBrowser.close());
  const phone = await mobileBrowser.newPage({ ...devices["iPhone 13"], baseURL, deviceScaleFactor: 1 });
  const errors: Error[] = [];
  for (const page of [admin, phone]) {
    page.setDefaultTimeout(6000);
    page.on("pageerror", error => errors.push(error));
  }
  const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
  const shot = async (page: Page, name: string, fullPage = true) => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    if (process.env.SHOTS) await page.screenshot({ animations: "disabled", path: process.env.SHOTS + "/" + name + ".png", fullPage });
  };
  const api = "/api/loyalty";
  assert.equal((await phone.request.get(api)).status(), 401);
  await admin.goto("/loyalty");
  await admin.getByLabel("Free item or reward").fill("Free latte");
  assert.equal(await admin.locator(".lc-stamps span").count(), 10);
  for (const name of ["Espresso", "Bloom", "Alpine", "Surf", "Midnight", "Citrus"]) {
    await button(admin, name).click();
    assert.equal(await button(admin, name).getAttribute("aria-pressed"), "true");
  }
  await shot(admin, "designer");
  await admin.setViewportSize({ width: 320, height: 700 });
  await admin.getByLabel("Stamps per reward").fill("30");
  assert.equal(await admin.locator(".lc-stamps span").count(), 30);
  await shot(admin, "narrow-designer");
  await admin.setViewportSize({ width: 1280, height: 850 });
  await admin.getByLabel("Stamps per reward").fill("2");
  await button(admin, "Publish & get QR code").click();
  const link = await admin.getByRole("link", { name: "Open card" }).getAttribute("href");
  assert.ok(link?.startsWith(tunnelURL + "/rewards/"));
  const qr = await admin.getByRole("img", { name: "Scan to open your loyalty card" }).getAttribute("src");
  const pixels = (png: Buffer) => sharp(png).removeAlpha().raw().toBuffer();
  const expected = await QRCode.toBuffer(link!, { width: 1024, margin: 4, errorCorrectionLevel: "M" });
  assert.ok((await pixels(Buffer.from(qr!.split(",")[1], "base64"))).equals(await pixels(expected)));
  assert.equal(await admin.getByRole("link", { name: "Download QR" }).getAttribute("href"), qr);
  await shot(admin, "counter");
  await admin.emulateMedia({ media: "print" });
  assert.equal(await admin.locator(".ly-print small").innerText(), link);
  assert.equal(await admin.locator(".ly-print img").getAttribute("src"), qr);
  assert.equal(await admin.locator(".ly").isVisible(), false);
  await shot(admin, "print");
  await admin.emulateMedia({ media: "screen" });
  await admin.evaluate(() => { window.print = () => document.body.dataset.printed = document.querySelector(".ly-print")!.className; });
  await button(admin, "Print QR").click();
  assert.deepEqual(await admin.locator(".ly-print-modes button").allTextContents(), ["Templates", "Plain QR"]);
  assert.equal(await button(admin, "Templates").getAttribute("aria-pressed"), "true");
  assert.equal(await button(admin, "Citrus").getAttribute("aria-pressed"), "true");
  const download = admin.getByRole("link", { name: "Download PNG" });
  const posters = new Set<string>();
  for (const name of ["Citrus", "Bloom", "Alpine", "Surf", "Midnight", "Espresso"]) {
    await button(admin, name).click();
    const proof = admin.getByRole("img", { name: name + " poster preview" });
    await proof.waitFor();
    const exported = admin.waitForEvent("download");
    await download.click();
    const png = sharp(await (await exported).path());
    const { width, height } = await png.metadata();
    assert.deepEqual([width, height], [1536, 2048]);
    const tile = await png.clone().extract({ left: 979, top: 1515, width: 480, height: 480 }).ensureAlpha().raw().toBuffer();
    assert.equal(jsQR(new Uint8ClampedArray(tile), 480, 480)?.data, link);
    posters.add((await png.clone().extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer()).toString("hex"));
    assert.equal(await proof.getAttribute("src"), await download.getAttribute("href"));
    await shot(admin, "template-" + name, false);
  }
  assert.equal(posters.size, 6);
  await button(admin, "Print poster").click();
  assert.equal(await admin.locator("body").getAttribute("data-printed"), "ly-print ly-print-poster");
  async function checkPosterPrint(name: string) {
    const src = await download.getAttribute("href");
    await admin.emulateMedia({ media: "print" });
    assert.equal(await admin.locator(".ly-print-poster img").getAttribute("src"), src);
    await shot(admin, name);
    assert.equal(await admin.locator(".ly-print-dialog").isVisible(), false);
    assert.equal(await admin.locator(".ly-print-poster img").isVisible(), true);
    for (const format of ["A4", "Letter"]) {
      const pdf = await admin.pdf({ format, margin: { top: "15mm", bottom: "15mm", left: "15mm", right: "15mm" } });
      assert.equal(pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length, 1);
    }
    await admin.emulateMedia({ media: "screen" });
  }
  await checkPosterPrint("template-print");
  await admin.setViewportSize({ width: 375, height: 812 });
  await shot(admin, "template-phone", false);
  await admin.setViewportSize({ width: 1280, height: 850 });
  await button(admin, "Plain QR").click();
  await shot(admin, "plain-qr", false);
  await button(admin, "Print QR only").click();
  assert.equal(await admin.locator("body").getAttribute("data-printed"), "ly-print");
  assert.equal(await admin.locator(".ly-print img").getAttribute("src"), qr);
  assert.equal(await download.count(), 0);
  await button(admin, "Templates").click();
  await button(admin, "Print poster").click();
  assert.equal(await admin.locator("body").getAttribute("data-printed"), "ly-print ly-print-poster");
  await button(admin, "Close").click();
  assert.equal(await admin.locator(".ly-print img").getAttribute("src"), qr);
  const path = "/api/public/loyalty/" + link!.split("/").pop();
  const program = (await (await admin.request.get(api)).json()).program;
  assert.equal(link, tunnelURL + "/rewards/" + program.id);
  assert.equal(program.theme, "citrus");
  assert.equal((await admin.request.post(api + "/ad", { data: {} })).status(), 404);

  // Checkout staff can print a card with the maximum stamp goal on mobile.
  const printer = await mobileBrowser.newPage({ ...devices["iPhone 13"], baseURL, deviceScaleFactor: 1,
    extraHTTPHeaders: { "x-test-user": "staff" } });
  printer.setDefaultTimeout(6000);
  await printer.route("**/api/me/permissions", route => route.fulfill({ json: { permissions: { "loyalty.checkout": true } } }));
  await printer.route("**/api/loyalty", route => route.fulfill({ json: {
    business: "Orchard Café", program: { ...program, goal: 30, theme: "midnight", reward: "Free brunch for two with coffee and a selection of fresh pastries" },
  } }));
  await printer.goto("/loyalty");
  await button(printer, "Print QR").click();
  await printer.locator(".ly-proof img").evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  assert.equal(await button(printer, "Print poster").isEnabled(), true);
  assert.deepEqual(await printer.locator(".ly-print-modes button").allTextContents(), ["Templates", "Plain QR"]);
  await shot(printer, "template-30", false);
  await printer.close();
  const staff = { "x-test-user": "staff" };
  assert.equal((await admin.request.put(api, { data: program, headers: staff })).status(), 403);
  assert.equal((await admin.request.put(api, { data: { ...program, goal: 0 } })).status(), 400);
  const email = "Kim@Example.test";
  const password = "Test#Pass2026";
  // Serve the printout's tunnel address from the isolated loopback fixture.
  const visitor = await browser.newPage({ viewport: { width: 375, height: 812 } });
  const requests: string[] = [];
  await visitor.route("**/*", async route => {
    const url = new URL(route.request().url());
    requests.push(url.origin);
    if (url.origin !== tunnelURL) return route.abort();
    const response = await route.fetch({ url: baseURL + url.pathname });
    // The laptop gateway serves static HTML without Express's dynamic card head.
    if (route.request().isNavigationRequest()) {
      const body = (await response.text()).replace(/<head>.*?<meta name="viewport"/, '<head><meta name="viewport"');
      return route.fulfill({ response, body });
    }
    await route.fulfill({ response });
  });
  await visitor.goto(link!);
  await visitor.getByLabel("Email address").waitFor({ timeout: 6000 });
  assert.deepEqual([...new Set(requests)], [tunnelURL]);
  assert.equal(await visitor.title(), "Orchard Café");
  assert.equal(await visitor.locator('link[rel="manifest"]').getAttribute("href"), path + "/manifest.webmanifest");
  const cardPath = new URL(link!).pathname;
  await phone.goto(cardPath + "?source=scan");
  assert.equal(await admin.locator('link[rel="manifest"]').count(), 0);
  assert.equal(await phone.title(), "Orchard Café");
  assert.equal(await phone.locator('meta[name="apple-mobile-web-app-capable"]').getAttribute("content"), "yes");
  const manifestUrl = await phone.locator('link[rel="manifest"]').getAttribute("href");
  const manifestResponse = await phone.request.get(manifestUrl!);
  assert.match(manifestResponse.headers()["content-type"], /application\/manifest\+json/);
  const manifest = await manifestResponse.json();
  assert.equal(manifest.name, "Orchard Café");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.id, cardPath);
  assert.equal(manifest.start_url, cardPath);
  assert.equal(manifest.scope, cardPath);
  assert.equal(await phone.locator('link[rel="apple-touch-icon"]').getAttribute("href"), manifest.icons[0].src);
  for (const icon of manifest.icons) {
    const response = await phone.request.get(icon.src);
    assert.equal(response.headers()["content-type"], "image/png");
    const info = await sharp(await response.body()).metadata();
    assert.equal(info.hasAlpha, false);
    assert.equal(`${info.width}x${info.height}`, icon.sizes);
  }
  await button(phone, "Save as app").click();
  await phone.getByRole("dialog", { name: "Add to Home Screen" }).waitFor();
  await phone.getByRole("dialog").locator("img").evaluate(node => (node as HTMLImageElement).decode());
  await shot(phone, "ios-guide", false);
  await button(phone, "Got it").click();
  await phone.getByRole("dialog").waitFor({ state: "hidden" });
  await shot(phone, "guest-email");
  await button(phone, "Loyalty and promotion terms").click();
  await phone.getByRole("dialog").getByText("Promotional offers").waitFor();
  await shot(phone, "guest-terms", false);
  await button(phone, "Got it").click();
  assert.equal(await phone.getByRole("checkbox").count(), 0);
  assert.equal(await phone.getByText(/Joining the program includes email newsletters/).count(), 0);
  assert.equal((await phone.request.post(path + "/email", { data: { email, termsVersion: "1" } })).status(), 400);
  assert.equal((await phone.request.post(path + "/email", { data: { email, termsVersion: loyaltyTermsVersion, marketing: false } })).status(), 400);
  assert.equal((await phone.request.post(path + "/email", { data: { email } })).status(), 400);
  await phone.getByLabel("Email address").fill(email);
  await button(phone, "Send email code").click();
  await phone.getByLabel("Email code", { exact: true }).waitFor();
  await shot(phone, "guest-verify");
  assert.equal((await phone.request.post(path + "/email", { data: { email, termsVersion: loyaltyTermsVersion } })).status(), 429);
  assert.equal((await phone.request.post(path + "/login", { data: { email, code: "000000" } })).status(), 400);
  assert.equal((await local.select().from(schema.loyaltyMembers)).length, 0);
  await phone.getByLabel("Email code", { exact: true }).fill(emailCode);
  await phone.locator("summary").click();
  await phone.getByLabel("New password").fill(password);
  await button(phone, "Open card").click();
  await button(phone, "Show checkout code").waitFor();
  const [enrollment] = await local.select().from(schema.emailContacts);
  assert.equal(enrollment.email, email.toLowerCase());
  assert.equal(enrollment.tenantId, tenantId);
  assert.equal(enrollment.consentMethod, "loyalty_email_v" + loyaltyTermsVersion);
  assert.equal(enrollment.consentGiven, true);
  assert.equal(enrollment.prefMarketing, true);
  assert.equal(enrollment.prefNewsletters, true);
  const replay = await phone.request.post(path + "/login", { data: { email, code: emailCode } });
  assert.equal(replay.status(), 400);
  // Relaunch at the saved URL using the Home Screen display mode.
  await phone.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await phone.goto(manifest.start_url);
  await button(phone, "Show checkout code").waitFor();
  assert.equal(await button(phone, "Save as app").count(), 0);
  assert.equal(await phone.locator(".lc-foot strong").innerText(), "0 / 2 stamps");
  assert.equal(await phone.locator(".lc-stamps button, .lc-hint").count(), 0);
  await shot(phone, "mobile");
  const getCode = async () => {
    await button(phone, "Show checkout code").click();
    const shown = await phone.locator(".ly-code").innerText();
    assert.match(shown, /^\d{3} \d{3}$/);
    await phone.getByText("Show staff this QR code or the 6-digit code below.").waitFor();
    return shown.replace(" ", "");
  };
  // Exercise a unique-index collision deterministically. Sequence increments
  // survive the savepoint rollback so the retry can succeed.
  await memory.exec(`
    CREATE SEQUENCE checkout_attempt;
    CREATE FUNCTION collide_once() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF nextval('checkout_attempt') = 1 THEN RAISE unique_violation; END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER checkout_collision BEFORE UPDATE OF checkout_code ON loyalty_members
      FOR EACH ROW EXECUTE FUNCTION collide_once();
  `);
  const expired = await getCode();
  await memory.exec("DROP TRIGGER checkout_collision ON loyalty_members");
  const wallet = async () => (await (await phone.request.get(path)).json()).member;
  const reserve = () => phone.request.post(path + "/checkout", { data: { offline: true } });
  const oldPass = await (await reserve()).json();
  assert.deepEqual(await (await reserve()).json(), oldPass);
  await memory.exec("UPDATE loyalty_members SET checkout_expires = now() - interval '1 minute', offline_expires = now() - interval '1 minute'");
  assert.equal((await admin.request.post(api + "/checkout", { data: { action: "lookup", version: 1, code: oldPass.code } })).status(), 409);
  const expiredLookup = await admin.request.post(api + "/checkout", { data: { action: "lookup", version: 1, code: expired } });
  assert.equal(expiredLookup.status(), 409);
  await memory.exec("UPDATE loyalty_members SET offline_code = '01234567', offline_expires = now() + interval '1 hour'");
  const legacy = { action: "lookup", version: 1, code: "01234567" };
  assert.equal((await (await admin.request.post(api + "/checkout", { data: legacy })).json()).stampOnly, true);
  await phone.reload();
  const code = await getCode();
  assert.match(code, /^[1-9]\d{5}$/);
  assert.equal((await admin.request.post(api + "/checkout", { data: legacy })).status(), 409);
  const data = { action: "lookup", code, version: 1 };
  assert.equal((await admin.request.post(api + "/checkout", { headers: { "x-test-user": "other" }, data })).status(), 409);
  const card = await (await admin.request.post(api + "/checkout", { headers: staff, data })).json();
  assert.deepEqual(Object.keys(card).sort(), ["id", "rewards", "stamps"]);
  await button(phone, "Back").click();
  assert.equal(await button(phone, "Request a stamp").isEnabled(), true);
  await phone.context().setOffline(true);
  await phone.getByText(/You’re offline/).waitFor();
  assert.ok(await button(phone, "Request a stamp").isDisabled());
  await shot(phone, "offline");
  const offlineCode = await getCode();
  assert.match(offlineCode, /^0\d{5}$/);
  await phone.getByRole("img", { name: "One-time checkout QR code" }).waitFor();
  await shot(phone, "offline-qr");
  await button(phone, "Back").click();
  assert.equal(await getCode(), offlineCode);
  const checkout = (action: string) => admin.request.post(api + "/checkout", { headers: staff, data: { ...data, code: offlineCode, id: card.id, action } });
  assert.deepEqual(await (await checkout("lookup")).json(), { ...card, stampOnly: true });
  assert.equal((await checkout("redeem")).status(), 409);
  const attempts = await Promise.all([checkout("stamp"), checkout("stamp")]);
  assert.deepEqual(attempts.map(r => r.status()).sort(), [200, 409]);
  assert.equal((await admin.request.post(api + "/checkout", { headers: staff, data })).status(), 409);
  await phone.context().setOffline(false);
  await phone.getByText("1 / 2 stamps").waitFor();
  assert.ok(await button(phone, "Request a stamp").isEnabled());
  const stampButton = (n: number) => button(phone, "View details for stamp " + n);
  const details = phone.getByRole("dialog");
  assert.equal(await phone.locator(".lc-stamps button").count(), 1);
  await stampButton(1).click();
  await details.getByText("Added", { exact: true }).waitFor();
  const [direct] = await local.select().from(schema.loyaltyEvents);
  assert.equal(await details.locator("time").getAttribute("datetime"), direct.createdAt.toISOString());
  await phone.keyboard.press("Escape");
  await details.waitFor({ state: "hidden" });
  await phone.locator(".lc-stamps button:focus").waitFor();
  assert.ok(await stampButton(1).evaluate(el => document.activeElement === el));
  const checkoutQr = phone.getByRole("img", { name: "One-time checkout QR code" });
  const stampCode = await getCode();
  const stampImage = await checkoutQr.getAttribute("src");
  await shot(phone, "checkout-qr");

  // Use a real video track containing QR pixels. No camera access or mock decoder.
  const camera = async (src: string) => admin.evaluate(async src => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#eee";
    ctx.fillRect(0, 0, 640, 480);
    const stream = canvas.captureStream(10);
    ctx.drawImage(img, 160, 80, 320, 320);
    navigator.mediaDevices.getUserMedia = async () => stream;
    (window as any).track = stream.getVideoTracks()[0];
  }, src);
  const stopped = () => admin.waitForFunction(() => (window as any).track.readyState === "ended");
  await camera(qr!);
  await button(admin, "Scan card QR").click();
  await admin.getByText("Use the checkout QR from a customer’s card for this business.").waitFor();
  await shot(admin, "scanner");
  await button(admin, "Cancel").click();
  await stopped();
  await camera(stampImage!);
  await button(admin, "Scan card QR").click();
  await button(admin, "Add stamp").waitFor();
  await stopped();
  assert.equal((await local.select().from(schema.loyaltyEvents)).length, 1);
  assert.equal(await button(admin, "Redeem reward").count(), 0);
  await button(admin, "Add stamp").click();
  await phone.locator(".lc-foot").getByText("1 reward ready").waitFor();
  assert.equal(await phone.locator(".lc-earned").count(), 2);
  await shot(phone, "earned");
  await stampButton(2).click();
  await details.getByRole("heading", { name: "Stamp 2" }).waitFor();
  const second = (await local.select().from(schema.loyaltyEvents)).find(event => event.id !== direct.id)!;
  assert.equal(await details.locator("time").getAttribute("datetime"), second.createdAt.toISOString());
  await button(phone, "Close stamp details").click();
  await phone.context().setOffline(true);
  await phone.getByText(/You’re offline/).waitFor();
  const rewardPass = await getCode();
  await admin.getByLabel("Checkout code").fill(rewardPass);
  await button(admin, "Find card").click();
  await button(admin, "Add stamp").waitFor();
  assert.equal(await button(admin, "Redeem reward").count(), 0);
  assert.equal((await admin.request.post(api + "/checkout", { data: { ...data, code: rewardPass, id: card.id, action: "redeem" } })).status(), 409);
  await button(admin, "Cancel").click();
  await button(phone, "Back").click();
  await phone.context().setOffline(false);
  await phone.getByText(/You’re offline/).waitFor({ state: "hidden" });
  assert.equal(await checkoutQr.count(), 0);
  assert.equal((await admin.request.post(api + "/checkout", { data: { ...data, code: stampCode } })).status(), 409);
  await button(phone, "Sign out").click();
  await button(phone, "Sign in with a password").click();
  assert.equal((await admin.request.post(api + "/checkout", { data: { ...data, code: rewardPass } })).status(), 409);
  assert.equal(await phone.evaluate(() => localStorage.getItem("loyalty-pass:" + location.pathname.split("/").pop())), null);
  await phone.getByLabel("Email address").fill(email);
  await phone.getByLabel("Password", { exact: true }).fill(password);
  await button(phone, "Open card").click();
  const redeemCode = await getCode();
  await admin.getByLabel("Checkout code").fill(redeemCode.slice(0, 5));
  assert.ok(await button(admin, "Find card").isDisabled());
  await admin.getByLabel("Checkout code").fill(redeemCode.slice(0, 3) + " " + redeemCode.slice(3));
  await button(admin, "Find card").click();
  await button(admin, "Redeem reward").waitFor();
  await button(admin, "Cancel").click();

  const redeemImage = await checkoutQr.getAttribute("src");
  await admin.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Denied", "NotAllowedError"); };
  });
  await button(admin, "Scan card QR").click();
  await admin.getByText(/Live camera unavailable/).waitFor();
  await admin.locator('input[type="file"]').setInputFiles({
    name: "checkout.png", mimeType: "image/png", buffer: Buffer.from(redeemImage!.split(",")[1], "base64"),
  });
  await button(admin, "Redeem reward").waitFor();
  await button(admin, "Cancel").click();
  await camera(redeemImage!);
  await button(admin, "Scan card QR").click();
  await button(admin, "Redeem reward").click();
  await stopped();
  await phone.getByText("0 / 2 stamps").waitFor();
  assert.equal(await phone.locator(".lc-stamps button, .lc-hint").count(), 0);
  assert.deepEqual((await (await phone.request.get(path)).json()).member.stampDetails, []);
  assert.equal((await local.select().from(schema.loyaltyEvents)).length, 3);

  // A customer can request a visit directly from a saved card with the board already open.
  const board = api + "/requests";
  const boardLink = await admin.getByRole("link", { name: "Stamp requests" }).getAttribute("href");
  assert.equal(boardLink, "/loyalty/requests");
  // Simulate the browser push provider only. Use the real service worker,
  // opt-in UI, authenticated routes, storage and encrypted Web Push request builder.
  const sub = { endpoint: "https://web.push.apple.com/test-device",
    keys: { p256dh: generateVAPIDKeys().publicKey, auth: randomBytes(16).toString("base64url") } };
  const push = api + "/push";
  const iosStaff = await mobileBrowser.newPage({ ...devices["iPhone 13"], baseURL, deviceScaleFactor: 1,
    extraHTTPHeaders: { "x-test-user": "owner" } });
  await iosStaff.goto(boardLink!);
  await iosStaff.getByText(/In Safari, tap Share/).waitFor({ timeout: 6000 });
  await iosStaff.getByRole("heading", { name: "Phone notifications" }).waitFor();
  await shot(iosStaff, "stamp-push-ios");
  await iosStaff.close();
  const androidStaff = await browser.newPage({ ...devices["Pixel 7"], baseURL,
    extraHTTPHeaders: { "x-test-user": "owner" } });
  await androidStaff.addInitScript(() => Object.defineProperty(Notification, "permission", { value: "denied" }));
  await androidStaff.goto("/loyalty");
  await androidStaff.getByRole("heading", { name: "Phone notifications" }).waitFor();
  await androidStaff.getByText(/Notifications are blocked/).waitFor();
  assert.equal(await button(androidStaff, "Enable notifications").count(), 0);
  await androidStaff.close();
  // A browser can allow notifications but decline background push registration.
  // Exercise the installed Brave binary when available, otherwise emulate that
  // provider failure and keep the real service worker and notification APIs.
  // The headless shell denies notification permission. Use a full browser and a disposable profile.
  const brave = await chromium.launchPersistentContext("", {
    baseURL, permissions: ["notifications"], extraHTTPHeaders: { "x-test-user": "owner" },
    executablePath: process.env.TEST_BRAVE_PATH ?? chromium.executablePath(), ignoreDefaultArgs: ["--disable-background-networking"],
  });
  t.after(() => brave.close());
  brave.setDefaultTimeout(10000);
  if (!process.env.TEST_BRAVE_PATH) await brave.addInitScript({ content: `
    Object.defineProperty(navigator, "brave", { value: { isBrave: async () => true } });
    const stub = ${JSON.stringify({ ...sub, endpoint: "https://fcm.googleapis.com/fcm/send/test-browser" })};
    PushManager.prototype.getSubscription = async () => null;
    PushManager.prototype.subscribe = async () => {
      if (!window.providerReady) throw new DOMException("Registration failed - push service error", "AbortError");
      return { ...stub, options: {}, toJSON: () => stub, unsubscribe: async () => true };
    };
  ` });
  // Headless Brave clears notifications immediately. Record only successful
  // calls to the actual browser API, then dismiss any still visible in the OS.
  await brave.addInitScript({ content: `
    window.delivered = [];
    const show = ServiceWorkerRegistration.prototype.showNotification;
    ServiceWorkerRegistration.prototype.showNotification = async function(title, options) {
      await show.call(this, title, options);
      window.delivered.push({ title, tag: options.tag, body: options.body });
      for (const n of await this.getNotifications({ tag: options.tag })) n.close();
    };
  ` });
  const desktop = await brave.newPage();
  desktop.on("pageerror", error => errors.push(error));
  await desktop.goto("/loyalty");
  const browserTitle = desktop.getByRole("heading", { name: "Web browser notifications" });
  await browserTitle.waitFor();
  await desktop.locator(".lr-push button").waitFor();
  assert.equal(await desktop.locator(".lr-push button").innerText(), "Enable notifications", await desktop.locator(".lr-push").innerText());
  await button(desktop, "Enable notifications").click();
  await desktop.getByText(/Notifications are on while this site is open/).waitFor({ timeout: 20000 });
  await desktop.getByText(/Brave Settings/).waitFor();
  await shot(desktop, "stamp-push-brave");
  await desktop.goto(boardLink!);
  await browserTitle.waitFor();
  await button(desktop, "Turn off").waitFor();
  await desktop.setViewportSize({ width: 375, height: 780 });
  await browserTitle.waitFor();
  await shot(desktop, "stamp-push-narrow-desktop");
  assert.equal((await local.select().from(schema.loyaltyPushSubscriptions)).length, 0);
  assert.equal((await phone.request.put(push, { data: sub })).status(), 401);
  assert.equal((await admin.request.put(push, { data: { ...sub, endpoint: "https://example.test/send" } })).status(), 400);
  await admin.addInitScript({ content: `
    const stub = ${JSON.stringify(sub)};
    const subscription = {
      ...stub, options: {}, toJSON: () => stub,
      unsubscribe: async () => { localStorage.removeItem("test-sub"); return true; },
    };
    Object.defineProperty(Notification, "permission", { get: () => "granted" });
    Notification.requestPermission = async () => "granted";
    Object.assign(PushManager.prototype, {
      getSubscription: async () => localStorage.getItem("test-sub") ? subscription : null,
      subscribe: async () => { localStorage.setItem("test-sub", "1"); return subscription; },
    });
  ` });
  await admin.goto(boardLink!);
  await admin.getByRole("heading", { name: "Web browser notifications" }).waitFor();
  await button(admin, "Enable notifications").click();
  await button(admin, "Turn off").waitFor();
  await shot(admin, "stamp-push-enabled");
  assert.equal((await local.select().from(schema.loyaltyPushSubscriptions)).length, 1);
  await button(admin, "Turn off").click();
  await button(admin, "Enable notifications").waitFor();
  assert.equal((await local.select().from(schema.loyaltyPushSubscriptions)).length, 0);
  await button(admin, "Enable notifications").click();
  await button(admin, "Turn off").waitFor();
  const worker = admin.context().serviceWorkers().find(w => w.url().endsWith("/stamp-push.js"))!;
  assert.ok(worker);
  const appManifest = await admin.locator('link[rel="manifest"]').getAttribute("href");
  const appInfo = await (await admin.request.get(appManifest!)).json();
  assert.equal(appInfo.display, "standalone");
  assert.equal(appInfo.start_url, boardLink);
  await admin.goto("about:blank");
  const beforeRequest = (await wallet()).offlinePass;
  const onlineCode = await getCode();
  await button(phone, "Back").click();
  await button(phone, "Request a stamp").click();
  await button(phone, "Cancel request").waitFor();
  for (const inactive of [beforeRequest.code, onlineCode]) {
    assert.equal((await admin.request.post(api + "/checkout", { data: { ...data, code: inactive } })).status(), 409);
  }
  assert.equal((await reserve()).status(), 409);
  assert.equal((await wallet()).offlinePass, null);
  await phone.request.post(path + "/requests", { data: {} });
  assert.equal(messages.length, 1);
  assert.deepEqual(JSON.parse(messages[0]), { language: "en", requestId: (await (await phone.request.get(path)).json()).member.request.id });
  await desktop.locator(".lr-visit").waitFor();
  await desktop.waitForFunction(() => (window as any).delivered.length > 0);
  const [browserAlert] = await desktop.evaluate(() => (window as any).delivered);
  assert.deepEqual(browserAlert, { title: "New stamp request", tag: "stamp-" + (await wallet()).request.id, body: "Open ZIPP to review the visit." });
  if (!process.env.TEST_BRAVE_PATH) {
    // Upgrading from open-site alerts must leave only background delivery on.
    await desktop.evaluate(() => { (window as any).providerReady = true; });
    const saved = desktop.waitForResponse(response => response.url().endsWith(push) && response.request().method() === "PUT");
    await button(desktop, "Retry background alerts").click();
    assert.equal((await saved).status(), 200);
    await desktop.getByText(/even when this site is closed/).waitFor();
    assert.equal((await local.select().from(schema.loyaltyPushSubscriptions)).length, 2);
  }
  await button(desktop, "Turn off").click();
  await button(desktop, "Enable notifications").waitFor();
  const alert = await worker.evaluate(async payload => {
    const sw = self as any;
    sw.__name = fn => fn; // tsx function-name helper for the evaluated worker callback
    let notification, opened, done;
    sw.registration.showNotification = async (title, options) => { notification = { title, options }; };
    sw.clients.openWindow = async url => { opened = url; };
    for (const type of ["push", "notificationclick"]) {
      const event = Object.assign(new Event(type), {
        data: { json: () => JSON.parse(payload) }, notification: { close() {} }, waitUntil(promise) { done = promise; },
      });
      sw.dispatchEvent(event);
      await done;
    }
    return { notification, opened };
  }, messages[0]);
  assert.equal(alert.notification.title, "New stamp request");
  assert.equal(alert.opened, baseURL + boardLink);
  await button(phone, "Cancel request").click();
  await button(phone, "Request a stamp").waitFor();
  await admin.goto(boardLink!);
  await button(admin, "Turn off").waitFor();
  expiredPush = true;
  await admin.getByText("All caught up").waitFor();
  await shot(admin, "stamp-empty");
  assert.equal((await phone.request.get(board)).status(), 401);
  assert.equal((await admin.request.post(path + "/requests", { data: {} })).status(), 401);
  const request = () => phone.request.post(path + "/requests", { data: {} });
  const decision = (id: string, version = 1, headers = staff) => admin.request.post(board + "/" + id + "/review", {
    headers, data: { action: "approve", version },
  });
  const other = { "x-test-user": "other" };
  await local.update(schema.emailContacts).set({ firstName: "Kim", lastName: "Rivera" });
  await local.insert(schema.emailContacts).values({ tenantId: otherId, email: "kim@example.test", firstName: "Other business" });
  await button(phone, "Request a stamp").click();
  await button(phone, "Cancel request").waitFor();
  await shot(phone, "stamp-pending");
  await admin.getByText("Kim Rivera").waitFor();
  await desktop.getByText("Kim Rivera").waitFor();
  assert.equal(await desktop.evaluate(() => (window as any).delivered.length), 1);
  await desktop.close();
  const badge = admin.getByTestId("button-notifications").locator("span");
  await badge.waitFor();
  assert.equal(await badge.innerText(), "1");
  assert.equal(messages.length, 2);
  assert.equal((await local.select().from(schema.loyaltyPushSubscriptions)).length, 0);
  const first = (await wallet()).request.id;
  const pendingIds = async () => (await (await admin.request.get(board + "/pending")).json()).ids;
  assert.deepEqual(await pendingIds(), [first]);
  assert.equal((await request()).status(), 200);
  assert.equal((await wallet()).request.id, first);
  assert.equal((await phone.request.post(path + "/checkout", { data: {} })).status(), 409);
  assert.equal((await decision(first, 2)).status(), 409);
  assert.equal((await decision(first, 1, other)).status(), 409);
  assert.deepEqual((await (await admin.request.get(board, { headers: other })).json()).pending, []);
  const birthdayUrl = board + "/" + first + "/birthday";
  const birth = { birthday: "1992-09-14" };
  assert.equal((await admin.request.post(birthdayUrl, { headers: staff, data: birth })).status(), 403);
  assert.equal((await admin.request.post(birthdayUrl, { headers: other, data: birth })).status(), 409);
  assert.equal((await admin.request.post(birthdayUrl, { data: { birthday: "2026-02-30" } })).status(), 400);
  await phone.reload();
  await button(phone, "Cancel request").click();
  await button(phone, "Request a stamp").waitFor();
  assert.equal((await decision(first)).status(), 409);
  assert.deepEqual(await pendingIds(), []);
  const replacedCode = await getCode();
  assert.equal((await request()).status(), 200);
  assert.equal((await admin.request.post(api + "/checkout", { data: { ...data, code: replacedCode } })).status(), 409);
  const old = (await wallet()).request.id;
  await memory.exec("UPDATE loyalty_stamp_requests SET requested_at = requested_at - interval '15 minutes 5 seconds'");
  assert.equal((await decision(old)).status(), 409);
  assert.equal((await wallet()).request.status, "expired");
  assert.deepEqual(await pendingIds(), []);
  await phone.reload();
  await button(phone, "Request a stamp").click();
  await button(phone, "Cancel request").waitFor();
  await button(admin, "Refresh").click();
  await button(admin, "Decline").click();
  await phone.getByText(/Staff declined/).waitFor();
  assert.equal((await wallet()).stamps, 0);

  await button(phone, "Request a stamp").click();
  await button(phone, "Cancel request").waitFor();
  const live = (await wallet()).request.id;
  assert.equal((await phone.request.post(path + "/cancel", { data: { requestId: first } })).status(), 409);
  const kim = admin.locator(".lr-visit").filter({ hasText: "Kim Rivera" });
  await kim.getByText("Add birthday").click();
  await kim.getByLabel("Date of birth").fill(birth.birthday);
  await shot(admin, "stamp-birthday");
  await kim.getByText("Save birthday").click();
  await kim.getByText("Sep 14").waitFor();
  const contacts = await local.select().from(schema.emailContacts);
  assert.equal(contacts.find(c => c.tenantId === otherId)?.birthday, null);
  assert.equal(contacts.find(c => c.tenantId === tenantId)?.dateOfBirth, birth.birthday);
  assert.equal((await admin.request.post(board + "/" + live + "/birthday", { data: { birthday: "1990-01-01" } })).status(), 409);
  assert.equal("birthday" in await wallet(), false);
  await kim.getByText("Approve stamp").click();
  await badge.waitFor({ state: "detached" });
  await phone.getByText("Stamp added.").waitFor();
  assert.equal(await phone.locator(".lc-foot strong").innerText(), "1 / 2 stamps");
  const approved = (await local.select().from(schema.loyaltyStampRequests)).find(row => row.id === live)!;
  const requestedAt = approved.requestedAt.toISOString();
  const addedAt = approved.resolvedAt!.toISOString();
  assert.deepEqual((await wallet()).stampDetails, [{ requestedAt, addedAt }]);
  await stampButton(1).click();
  assert.deepEqual(await details.locator("dt").allTextContents(), ["Requested", "Approved"]);
  assert.deepEqual(await details.locator("time").evaluateAll(nodes => nodes.map(node => node.getAttribute("datetime"))),
    [requestedAt, addedAt]);
  await shot(phone, "stamp-details", false);
  await button(phone, "Got it").click();
  await button(phone, "Request a stamp").click();
  await button(phone, "Cancel request").waitFor();
  const race = (await wallet()).request.id;
  const reviews = await Promise.all([decision(race), decision(race)]);
  assert.deepEqual(reviews.map(r => r.status()).sort(), [200, 409]);
  await phone.locator(".lc-foot").getByText("1 reward ready").waitFor();
  assert.equal((await local.select().from(schema.loyaltyEvents)).length, 5);

  // Missing contact records are never enrolled in email marketing.
  const [birthdayGuest] = await local.insert(schema.loyaltyMembers).values({ programId: program.id, email: "guest@example.test" }).returning();
  const [guestVisit] = await local.insert(schema.loyaltyStampRequests).values({ memberId: birthdayGuest.id }).returning();
  assert.equal((await admin.request.post(board + "/" + guestVisit.id + "/birthday", { data: birth })).status(), 200);
  assert.equal((await local.select().from(schema.emailContacts)).length, 2);
  assert.equal((await (await admin.request.get(board)).json()).pending[0].birthday, birth.birthday);
  await memory.exec("DELETE FROM loyalty_members WHERE email = 'guest@example.test'");
  const save = (version: number, goal: number, active = true) => admin.request.put(api, { data: { ...program, version, goal, active } });
  assert.equal((await save(1, 10)).status(), 200);
  assert.equal((await save(1, 5)).status(), 409);
  // Keep only the latest Kim decision inside the recent activity window.
  await memory.exec(`
    UPDATE loyalty_stamp_requests SET requested_at = requested_at - interval '2 days', resolved_at = resolved_at - interval '2 days'
      WHERE id <> '${race}';
    INSERT INTO email_contacts(tenant_id, email, first_name, last_name, date_of_birth)
      VALUES ('${tenantId}', 'mia@example.test', 'Mia', 'Chen', null),
             ('${tenantId}', 'alex@example.test', 'Alex', 'Santos', '1991-04-26');
    INSERT INTO loyalty_members(program_id, email, stamps) VALUES ('${program.id}', 'sam@example.test', 0);
    INSERT INTO loyalty_stamp_requests(member_id, requested_at, resolved_at, status)
      SELECT id, now() - interval '12 minutes', now() - interval '10 minutes', 'declined'
      FROM loyalty_members WHERE email = 'sam@example.test';
    INSERT INTO loyalty_members(program_id, email, stamps) VALUES
      ('${program.id}', 'mia@example.test', 9), ('${program.id}', 'alex@example.test', 4), ('${program.id}', 'jo@example.test', 1);
    INSERT INTO loyalty_stamp_requests(member_id, requested_at)
      SELECT id, now() - CASE email WHEN 'mia@example.test' THEN interval '3 minutes'
        WHEN 'alex@example.test' THEN interval '1 minute' ELSE interval '5 seconds' END
      FROM loyalty_members WHERE email NOT IN ('kim@example.test','sam@example.test');
  `);
  await admin.getByText("Mia Chen").waitFor();
  assert.equal(await admin.locator(".lr-result").count(), 2);
  await admin.getByText("Earns Free latte").waitFor();
  assert.equal(await badge.innerText(), "3");
  await shot(admin, "stamp-requests");
  await admin.setViewportSize({ width: 375, height: 800 });
  await shot(admin, "stamp-requests-mobile");
  await memory.exec("DELETE FROM loyalty_members WHERE email <> 'kim@example.test'");
  assert.equal((await request()).status(), 200);
  await memory.exec("UPDATE loyalty_members SET stamps = 7, rewards = 1");
  assert.equal((await save(2, 3)).status(), 200);
  const { member } = await (await phone.request.get(path)).json();
  assert.equal(member.stamps, 1);
  assert.equal(member.rewards, 3);
  assert.equal((await save(3, 10, false)).status(), 200);
  assert.equal((await phone.request.get(path)).status(), 404);
  assert.equal((await phone.request.get(manifestUrl!)).status(), 404);
  assert.equal((await save(4, 10)).status(), 200);
  assert.equal((await wallet()).request, null);
  await button(phone, "Sign out").click();
  await phone.getByLabel("Email address").fill(email);
  await button(phone, "Send email code").click();
  await phone.getByLabel("Email code", { exact: true }).fill(emailCode);
  await button(phone, "Open card").click();
  await phone.locator(".lc-foot").getByText("3 rewards ready").waitFor();
  assert.equal((await local.select().from(schema.loyaltyMembers)).length, 1);
  await phone.evaluate(() => localStorage.setItem("preferred-language", "es"));
  await phone.reload();
  await button(phone, "Mostrar código de caja").waitFor();
  await shot(phone, "spanish");
  await phone.setViewportSize({ width: 320, height: 640 });
  await button(phone, "Ver detalles del sello 1").click();
  await details.getByText("Aprobado", { exact: true }).waitFor();
  await shot(phone, "stamp-details-es", false);
  await button(phone, "Entendido").click();

  // A staff-started card is available to its owner after normal email verification.
  const stampByEmail = api + "/customers/stamp";
  const search = (query: string, headers = {}) => admin.request.post(api + "/customers/search", { data: { query }, headers });
  const choose = button(admin, "Choose customer or enter email");
  const findCustomer = admin.getByLabel("Choose a customer or enter a new email");
  const newCard = { email: "new@example.test", card: null, version: 5 };
  await admin.goto("/loyalty");
  await choose.click();
  await admin.getByText("Mia Chen").waitFor();
  assert.equal(await admin.getByText("Other business").count(), 0);
  await shot(admin, "customer-picker");
  await findCustomer.fill("mia ch");
  await admin.getByRole("button", { name: /Mia Chen.*New card/ }).click();
  assert.equal((await local.select().from(schema.loyaltyMembers)).length, 1);
  await button(admin, "Add first stamp").click();
  await admin.getByText(/Stamp added for mia@example.test.*1 \/ 10/).waitFor();
  await admin.locator(".ly-stats b").getByText("2", { exact: true }).waitFor();
  await choose.click();
  await findCustomer.fill(" New@Example.test ");
  await admin.getByRole("button", { name: /new@example.test.*New card/ }).click();
  await button(admin, "Add first stamp").click();
  await admin.getByText(/Stamp added for new@example.test/).waitFor();
  assert.equal((await admin.request.post(stampByEmail, { data: newCard })).status(), 409);
  assert.equal((await admin.request.post(stampByEmail, { data: { ...newCard, email: "bad" } })).status(), 400);
  assert.equal((await admin.request.post(stampByEmail, { data: newCard, headers: other })).status(), 409);
  assert.equal((await local.select().from(schema.emailContacts)).some(c => c.email === newCard.email), false);
  const customer = await browser.newPage({ baseURL });
  await customer.goto(cardPath);
  await customer.getByLabel("Email address").fill(newCard.email);
  await button(customer, "Send email code").click();
  await customer.getByLabel("Email code", { exact: true }).fill(emailCode);
  await button(customer, "Open card").click();
  await customer.getByText("1 / 10 stamps").waitFor();
  assert.ok((await local.select().from(schema.emailContacts)).some(c => c.email === newCard.email && c.consentGiven));
  await choose.click();
  await admin.getByRole("button", { name: /new@example.test.*1 \/ 10/ }).click();
  await button(admin, "Add stamp").click();
  await admin.getByText(/Stamp added for new@example.test.*2 \/ 10/).waitFor();
  assert.equal((await local.select().from(schema.loyaltyMembers)).length, 3);
  await local.insert(schema.rolePermissions).values({ tenantId, role: "Employee", permissions: '{"contacts.view":false}' });
  assert.deepEqual((await (await search("mia", staff)).json()).customers, []);
  const [match] = (await (await search("MIA@EXAMPLE.TEST", staff)).json()).customers;
  assert.equal(match.name, null);
  assert.equal(match.card.stamps, 1);
  const repeat = () => admin.request.post(stampByEmail, { headers: staff, data: { ...newCard, email: match.email, card: match.card } });
  assert.deepEqual((await Promise.all([repeat(), repeat()])).map(r => r.status()).sort(), [200, 409]);
  await button(customer, "Request a stamp").click();
  await customer.getByText("Waiting for approval").waitFor();
  const requestLink = admin.getByRole("link", { name: "Stamp requests, 1 pending stamp request" });
  await requestLink.waitFor();
  assert.equal(await requestLink.locator(".ly-request-count").innerText(), "1");
  assert.equal(await badge.innerText(), "1");
  await shot(admin, "loyalty-request-indicator", false);
  const conflict = await admin.request.post(stampByEmail, { data: { ...newCard, card: { ...match.card, stamps: 2 } } });
  assert.equal(conflict.status(), 409);
  assert.equal((await conflict.json()).reason, "pending");
  await local.update(schema.rolePermissions).set({ permissions: '{"loyalty.checkout":false}' });
  assert.equal((await search("", staff)).status(), 403);
  assert.equal((await repeat()).status(), 403);
  const fresh = { ...newCard, email: "fresh@example.test" };
  assert.equal((await admin.request.post(stampByEmail, { data: { ...fresh, version: 4 } })).status(), 409);
  await button(customer, "Cancel request").click();
  await requestLink.waitFor({ state: "detached" });
  assert.equal(await admin.locator(".ly-request-count").count(), 0);
  assert.equal(await badge.count(), 0);
  assert.equal((await save(5, 10, false)).status(), 200);
  assert.equal((await search("")).status(), 409);
  assert.equal((await admin.request.post(stampByEmail, { data: { ...fresh, version: 6 } })).status(), 409);
  assert.equal((await local.select().from(schema.loyaltyMembers)).length, 3);
  assert.equal((await save(6, 10)).status(), 200);
  // Guest visits never return the wallet, even if the same email earns a reward.
  const guest = await mobileBrowser.newPage({ ...devices["iPhone 13"], baseURL, deviceScaleFactor: 1 });
  guest.setDefaultTimeout(8000);
  const guestEmail = "guest@example.test";
  const asGuest = async () => {
    await guest.goto(cardPath);
    await guest.getByLabel("Email address").fill("Guest@Example.test");
    assert.equal(await guest.getByRole("checkbox").count(), 0);
    const sent = guest.waitForResponse(r => r.url().endsWith(path + "/email"));
    await button(guest, "Send email code").click();
    const { visitToken } = await (await sent).json();
    await button(guest, "Verify later & request a stamp").click();
    await guest.getByText("Waiting for approval").waitFor();
    return { email: guestEmail, visitToken, action: "request" };
  };
  const guestBody = await asGuest();
  await shot(guest, "guest-pending");
  const visit = (data: object) => guest.request.post(path + "/visit", { data });
  assert.equal((await visit({ ...guestBody, email })).status(), 409);
  assert.deepEqual(await (await visit(guestBody)).json(), { status: "pending" });
  assert.equal((await guest.request.post(path + "/checkout", { data: guestBody })).status(), 401);
  assert.equal((await (await guest.request.get(path)).json()).member, null);
  const guestQueue = async () => (await (await admin.request.get(board)).json()).pending.filter(row => row.email === guestEmail);
  const queue = await guestQueue();
  assert.equal(queue.length, 1);
  assert.equal(queue[0].guest, true);
  assert.equal(queue[0].stamps, 0);
  const isContact = async () => (await local.select().from(schema.emailContacts)).find(row => row.email === guestEmail);
  const pendingContact = await isContact();
  assert.equal(pendingContact?.status, "pending");
  assert.equal(pendingContact?.shopId, shopId);
  assert.equal(pendingContact?.consentGiven, false);
  assert.equal(pendingContact?.prefMarketing, false);
  assert.equal(pendingContact?.prefNewsletters, false);
  // Same email belongs to a different business's program only.
  const [otherProgram] = await local.insert(schema.loyaltyPrograms).values({
    tenantId: otherId, active: true, reward: "Tea", goal: 3, theme: "coffee",
  }).returning();
  await local.insert(schema.loyaltyMembers).values({ programId: otherProgram.id, email: "elsewhere@example.test" });
  await local.insert(schema.emailContacts).values({ tenantId, shopId, email: "elsewhere@example.test", status: "pending" });
  const directory = "/api/email-contacts?loyalty=true";
  const matching = await admin.request.get(directory + "&status=pending&search=guest", { headers: { "x-shop-id": shopId } });
  assert.equal(matching.status(), 200);
  const page = await matching.json();
  assert.equal(Number(page.pagination.total), 1);
  assert.deepEqual(page.contacts.map(c => c.id), [pendingContact.id]);
  assert.equal((await (await admin.request.get(directory + "&status=pending", { headers: { "x-shop-id": otherId } })).json()).contacts.length, 0);
  const paginated = await (await admin.request.get(directory + "&page=2&limit=2")).json();
  assert.equal(paginated.contacts.length, 2);
  assert.equal(paginated.pagination.pages, 2);
  await admin.setViewportSize({ width: 1280, height: 850 });
  await admin.goto("/contacts");
  await admin.getByText("elsewhere@example.test", { exact: true }).first().waitFor();
  const loyaltyFilter = button(admin, "Loyalty members");
  await loyaltyFilter.click();
  await admin.getByText("elsewhere@example.test", { exact: true }).first().waitFor({ state: "hidden" });
  await admin.getByText(guestEmail, { exact: true }).first().waitFor();
  await shot(admin, "loyalty-contacts");
  await button(admin, "Pending").click();
  await admin.getByText("Kim Rivera").first().waitFor({ state: "hidden" });
  await admin.getByText(guestEmail, { exact: true }).first().waitFor();
  await admin.setViewportSize({ width: 390, height: 844 });
  await admin.getByRole("button", { name: "Pending", exact: true, pressed: true }).waitFor();
  await shot(admin, "loyalty-contacts-mobile");
  await loyaltyFilter.click();
  await admin.getByText("elsewhere@example.test", { exact: true }).first().waitFor();
  await admin.setViewportSize({ width: 1280, height: 850 });
  const guestReview = (id: string) => decision(id, 7, { "x-test-user": "owner" });
  assert.deepEqual((await Promise.all([guestReview(queue[0].id), guestReview(queue[0].id)])).map(r => r.status()).sort(), [200, 409]);
  await guest.getByText("Stamp added.").waitFor();
  assert.equal(await guest.locator(".lc-stamps").count(), 0);
  await shot(guest, "guest-approved");
  assert.deepEqual(await (await visit(guestBody)).json(), { status: "approved" });
  assert.equal((await guestQueue()).length, 0);
  assert.deepEqual(await isContact(), pendingContact);
  const firstReceipt = receipts.filter(mail => mail.to === guestEmail);
  assert.equal(firstReceipt.length, 1);
  assert.ok(firstReceipt[0].text.includes(link!));
  assert.match(firstReceipt[0].text, /1 \/ 10 stamps/);
  await memory.exec("UPDATE loyalty_challenges SET expires = now() - interval '1 minute'");
  await asGuest();
  const [again] = await guestQueue();
  assert.equal(again.stamps, 1);
  failReceipt = true;
  assert.equal((await guestReview(again.id)).status(), 200);
  await guest.getByText("Stamp added.").waitFor();
  assert.equal(receipts.filter(mail => mail.to === guestEmail).length, 1);
  failReceipt = false;
  await memory.exec("UPDATE loyalty_events SET receipt_due = now() WHERE receipt_due IS NOT NULL");
  const { retryStampReceipts } = await import("../server/services/loyaltyReceipts");
  await Promise.all([retryStampReceipts(), retryStampReceipts()]);
  assert.equal(receipts.filter(mail => mail.to === guestEmail).length, 2);
  assert.equal((await (await guest.request.get(path)).json()).member, null);
  await guest.getByLabel("Email code", { exact: true }).fill(emailCode);
  await button(guest, "Open card").click();
  await guest.getByText("2 / 10 stamps").waitFor();
  assert.equal((await isContact())?.id, pendingContact.id);
  assert.equal((await isContact())?.status, "active");
  assert.equal((await isContact())?.consentGiven, true);
  assert.equal((await isContact())?.prefMarketing, true);
  assert.equal((await isContact())?.prefNewsletters, true);
  const stamped = (await local.select().from(schema.loyaltyEvents)).filter(row => row.action === "stamp");
  assert.equal(receipts.length, stamped.length);
  assert.equal(new Set(receipts.map(mail => mail.key)).size, receipts.length);
  assert.ok(stamped.every(event => event.receiptStatus === "sent"));
  assert.ok(receipts.some(mail => mail.text.includes("You earned a reward!")));
  // Verification must not reactivate an unsubscribed contact. Respect the
  // separate transactional preference even when a stamp is still earned.
  await memory.exec("UPDATE email_contacts SET pref_transactional = false, status = 'unsubscribed', consent_given = false, pref_marketing = false WHERE email = 'guest@example.test'");
  assert.equal((await guest.request.post(path + "/email", { data: { email: guestEmail, termsVersion: loyaltyTermsVersion } })).status(), 200);
  assert.equal((await guest.request.post(path + "/login", { data: { email: guestEmail, code: emailCode } })).status(), 200);
  assert.equal((await isContact())?.status, "unsubscribed");
  assert.equal((await isContact())?.consentGiven, false);
  assert.equal((await isContact())?.prefMarketing, false);
  const third = await admin.request.post(stampByEmail, { data: {
    email: guestEmail, version: 7, card: { stamps: 2, rewards: 0, redeemed: 0 },
  } });
  assert.deepEqual(await third.json(), { stamps: 3, rewards: 0 });
  const mixedCard = (await (await guest.request.get(path)).json()).member;
  assert.deepEqual(mixedCard.stampDetails.map((stamp: { requestedAt: string | null }) => stamp.requestedAt),
    [queue[0].requestedAt, again.requestedAt, null]);
  await guest.waitForTimeout(100);
  assert.equal((await local.select().from(schema.loyaltyEvents)).filter(event => event.receiptStatus === "skipped").length, 1);
  assert.equal(receipts.length, stamped.length);
  // A new visit cannot change the subscription or create a duplicate.
  await button(guest, "Sign out").click();
  await guest.getByLabel("Email address").waitFor();
  const unsubscribed = await isContact();
  await asGuest();
  assert.deepEqual(await isContact(), unsubscribed);
  assert.equal((await local.select().from(schema.emailContacts)).filter(c => c.email === guestEmail).length, 1);
  await guest.close();
  light = true;
  assert.equal((await search("")).status(), 403);
  assert.equal((await admin.request.post(stampByEmail, { data: { ...fresh, version: 7 } })).status(), 403);
  assert.equal((await phone.request.get(path)).status(), 404);
  assert.deepEqual(errors, []);
});
