// Run with node --import tsx --test tests/newsletter-v3-animation.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

test("V3 picks one painting per newsletter, loops with transparency and respects reduced motion", async t => {
  const bundle = await build({
    stdin: { contents: `
      import { createRoot } from "react-dom/client";
      import { BuildingNewsletter } from "./client/src/components/newsletter/editor-v3/BuildingNewsletter";
      const root = createRoot(document.querySelector("main"));
      window.addEventListener("build", ({ detail: { stage, promotion } }) => {
        root.render(<BuildingNewsletter promotion={promotion} revising={false} leaving={false}
          stage={stage} onCancel={() => root.render(null)} />);
      });
    `, resolveDir: process.cwd(), loader: "tsx" },
    jsx: "automatic", bundle: true, write: false, loader: { ".css": "empty" },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  let videos = 0;
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: "<main></main>" });
    if (!/^\/images\/zippy-(artist|new-york)\.(webp|webm|mov)$/.test(path)) return route.abort();
    if (!path.endsWith(".webp")) videos++;
    return route.fulfill({ path: "client/public" + path });
  });
  await page.goto("http://localhost/");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const showBuild = (roll: number, stage = "writing", promotion = false) =>
    page.evaluate(({ roll, stage, promotion }) => {
      Math.random = () => roll;
      window.dispatchEvent(new CustomEvent("build", { detail: { stage, promotion } }));
    }, { roll, stage, promotion });
  await showBuild(0.75);
  await page.waitForFunction(() => document.querySelector("img")?.naturalWidth);
  assert.equal(await page.locator("img").getAttribute("src"), "/images/zippy-new-york.webp");
  assert.equal(videos, 0);

  await showBuild(0.25, "photos");
  await page.getByText("Finding matching photos…").waitFor();
  assert.equal(await page.locator("img").getAttribute("src"), "/images/zippy-new-york.webp");

  // Chromium skips the QuickTime source. Its error must not disable the WebM fallback.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) > 0);
  const video = page.locator("video");
  assert.equal(await video.evaluate((v: HTMLVideoElement) => new URL(v.currentSrc).pathname), "/images/zippy-new-york.webm");
  const playback = await video.evaluate((v: HTMLVideoElement) => {
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(v, 0, 0);
    return { alpha: ctx.getImageData(0, 0, 1, 1).data[3], loop: v.loop, muted: v.muted, paused: v.paused };
  });
  assert.deepEqual(playback, { alpha: 0, loop: true, muted: true, paused: false });
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = v.duration - .15; });
  await page.waitForFunction(() => document.querySelector("video")!.currentTime < 1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("img").waitFor();
  assert.equal(await video.count(), 0);
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.locator("section").waitFor({ state: "detached" });

  await showBuild(0.25);
  await page.waitForFunction(() => document.querySelector("img")?.naturalWidth);
  assert.equal(await page.locator("img").getAttribute("src"), "/images/zippy-artist.webp");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) > 0);
  assert.equal(await video.evaluate((v: HTMLVideoElement) => new URL(v.currentSrc).pathname), "/images/zippy-artist.webm");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.locator("section").waitFor({ state: "detached" });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await showBuild(0.75, "writing", true);
  await page.waitForFunction(() => document.querySelector("img")?.naturalWidth);
  assert.equal(await page.locator("img").getAttribute("src"), "/images/zippy-artist.webp");
});
