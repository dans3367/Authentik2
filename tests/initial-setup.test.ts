import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { R2_CONFIG } from "../server/config/r2";
import { createSetupNewsletter, createSetupPlan, isSetupLogo } from "../server/services/initialSetup";
import { safeV3Document } from "../server/utils/newsletterHtml";

const ai = { apiKey: "mock", model: "anthropic/claude-opus-5.6" };
const profile = {
  name: "Café Sol", businessType: "Coffee shop", description: "Coffee roasting and classes",
  region: "south-america", language: "es" as const,
};
const logo = `${R2_CONFIG.publicUrl}/newsletter-logos/tenant/logo.png`;
const plan = {
  accent: "#784124",
  newsletters: ["Welcome", "Grinding", "Brewing", "Roasting"].map(topic => ({
    theme: "roast", prompt: `Write about ${topic}`,
  })),
};
const reply = (value: unknown) => Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });
const letter = { title: "Café", subject: "El café", html: "<p>Hola</p><script>bad()</script>" };

test("only an uploaded logo belonging to the company is accepted", () => {
  assert.ok(isSetupLogo(logo, "tenant"));
  assert.ok(!isSetupLogo(logo, "other"));
  assert.ok(!isSetupLogo(logo.replace("logo.png", "../other/logo.png"), "tenant"));
  assert.ok(!isSetupLogo("https://example.com/newsletter-logos/tenant/logo.png", "tenant"));
});

test("the setup model sees the logo once and produces four private, editable V3 drafts", async t => {
  const bodies: any[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return reply(bodies.length === 1 ? plan : letter);
  });
  const briefs = await createSetupPlan(profile, logo, ai);
  assert.deepEqual(bodies[0].messages[1].content, [
    { type: "text", text: JSON.stringify(profile) }, { type: "image_url", image_url: { url: logo } },
  ]);
  assert.equal(briefs.length, 4);
  for (const brief of briefs) {
    const draft = await createSetupNewsletter(brief, profile, ai);
    const input = JSON.parse(bodies.at(-1).messages[1].content);
    assert.ok(input.templateHtml && input.prompt.includes(brief.prompt) && input.prompt.includes(plan.accent));
    assert.equal(draft.status, "draft");
    assert.equal(draft.publishToBlog, false);
    assert.equal(draft.content, "<p>Hola</p>");
    assert.deepEqual(safeV3Document.parse(JSON.parse(draft.puckData)), { editor: "v3", html: draft.content });
  }
  assert.equal(bodies.length, 5);
  assert.ok(bodies.every(b => b.model === ai.model && b.messages[0].content.includes("Spanish")));
});

test("no logo requires no image part, and incomplete or duplicate plans fail validation", async t => {
  let result = plan;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    assert.equal(JSON.parse(String(init.body)).messages[1].content, JSON.stringify(profile));
    return reply(result);
  });
  await createSetupPlan(profile, undefined, ai);
  for (const newsletters of [plan.newsletters.slice(1), Array(4).fill(plan.newsletters[0])]) {
    result = { ...plan, newsletters };
    await assert.rejects(createSetupPlan(profile, undefined, ai), { name: "ZodError" });
  }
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
  for (const table of ["companies", "better_auth_user", "shops", "master_email_design", "blog_design", "forms", "newsletters"]) {
    await pool`create table ${pool(table)} (like public.${pool(table)} including defaults including indexes)`;
  }
  await pool.unsafe(await readFile(new URL("../migrations/058_initial_setup_jobs.sql", import.meta.url), "utf8"));
  await pool`insert into better_auth_user (id,tenant_id,name,email,email_verified,created_at,updated_at)
    values ('owner','tenant','Test','test@example.com',true,now(),now())`;
  await pool`insert into companies (id,tenant_id,owner_id,name) values ('company','tenant','owner',${profile.name})`;
  await pool`insert into shops (id,tenant_id,name,email,phone,is_default) values ('shop','tenant','Test','test@example.com','',true)`;
  await pool`insert into companies (id,tenant_id,owner_id,name) values ('light','other','owner','Other')`;
  const data = {
    businessDescription: profile.description, geographicalLocation: profile.region,
    language: profile.language, businessType: profile.businessType,
  };
  assert.ok(await completeOnboarding("light", "other", data));
  const complete = () => completeOnboarding("company", "tenant", { ...data, logoUrl: logo });
  assert.equal((await Promise.all([complete(), complete()])).filter(Boolean).length, 1);
  assert.equal(await starterStatus("tenant"), null);
  assert.equal(await processSetupJob(), false);
  assert.equal(await requestStarters("tenant", "owner", "foreign"), "shop");
  const click = () => requestStarters("tenant", "owner");
  assert.deepEqual((await Promise.all([click(), click()])).sort(), ["pending", "queued"]);
  assert.deepEqual(await starterStatus("tenant"), { ready: 0, failed: false });
  assert.equal(await starterStatus("other"), null);
  assert.equal(await starterStatus("tenant", "foreign"), null);
  const requests: any[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    if (requests.length === 1) return reply(plan);
    if (requests.length === 2) return reply({});
    return reply({ ...letter, title: "Letter " + requests.length });
  });
  await processSetupJob();
  assert.deepEqual(await starterStatus("tenant"), { ready: 0, failed: false });
  await Promise.all(Array.from({ length: 6 }, () => processSetupJob()));
  assert.equal((await pool`select * from newsletters`).length, 3);
  assert.deepEqual(await starterStatus("tenant"), { ready: 3, failed: false });
  await pool`update initial_setup_jobs set attempts = 3, run_after = now()`;
  assert.deepEqual(await starterStatus("tenant"), { ready: 3, failed: true });
  assert.equal(await click(), "pending");
  await processSetupJob();
  assert.equal(await processSetupJob(), false);
  assert.equal(await starterStatus("tenant"), null);
  assert.equal(await click(), "exists");
  assert.equal(requests.length, 6);
  assert.ok(requests.every(r => r.model === "setup-only"));
  assert.deepEqual(JSON.parse(requests[0].messages[1].content[0].text), profile);
  assert.equal(requests[0].messages[1].content[1].image_url.url, logo);
  const forms = await pool`select * from forms`;
  const newsletters = await pool`select * from newsletters`;
  assert.equal(forms.length, 0);
  assert.equal(newsletters.length, 4);
  assert.ok(newsletters.every(row => row.tenant_id === "tenant" && row.user_id === "owner" && row.shop_id === "shop"));
  assert.ok(newsletters.every(n => n.status === "draft" && !n.scheduled_at && !n.publish_to_blog));
});
