import { paper } from "@shared/loyaltyArtwork";
import type { Program } from "@shared/loyalty";

type Source = { business: string; sample: HTMLElement; gift: SVGSVGElement };
type Copy = { collect: string; join: string; instructions: string };

async function load(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

// Rasterize the same inline vectors used by the card at print resolution.
function vector(svg: SVGSVGElement, width: number, height: number, color?: string) {
  const node = svg.cloneNode(true) as SVGSVGElement;
  node.setAttribute("width", String(width));
  node.setAttribute("height", String(height));
  // The citrus leaves extend just beyond the inline card's viewBox.
  if (!color) node.setAttribute("viewBox", "-6 -7 164 130");
  if (color) node.setAttribute("color", color);
  return load("data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(node)));
}

// Preview, download and print all use the same local PNG.
export async function loyaltyPoster(program: Program, qr: string, source: Source, copy: Copy) {
  const style = getComputedStyle(source.sample);
  const ink = style.getPropertyValue("--ink").trim();
  const pop = style.getPropertyValue("--pop").trim();
  const stamp = style.getPropertyValue("--stamp").trim();
  const [code, illustration, gift] = await Promise.all([
    load(qr),
    vector(source.sample.querySelector("svg")!, 760, 590),
    vector(source.gift, 128, 128, stamp),
    document.fonts.load("800 60px Jakarta"),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d")!;
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  // Fit long reward names without truncating the actual terms.
  function label(text: string, x: number, y: number, maxWidth: number, size: number, color = ink, lines = 1, face: "sans" | "serif" | "italic" = "sans") {
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    let rows: string[];
    do {
      ctx.font = `${face === "italic" ? "italic " : ""}800 ${size}px ${face === "sans" ? "Jakarta, sans-serif" : "Georgia, serif"}`;
      rows = [""];
      for (const word of text.trim().split(/\s+/)) {
        const i = rows.length - 1;
        const joined = rows[i] ? rows[i] + " " + word : word;
        if (rows[i] && ctx.measureText(joined).width > maxWidth) rows.push(word);
        else rows[i] = joined;
      }
      if (rows.length <= lines && (rows.length === 1 || size <= 108) && rows.every(row => ctx.measureText(row).width <= maxWidth)) break;
      size -= 2;
    } while (size > 24);
    rows.forEach((row, i) => ctx.fillText(row, x, y + (i - (rows.length - 1) / 2) * size * 1.1, maxWidth));
  }

  box(0, 0, 1536, 2048, 0, paper[program.theme]);
  ctx.save();
  ctx.textAlign = "center";
  ctx.letterSpacing = "7px";
  label(source.business.toUpperCase(), 768, 122, 1300, 56);
  ctx.letterSpacing = "0px";
  ctx.drawImage(illustration, 460, 180, 616, 478);
  // Small four-point stars flank the original card illustration.
  ctx.fillStyle = pop;
  for (const [x, y, r] of [[300, 330, 44], [386, 491, 21], [1150, 294, 24], [1238, 467, 48]]) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r * .8, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r * .8, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }
  const face = program.theme === "bloom" ? "italic" :
    ["coffee", "forest"].includes(program.theme) ? "serif" : "sans";
  label(program.reward, 768, 803, 1370, 172, ink, 2, face);
  label(copy.collect, 768, 1010, 1300, 64, pop);

  // The grid shrinks to fit 1–30 visits without moving the QR panel.
  const rows = Math.ceil(program.goal / 10);
  const columns = Math.ceil(program.goal / rows);
  const gap = Math.min(170, 1350 / columns, 348 / rows);
  const radius = gap * .415;
  for (let i = 0; i < program.goal; i++) {
    const row = Math.floor(i / columns);
    const count = Math.min(columns, program.goal - row * columns);
    const x = 768 + (i % columns - (count - 1) / 2) * gap;
    const y = 1248 + (row - (rows - 1) / 2) * gap;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    if (i === program.goal - 1) {
      ctx.fillStyle = pop;
      ctx.fill();
      ctx.drawImage(gift, x - radius * .55, y - radius * .55, radius * 1.1, radius * 1.1);
    } else {
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 9]);
      ctx.strokeStyle = ink;
      ctx.globalAlpha = .65;
      ctx.stroke();
      ctx.globalAlpha = 1;
      label(String(i + 1), x, y, gap * .75, Math.round(radius * .85));
    }
  }
  ctx.restore();
  box(0, 1460, 1536, 588, 0, "#ffffff14");

  ctx.fillStyle = ink;
  ctx.globalAlpha = .32;
  for (let i = 0; i < 46; i++) ctx.fillRect(78 + i * 30, 1460, 16, 4);
  ctx.globalAlpha = 1;
  label(copy.join, 80, 1656, 838, 132);
  label(copy.instructions, 84, 1840, 810, 60, ink, 2);
  box(970, 1506, 498, 498, 38, "white");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(code, 979, 1515, 480, 480);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(result => result ? resolve(result) : reject(new Error("PNG export failed")), "image/png"));
}
