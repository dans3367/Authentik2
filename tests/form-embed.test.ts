import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import type { Response } from "express";
import { parseEmbedOrigins } from "../shared/formEmbed";
import { allowFormFrame, embedScript, serveEmbedScript } from "../server/lib/formEmbed";

test("website settings accept only exact HTTPS origins", () => {
  assert.deepEqual(parseEmbedOrigins(["https://Shop.example/", "https://shop.example:443", "https://shop.example:9443"]),
    ["https://shop.example", "https://shop.example:9443"]);
  assert.deepEqual(parseEmbedOrigins([]), []);
  for (const invalid of [undefined, null, "https://shop.example", Array(11).fill("https://shop.example"),
    [12], ["https://*.example"], ["http://shop.example"], ["https://user@shop.example"],
    ["https://example:65536"], ["https://example/path"], ["https://example?query"], ["https://example#fragment"],
    ["https://example;script-src *"], ["https://example\r\nX-Header: yes"], ["https://foo,bar"], ["https://a..b"]]) {
    assert.equal(parseEmbedOrigins(invalid), null, JSON.stringify(invalid));
  }
});

test("frame headers fail closed for missing or malformed settings and preserve other CSP directives", () => {
  const headers: Record<string, string> = {
    "Content-Security-Policy": "default-src 'self';frame-ancestors 'self';object-src 'none'",
    "X-Frame-Options": "SAMEORIGIN",
  };
  const res = {
    getHeader: (name: string) => headers[name],
    removeHeader: (name: string) => delete headers[name],
    set: (values: object) => Object.assign(headers, values),
  } as unknown as Response;
  assert.equal(allowFormFrame(res, []), false);
  assert.equal(allowFormFrame(res, ["https://shop.example", "*"]), false);
  assert.equal(headers["X-Frame-Options"], "SAMEORIGIN");
  // A migration can merge several valid lists without dropping an existing embed.
  const merged = Array.from({ length: 11 }, (_, i) => `https://shop${i}.example`);
  assert.equal(parseEmbedOrigins(merged), null);
  assert.equal(allowFormFrame(res, merged), true);
  assert.ok(headers["Content-Security-Policy"].endsWith(merged.join(" ")));
  assert.equal(allowFormFrame(res, ["https://shop.example"]), true);
  assert.equal(headers["Content-Security-Policy"], "default-src 'self';object-src 'none';frame-ancestors https://shop.example");
  assert.equal(headers["X-Frame-Options"], undefined);
  assert.equal(headers["Cache-Control"], "no-store");
});

test("the anonymous loader matches the pinned snippet and never shares credentials", async () => {
  const headers: Record<string, string> = { "Access-Control-Allow-Credentials": "true" };
  let body = "";
  const res = {
    removeHeader: (name: string) => delete headers[name],
    set: (values: object) => { Object.assign(headers, values); return res; },
    type: () => res,
    send: (value: string) => { body = value; },
  } as unknown as Response;
  serveEmbedScript({} as any, res, () => {});
  assert.equal(headers["Access-Control-Allow-Credentials"], undefined);
  assert.equal(headers["Access-Control-Allow-Origin"], "*");
  assert.equal(headers["Cross-Origin-Resource-Policy"], "cross-origin");
  assert.equal(body, embedScript);
  const hash = createHash("sha384").update(body).digest("base64");
  assert.ok((await readFile("client/src/lib/formUrl.ts", "utf8")).includes('integrity="sha384-' + hash + '"'));
});
