// node --import tsx --test tests/form-embed.browser.ts
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import { embedScript } from "../server/lib/formEmbed";
import { formStyles } from "../shared/form-themes";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

test("active forms have distinct snippets and share one list of approved websites", async t => {
  // Exercise a deployed frame against the current catalog without changing any live forms.
  const frameBuild = process.env.FORM_EMBED_BUILD;
  const frameHtml = frameBuild
    ? await readFile(join(frameBuild, "form-embed.html"), "utf8")
    : (await readFile("client/form-embed.html", "utf8")).replace("/src/form-embed.tsx", "/frame.js")
        .replace("</head>", '<link rel="stylesheet" href="/frame.css"></head>');
  const { outputFiles } = await build({
    entryPoints: frameBuild ? undefined : { frame: "client/src/form-embed.tsx" },
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClientProvider } from "@tanstack/react-query";
      import { queryClient } from "@/lib/queryClient";
      import "@/i18n";
      import "@/components/newsletter/newsletter.css";
      import Forms from "@/pages/forms";
      createRoot(document.querySelector("main")).render(
        <QueryClientProvider client={queryClient}><Forms /></QueryClientProvider>);
    ` },
    jsx: "automatic", bundle: true, write: false, outdir: "out",
    // Match the separate illustration and photo assets in the Vite build.
    loader: { ".svg": "file", ".webp": "file" }, external: ["/fonts/*", "/images/*"],
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
    plugins: [{ name: "library", setup(b) {
      b.onResolve({ filter: /^@\/(hooks\/(useReduxAuth|usePermissions)|store|lib\/queryClient|components\/ShopSelector)$/ },
        () => ({ path: "fixture", namespace: "test" }));
      b.onLoad({ filter: /.*/, namespace: "test" }, () => ({ resolveDir: process.cwd(), contents: `
        import { QueryClient } from "@tanstack/react-query";
        export const queryClient = new QueryClient();
        export const usePermissions = () => ({hasPermission: p => p !== "forms.edit" || !location.search});
        export const useReduxAuth = () => ({isAuthenticated:true, isInitialized:true});
        export const useAppSelector = () => null;
        export const ShopSelector = () => null;
        export const useShops = () => ({shops: []});
        export const apiRequest = (method, url, data) => fetch(url, {method, body: JSON.stringify(data)});
      ` }));
    }}],
  });
  const file = (name: string) => outputFiles.find(f => f.path.endsWith("/" + name))!.text;
  const base = await postcss([tailwindcss("./tailwind.config.ts")]).process(await readFile("client/src/index.css", "utf8"), { from: undefined });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "en-US" });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  const app = "https://app.example";
  const site = "https://shop.example";
  const id = "56f29ced-0828-476a-815f-8f26b26b8604";
  const secondId = "0737f0ef-52ca-4ae3-952c-90d860554b52";
  const form = { id, title: "Visit feedback", isActive: true, theme: "modern", category: "survey",
    formData: JSON.stringify({ settings: { successMessage: "   " }, elements: [{ type: "text", id: "visit", label: "Your visit", required: true }] }) };
  let origins: string[] = [];
  let releaseWebsites!: () => void;
  const websitesReady = new Promise<void>(resolve => { releaseWebsites = resolve; });
  let snippet = "";
  let reads = 0;
  const submissions: any[] = [];
  await page.addInitScript(`Object.defineProperty(navigator, "clipboard", {
    value: { writeText: value => sessionStorage.setItem("copied", value) },
  })`);
  await page.route("**/*", async route => {
    const req = route.request();
    const { origin, pathname } = new URL(req.url());
    const html = (body: string, headers = {}) => route.fulfill({ contentType: "text/html", body, headers });
    if (origin !== app) {
      const placement = pathname === "/head" ? snippet : "<body><section>" + snippet + "</section>";
      return html('<!doctype html><meta name="viewport" content="width=device-width">' + placement);
    }
    if (pathname === "/forms") return html('<!doctype html><main class="newsletter-shell"></main><script src="/stdin.js"></script>');
    if (pathname === "/api/forms") return route.fulfill({ json: { forms: [
      form,
      { ...form, id: secondId, title: "Consultation", category: "intake" },
      { ...form, id: "draft", title: "Draft", isActive: false },
    ] } });
    if (pathname === "/api/forms/embed/websites") {
      await websitesReady;
      if (req.method() === "PUT") origins = req.postDataJSON().origins;
      return route.fulfill({ json: { origins } });
    }
    if (pathname === "/white.png" || pathname === "/dark.png") return route.fulfill({ path: "attached_assets/logo.png" });
    if (pathname === "/api/forms/js/embed-v1.js") return route.fulfill({
      contentType: "application/javascript", body: embedScript, headers: { "Access-Control-Allow-Origin": "*" },
    });
    if (frameBuild && /^\/assets\/[\w.-]+$/.test(pathname))
      return route.fulfill({ path: join(frameBuild, pathname) });
    if (pathname === "/embed/forms/" + id) return html(frameHtml,
      { "Content-Security-Policy": "frame-ancestors " + (origins.join(" ") || "'none'") });
    if (pathname === "/api/forms/public/" + id) {
      reads++;
      return route.fulfill({ json: { ...form, formData: JSON.parse(form.formData) } });
    }
    if (pathname === "/api/forms/public/" + id + "/submit") {
      submissions.push(req.postDataJSON());
      const promotion = submissions.at(-1).data.topics ? {
        title: "Descuento", type: "sale", code: "VISITA", contentHtml: "<p>Gracias por participar.</p>",
        termsHtml: "<p>Solo en tiendas.</p>",
      } : undefined;
      return route.fulfill({ json: { success: true, promotion } });
    }
    if (pathname === "/stdin.js" || pathname === "/frame.js")
      return route.fulfill({ contentType: "application/javascript", body: file(pathname.slice(1)) });
    if (pathname === "/frame.css") return route.fulfill({ contentType: "text/css", body: base.css + file("frame.css") });
    if (/\.(webp|svg)$/.test(pathname)) {
      const asset = outputFiles.find(f => f.path.endsWith(pathname));
      if (asset) return route.fulfill({
        contentType: pathname.endsWith(".svg") ? "image/svg+xml" : "image/webp",
        body: Buffer.from(asset.contents),
      });
    }
    return route.abort();
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const open = button("Embed Visit feedback on a website");
  await page.goto(app + "/forms");
  await page.addStyleTag({ content: base.css + file("stdin.css") });
  await open.waitFor();
  assert.equal(await button("Manage websites").count(), 0);
  assert.equal(await button("Embed Draft on a website").count(), 0);
  const other = button("Embed Consultation on a website");
  const dialog = page.getByRole("dialog");
  await open.click();
  await button("Copy code").click();
  assert.ok((await page.evaluate(() => sessionStorage.getItem("copied")!)).includes(id));
  assert.ok(await button("Manage websites").isDisabled());
  releaseWebsites();
  await dialog.getByText(/You can copy the code now/).waitFor();
  await button("Manage websites").click();
  assert.equal(await page.getByLabel("Allowed websites").inputValue(), "");
  await button("Cancel").click();
  await dialog.locator("textarea[readonly]").waitFor();
  await button("Manage websites").click();
  await dialog.getByText(/all published forms across every shop/).waitFor();
  const sites = page.getByLabel("Allowed websites");
  await sites.fill("https://*.example");
  assert.ok(await button("Save and get code").isDisabled());
  await sites.fill(site + "/");
  await button("Save and get code").click();
  await button("Copy code").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await button("Manage websites").count(), 0);
  await other.click();
  await dialog.getByText(site, { exact: true }).waitFor();
  await button("Copy code").click();
  assert.ok((await page.evaluate(() => sessionStorage.getItem("copied")!)).includes(secondId));
  await button("Manage websites").click();
  assert.equal(await sites.inputValue(), site);
  await sites.fill(site + "\nhttps://second.example");
  await button("Save and get code").click();
  await dialog.getByText("https://second.example").waitFor();
  await page.keyboard.press("Escape");
  await open.click();
  await dialog.getByText("https://second.example").waitFor();
  await button("Copy code").click();
  snippet = await page.evaluate(() => sessionStorage.getItem("copied")!);
  assert.ok(snippet.includes(id));
  assert.deepEqual(origins, [site, "https://second.example"]);
  await page.goto(app + "/forms?viewer");
  await open.click();
  await button("Copy code").waitFor();
  assert.equal(await button("Manage websites").count(), 0);

  await page.goto(site);
  await page.locator("section > iframe").waitFor();
  const frame = page.frameLocator("iframe");
  await frame.getByLabel("Your visit").fill("Great");
  await page.waitForFunction(() => document.querySelector("iframe")?.height !== "600");
  const sheet = frame.locator(".tf-sheet");
  const mobileForm = await sheet.boundingBox();
  await frame.getByRole("button", { name: "Submit Form" }).click();
  await frame.getByText("Success!").waitFor();
  await frame.getByText("Thank you for your submission. Your response has been recorded.").waitFor();
  assert.equal((await sheet.boundingBox())?.width, mobileForm?.width);
  assert.equal(await frame.locator(".tf-sticker").count(), 0);
  await frame.getByRole("heading", { name: "Visit feedback" }).waitFor();
  assert.deepEqual(submissions[0].data, { visit: "Great" });
  assert.equal(submissions[0]._hp_email, "");
  assert.ok(submissions[0]._ft);
  await page.goto("https://unapproved.example");
  await page.locator("iframe").waitFor();
  assert.equal(reads, 1);
  await t.test("the confirmation fits its message and keeps the form width, branding and sticker positions", async () => {
    const stickers = [
      { id: "camera", x: -110.5, y: -0.5, size: 31 },
      { id: "plane", x: -87.7, y: 60.9, size: 32.6 },
      { id: "globe", x: 95, y: 33, size: 12 },
    ];
    form.theme = JSON.stringify({ id: "fox-post", stickers });
    Object.assign(form, { companyName: "Test shop", logoUrl: app + "/dark.png", darkLogoUrl: app + "/white.png" });
    form.formData = JSON.stringify({
      settings: { layout: "wizard", logo: { placement: "header", variant: "white" } },
      elements: [{ id: "first", type: "text", label: "First" }, { id: "last", type: "text", label: "Last" }],
    });
    await page.setViewportSize({ width: 1470, height: 840 });
    await page.goto(site);
    await frame.getByRole("button", { name: "Next" }).click();
    await frame.getByLabel("Last").fill("Done");
    const layout = () => sheet.evaluate(el => {
      const card = el.getBoundingClientRect();
      const stickers = [...el.querySelectorAll(".tf-sticker")].map(node => {
        const box = node.getBoundingClientRect();
        return [box.right, box.width, Math.round(100 * (box.y + box.height / 2 - card.y) / card.height)];
      });
      const header = el.querySelector(".tf-form-logo")!.getBoundingClientRect().toJSON();
      return { width: card.width, height: card.height, header, stickers };
    });
    await sheet.locator('.tf-header .tf-form-logo img[src$="white.png"]').waitFor();
    const before = await layout();
    assert.equal(before.stickers.length, 3);
    assert.ok(before.stickers[0][0] < 0 && before.stickers[1][0] < 0 && before.stickers[2][0] > 0);
    await frame.getByRole("button", { name: "Submit Form" }).click();
    await frame.getByText("Success!").waitFor();
    const after = await layout();
    assert.ok(after.height < before.height);
    assert.deepEqual(after, { ...before, height: after.height });
    const footer = frame.locator("footer.zipp-footer");
    await footer.locator('svg[aria-label="ZIPP"]').waitFor();
    const height = await footer.evaluate(el => {
      const card = document.querySelector(".tf-sheet")!.getBoundingClientRect();
      const credit = el.getBoundingClientRect();
      return { gap: credit.top - card.bottom, total: Math.ceil(credit.bottom + 24) };
    });
    assert.ok(height.gap > 0);
    await page.waitForFunction(total => Number(document.querySelector("iframe")?.height) === total, height.total);
    assert.equal(await frame.locator("form").count(), 0);
    form.theme = "modern";
    await page.setViewportSize({ width: 390, height: 844 });
  });
  const previousSubmissions = submissions.length;
  form.formData = JSON.stringify({
    settings: { layout: "wizard", language: "es", showProgressBar: true, successMessage: "¡Gracias por tu visita!" },
    elements: [
      { type: "text", id: "visit", label: "Your visit", required: true },
      { type: "checkbox", id: "topics", label: "Temas", options: ["Eventos", "Ofertas"], required: true },
    ],
  });
  await page.goto(site + "/head");
  await page.locator("body > iframe").waitFor();
  await frame.getByText("Paso 1 de 2").waitFor();
  await frame.getByLabel("Your visit").fill("Bien");
  await frame.getByRole("button", { name: "Siguiente" }).click();
  await frame.getByText("Paso 2 de 2").waitFor();
  await frame.getByRole("button", { name: "Enviar Formulario" }).click();
  await frame.getByText("Este campo es obligatorio").waitFor();
  assert.equal(await frame.getByText("¡Gracias por tu visita!").count(), 0);
  assert.equal(submissions.length, previousSubmissions);
  await frame.getByLabel("Eventos").check();
  await frame.getByRole("button", { name: "Enviar Formulario" }).click();
  await frame.getByText("Success!").waitFor();
  await frame.getByText("¡Gracias por tu visita!").waitFor();
  await frame.getByText("VISITA", { exact: true }).waitFor();
  await frame.getByText("Términos y condiciones").click();
  await frame.getByText("Solo en tiendas.").waitFor();
  assert.deepEqual(submissions.at(-1).data, { visit: "Bien", topics: ["Eventos"] });

  await t.test("the same snippet supports every animated theme and keeps controls separate from signup", async () => {
    const before = submissions.length;
    form.category = "email-signup";
    form.formData = JSON.stringify({
      settings: {},
      elements: [{ type: "email-input", id: "email", label: "Email address", required: true }],
    });
    const animated = Object.values(formStyles).filter(style => style.category === "animated");
    assert.ok(animated.length);
    const email = frame.getByRole("textbox", { name: "Email address" });
    for (const style of animated) {
      form.theme = JSON.stringify({ id: style.id });
      await page.goto(site);
      await email.fill("reader@example.org");
      assert.ok(await sheet.evaluate((el, id) => el.classList.contains("tf-" + id), style.id),
        `Missing animated theme in the embed: ${style.id}`);
      // The moving layer can still run if the separate SVG backdrop is missing.
      assert.ok(await sheet.locator(".tf-header").evaluate(async el => {
        const background = getComputedStyle(el, "::before").backgroundImage;
        const url = /^url\("(.*)"\)$/.exec(background)?.[1];
        if (!url) return false;
        const image = new Image();
        image.src = url;
        return image.decode().then(() => true, () => false);
      }), `Missing animated backdrop: ${style.id}`);
      const scene = sheet.locator(".tf-motion");
      await scene.locator(".tf-motion-art").waitFor();
      assert.ok(await scene.evaluate(el => el.getAnimations({ subtree: true }).some(a => a.playState === "running")), style.id);
      await scene.locator(".tf-motion-action").click();
      assert.ok(await scene.locator("[data-effect]").evaluate(el => el.getAnimations().length > 0), style.id);
      await scene.getByRole("button", { name: "Pause animation" }).click();
      assert.ok(await scene.evaluate(el => el.dataset.active === "true" &&
        el.getAnimations({ subtree: true }).every(a => a.playState === "paused")), style.id);
      await scene.getByRole("button", { name: "Play animation" }).click();
      assert.ok(await scene.evaluate(el => el.getAnimations({ subtree: true }).some(a => a.playState === "running")), style.id);
      assert.equal(submissions.length, before, style.id);
    }

    const scene = frame.locator(".tf-motion");
    const mobileWidth = await scene.evaluate(el => el.clientWidth);
    await page.setViewportSize({ width: 1024, height: 768 });
    const embedded = page.frames().find(f => f.url() === app + "/embed/forms/" + id)!;
    await embedded.waitForFunction(width =>
      document.querySelector(".tf-motion")!.clientWidth > width &&
      innerHeight === Math.ceil(document.getElementById("form-embed")!.getBoundingClientRect().height), mobileWidth);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await scene.locator(".tf-motion-toggle").waitFor({ state: "hidden" });
    assert.equal(await scene.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
    assert.equal(await email.inputValue(), "reader@example.org");
    await frame.getByRole("button", { name: "Submit Form" }).click();
    await frame.getByText("Success!").waitFor();
    assert.equal(await scene.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.equal(await scene.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
    assert.equal(submissions.length, before + 1);
    assert.deepEqual(submissions[before].data, { email: "reader@example.org" });
  });

  await page.goto(app + "/forms");
  await open.click();
  await button("Manage websites").click();
  await button("Disable embedding").click();
  await button("Cancel").click();
  assert.deepEqual(origins, [site, "https://second.example"]);
  await button("Disable embedding").click();
  await button("Disable for all forms").click();
  await page.getByText(/Embedding is off for all forms/).waitFor();
  assert.deepEqual(origins, []);
  await page.keyboard.press("Escape");
  await button("More actions for Consultation").click();
  await page.getByRole("menuitem", { name: "Embed on a website" }).click();
  await button("Copy code").click();
  assert.ok((await page.evaluate(() => sessionStorage.getItem("copied")!)).includes(secondId));
  await button("Manage websites").click();
  assert.equal(await sites.inputValue(), "");
  await sites.fill(site);
  await button("Save and get code").click();
  await button("Copy code").waitFor();
  await page.keyboard.press("Escape");
  await open.click();
  await dialog.getByText(site, { exact: true }).waitFor();
  assert.deepEqual(errors, []);
});
