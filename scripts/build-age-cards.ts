// Export the covers for age-based birthday cards after editing their artwork.
// Run with node --import tsx scripts/build-age-cards.ts
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { kidsLoops } from "./kids-cards";
import { seniorLoops } from "./senior-cards";
import { teenLoops } from "./teen-cards";
import { toddlerLoops } from "./toddler-cards";
import { toddlerCakes } from "./toddler-cakes";
import { ageAlternates } from "./age-card-colors";
import { toddlerScenes } from "./toddler-scenes";
import type { AgeCardColor } from "../shared/ageCards";

// Reuse the vector masters shared with the form gallery.
const art = (name: string) => readFile(`shared/form-themes/illustrations/${name}.svg`, "utf8");
const font = async (weight: string) =>
  `data:font/ttf;base64,${(await readFile(`client/public/fonts/jakarta/jakarta_${weight}.ttf`)).toString("base64")}`;

const out = "client/public/images/birthday";
const FRAMES = 12;
const DELAY = 110;

// Each scene is a 640 x 320 SVG. Animated scenes read `p`, which goes from 0 to 1 and loops.
// The first frame must work alone: Outlook for Windows never plays the rest.
const scenes = {
  "age-toddlers": {
    animated: true,
    source: "nursery",
    draw: (n: string[], p: number) => {
      const wave = (offset: number) => Math.sin((p + offset) * 2 * Math.PI);
      const toys: [number, number, string][] = [
        [110, 46, n[7] + n[8]], [190, 72, n[9]], [270, 38, n[10]],
        [374, 76, n[11]], [450, 40, n[12]], [530, 58, n[13]],
      ];
      const stars = [40, 128, 224, 416, 512, 600].map((x, i) =>
        `<circle cx="${x}" cy="${i % 2 ? 176 : 262}" r="${3.4 + 1.6 * wave(i / 6)}" fill="${["#f79a8b", "#7cc5b8", "#ffd166"][i % 3]}"/>`);
      return `<path fill="#fdf0dc" d="M0 0h640v320H0Z"/>
        ${n[1]}<g transform="translate(0 160)">${n[1]}</g>${stars.join("")}
        <g transform="translate(0 6)">${n[2]}${n[3]}${n[4]}${n[5]}
        ${toys.map(([x, end, toy], i) => `<g transform="rotate(${5 * wave(i * 0.08)} ${x} 8)">
          <path d="M${x} 8V${end}" stroke="#c9b49a" stroke-width="1.8"/>${toy}</g>`).join("")}</g>
        <text x="328" y="232" font-size="54" fill="#e8705f" letter-spacing="-2">Happy Birthday!</text>
        <g transform="translate(-4 124) scale(1.12)">${n.slice(14, 18).join("")}</g>
        <g transform="translate(-190 ${108 + 3 * wave(0)}) scale(1.28)">${n[18]}</g>
        <path fill="#e9cfa6" d="M0 300h640v20H0z"/>`;
    },
  },
  "age-kids": {
    animated: true,
    source: "lift-off",
    draw: (n: string[], p: number) => {
      const wave = (offset: number, times = 1) => Math.sin((p * times + offset) * 2 * Math.PI);
      const flame = 1 + 0.16 * wave(0, 3);
      const star = "m0-11 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z";
      const twinkles = [[26, 226], [96, 34], [262, 40], [352, 74], [396, 196], [604, 172], [300, 226]];
      return `<path fill="#1a1748" d="M0 0h640v320H0Z"/>${n[1]}${n[2]}
        <g transform="translate(0 130)">${n[2]}</g>
        ${twinkles.map(([x, y], i) => `<path transform="translate(${x} ${y}) scale(${0.85 + 0.35 * wave(i / 7)})" fill="#ffe27a" d="${star}"/>`).join("")}
        <g transform="translate(286 ${-4 + 4 * wave(0.3)})">${n[4]}</g>
        <g transform="translate(40 ${8 + 3 * wave(0.6)})">${n[5]}${n[6]}${n[7]}${n[8]}</g>
        <text x="190" y="136" font-size="66" fill="#fff" letter-spacing="-2">Happy</text>
        <text x="190" y="202" font-size="66" fill="#ffe27a" letter-spacing="-2">Birthday!</text>
        <g transform="translate(-22 ${46 + 5 * wave(0)}) scale(1.6 1.5)">
          <g transform="translate(0 118) scale(1 ${flame}) translate(0 -118)">${n[10]}${n[11]}</g>${n[12]}</g>
        <g transform="translate(${-13 + 5 * wave(0.25)} 128) scale(1.04 1.2)">${n.slice(13).join("")}</g>`;
    },
  },
  "age-teens": {
    source: "roller-disco",
    draw: (n: string[]) => {
      const floor = n.findIndex((el) => el.includes("M0 134h640v26H0Z"));
      const cord = n.findIndex((el) => el.includes("M320-4v18"));
      const [ball, defs, left, right, record, phones, ...sparkles] = n.slice(cord + 1);
      return `<path fill="#2a1250" d="M0 0h640v320H0Z"/>
        <g transform="translate(-320 -44) scale(2 2.3)">${n.slice(1, 6).join("")}</g>
        <g transform="translate(0 134)">${n.slice(floor, cord).join("")}<path fill="#150829" d="M0 160h640v26H0Z"/></g>
        ${defs}${n[cord]}<g transform="translate(-48 -8) scale(1.15)">${ball}</g>
        <g transform="translate(0 6)">${record}${phones}</g>
        <g transform="translate(0 6)">${sparkles.join("")}</g>
        <g fill="none" stroke="#ff5fa8" stroke-width="13" stroke-linejoin="round" opacity=".5">
          <text x="320" y="190" font-size="74" letter-spacing="-3">Happy Birthday</text></g>
        <text x="320" y="190" font-size="74" fill="#fff" letter-spacing="-3">Happy Birthday</text>
        <g transform="translate(-52 160)">${left}</g><g transform="translate(52 160)">${right}</g>`;
    },
  },
  "age-seniors": {
    source: "paper-bloom",
    whole: true,
    draw: ([svg]: string[]) => `${svg}
      <g class="serif" fill="#174f49">
        <text x="320" y="134" font-size="55">Happy</text><text x="320" y="190" font-size="55">Birthday</text></g>
      <path d="M268 212h40m24 0h40" stroke="#c98f3c" stroke-width="1.6"/><circle cx="320" cy="212" r="3.4" fill="#c98f3c"/>`,
  },
} as const;

const only = process.argv.slice(2);
const css = `@font-face{font-family:Jakarta;font-weight:800;src:url(${await font("extrabold")})}
  body{margin:0}svg{display:block}text{font-family:Jakarta;font-weight:800;text-anchor:middle}
  .serif text{font-family:Georgia,"Times New Roman",serif;font-style:italic;font-weight:400}`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 320 }, deviceScaleFactor: 720 / 640 });
  async function render(name: string, draw: (p: number) => string, count: number, delay = DELAY, hold = delay) {
    const animated = count > 1;
    const frames: Buffer[] = [];
    for (let i = 0; i < count; i++) {
      const body = draw(i / count);
      await page.setContent(`<style>${css}</style><svg width="640" height="320" viewBox="0 0 640 320">${body}</svg>`);
      await page.evaluate(() => document.fonts.ready);
      frames.push(await sharp(await page.screenshot()).resize(720, 360, { fit: "fill" }).png().toBuffer());
    }
    const file = join(out, name + (animated ? ".gif" : ".jpg"));
    const library = /^(toddler|kids|teen|senior)-/.test(name) || /^age-(toddlers|kids)/.test(name);
    if (library) {
      await sharp(frames[0]).resize(320, 160).webp({ quality: 90 }).toFile(join(out, name + ".webp"));
    }
    if (animated) {
      await sharp(frames, { join: { animated: true } })
        .gif({ delay: frames.map((_, i) => (i ? delay : hold)), loop: 0, effort: 10, colours: 160, dither: 0, interFrameMaxError: library ? 10 : 0, reuse: true }).toFile(file);
    } else await sharp(frames[0]).jpeg({ quality: 84, mozjpeg: true, progressive: true }).toFile(file);
    console.log(file, Math.round((await stat(file)).size / 1024) + " KB");
  }
  // Pass toddler-colors, kids-colors, teen-colors or senior-colors to rebuild only the nested color alternatives.
  const wanted = (name: string) => !only.length || only.includes(name);
  async function renderDesign(name: string, draw: (p: number, color?: AgeCardColor) => string, frames: number, delay?: number, hold?: number) {
    const alt = ageAlternates.get(name);
    if (wanted(name)) await render(name, p => draw(p, alt?.originalColor), frames, delay, hold);
    const group = name.startsWith("age-") ? name.slice(4).replace(/^(toddler|teen|senior)s$/, "$1") : name.split("-")[0];
    if (alt && (wanted(alt.name) || only.includes(`${group}-colors`) || only.includes(name))) {
      await render(alt.name, p => alt.recolor(draw(p, alt.color)), frames, delay, hold);
    }
  }
  for (const [name, scene] of Object.entries(scenes)) {
    if (!wanted(name) && !ageAlternates.has(name)) continue;
    const svg = await art(scene.source);
    await page.setContent(`<style>${css}</style>${svg}`);
    const parts = "whole" in scene
      ? [svg.replace("<svg", '<svg width="640" height="320" preserveAspectRatio="xMidYMid slice"')]
      : await page.evaluate(() => [...document.querySelector("svg")!.children].map((el) => el.outerHTML));
    await renderDesign(name, p => scene.draw(parts, p), "animated" in scene ? FRAMES : 1);
  }
  for (const [id, draw] of Object.entries(toddlerScenes)) {
    const name = "toddler-" + id;
    const count = id === "moon" ? 16 : 24;
    await renderDesign(name, draw, count, 2400 / count);
  }
  const libraries = { toddler: { ...toddlerLoops, ...toddlerCakes }, kids: kidsLoops, teen: teenLoops, senior: seniorLoops };
  for (const [group, loops] of Object.entries(libraries)) {
    for (const [id, { draw, frames, delay, hold }] of Object.entries(loops)) {
      const name = `${group}-${id}`;
      await renderDesign(name, draw, frames, delay, hold);
    }
  }
} finally {
  await browser.close();
}
