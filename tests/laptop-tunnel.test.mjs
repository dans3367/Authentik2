import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, request } from "node:http";
import test from "node:test";
import { gateway } from "../scripts/laptop-tunnel/gateway.mjs";

test("the public tunnel carries only the card session on customer routes", async t => {
  const host = "apiz.tabrik.app";
  const path = "/api/public/loyalty/11111111-1111-4111-8111-111111111111";
  const cookie = "loyalty_session=" + "a".repeat(64);
  const seen = [];
  async function listen(server) {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    return server.address().port;
  }
  const upstream = await listen(createServer((req, res) => {
    seen.push(req);
    res.setHeader("Set-Cookie", ["staff=private", cookie + "; Path=" + path + "; HttpOnly; SameSite=Lax"]);
    res.setHeader("Content-Type", req.url.endsWith("webmanifest") ? "application/manifest+json" : "application/json");
    res.end("{}");
  }));
  const port = await listen(gateway(host, true, upstream));
  function call(url, method = "GET", origin = "https://" + host) {
    return new Promise((resolve, reject) => {
      request({ host: "127.0.0.1", port, path: url, method, headers: {
        host, origin, cookie: "staff=private; " + cookie, authorization: "private", "content-type": "application/json",
      } }, res => {
        res.resume();
        resolve(res);
      }).on("error", reject).end();
    });
  }
  for (const url of ["/api/loyalty", "/api/loyalty/requests", "/api/auth/get-session", "/loyalty/requests", "/"]) {
    assert.equal((await call(url)).statusCode, 404);
  }
  assert.equal((await call(path + "/login", "POST", "https://other.example")).statusCode, 404);
  assert.equal((await call("/api/loyalty/checkout", "POST")).statusCode, 404);
  assert.equal(seen.length, 0);
  const login = await call(path + "/login", "POST");
  assert.equal(login.statusCode, 200);
  assert.deepEqual(login.headers["set-cookie"], [cookie + "; Path=" + path + "; HttpOnly; SameSite=Lax; Secure"]);
  for (const action of ["email", "checkout", "visit", "requests", "cancel", "logout"]) {
    assert.equal((await call(path + "/" + action, "POST")).statusCode, 200);
  }
  assert.equal((await call(path)).headers["set-cookie"], undefined);
  assert.ok(seen.every(req => req.headers.cookie === cookie && !req.headers.authorization));
  for (const url of [path + "/manifest.webmanifest", "/api/forms/public/google-client-id"]) {
    const result = await call(url);
    assert.equal(result.statusCode, 200);
    assert.equal(result.headers["set-cookie"], undefined);
    assert.equal(seen.at(-1).headers.cookie, undefined);
  }
});

// TUNNEL_BUILD points at the directory containing gateway.mjs and current/.
test("the installed rewards shell can reopen a saved stamp pass offline", {
  skip: !process.env.TUNNEL_BUILD, timeout: 20000,
}, async t => {
  const { chromium } = await import("playwright");
  const { gateway } = await import(process.env.TUNNEL_BUILD + "/gateway.mjs");
  const host = "apiz.tabrik.app";
  const listener = gateway(host, true);
  const server = createServer((req, res) => {
    req.headers.host = host;
    listener.emit("request", req, res);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ baseURL: "http://127.0.0.1:" + server.address().port });
  context.setDefaultTimeout(6000);
  await context.route("https://**", route => route.abort());
  const id = "11111111-1111-4111-8111-111111111111";
  const path = "/rewards/" + id;
  const page = await context.newPage();
  await page.goto(path);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.evaluate(async id => {
    localStorage.setItem("loyalty-pass:" + id, JSON.stringify({
      business: "Offline café", program: { id, version: 1, theme: "coffee", active: true, goal: 10, reward: "Free coffee" },
      offlinePass: { code: "012345", expiresAt: Date.now() + 60000 },
    }));
    const cache = await caches.open((await caches.keys()).find(name => name.startsWith("loyalty-release-")));
    if ((await cache.keys()).some(req => req.url.includes("/api/"))) throw Error("Unexpected API cache");
  }, id);
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  await offline.goto(path + "?source=scan");
  const show = offline.getByRole("button", { name: "Show checkout code" });
  await show.click();
  assert.equal(await offline.locator(".ly-code").innerText(), "012 345");
  await offline.getByRole("img", { name: "One-time checkout QR code" }).waitFor();
  await offline.getByRole("button", { name: "Back" }).click();
  assert.ok(await offline.getByRole("button", { name: "Request a stamp" }).isDisabled());
  await offline.evaluate(id => {
    const key = "loyalty-pass:" + id;
    const item = JSON.parse(localStorage.getItem(key));
    item.offlinePass.expiresAt = Date.now() - 1000;
    localStorage.setItem(key, JSON.stringify(item));
  }, id);
  await offline.reload();
  await offline.getByText(/Connect to the internet/).waitFor();
  assert.equal(await show.count(), 0);
});
