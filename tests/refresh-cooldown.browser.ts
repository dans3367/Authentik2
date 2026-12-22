// Run with node --import tsx --test tests/refresh-cooldown.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("a refresh button runs once per cooldown, even after remounting", async t => {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { useState } from "react";
      import { createRoot } from "react-dom/client";
      import "@/i18n";
      import { useRefreshCooldown } from "@/hooks/useRefreshCooldown";
      window.runs = { a: 0, b: 0 };
      function Refresh({ id }) {
        const { refresh, coolingDown, cooldownTitle } = useRefreshCooldown(id, () => { window.runs[id]++; });
        window["refresh_" + id] = refresh;
        return <button id={id} disabled={coolingDown} title={cooldownTitle} onClick={refresh}>Refresh</button>;
      }
      function App() {
        const [shown, setShown] = useState(true);
        return <><button id="toggle" onClick={() => setShown(!shown)}>Toggle</button>{shown && <Refresh id="a" />}<Refresh id="b" /></>;
      }
      createRoot(document.querySelector("main")).render(<App />);
    `, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.clock.install();
  await page.setContent("<main></main>");
  await page.addScriptTag({ content: outputFiles[0].text });
  const runs = () => page.evaluate(() => (window as any).runs);
  const a = page.locator("#a");

  await a.waitFor();
  assert.equal(await a.getAttribute("title"), null);
  // Two calls before React re-renders still count as one.
  await page.evaluate(() => { (window as any).refresh_a(); (window as any).refresh_a(); });
  assert.deepEqual(await runs(), { a: 1, b: 0 });
  await page.waitForFunction(() => (document.querySelector("#a") as HTMLButtonElement).disabled);
  assert.match((await a.getAttribute("title")) ?? "", /refresh again in a few seconds/);

  // Other buttons keep their own cooldown.
  await page.click("#b");
  assert.deepEqual(await runs(), { a: 1, b: 1 });

  // Leaving and coming back does not reset it.
  await page.click("#toggle");
  await page.click("#toggle");
  assert.equal(await a.isDisabled(), true);

  await page.clock.runFor(10_100);
  assert.equal(await a.isDisabled(), false);
  await a.click();
  assert.deepEqual(await runs(), { a: 2, b: 1 });
});
