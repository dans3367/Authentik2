import { configurePhotos, pexelsPhoto } from "./stockFixtures";
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { newsletterThemes } from "../shared/newsletterV2";
import { R2_CONFIG, r2Client } from "../server/config/r2";
import { createSetupNewsletter, createSetupForm, starterBriefs, isSetupLogo } from "../server/services/initialSetup";
import { pickCover, resolveStarterCover } from "../server/utils/newsletterV2";
import { safeV3Document } from "../server/utils/newsletterHtml";

const ai = { apiKey: "mock", model: "anthropic/claude-opus-5.6" };
const profile = {
  name: "Café Sol", businessType: "Coffee shop", description: "Coffee roasting and classes",
  region: "south-america", language: "es" as const,
};
const logo = `${R2_CONFIG.publicUrl}/newsletter-logos/tenant/logo.png`;
const form = {
  title: "Café", description: "Comentarios", compactMode: false, showProgressBar: false,
  fields: [{ type: "rate-scale", label: "Calidad", required: true, ratingMax: 5 }],
};
const reply = (value: unknown) => Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });
const letter = { title: "Café", subject: "El café", letter: { kicker: "Café", headline: "Hola", intro: "Hola", sections: [], closing: "Gracias" } };

test("random starter covers respect cached search order, prior choices and missing photos", async t => {
  configurePhotos(t, "starter");
  const searches: string[] = [];
  const selected: string[] = [];
  t.mock.method(r2Client, "send", async ({ input }: any) => { selected.push(input.Key); return {}; });
  t.mock.method(globalThis, "fetch", async (target: string) => {
    const query = new URL(target).searchParams.get("query")!;
    searches.push(query);
    if (query === "offline") throw new Error("no connection");
    const photos = query === "empty" ? [] : [pexelsPhoto(1), pexelsPhoto(2), pexelsPhoto(1)];
    return Response.json({ photos, total_results: photos.length });
  });
  let random = 0.99;
  t.mock.method(Math, "random", () => random);
  const [last] = await resolveStarterCover(["beans", "spare"], undefined, "tenant");
  assert.ok(last.src.endsWith("/2.jpg"));
  random = 0;
  const [first] = await resolveStarterCover(["empty", "beans"], undefined, "tenant");
  assert.ok(first.src.endsWith("/1.jpg"));
  const used = [last, first].map(p => new URL(p.src).pathname);
  assert.deepEqual(await resolveStarterCover(["beans"], async keys => pickCover(keys, used), "tenant"), []);
  assert.deepEqual(await resolveStarterCover(["offline"], undefined, "tenant"), []);
  assert.deepEqual(searches, ["beans", "empty", "offline"]);
  assert.deepEqual(selected, used.map(path => path.slice(1)));
});

test("only an uploaded logo belonging to the company is accepted", () => {
  assert.ok(isSetupLogo(logo, "tenant"));
  assert.ok(!isSetupLogo(logo, "other"));
  assert.ok(!isSetupLogo(logo.replace("logo.png", "../other/logo.png"), "tenant"));
  assert.ok(!isSetupLogo("https://example.com/newsletter-logos/tenant/logo.png", "tenant"));
});

test("four distinct copy requests use a fixed layout and save editable V3 drafts", async t => {
  const bodies: any[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return reply({ ...letter, letter: { ...letter.letter, theme: "spectrum", action: { href: "https://example.com/" } } });
  });
  const briefs = starterBriefs("newsletter", "roast");
  assert.equal(new Set(briefs.map(b => "prompt" in b && b.prompt)).size, 4);
  const drafts = await Promise.all(briefs.map(b => createSetupNewsletter(b, profile, ai, logo)));
  assert.equal(bodies.length, 4);
  for (const draft of drafts) {
    assert.equal(draft.status, "draft");
    assert.equal(draft.publishToBlog, false);
    assert.match(draft.content, /Hola/);
    assert.doesNotMatch(draft.content, /example.com/);
    assert.deepEqual(safeV3Document.parse(JSON.parse(draft.puckData)), { editor: "v3", html: draft.content });
  }
  for (const body of bodies) {
    assert.deepEqual(body.messages[1].content, [
      { type: "text", text: JSON.stringify(profile) }, { type: "image_url", image_url: { url: logo } },
    ]);
    assert.equal(body.model, ai.model);
    assert.match(body.messages[0].content, /Spanish/);
    assert.doesNotMatch(body.messages[0].content, /templateHtml|Pick a fitting theme/);
  }
  const layouts = await Promise.all(newsletterThemes.map(style =>
    createSetupNewsletter(starterBriefs("newsletter", style)[0], profile, ai)));
  assert.equal(new Set(layouts.map(n => n.content)).size, newsletterThemes.length);
  assert.equal(layouts[newsletterThemes.indexOf("roast")].content, drafts[0].content);
  assert.equal(bodies.at(-1).messages[1].content, JSON.stringify(profile));
});

test("only supported styles are accepted and the three forms use editable wizard fields", async t => {
  assert.throws(() => starterBriefs("newsletter", "modern"));
  assert.throws(() => starterBriefs("form", "roast"));
  assert.throws(() => starterBriefs("form", undefined));
  t.mock.method(globalThis, "fetch", async () => reply(form));
  const drafts = await Promise.all(starterBriefs("form", "modern").map(b => createSetupForm(b, profile, ai)));
  assert.deepEqual(drafts.map(row => row.category), ["intake", "survey", "email-signup"]);
  for (const draft of drafts) {
    const { elements, settings } = JSON.parse(draft.formData);
    assert.equal(draft.isActive, false);
    assert.equal(JSON.parse(draft.theme).id, "modern");
    assert.equal(settings.language, "es");
    assert.equal(elements.at(-1).type, "email-input");
    assert.equal(elements.at(-1).required, draft.category === "email-signup");
    if (draft.category === "email-signup") assert.equal(elements.length, 1);
    else assert.equal(elements[0].validation.max, 5);
  }
});

test("signup accepts just the copy and ignores invalid fields the editor cannot use", async t => {
  const signup = starterBriefs("form", "modern").find(b => "category" in b && b.category === "email-signup");
  const copy = { title: "Noticias", description: "Recibe novedades", emailLabel: "Tu correo" };
  const extra = { ...form, ...copy, fields: [
    ...Array(5).fill(form.fields[0]), { type: "checkbox", label: "Extras", required: false },
  ] };
  const replies = [copy, extra, { ...copy, emailLabel: "<script>" }, { ...copy, title: "<script>" }];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const system = JSON.parse(String(init.body)).messages[0].content;
    assert.match(system, /emailLabel/);
    assert.doesNotMatch(system, /"fields"|rowLayout|compactMode/);
    return reply(replies.shift());
  });
  for (let i = 0; i < 2; i++) {
    const draft = await createSetupForm(signup, profile, ai);
    const { elements, settings } = JSON.parse(draft.formData);
    assert.equal(elements.length, 1);
    assert.equal(elements[0].type, "email-input");
    assert.equal(elements[0].label, copy.emailLabel);
    assert.equal(elements[0].required, true);
    assert.equal(settings.compactMode, false);
    assert.equal(settings.showProgressBar, false);
  }
  const fallback = await createSetupForm(signup, profile, ai);
  assert.equal(JSON.parse(fallback.formData).elements[0].label, "Correo electrónico");
  await assert.rejects(createSetupForm(signup, profile, ai), { name: "ZodError" });
});

// Opt in with a local development DB. Clone table structures only into a disposable schema.
test("onboarding generates nothing, concurrent clicks and retries produce four newsletter drafts", {
  skip: !process.env.TEST_SETUP_DATABASE_URL,
}, async t => {
  const url = new URL(process.env.TEST_SETUP_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  const schema = "setup_test_" + randomUUID().replaceAll("-", "");
  url.searchParams.set("search_path", schema);
  process.env.DATABASE_URL = url.href;
  process.env.NEWSLETTER_AI_PROVIDER = "openrouter";
  process.env.VITE_OPEN_ROUTER = ai.apiKey;
  process.env.INITIAL_SETUP_MODEL = "setup-only";
  process.env.NEWSLETTER_V1_MODEL = "editor-only";
  delete process.env.CONVEX_URL;
  const { pool } = await import("../server/db");
  const { completeOnboarding } = await import("../server/services/completeOnboarding");
  const { processSetupJob, starterStatus, requestStarters } = await import("../server/workers/InitialSetupWorker");
  t.after(async () => {
    await pool`drop schema if exists ${pool(schema)} cascade`;
    await pool.end();
  });
  await pool`create schema ${pool(schema)}`;
  assert.equal((await pool`select current_schema() as name`)[0].name, schema);
  for (const table of ["tenants", "companies", "better_auth_user", "shops", "master_email_design", "blog_design", "forms", "form_responses", "newsletters"]) {
    await pool`create table ${pool(table)} (like public.${pool(table)} including defaults including indexes)`;
  }
  await pool.unsafe(await readFile(new URL("../migrations/058_initial_setup_jobs.sql", import.meta.url), "utf8"));
  await pool`insert into better_auth_user (id,tenant_id,name,email,email_verified,created_at,updated_at)
    values ('owner','tenant','Test','test@example.com',true,now(),now())`;
  await pool`insert into companies (id,tenant_id,owner_id,name) values ('company','tenant','owner',${profile.name})`;
  await pool`insert into shops (id,tenant_id,name,email,phone,is_default) values ('shop','tenant','Test','test@example.com','',true)`;
  await pool`insert into better_auth_user (id,tenant_id,name,email,email_verified,created_at,updated_at)
    values ('agent','other','Ava Lee','ava@example.org',true,now(),now())`;
  await pool`insert into companies (id,tenant_id,owner_id,name) values ('light','other','agent','Other')`;
  const data = {
    accountType: "business" as const, companyName: profile.name, replyToEmail: "owner@example.com",
    businessDescription: profile.description, geographicalLocation: profile.region,
    language: profile.language, businessType: profile.businessType,
  };
  const { getAccountEmailIdentity } = await import("../server/utils/emailBranding");
  assert.equal((await getAccountEmailIdentity("other"))?.replyTo, "ava@example.org");
  const personal = await completeOnboarding("light", "other", {
    accountType: "individual", profession: "Mechanic", language: "en",
    geographicalLocation: profile.region, replyToEmail: "bookings@example.org",
  }, "Ava Lee");
  assert.equal(personal?.name, "Ava Lee");
  assert.equal(personal?.profession, "Mechanic");
  assert.equal(personal?.businessType, null);
  assert.equal(personal?.businessDescription, null);
  await pool`update better_auth_user set name='Ava Taylor' where id='agent'`;
  assert.deepEqual(await getAccountEmailIdentity("other"), {
    fromName: "Ava Taylor", replyTo: "bookings@example.org", phone: null, address: null,
  });
  const complete = () => completeOnboarding("company", "tenant", { ...data, logoUrl: logo });
  assert.equal((await Promise.all([complete(), complete()])).filter(Boolean).length, 1);
  assert.equal(await starterStatus("tenant", "newsletter"), null);
  assert.equal(await processSetupJob(), false);
  assert.equal(await requestStarters("tenant", "owner", "newsletter", { style: "roast" }, "foreign"), "shop");
  assert.equal(await requestStarters("tenant", "owner", "form", { retry: true }), "finished");
  const click = () => requestStarters("tenant", "owner", "newsletter", { style: "roast" });
  assert.deepEqual((await Promise.all([click(), click()])).sort(), ["pending", "queued"]);
  assert.deepEqual(await starterStatus("tenant", "newsletter"), { ready: 0, failed: false });
  assert.equal(await starterStatus("other", "newsletter"), null);
  assert.equal(await starterStatus("tenant", "newsletter", "foreign"), null);
  const requests: any[] = [];
  let signupAttempts = 0;
  process.env.VITE_PEXELS_KEY = "setup-worker-test";
  delete process.env.VITE_PIXABAY_KEY;
  process.env.R2_PUBLIC_URL = R2_CONFIG.publicUrl;
  const configured = R2_CONFIG.isConfigured;
  R2_CONFIG.isConfigured = true;
  t.after(() => { R2_CONFIG.isConfigured = configured; });
  t.mock.method(r2Client, "send", async ({ constructor, input }: any) => {
    assert.equal(constructor.name, "HeadObjectCommand");
    downloads.push(input.Key);
    return {};
  });
  const searches: string[] = [];
  const downloads: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const endpoint = new URL(_url);
    if (endpoint.hostname === "api.pexels.com") {
      const query = endpoint.searchParams.get("query")!;
      searches.push(query);
      const photos = (query === "coffee beans" ? [1, 2] : [1, 3, 4]).map(id => pexelsPhoto(id));
      return Response.json({ photos, total_results: photos.length });
    }
    requests.push(JSON.parse(String(init.body)));
    const system = requests.at(-1).messages[0].content;
    if (system.includes("email-signup")) {
      signupAttempts++;
      return signupAttempts <= 3 ? reply({}) : reply({ title: "Noticias", description: "Suscríbete" });
    }
    if (system.includes("form for customers")) return reply(form);
    if (requests.length === 2) return reply({});
    return reply({ ...letter, title: "Letter " + requests.length, cover: "coffee beans", alternateCover: "coffee grinder" });
  });
  await processSetupJob();
  assert.deepEqual(await starterStatus("tenant", "newsletter"), { ready: 1, failed: false });
  await Promise.all(Array.from({ length: 6 }, () => processSetupJob()));
  assert.equal((await pool`select * from newsletters`).length, 3);
  assert.deepEqual(await starterStatus("tenant", "newsletter"), { ready: 3, failed: false });
  await pool`update initial_setup_jobs set attempts = 3, run_after = now()`;
  assert.deepEqual(await starterStatus("tenant", "newsletter"), { ready: 3, failed: true });
  const formsClick = () => requestStarters("tenant", "owner", "form", { style: "nature" });
  assert.deepEqual((await Promise.all([formsClick(), formsClick()])).sort(), ["pending", "queued"]);
  assert.deepEqual(await starterStatus("tenant", "form"), { ready: 0, failed: false });
  await Promise.all(Array.from({ length: 3 }, () => processSetupJob()));
  assert.deepEqual(await starterStatus("tenant", "form"), { ready: 2, failed: false });
  // Malformed form output is immediately retryable, without advancing the DB clock.
  assert.equal(await processSetupJob(), true);
  assert.equal(typeof requests.at(-1).messages[1].content, "string");
  assert.equal(await processSetupJob(), true);
  assert.deepEqual(await starterStatus("tenant", "form"), { ready: 2, failed: true });
  assert.equal(await processSetupJob(), false);
  assert.equal(await requestStarters("tenant", "owner", "form", { retry: true }), "pending");
  assert.equal(await processSetupJob(), true);
  assert.equal(signupAttempts, 4);
  assert.equal(await starterStatus("tenant", "form"), null);
  assert.equal(await formsClick(), "exists");
  assert.deepEqual(await starterStatus("tenant", "newsletter"), { ready: 3, failed: true });
  assert.equal(await requestStarters("tenant", "owner", "newsletter", { retry: true }), "pending");
  await processSetupJob();
  assert.equal(await processSetupJob(), false);
  assert.equal(await starterStatus("tenant", "newsletter"), null);
  assert.equal(await click(), "exists");
  assert.equal(requests.length, 11);
  assert.ok(requests.every(r => r.model === "setup-only"));
  assert.deepEqual(JSON.parse(requests[0].messages[1].content[0].text), profile);
  assert.equal(requests[0].messages[1].content[1].image_url.url, logo);
  const forms = await pool`select * from forms`;
  const newsletters = await pool`select * from newsletters`;
  assert.equal(forms.length, 3);
  assert.ok(forms.every(row => !row.is_active && JSON.parse(row.theme).id === "nature"));
  assert.equal(newsletters.length, 4);
  assert.deepEqual(searches, ["coffee beans", "coffee grinder"]);
  assert.equal(new Set(downloads).size, 4);
  assert.equal(downloads.length, 4);
  assert.deepEqual(newsletters.map(n => n.content.match(/newsletter-stock\/tenant\/pexels\/([1-4])\.jpg/)[1]).sort(), ["1", "2", "3", "4"]);
  assert.ok(newsletters.every(row => row.tenant_id === "tenant" && row.user_id === "owner" && row.shop_id === "shop"));
  assert.ok(newsletters.every(n => n.status === "draft" && !n.scheduled_at && !n.publish_to_blog));

  // Exercise the actual CLI against this disposable schema only.
  await pool`update better_auth_user set email='david1@zendwise.com' where id='owner'`;
  const resetWith = (env: Record<string, string>, ...args: string[]) => execFileSync(process.execPath,
    ["--import", "tsx", "scripts/reset-david.ts", ...args], {
      encoding: "utf8", env: { ...process.env, DATABASE_URL: url.href, NODE_ENV: "test", CONVEX_URL: "", CONVEX_SITE_URL: "", ...env },
    });
  const reset = (...args: string[]) => resetWith({}, ...args);
  assert.match(reset(), /4 newsletters, 3 forms, 0 pending jobs/);
  assert.equal((await pool`select id from newsletters`).length, 4);
  assert.match(reset("--apply", "--forms"), /0 newsletters, 3 forms/);
  assert.equal((await pool`select id from forms`).length, 0);
  assert.equal((await pool`select id from newsletters`).length, 4);
  assert.equal(await formsClick(), "queued");
  await processSetupJob();
  const [received] = await pool`select id from forms`;
  await pool`insert into form_responses (tenant_id, form_id, response_data) values ('tenant',${received.id},'{}')`;
  await pool`update newsletters set updated_at=created_at + interval '1 minute' where id=${newsletters[0].id}`;
  await pool`update newsletters set puck_data='{}' where id=${newsletters[1].id}`;
  // Neither missing Convex credentials nor an unreachable Convex may block a reset.
  await pool`update newsletters set updated_at=created_at + interval '1 minute' where id=${newsletters[2].id}`;
  assert.match(resetWith({ CONVEX_URL: "https://offline.convex.cloud", CONVEX_TRACKING_SECRET: "" }, "--apply", "--newsletters"),
    /1 newsletters, 0 forms, 0 pending jobs[^]*Reset complete/);
  await pool`update newsletters set updated_at=created_at where id=${newsletters[2].id}`;
  assert.match(resetWith({ CONVEX_SITE_URL: "http://127.0.0.1:9", CONVEX_TRACKING_SECRET: "x".repeat(32) }, "--apply", "--newsletters"),
    /1 newsletters, 0 forms, 0 pending jobs[^]*Reset complete/);
  assert.match(reset("--apply"), /0 newsletters, 0 forms, 2 pending jobs/);
  assert.match(reset("--apply"), /0 newsletters, 0 forms, 0 pending jobs/);
  assert.equal((await pool`select id from forms`).length, 1);
  assert.equal((await pool`select id from newsletters`).length, 2);
  assert.equal((await pool`select email_verified from better_auth_user where id='owner'`)[0].email_verified, true);
});
