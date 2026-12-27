import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("sender dashboard uses account settings, shows real check results and gates activation", async (t) => {
  const { outputFiles } = await build({
    stdin: {
      contents: `
      import { createRoot } from "react-dom/client";
      import "./client/src/components/newsletter/newsletter.css";
      import "./client/src/pages/management.css";
      import Page from "./client/src/pages/management-sender";
      createRoot(document.querySelector("main")).render(<Page/>);
    `,
      resolveDir: process.cwd(),
      loader: "tsx",
    },
    jsx: "automatic",
    bundle: true,
    write: false,
    outdir: "dist",
    external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "mock-session",
        setup(b) {
          b.onResolve({ filter: /lib\/queryClient$/ }, () => ({ path: "api", namespace: "mock" }));
          b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
            contents: `
            export async function apiRequest(method,url,data){
              const res=await fetch(url,{method, body:JSON.stringify(data)});
              if (!res.ok) throw Error((await res.json()).message);
              return res;
            }`,
          }));
          b.onResolve({ filter: /hooks\/(useAuth|useCompanyProfile)$/ }, () => ({
            path: "session",
            namespace: "test",
          }));
          b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
            contents: `
        export const useAuth=()=>({user:{tenantId:"shop",id:location.search||"owner"}});
        export const useCompanyProfile=()=>({data:{name:"Blue Bakery"}});
      `,
          }));
        },
      },
    ],
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1290, height: 830 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  page.setDefaultTimeout(4000);
  const unexpected: string[] = [];
  page.on("pageerror", (err) => unexpected.push(err.message));
  let checks = 0;
  const state: any = {
    mode: "default",
    alias: null,
    setup: null,
    provider: "ses",
    platform: "fly1.zendwise.com",
  };
  await page.route("**/*", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/email/sender") {
      const body = JSON.parse(route.request().postData() || "{}");
      if (body.action === "alias") {
        if (body.local === "taken")
          return route.fulfill({ status: 409, json: { message: "Address already taken" } });
        state.mode = "alias";
        state.alias = body.local + "@" + state.platform;
      }
      if (body.action === "setup")
        state.setup = {
          address: body.address,
          domain: "bakery.com",
          ready: false,
          records: [{ purpose: "Ownership", type: "TXT", name: "_zendwise.bakery.com", value: "proof-123" }],
        };
      if (body.action === "check") {
        state.setup.checkedAt = new Date().toISOString();
        state.setup.ready = ++checks > 1;
        state.setup.records[0].status = "matched";
        state.setup.records[1] = {
          purpose: "Return path",
          type: "MX",
          priority: 10,
          name: "bounce.bakery.com",
          value: "feedback-smtp.us-east-1.amazonses.com",
          status: state.setup.ready ? "matched" : "different",
        };
        state.setup.incoming = { exchanges: ["10 inbox.bakery.com"], unresolved: [] };
      }
      if (body.action === "activate") {
        assert.ok(state.setup.ready);
        state.mode = "domain";
      }
      if (body.action === "disconnect") {
        state.mode = "default";
        state.setup = null;
      }
      if (body.action === "default") state.mode = "default";
      return route.fulfill({ json: state });
    }
    if (path === "/")
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
      <style>*{box-sizing:border-box;margin:0;padding:0;border:0 solid}button,input,select{background:none;color:inherit;font:inherit}</style>
      <main class="newsletter-shell mg-sections" style="padding:24px"></main>`,
      });
    if (path.startsWith("/fonts/") || path === "/images/sender-letter.svg")
      return route.fulfill({ path: "client/public" + path });
    unexpected.push(path);
    return route.abort();
  });
  async function load(search = "") {
    await page.goto("http://localhost/" + search);
    await page.addStyleTag({ content: outputFiles.find((f) => f.path.endsWith(".css"))!.text });
    await page.addScriptTag({ content: outputFiles.find((f) => f.path.endsWith(".js"))!.text });
    await page.getByText("Outgoing email").waitFor();
  }
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const from = page.getByTestId("preview-from");
  async function shot(name: string) {
    await page.evaluate(() => document.fonts.ready);
    if (process.env.SENDER_SCREENSHOT)
      await page.screenshot({ path: "/tmp/sender-ui-" + name + ".png", fullPage: true });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    );
  }
  await load();
  const local = page.getByLabel("Address name");
  await local.fill("bad..name");
  await local.blur();
  await page.getByRole("alert").waitFor();
  assert.ok(await button("Use this address").isDisabled());
  await local.fill("taken");
  await button("Use this address").click();
  await page.getByText("Address already taken").waitFor();
  await local.fill("BakeryShop.Store1");
  assert.equal(await from.textContent(), "bakeryshop.store1@fly1.zendwise.com");
  await shot("alias");
  await button("Use this address").click();
  await button("Saved").waitFor();
  await load();
  assert.equal(await local.inputValue(), "bakeryshop.store1");
  await page.getByRole("radio", { name: /Your domain/ }).check();
  const address = page.getByLabel("Business email address");
  await address.fill("news@bakery.com");
  await button("Set up domain").click();
  await button("Copy host _zendwise.bakery.com").click();
  await page.getByText("Copied").waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "_zendwise.bakery.com");
  assert.equal(await page.locator("select").count(), 0);
  await button("Check DNS and MX").click();
  await page.getByText("Mismatch").waitFor();
  await page.getByText(/10 inbox.bakery.com/).waitFor();
  assert.ok(await button("Use verified domain").isDisabled());
  await shot("dns");
  await button("Check DNS and MX").click();
  await page.getByText("Domain verified").waitFor();
  await button("Use verified domain").click();
  await page.getByText("This domain is in use.").waitFor();
  await load();
  assert.equal(await from.textContent(), "news@bakery.com");
  for (const width of [960, 390, 320]) {
    await page.setViewportSize({ width, height: 810 });
    await page.evaluate(() => document.documentElement.classList.toggle("dark", innerWidth === 390));
    await shot(String(width));
  }
  await button("Disconnect bakery.com").click();
  await button("Cancel").click();
  await button("Disconnect bakery.com").click();
  await button("Confirm").click();
  await page.getByText("Domain disconnected.").waitFor();
  await load();
  assert.equal(await local.inputValue(), "bakeryshop.store1");
  assert.deepEqual(unexpected, []);
});
