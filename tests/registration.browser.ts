import { mockImageAccounting } from "./mockImageAccounting";
// Run against a local dev UI with TEST_SIGNUP_DATABASE_URL and --test-force-exit
// (the login router starts background cleanup timers). All API traffic is isolated.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import express from "express";
import { chromium, type Browser } from "playwright";
import sharp from "sharp";
import Stripe from "stripe";
import cookieParser from "cookie-parser";
import { newsletterThemes } from "../shared/newsletterV2";
import { tasks } from "@trigger.dev/sdk/v3";

const origin = "http://localhost:5002";
test("registration, verification, sign-in, onboarding and separate styled newsletter and form batches", {
  skip: !process.env.TEST_SIGNUP_DATABASE_URL, timeout: 90000,
}, async t => {
  const url = new URL(process.env.TEST_SIGNUP_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  const schema = "registration_" + randomUUID().replaceAll("-", "");
  url.searchParams.set("search_path", schema);
  Object.assign(process.env, {
    CUSTOMER_EMAIL_PROVIDER: "resend", EMAIL_ALIAS_DOMAIN: "fly1.zendwise.com", RESEND_API_KEY: "mock",
    DATABASE_URL: url.href, NODE_ENV: "development", BASE_URL: origin,
    BETTER_AUTH_SECRET: randomUUID(), NEWSLETTER_AI_PROVIDER: "openrouter",
    VITE_OPEN_ROUTER: "mock", INITIAL_SETUP_MODEL: "anthropic/claude-opus-5.6",
    TRIGGER_SECRET_KEY: "", CONVEX_URL: "", REDIS_URL: "",
    STRIPE_SECRET_KEY: "sk_test_fixture", STRIPE_SANDBOX_ACCOUNT_ID: "acct_fixture",
    R2_PUBLIC_URL: "https://storage.example.com", R2_ACCESS_KEY_ID: "mock",
    R2_SECRET_ACCESS_KEY: "mock", R2_ACCOUNT_ID: "mock",
  });
  let verification = "";
  const mail: string[] = [];
  t.mock.method(tasks, "trigger", async (task: string, payload: any) => {
    mail.push(payload.type ?? task);
    if (payload.type === "verification") verification = payload.verificationToken;
    return { id: randomUUID() };
  });
  const { pool } = await import("../server/db");
  const app = express();
  let browser: Browser | undefined;
  let server: ReturnType<typeof app.listen> | undefined;
  let stopWorker: (() => void) | undefined;
  t.after(async () => {
    stopWorker?.();
    await browser?.close();
    server?.close();
    await pool`drop schema if exists ${pool(schema)} cascade`;
    await pool.end();
  });
  await pool`create schema ${pool(schema)}`;
  assert.equal((await pool`select current_schema() as name`)[0].name, schema);
  for (const name of ["better_auth_user", "better_auth_session", "better_auth_account", "better_auth_verification",
    "email_lists", "templates", "email_contacts", "contact_list_memberships", "bounced_emails",
    "email_senders", "trigger_tasks", "convex_newsletter_stats", "tenants", "companies", "shops", "master_email_design", "blog_design", "subscriptions",
    "subscription_plans", "tenant_limits", "email_sends", "forms", "newsletters", "temp_2fa_sessions",
    "newsletter_reviewer_settings", "newsletter_send_confirmation"]) {
    await pool`create table ${pool(name)} (like public.${pool(name)} including defaults including indexes)`;
  }
  await pool.unsafe(await readFile(new URL("../migrations/058_initial_setup_jobs.sql", import.meta.url), "utf8"));
  const { mountBetterAuth } = await import("../server/routes/betterAuthRoutes");
  const { loginRoutes } = await import("../server/routes/loginRoutes");
  const { companyRoutes } = await import("../server/routes/companyRoutes");
  const { userRoutes } = await import("../server/routes/userRoutes");
  const { formsRoutes } = await import("../server/routes/formsRoutes");
  const { newsletterRoutes } = await import("../server/routes/newsletterRoutes");
  const { default: newsletterAIRoutes } = await import("../server/routes/newsletterAIRoutes");
  const { filterByShop } = await import("../server/middleware/shop-filter");
  const { newsletterImageRoutes } = await import("../server/routes/newsletterImageRoutes");
  const { r2Client, R2_CONFIG } = await import("../server/config/r2");
  const { startInitialSetupWorker, stopInitialSetupWorker } = await import("../server/workers/InitialSetupWorker");
  stopWorker = stopInitialSetupWorker;
  const { subscriptionRoutes } = await import("../server/routes/subscriptionRoutes");
  const { mongoSanitizer, sanitizeMiddleware, generalRateLimiter } = await import("../server/middleware/security");

  const company = "Cedar Coffee";
  let tenant: string;
  const description = "Coffee roasting and classes";
  let logoUrl = "";
  let logo: Buffer | undefined;
  mockImageAccounting(t);
  t.mock.method(r2Client, "send", async ({ input }: any) => {
    assert.ok(input.Key.startsWith(`newsletter-logos/${tenant}/`));
    assert.equal(input.ContentType, "image/png");
    logoUrl = R2_CONFIG.publicUrl + "/" + input.Key;
    logo = input.Body;
    return {};
  });
  const email = "brave-signup@example.com";
  const password = randomUUID() + "Ae1!";
  let releaseDrafts!: () => void;
  const waitForProgress = new Promise<void>(resolve => { releaseDrafts = resolve; });
  let finishDrafts!: () => void;
  const waitForHalfway = new Promise<void>(resolve => { finishDrafts = resolve; });
  let finishForms!: () => void;
  const waitForForms = new Promise<void>(resolve => { finishForms = resolve; });
  const topics = ["Welcome", "Grind size", "Roasting", "Cold brew"];
  const requests: any[] = [];
  t.mock.method(globalThis, "fetch", async (target: string, options: RequestInit) => {
    assert.equal(target, "https://openrouter.ai/api/v1/chat/completions");
    const body = JSON.parse(String(options.body));
    const requestNumber = requests.push(body);
    const isForm = body.messages[0].content.includes("form for customers");
    if (isForm) await waitForForms;
    else if (requestNumber <= 2) await waitForProgress;
    else await waitForHalfway;
    const signup = body.messages[0].content.includes("email-signup");
    const survey = body.messages[0].content.includes("survey");
    const data = signup ? {
      title: "Coffee notes", description: "Get brewing tips in your inbox.", emailLabel: "Your email",
      // Unusable extra fields used to leave the library stuck at 2/3.
      fields: [{ type: "checkbox", label: "Updates", required: false }],
    } : isForm ? {
      title: survey ? "How was your coffee?" : "Class inquiry",
      description: survey ? "Tell us about your visit." : "Ask about our coffee classes.",
      fields: [{ type: "textarea", label: survey ? "How was your coffee?" : "What would you like to learn?", required: false }],
    } : {
      title: topics[requestNumber - 1], subject: "Coffee update",
      letter: { kicker: "Coffee", headline: "Fresh coffee", intro: "Hello", sections: [], closing: "Thanks" },
    };
    return Response.json({ choices: [{ message: { content: JSON.stringify(data) } }] });
  });
  app.use(generalRateLimiter, mongoSanitizer, sanitizeMiddleware);
  mountBetterAuth(app);
  app.use(express.json(), cookieParser());
  app.use("/api/auth", loginRoutes);
  app.use("/api/company", companyRoutes);
  const { emailDesignRoutes } = await import("../server/routes/email/emailDesignRoutes");
  app.use("/api", emailDesignRoutes);
  const { senderRoutes } = await import("../server/routes/email/senderRoutes");
  app.use("/api/email/sender", senderRoutes);
  const { composeRoutes } = await import("../server/routes/email/composeRoutes");
  const { resend } = await import("../shared/mail/resend");
  const delivery = t.mock.method(resend, "send", async () => ({ data: { id: randomUUID() }, error: null }));
  app.use("/api/email-compose", filterByShop, composeRoutes);
  app.use("/api/newsletter-images", newsletterImageRoutes);
  app.use("/api/forms", filterByShop, formsRoutes);
  app.use("/api/newsletters/ai", filterByShop, newsletterAIRoutes);
  app.use("/api/newsletters", filterByShop, newsletterRoutes);
  app.get("/api/me/permissions", (_, res) => res.json({ permissions: { "contacts.view": true, "emails.send": true, "contacts.edit": true, "newsletters.create": true, "newsletters.view": true, "forms.view": true, "forms.create": true } }));
  app.get("/api/users/shop-preference", (_, res) => res.json({ shopId: null }));
  app.use("/api/users", userRoutes);
  app.get("/api/shops", async (_, res) => res.json({ shops: await pool`select id, name from shops` }));

  // Only the Stripe SDK responses are simulated. Use the app's normal checkout
  // creation, confirmation, tenant provisioning and subscription checks.
  await pool`insert into subscription_plans (name,display_name,description,price,stripe_price_id,features,max_shops,max_users)
    values ('free','Free','Test plan',0,'price_fixture','{}',1,1)`;
  const stripe = new Stripe("sk_test_fixture");
  const mockStripe = (resource: object, method: string, reply: (data: any) => unknown) =>
    t.mock.method(Object.getPrototypeOf(resource), method, async (data: any) => reply(data));
  mockStripe(stripe.accounts, "retrieve", () => ({ id: "acct_fixture" }));
  mockStripe(stripe.customers, "create", () => ({ id: "cus_fixture" }));
  mockStripe(stripe.subscriptions, "list", () => ({ data: [] }));
  mockStripe(stripe.checkout.sessions, "list", () => ({ data: [] }));
  let checkout: Stripe.Checkout.SessionCreateParams;
  mockStripe(stripe.checkout.sessions, "create", params => {
    checkout = params;
    return { id: "cs_fixture", url: params.success_url.replace("{CHECKOUT_SESSION_ID}", "cs_fixture") };
  });
  mockStripe(stripe.checkout.sessions, "retrieve", id => ({
    ...checkout, id, status: "complete", setup_intent: "seti_fixture",
  }));
  mockStripe(stripe.setupIntents, "retrieve", id => ({ id, status: "succeeded", customer: "cus_fixture" }));
  app.use("/api/subscription", subscriptionRoutes);
  app.get("/api/account/deletion-status", (_req, res) => res.json({}));
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  browser = await chromium.launch({ executablePath: process.env.TEST_BROWSER_PATH });
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(12000);
  await page.routeWebSocket(/^wss:/, socket => socket.close());
  const failures: string[] = [];
  page.on("pageerror", error => failures.push(error.name));
  await page.route("**/*", async route => {
    const request = route.request();
    const target = new URL(request.url());
    if (target.href === logoUrl && logo) return route.fulfill({ contentType: "image/png", body: logo });
    if (target.origin !== origin) return route.abort();
    if (!target.pathname.startsWith("/api/")) return request.method() === "GET" ? route.continue() : route.abort();
    const response = await route.fetch({
      url: `http://127.0.0.1:${address.port}${target.pathname}${target.search}`,
      headers: await request.allHeaders(), maxRedirects: 0,
    });
    await route.fulfill({ response });
  });
  t.diagnostic(`Browser version ${browser.version()}`);
  const submit = () => page.locator('form button[type="submit"]').click();
  let signupRequests = 0;
  page.on("request", request => {
    if (request.url().endsWith("/api/auth/sign-up/email")) signupRequests++;
  });
  const register = async (enteredPassword: string) => {
    await page.goto(origin + "/auth#register", { waitUntil: "domcontentloaded" });
    for (const [id, value] of Object.entries({ firstName: "Example", lastName: "Owner",
      registerEmail: email, registerPassword: enteredPassword, confirmPassword: enteredPassword })) {
      await page.locator("#" + id).fill(value);
    }
    await page.locator("#terms").click();
    await submit();
  };
  // These passwords passed the old browser schema and were rejected by the API.
  await register("Example12345");
  const help = page.locator("#signup-password-help");
  await help.filter({ hasText: /Add a special character/ }).waitFor();
  await page.locator('#registerPassword[aria-invalid="true"]').waitFor();
  const setPassword = async (value: string) => {
    await page.locator("#registerPassword").fill(value);
    await page.locator("#confirmPassword").fill(value);
  };
  await setPassword("Example1!");
  await submit();
  await help.filter({ hasText: /at least 10 characters/ }).waitFor();
  assert.equal(signupRequests, 0);
  await setPassword(password);
  await help.filter({ hasText: /meets all requirements/ }).waitFor();
  t.diagnostic("Short passwords and missing symbols are caught before submission.");
  // A temporary rejection should leave the form ready to submit again.
  await page.route("**/api/auth/sign-up/email", route => route.fulfill({
    status: 429, json: { message: "Too many sign-up attempts." },
  }), { times: 1 });
  await submit();
  await page.getByRole("alert").filter({ hasText: /Too many signup attempts/ }).waitFor();
  assert.equal(await page.locator("#registerEmail").inputValue(), email);
  assert.deepEqual(mail, []);
  await submit();
  await page.waitForURL("**/pending-verification");
  assert.ok(verification);
  assert.deepEqual(mail, ["verification"]);
  assert.equal(requests.length, 0);
  assert.equal((await pool`select id from initial_setup_jobs`).length, 0);
  t.diagnostic("Signup reached pending verification. No early AI calls.");
  await page.context().clearCookies();
  await register(password);
  await page.getByRole("alert").filter({ hasText: /already has an account/ }).waitFor();
  assert.equal(await page.locator("#registerEmail").inputValue(), email);
  assert.deepEqual(mail, ["verification"]);
  assert.equal((await pool`select id from better_auth_user`).length, 1);
  t.diagnostic("Duplicate retry rejected with inline guidance and no duplicate email.");
  await page.goto(origin + "/verify-email?token=" + encodeURIComponent(verification), { waitUntil: "domcontentloaded" });
  await page.getByTestId("button-verify-email").click();
  await page.getByTestId("button-proceed-to-login").click();
  assert.deepEqual(mail, ["verification", "welcome"]);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await submit();
  await page.getByTestId("button-select-free").click();
  t.diagnostic("Email confirmed. Real login reached plan selection.");
  await page.getByTestId("checkbox-agree").check();
  const confirmation = page.waitForResponse("**/api/subscription/confirm-checkout");
  await page.getByTestId("button-agree-checkout").click();
  assert.equal((await confirmation).status(), 200);
  const [workspace] = await pool`select tenant_id,name from companies`;
  assert.equal(workspace.name, "My Organization");
  tenant = workspace.tenant_id;
  assert.equal((await pool`select name from shops where tenant_id=${tenant} and is_default`)[0].name, workspace.name);
  assert.deepEqual(mail, ["verification", "welcome", "send-new-signup-notification"]);
  assert.equal(requests.length, 0);
  t.diagnostic("Checkout provisioned the company and default shop before generation.");
  await page.getByTestId("select-region").click();
  await page.getByRole("option", { name: /North America/ }).click();
  await page.getByTestId("select-language").click();
  await page.getByRole("option", { name: "English" }).click();
  await page.getByTestId("button-continue").click();
  await page.getByRole("radio", { name: "Business" }).check();
  await page.getByTestId("input-company-name").fill(company);
  await page.getByTestId("input-business-type").fill("Coffee shop");
  await page.getByTestId("input-business-description").fill(description);
  const png = await sharp({ create: { width: 480, height: 480, channels: 3, background: "#453121" } }).png().toBuffer();
  await page.locator('input[type="file"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  await page.locator(".me-upload img").waitFor();
  assert.ok(logo);
  assert.equal((await sharp(logo).metadata()).height, 320);
  await page.getByTestId("button-continue").click();
  const reply = page.getByLabel("Reply-to email");
  assert.equal(await reply.inputValue(), email);
  await reply.fill("staff@example.org");
  assert.equal(await page.getByLabel("Address name").inputValue(), "cedarcoffee");
  await page.getByRole("button", { name: "Use this address" }).click();
  await page.getByAltText("Company logo").waitFor();
  const blogName = page.getByTestId("input-blog-subdomain");
  assert.equal(await blogName.inputValue(), "cedar-coffee");
  await blogName.fill("cedar-roasters");
  await page.getByText("cedar-roasters.zippmail.net is available").waitFor();
  startInitialSetupWorker();
  const complete = page.waitForResponse("**/api/company/complete-onboarding");
  await page.getByTestId("button-complete-setup").click();
  assert.equal((await complete).status(), 200);
  const [accountProfile] = await pool`select name, account_type, reply_to_email from companies where tenant_id=${tenant}`;
  assert.equal((await pool`select blog_subdomain from tenants where id=${tenant}`)[0].blog_subdomain, "cedar-roasters");
  assert.equal(accountProfile.name, company);
  assert.equal(accountProfile.account_type, "business");
  assert.equal(accountProfile.reply_to_email, "staff@example.org");
  assert.equal((await pool`select name from shops where tenant_id=${tenant} and is_default`)[0].name, company);
  assert.equal((await pool`select id from initial_setup_jobs`).length, 0);
  await page.goto(origin + "/newsletter", { waitUntil: "domcontentloaded" });
  const addressRequest = (blogSubdomain?: string) => page.evaluate(async name => {
    const response = await fetch("/api/blog-design/address", name ? {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ blogSubdomain: name }),
    } : {});
    return { status: response.status, body: await response.json() };
  }, blogSubdomain);
  assert.equal((await addressRequest()).body.blogSubdomain, "cedar-roasters");
  assert.equal((await addressRequest("replacement")).status, 409);
  // Simulate a completed account created before the blog name migration.
  await pool`update tenants set blog_subdomain = null where id = ${tenant}`;
  assert.deepEqual((await addressRequest()).body, { blogSubdomain: null, canClaim: true, suggestion: "cedar-coffee" });
  assert.equal((await addressRequest("www")).status, 400);
  assert.deepEqual(await addressRequest("Coffee-News"), {
    status: 200, body: { blogSubdomain: "coffee-news", canClaim: false },
  });
  assert.equal((await addressRequest("coffee-news")).status, 200);
  assert.equal((await addressRequest()).body.blogSubdomain, "coffee-news");
  const start = page.getByRole("button", { name: "Generate my first newsletters" });
  await start.waitFor();
  const preview = async (name: string) => {
    if (!process.env.TEST_PREVIEW_DIR) return;
    await page.mouse.move(5, 5);
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${process.env.TEST_PREVIEW_DIR}/${name}.png` });
  };
  await preview("empty");
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await preview("mobile");
  await page.setViewportSize({ width: 1280, height: 920 });
  assert.equal(requests.length, 0);
  assert.equal((await pool`select id from newsletters`).length, 0);
  assert.equal((await pool`select id from forms`).length, 0);
  t.diagnostic("No content or AI calls after onboarding or opening the newsletter library.");
  const accepted = page.waitForResponse("**/api/newsletters/ai/starters");
  await start.click();
  const dialog = page.getByRole("dialog");
  const gallery = page.getByRole("dialog", { name: "Choose a newsletter style" });
  await gallery.waitFor();
  assert.equal(await gallery.locator(".nt-card").count(), newsletterThemes.length);
  await gallery.getByRole("button", { name: /^Wellness/ }).click();
  assert.ok(await gallery.locator(".nt-card").count() < newsletterThemes.length);
  const search = gallery.getByRole("searchbox");
  await search.fill("hairdresser");
  await gallery.getByRole("button", { name: "Preview Glow" }).click();
  await gallery.getByRole("button", { name: "Use Glow" }).click();
  assert.equal(await gallery.getByRole("button", { name: /^Choose Glow/ }).getAttribute("aria-pressed"), "true");
  await gallery.getByRole("button", { name: "Glow as default" }).click();
  await gallery.getByText("Default", { exact: true }).waitFor();
  await gallery.getByText("Cancel").click();
  await gallery.waitFor({ state: "hidden" });
  assert.equal(requests.length, 0);
  assert.equal((await pool`select id from initial_setup_jobs`).length, 0);
  await start.click();
  await gallery.waitFor();
  assert.equal(await gallery.getByRole("button", { name: /^Choose Glow/ }).getAttribute("aria-pressed"), "true");
  await gallery.getByRole("button", { name: /^Wellness/ }).click();
  await preview("newsletter-styles");
  assert.equal(requests.length, 0);
  await page.setViewportSize({ width: 375, height: 667 });
  await gallery.getByRole("combobox", { name: "Category" }).selectOption("Business");
  await gallery.getByRole("button", { name: /^Choose Habitat/ }).click();
  await preview("newsletter-styles-mobile");
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.clientHeight <= innerHeight));
  await page.setViewportSize({ width: 1280, height: 920 });
  await dialog.getByRole("button", { name: "Generate 4 newsletters" }).click();
  assert.equal((await accepted).status(), 202);
  assert.deepEqual((await accepted).request().postDataJSON(), { style: "habitat" });
  const status = page.locator("[data-sonner-toast] .tasky-pill");
  await status.filter({ hasText: "Working on it" }).waitFor();
  assert.equal(await status.locator("img").getAttribute("src"), "/images/zippy.webp");
  assert.equal(await status.locator(".tasky-typing i").count(), 3);
  assert.equal(await status.locator(".tasky-count").innerText(), "0/4");
  await preview("working");
  assert.equal(requests.length, 4, "All four writers start before the first response");
  releaseDrafts();
  await status.filter({ hasText: "2 of 4 drafts ready" }).waitFor();
  assert.equal(await status.locator(".tasky-progress").getAttribute("stroke-dasharray"), "2 4");
  assert.equal(await page.locator(".nl-tile").count(), 2);
  await preview("halfway");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preview("tasky-mobile");
  const bounds = await status.boundingBox();
  assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 375 && bounds.y + bounds.height <= 812);
  assert.equal(await status.locator(".tasky-typing i").first().evaluate(el => getComputedStyle(el).animationName), "none");
  await page.setViewportSize({ width: 1280, height: 920 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await status.filter({ hasText: "2 of 4 drafts ready" }).waitFor();
  assert.equal(await start.count(), 0);
  finishDrafts();
  await status.filter({ hasText: "All done! Your newsletters are ready." }).filter({ hasText: "4 of 4 drafts ready" }).waitFor();
  assert.equal(await status.locator("img").getAttribute("src"), "/images/zippy-clear.webp");
  assert.equal(await status.locator(".tasky-typing").count(), 0);
  assert.equal(await status.locator(".tasky-count").innerText(), "4/4");
  await page.locator(".nl-tile").nth(3).waitFor();
  await preview("done");
  assert.equal(await start.count(), 0);
  assert.equal(requests.length, 4);
  assert.ok(requests.every(r => r.model === "anthropic/claude-opus-5.6"));
  const [profile, image] = requests[0].messages[1].content;
  assert.deepEqual(JSON.parse(profile.text), {
    name: company, description, businessType: "Coffee shop", region: "north-america", language: "en",
  });
  assert.deepEqual(image, { type: "image_url", image_url: { url: logoUrl } });
  t.diagnostic("Setup received the uploaded logo, business name and description.");
  assert.equal((await pool`select id from initial_setup_jobs`).length, 0);
  assert.equal((await pool`select id from forms`).length, 0);
  const newsletters = await pool`select title,status,publish_to_blog,scheduled_at from newsletters where tenant_id=${tenant}`;
  assert.deepEqual(newsletters.map(n => n.title).sort(), topics.sort());
  assert.ok(newsletters.every(n => n.status === "draft" && !n.publish_to_blog && !n.scheduled_at));
  await page.goto(origin + "/forms", { waitUntil: "domcontentloaded" });
  const startForms = page.getByRole("button", { name: "Generate your first forms with AI" });
  await startForms.waitFor();
  await preview("empty-forms");
  await startForms.click();
  await page.setViewportSize({ width: 375, height: 812 });
  await dialog.getByText("Nature", { exact: true }).click();
  await preview("form-styles-mobile");
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1280, height: 920 });
  await preview("form-styles");
  assert.equal(requests.length, 4);
  await dialog.getByRole("button", { name: "Generate 3 forms" }).click();
  await status.filter({ hasText: "0 of 3 forms ready" }).waitFor();
  finishForms();
  await status.filter({ hasText: "All done! Your forms are ready." }).waitFor();
  assert.equal(await status.locator(".tasky-count").innerText(), "3/3");
  await preview("forms-done");
  assert.equal(await startForms.count(), 0);
  assert.equal(requests.length, 7);
  assert.ok(requests.slice(4).every(body => body.model === "anthropic/claude-opus-5.6" &&
    body.messages[1].content[0].text === profile.text && body.messages[1].content[1].image_url.url === logoUrl));
  const forms = await pool`select * from forms where tenant_id=${tenant}`;
  assert.deepEqual(forms.map(row => row.category).sort(), ["email-signup", "intake", "survey"]);
  const signup = JSON.parse(forms.find(row => row.category === "email-signup")!.form_data);
  assert.equal(signup.elements.length, 1);
  assert.equal(signup.elements[0].type, "email-input");
  assert.equal(signup.elements[0].required, true);
  assert.equal(signup.elements[0].label, "Your email");
  assert.ok(forms.every(row => !row.is_active && JSON.parse(row.theme).id === "nature"));
  assert.equal((await pool`select id from newsletters`).length, 4);
  await page.goto(origin + "/email-compose", { waitUntil: "domcontentloaded" });
  await page.locator("#subject").fill("Hours this week");
  await page.locator("#content[contenteditable]").fill("Open daily.");
  assert.equal(await page.locator("#from-email, #from-name, #reply-to, .ec-settings").count(), 0);
  await page.getByRole("tab", { name: "Preview" }).click();
  const headers = await page.locator(".ec-preview article > p").innerText();
  assert.match(headers, /Cedar Coffee <cedarcoffee@fly1\.zendwise\.com>/);
  assert.match(headers, /staff@example.org/);
  await page.getByRole("tab", { name: "Test", exact: true }).click();
  await page.locator("#test-email").fill("recipient@example.org");
  const testSend = page.waitForResponse("**/api/email-compose/send");
  await page.getByRole("button", { name: "Send test", exact: true }).click();
  assert.equal((await testSend).status(), 200);
  assert.equal(delivery.mock.callCount(), 1);
  const [outgoing] = delivery.mock.calls[0].arguments;
  assert.equal(outgoing.from, '"Cedar Coffee" <cedarcoffee@fly1.zendwise.com>');
  assert.equal(outgoing.replyTo, "staff@example.org");
  const campaignSender = await page.evaluate(async () => (await fetch("/api/newsletters/sender")).json());
  assert.deepEqual(campaignSender, {
    fromName: company, fromEmail: "cedarcoffee@fly1.zendwise.com", replyTo: "staff@example.org",
  });
  t.diagnostic("Campaign settings, Compose preview and intercepted delivery match the account sender and reply address.");
  assert.deepEqual(failures, []);
  t.diagnostic("Tasky reported separate progress and completion for four newsletters and three unpublished forms.");
});
