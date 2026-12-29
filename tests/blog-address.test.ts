import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import express from "express";
import { blogSubdomainSchema, suggestBlogName } from "../shared/blogAddress";
import { completeOnboardingSchema } from "../shared/companySchemas";

test("blog addresses use one DNS label and reserve platform names", () => {
  assert.equal(suggestBlogName("  José’s Café & Bar  "), "joses-cafe-bar");
  assert.equal(blogSubdomainSchema.parse(" Cafe-42 "), "cafe-42");
  for (const name of ["", "wWw", "mail", "a.b", "bad name", "bad_name", "-a", "a-", "a--b", "a".repeat(64)]) {
    assert.equal(blogSubdomainSchema.safeParse(name).success, false, name);
  }
  assert.equal(completeOnboardingSchema.parse({
    accountType: "individual", profession: "Baker", geographicalLocation: "north-america",
    language: "en", replyToEmail: "owner@example.com", blogSubdomain: "BAKERY",
  }).blogSubdomain, "bakery");
});

execFileSync(process.execPath, ["blog-worker/build.mjs"]);
const { default: worker } = await import("../blog-worker/dist/worker.js");
const origin = { BLOG_API_ORIGIN: "https://backend.example.org" };
const get = (url: string) => worker.fetch(new Request(url, { headers: { Cookie: "private=1" } }), origin);

test("wildcard only forwards published blog paths to the configured app", async t => {
  const root = "https://cafe.zippmail.net/";
  const mock = t.mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    assert.equal(new Headers(init.headers).has("Cookie"), false);
    assert.equal(url.href, "https://backend.example.org/api/public/blogs/cafe?page=2");
    return Response.json({
      tenant: { name: "Café", slug: "cafe" }, branding: { templateId: "journal" },
      newsletters: [{ id: "1", title: "Latest", webSlug: "latest" }], pagination: { total: 13, totalPages: 2 },
    });
  });
  assert.equal((await worker.fetch(new Request(root), {})).status, 404);
  for (const url of ["https://mail.zippmail.net/", "https://a.b.zippmail.net/", "https://cafe.example.org/",
    root + "api/company", root + "preview/a", root + "%2Fother", root + "?page=NaN"]) {
    assert.equal((await get(url)).status, 404);
  }
  assert.equal((await worker.fetch(new Request(root, { method: "POST" }), origin)).status, 405);
  assert.equal(mock.mock.callCount(), 0);
  const response = await get(root + "?page=2&private=true");
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /href="\/latest"/);
  assert.match(html, /data-template="journal"/);
  assert.match(html, /href="https:\/\/cafe.zippmail.net\/\?page=2"/);
  assert.doesNotMatch(html, /\/n\/cafe/);
});

test("two owners race for one name, then read only their own published content", {
  skip: !process.env.TEST_SETUP_DATABASE_URL,
}, async t => {
  const url = new URL(process.env.TEST_SETUP_DATABASE_URL!);
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
  const schema = "blogs_" + randomUUID().replaceAll("-", "");
  url.searchParams.set("search_path", schema);
  process.env.DATABASE_URL = url.href;
  process.env.BETTER_AUTH_SECRET = randomUUID();
  const { pool } = await import("../server/db");
  const { claimBlogAddress, getBlogAddress, isBlogNameConflict } = await import("../server/services/blogAddress");
  const { completeOnboarding } = await import("../server/services/completeOnboarding");
  t.after(async () => {
    await pool`drop schema if exists ${pool(schema)} cascade`;
    await pool.end();
  });
  await pool`create schema ${pool(schema)}`;
  assert.equal((await pool`select current_schema() as name`)[0].name, schema);
  for (const table of ["tenants", "companies", "shops", "master_email_design", "blog_design", "newsletters"]) {
    await pool`create table ${pool(table)} (like public.${pool(table)} including defaults including indexes)`;
  }
  // LIKE renames indexes. Apply the real migration to the pre-feature shape.
  await pool`alter table tenants drop column if exists blog_subdomain`;
  await pool.unsafe(readFileSync("migrations/066_blog_subdomain.sql", "utf8"));
  await pool`insert into tenants (id,name,slug) values ('a','A','private-a'),('b','B','private-b')`;
  await pool`insert into companies (id,tenant_id,owner_id,name) values ('a','a','one','A'),('b','b','two','B')`;
  const claim = (id: string, blogSubdomain: string) => completeOnboarding(id, id, {
    accountType: "individual", profession: "Baker", language: "en", geographicalLocation: "north-america",
    replyToEmail: "owner@example.com", blogSubdomain,
  }, "Café");
  assert.equal(await claimBlogAddress("a", "one", "before-setup"), undefined);
  const results = await Promise.allSettled([claim("a", "cafe"), claim("b", "cafe")]);
  const failed = results.find(r => r.status === "rejected");
  assert.ok(failed && isBlogNameConflict(failed.reason), String(failed?.reason.cause?.constraint_name ?? failed?.reason));
  const [owner] = await pool`select id from tenants where blog_subdomain='cafe'`;
  const other = owner.id === "a" ? "b" : "a";
  assert.ok(await claim(other, "bakery"));
  // A pre-existing account without a hostname competes in the same namespace.
  await pool`insert into tenants (id,name,slug) values ('old','Old Café','old-account')`;
  await pool`insert into companies (id,tenant_id,owner_id,name,setup_completed) values ('old','old','three','Old Café',true)`;
  assert.equal((await getBlogAddress("old", "three")).owner, true);
  assert.equal(await claimBlogAddress("old", "one", "other"), undefined);
  await assert.rejects(claimBlogAddress("old", "three", "cafe"), isBlogNameConflict);
  const claims = await Promise.all(["first", "second"].map(name => claimBlogAddress("old", "three", name)));
  assert.equal(claims.filter(Boolean).length, 1);
  assert.equal((await getBlogAddress("old", "three")).blogSubdomain, claims.find(Boolean)?.blogSubdomain);
  assert.equal(await claimBlogAddress("old", "three", "replacement"), undefined);
  for (const slug of ["news", "draft", "future", "hidden", "deleted", "foreign"]) {
    await pool`insert into newsletters
      (tenant_id,user_id,title,subject,content,status,published_at,web_slug,publish_to_blog,deleted_at)
      values (${slug === "foreign" ? other : owner.id},'one',${slug},'Issue','<p>Hello</p><script>unsafe()</script>',
        ${slug === "draft" ? "draft" : "sent"},now() + ${slug === "future" ? 1 : -1} * interval '1 day',
        ${slug},${slug !== "hidden"},${slug === "deleted" ? new Date().toISOString() : null})`;
  }
  const { publicBlogRoutes, publicNewsletterRoutes } = await import("../server/routes/publicNewsletterRoutes");
  const app = express();
  app.use("/api/public/blogs", publicBlogRoutes);
  app.use("/api/public/newsletters", publicNewsletterRoutes);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const local = "http://127.0.0.1:" + addr.port;
  const request = globalThis.fetch;
  t.mock.method(globalThis, "fetch", (u: URL) => request(local + u.pathname + u.search));
  const root = "https://cafe.zippmail.net/";
  const archive = await get(root);
  assert.equal(archive.status, 200);
  const html = await archive.text();
  assert.match(html, /href="\/news"/);
  assert.doesNotMatch(html, /private-|href="\/(draft|future|hidden|deleted|foreign)"/);
  const article = await get(root + "news");
  assert.equal(article.status, 200);
  const content = await article.text();
  assert.match(content, /<p>Hello<\/p>/);
  assert.doesNotMatch(content, /unsafe\(\)/);
  for (const slug of ["draft", "future", "hidden", "deleted", "foreign"]) {
    assert.equal((await get(root + slug)).status, 404);
  }
  assert.equal((await get("https://private-" + owner.id + ".zippmail.net/")).status, 404);
  assert.equal((await request(local + "/api/public/newsletters/private-" + owner.id + "/news")).status, 200);
});
