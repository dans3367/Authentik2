// More artwork for the toddler library, where the whole scene acts out a small story.
// Exported by build-age-cards.ts.
// Each scene is a 640 x 320 SVG. `p` goes from 0 to 1 and loops, so every movement
// must end where it began. The first frame must work alone, as Outlook for Windows
// never plays the rest.

import type { AgeCardColor } from "../shared/ageCards";

const TAU = 2 * Math.PI;
export const wave = (p: number, offset = 0, times = 1) => Math.sin((p * times + offset) * TAU);
export const at = (x: number, y: number, body: string, extra = "") => `<g transform="translate(${x} ${y}) ${extra}">${body}</g>`;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** Progress of one part of the loop, from 0 before `start` to 1 after `end`. */
export const part = (p: number, start: number, end: number) => clamp((p - start) / (end - start));
export const smooth = (n: number) => n * n * (3 - 2 * n);
/** Settle with a small overshoot, like a toy on a spring. */
export const spring = (n: number) => 1 + 2.4 * (n - 1) ** 3 + 1.4 * (n - 1) ** 2;
export const list = <T>(items: readonly T[], draw: (item: T, i: number) => string) => items.map(draw).join("");

export const eye = (x: number, y: number, r: number, open = 1) => open < 0.3
  ? `<path d="M${x - r} ${y}q${r} ${r} ${2 * r} 0" fill="none" stroke="#2f2a44" stroke-width="${r * 0.45}" stroke-linecap="round"/>`
  : `<g transform="translate(${x} ${y}) scale(1 ${open})"><circle r="${r}" fill="#2f2a44"/>
      <circle cx="${r * 0.32}" cy="${-r * 0.36}" r="${r * 0.34}" fill="#fff"/></g>`;
export const smile = (x: number, y: number, w: number, color = "#2f2a44", width = 3.4) =>
  `<path d="M${x - w / 2} ${y}q${w / 2} ${w * 0.62} ${w} 0" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
export const partyHat = (color: string, dots: string) => `<path d="M-17 0 0-40 17 0q-17 7-34 0Z" fill="${color}"/>
  <g fill="${dots}"><circle cx="-5" cy="-7" r="3"/><circle cx="6" cy="-13" r="3"/><circle cx="-1" cy="-23" r="2.6"/><circle cy="-41" r="6.5"/></g>`;
const flame = (p: number, size = 1) => size <= 0.02 ? "" : `<g transform="scale(${size}) skewX(${7 * wave(p, 0, 3)}) scale(1 ${1 + 0.12 * wave(p, 0.2, 4)})">
  <path d="M0 0C-9 0-10-10 0-24 10-10 9 0 0 0Z" fill="#ff9d3c"/><path d="M0-1C-5-1-5-7 0-14 5-7 5-1 0-1Z" fill="#fff0a8"/></g>`;
const title = (x: number, y: number, size: number, top: string, bottom: string) => `
  <text x="${x}" y="${y}" font-size="${size}" fill="${top}" letter-spacing="-2">Happy</text>
  <text x="${x}" y="${y + size}" font-size="${size}" fill="${bottom}" letter-spacing="-2">Birthday!</text>`;

/** A baby dinosaur plays peekaboo in its egg. */
function dino(p: number) {
  const down = p < 0.6 ? smooth(part(p, 0.34, 0.5)) : 1 - spring(part(p, 0.72, 0.94));
  const hidden = part(p, 0.5, 0.54) * (1 - part(p, 0.7, 0.74));
  const wobble = 5 * Math.sin(part(p, 0.52, 0.72) * TAU * 2) * hidden;
  const sway = 2.5 * wave(p, 0, 2) * (1 - clamp(down));
  const zigzag = "l12.5-13 12.5 13 12.5-13 12.5 13 12.5-13 12.5 13 12.5-13 12.5 13 12.5-13 12.5 13 12.5-13 12.5 13";
  const leaf = (x: number, y: number, s: number, turn: number) => at(x, y,
    list([-52, -20, 14, 48], (r) => `<path transform="rotate(${r + turn})" d="M0 4C-10-14-8-36 0-52 8-36 10-14 0 4Z" fill="${r % 20 ? "#5fb974" : "#4aa566"}"/>`), `scale(${s})`);
  const flower = (x: number, y: number, color: string, i: number) => at(x, y,
    `${list([0, 72, 144, 216, 288], (r) => `<circle transform="rotate(${r})" cy="-7" r="5.4" fill="${color}"/>`)}<circle r="4.6" fill="#ffd45e"/>`,
    `rotate(${12 * wave(p, i / 3)})`);
  return `<defs><clipPath id="egg"><path d="M-160-200h320V60h-320Z"/></clipPath></defs>
    <path fill="#dcf4e3" d="M0 0h640v320H0Z"/>
    <circle cx="596" cy="46" r="34" fill="#ffd97a"/><circle cx="596" cy="46" r="${44 + 3 * wave(p)}" fill="#ffd97a" opacity=".35"/>
    <path fill="#b9e6c4" d="M0 236C90 176 190 180 300 232s230 30 340-20v108H0Z"/>
    <path fill="#8fd3a0" d="M0 276c120-34 230-22 330-8s220 6 310-14v66H0Z"/>
    ${leaf(42, 292, 1, 3 * wave(p))}${leaf(262, 296, 0.8, 3 * wave(p, 0.4))}
    ${at(150, 176, `
      <g clip-path="url(#egg)">${at(0, 96 * down, `
        <path d="M-32-66-54-60-34-44ZM-34-38-58-30-34-14ZM-34-8-56 2-34 16Z" fill="#ff8f70" stroke="#ff8f70" stroke-width="5" stroke-linejoin="round"/>
        <path d="M-36 90V-42C-36-78-14-96 12-96c30 0 58 14 58 40 0 20-16 28-40 28V90Z" fill="#46b48d"/>
        <path d="M-6 90V0C-6-16 30-20 30-28V90Z" fill="#a9e6c3"/>
        <circle cx="18" cy="-44" r="8" fill="#ff9fa5" opacity=".85"/>${eye(18, -66, 9.5, p > 0.17 && p < 0.23 ? 0 : 1)}
        <circle cx="58" cy="-66" r="2.6" fill="#2b7f63"/><path d="M34-46q14 12 28-1" fill="none" stroke="#2b7f63" stroke-width="3.4" stroke-linecap="round"/>`, `rotate(${sway})`)}</g>
      ${at(0, 0, `<path d="M-75 0${zigzag}C80 74 48 112 0 112S-80 74-75 0Z" fill="#fff6e3"/>
        <path d="M-75 4C-79 76-47 112 0 112c12 0 24-2 34-7C-14 98-56 62-75 4Z" fill="#f3e2c2"/>
        <g fill="#ffb65c"><circle cx="-24" cy="38" r="12"/><circle cx="52" cy="28" r="8"/></g><g fill="#7cc5e8"><circle cx="22" cy="68" r="13"/><circle cx="-42" cy="74" r="6"/></g>`)}
      ${at(4 * (1 - down), -90 + 90 * down, `<path d="M-75 0${zigzag}C70-56 40-92 0-92S-70-56-75 0Z" fill="#fff6e3"/>
        <g fill="#7cc5e8"><circle cx="-26" cy="-40" r="10"/></g><g fill="#ffb65c"><circle cx="22" cy="-58" r="12"/><circle cx="46" cy="-26" r="6"/></g>`,
        `rotate(${-9 * (1 - down) + sway}) scale(${0.62 + 0.38 * clamp(down)})`)}`,
      `rotate(${wobble})`)}
    <path fill="#74c48a" d="M0 300c90-12 200-14 320-4s220 8 320-4v28H0Z"/>
    ${flower(312, 292, "#fff", 0)}${flower(604, 286, "#ff9fb4", 1)}${flower(24, 304, "#ff9fb4", 2)}
    ${title(438, 148, 72, "#2b8a68", "#ff7a59")}`;
}

/** Ducks and lettering ride the same bath water. */
function ducks(p: number) {
  const water = (y: number, amp: number, length: number, phase: number, color: string) => {
    const shift = ((p + phase) % 1) * length;
    return `<path fill="${color}" d="M${shift - length} ${y}q${length / 4} ${-2 * amp} ${length / 2} 0${`t${length / 2} 0`.repeat(Math.ceil(640 / length) * 2 + 3)}V330H-330Z"/>`;
  };
  const LENGTH = 320, AMP = 9;
  const height = (x: number) => -AMP * Math.sin((x / LENGTH - p) * TAU);
  const tilt = (x: number) => -7 * Math.cos((x / LENGTH - p) * TAU);
  const duck = (x: number, y: number, scale: number, hat = "") => at(x, y + height(x), `
    <path d="M-44 2-68-22C-60-26-46-24-32-16Z" fill="#ffc93f"/><ellipse cy="10" rx="52" ry="31" fill="#ffd65a"/>
    <circle cx="32" cy="-32" r="28" fill="#ffd65a"/><path d="M56-38c14-3 24 1 25 6s-11 11-26 7Z" fill="#ff8a4c"/>
    <path d="M-28 0C-20 24 14 24 20-2 6 4-12 6-28 0Z" fill="#ffc02e"/>
    ${eye(40, -38, 5.6, p > 0.55 && p < 0.62 ? 0 : 1)}<circle cx="33" cy="-24" r="5.5" fill="#ff9f7d" opacity=".8"/>${hat}`,
    `rotate(${tilt(x)}) scale(${scale})`);
  const bubbles: [number, number, number][] = [
    [34, 0.1, 13], [92, 0.62, 8], [214, 0.35, 10], [262, 0.85, 7], [408, 0.2, 9], [474, 0.7, 12], [574, 0.45, 9], [612, 0.95, 14],
  ];
  const line = (() => {
    const points = Array.from({ length: 41 }, (_, i) => i * 16);
    return points.map((x, i) => `${i ? "L" : "M"}${x} ${(104 + 1.1 * height(x)).toFixed(1)}`).join("");
  })();
  return `<path fill="#c9eef6" d="M0 0h640v320H0Z"/>
    <path d="M0 40h640M0 120h640M0 200h640M80 0v240M160 0v240M240 0v240M320 0v240M400 0v240M480 0v240M560 0v240" stroke="#e3f7fb" stroke-width="4"/>
    ${list(bubbles, ([x, offset, r]) => {
      const t = (p + offset) % 1;
      const size = r * Math.min(1, t * 5) * (t > 0.92 ? 1.25 : 1);
      return at(x + 5 * wave(t), 236 - 220 * t, `<circle r="${size}" fill="#fff" opacity="${t > 0.92 ? 0.3 : 0.75}"/><circle r="${size * 0.72}" fill="#d8f3fa"/><circle cx="${-size * 0.3}" cy="${-size * 0.34}" r="${size * 0.2}" fill="#fff"/>`);
    })}
    <path id="tide" d="${line}" fill="none"/>
    <text font-size="64" fill="#14698c" letter-spacing="0"><textPath href="#tide" startOffset="50%">Happy Birthday!</textPath></text>
    ${water(228, AMP, LENGTH, 0, "#7fd0e6")}
    ${duck(290, 224, 1.04, at(26, -56, partyHat("#ff7f9f", "#fff"), "rotate(-8)"))}${duck(130, 230, 0.7)}${duck(446, 230, 0.7)}${duck(560, 234, 0.54)}
    ${water(256, 7, 640 / 3, 0.2, "#55b9d8")}${water(284, 6, 160, 0.5, "#349fc6")}`;
}

/** Animal friends bring the cake by train while the hills roll past. */
function train(p: number) {
  const hills = (y: number, h: number, width: number, color: string) =>
    `<path fill="${color}" transform="translate(${-width * p} 0)" d="M0 ${y}${`q${width / 4} ${-h} ${width / 2} 0t${width / 2} 0`.repeat(Math.ceil(640 / width) + 1)}V320H0Z"/>`;
  const wheel = (x: number, y: number, r: number) => at(x, y, `<circle r="${r}" fill="#3d3a6b"/><circle r="${r * 0.68}" fill="#ffd45e"/>
    <path d="M${-r * 0.68} 0h${r * 1.36}M0 ${-r * 0.68}v${r * 1.36}" stroke="#3d3a6b" stroke-width="3.5"/><circle r="${r * 0.24}" fill="#3d3a6b"/>`, `rotate(${720 * p})`);
  const jolt = (i: number) => 2.2 * wave(p, i * 0.22, 2);
  const blink = (i: number) => (Math.abs(p - 0.3 - i * 0.2) < 0.04 ? 0 : 1);
  const bear = `<g fill="#b97a4b"><circle cx="-21" cy="-24" r="11"/><circle cx="21" cy="-24" r="11"/><circle r="30"/></g>
    <g fill="#eab98a"><circle cx="-21" cy="-24" r="5.5"/><circle cx="21" cy="-24" r="5.5"/><ellipse cy="9" rx="14" ry="11"/></g>
    <ellipse cy="4" rx="5" ry="3.6" fill="#2f2a44"/>${smile(0, 9, 10, "#2f2a44", 2.4)}${eye(-12, -5, 4, blink(0))}${eye(12, -5, 4, blink(0))}`;
  const bunny = `<g fill="#fff"><ellipse cx="-11" cy="-42" rx="8.5" ry="25" transform="rotate(${-8 + 5 * wave(p, 0.3, 2)} -11 -20)"/><ellipse cx="11" cy="-42" rx="8.5" ry="25" transform="rotate(${8 + 5 * wave(p, 0.4, 2)} 11 -20)"/><circle r="28"/></g>
    <g fill="#ffb3c4"><ellipse cx="-11" cy="-42" rx="4" ry="17" transform="rotate(${-8 + 5 * wave(p, 0.3, 2)} -11 -20)"/><ellipse cx="11" cy="-42" rx="4" ry="17" transform="rotate(${8 + 5 * wave(p, 0.4, 2)} 11 -20)"/>
    <circle cx="-17" cy="7" r="5.5"/><circle cx="17" cy="7" r="5.5"/><path d="M-4 3h8l-4 5Z"/></g>${smile(0, 9, 10, "#2f2a44", 2.4)}${eye(-10, -4, 4, blink(1))}${eye(10, -4, 4, blink(1))}`;
  const cake = `<path d="M-38 0v-26q0-8 8-8h60q8 0 8 8V0Z" fill="#ff9fb4"/><path d="M-38-26q0-8 8-8h60q8 0 8 8v5q-6 9-12.7 0-6.3 9-12.7 0-6.3 9-12.6 0-6.3 9-12.7 0-6.3 9-12.7 0-6.3 9-12.6 0Z" fill="#fff"/>
    <g fill="#fff"><circle cx="-22" cy="-7" r="3"/><circle cy="-7" r="3"/><circle cx="22" cy="-7" r="3"/></g>
    ${list([-18, 0, 18], (x, i) => `<path d="M${x} -34v-17" stroke="${["#46b9a8", "#7a6be0", "#46b9a8"][i]}" stroke-width="6"/>${at(x, -52, flame(p + i * 0.3, 0.72))}`)}`;
  const car = (x: number, color: string, trim: string, rider: string, i: number) => at(x, 218 + jolt(i), `${rider}
    <path d="M-52 4h104l-6 44h-92Z" fill="${color}"/><rect x="-56" width="112" height="11" rx="5.5" fill="${trim}"/>
    ${at(0, 29, `<path d="m0-10 3 6.5 7 .8-5.2 4.8 1.4 7L0 5.6-6.2 9.1l1.4-7L-10-2.7l7-.8Z" fill="#fff"/>`)}`) + wheel(x - 28, 274, 15) + wheel(x + 28, 274, 15);
  const smoke = list([0, 0.34, 0.67], (offset) => {
    const t = (p + offset) % 1;
    return `<circle cx="${564 - 58 * t}" cy="${152 - 26 * t}" r="${7 + 7 * t}" fill="#fff" opacity="${(1 - t) * 0.95}"/>`;
  });
  const trees = list([0, 1, 2, 3], (i) => at((i - p) * 640 / 3 + 70, 236,
    `<path d="M0 0v-26" stroke="#a3704c" stroke-width="7"/><circle cy="-42" r="23" fill="#6fc08a"/><circle cx="-7" cy="-49" r="8" fill="#93d6a6"/>`));
  return `<path fill="#ffedc2" d="M0 0h640v320H0Z"/><circle cx="600" cy="46" r="24" fill="#ffc658"/>
    ${hills(206, 44, 160, "#ffd9a0")}${hills(238, 40, 640 / 3, "#b5dfa8")}${trees}${smoke}
    <text x="300" y="98" font-size="66" fill="#4a3f9f" letter-spacing="-2">Happy Birthday!</text>
    <path fill="#8ecb8f" d="M0 262h640v58H0Z"/><path d="M0 296h640" stroke="#7d6b8f" stroke-width="6"/>
    <path d="M${-224 * p} 304h880" stroke="#b58a63" stroke-width="10" stroke-dasharray="16 16"/>
    <path d="M70 264h430" stroke="#3d3a6b" stroke-width="6"/>
    ${car(88, "#46b9a8", "#2f978a", at(0, -22, bear, `rotate(${4 * wave(p, 0.1)})`), 0)}
    ${car(216, "#8f7ff0", "#6f5fd8", at(0, -20, bunny, `rotate(${-4 * wave(p, 0.3)})`), 1)}
    ${car(344, "#ffb03b", "#ee9420", at(0, 1, cake), 2)}
    ${at(510, 214 + jolt(3), `<path d="M46-28h20l6-22H40Z" fill="#3d3a6b"/><rect x="34" y="-56" width="44" height="10" rx="5" fill="#ffd45e"/>
      <path d="M-14-30h88q28 0 28 34t-28 34h-88Z" fill="#f4685f"/><path d="M10-30v68M34-30v68" stroke="#ffd45e" stroke-width="6"/>
      <path d="M-58-66h58V38h-58Z" fill="#dd4f57"/><rect x="-48" y="-54" width="38" height="36" rx="7" fill="#fff3d2"/>
      <circle cx="-29" cy="-32" r="14" fill="#ffd23f"/><path d="M-32-30h6l-3 5Z" fill="#ff8a4c"/>${eye(-35, -36, 2.8, blink(2))}${eye(-23, -36, 2.8, blink(2))}
      <rect x="-66" y="-78" width="74" height="15" rx="7.5" fill="#3d3a6b"/><path d="M-62 34h152l22 22H-62Z" fill="#3d3a6b"/>
      <circle cx="98" cy="-4" r="9" fill="#ffe99a"/>`)}
    ${wheel(480, 268, 21)}${wheel(544, 274, 15)}${wheel(584, 274, 15)}`;
}

/** The greeting itself is the cast: every letter hops, squashes and blinks. */
function letters(p: number) {
  const colors = ["#ff6f61", "#ffb52e", "#2fb39a", "#4b8df0", "#9a6bea", "#ff7fb0"];
  // Eyes sit on the solid part of each letter.
  const face: Record<string, number> = { H: -36, A: -34, P: -50, Y: -46, B: -38, I: -48, R: -50, T: -62, D: -38 };
  const letter = (char: string, x: number, ground: number, size: number, i: number, hat = false) => {
    const t = (p + 1 - i * 0.075) % 1;
    const air = t < 0.42 ? Math.sin((t / 0.42) * Math.PI) : 0;
    const land = t >= 0.42 && t < 0.62 ? Math.sin(((t - 0.42) / 0.2) * Math.PI) : 0;
    const k = size / 100;
    const color = colors[i % colors.length];
    const wide = 1 + 0.13 * land - 0.05 * air;
    const tall = 1 - 0.15 * land + 0.07 * air;
    const y = face[char] * k;
    const gap = 11.5 * k;
    const open = Math.abs(((p * 1 + i * 0.37) % 1) - 0.5) < 0.05 ? 0 : 1;
    const look = 2 * wave(p, i * 0.1);
    const one = (dx: number) => open
      ? `<circle cx="${dx}" cy="${y}" r="${11.5 * k}" fill="#fff"/><circle cx="${dx + look}" cy="${y - 2 * air}" r="${5.8 * k}" fill="#2f2a44"/>`
      : `<circle cx="${dx}" cy="${y}" r="${11.5 * k}" fill="#fff"/><path d="M${dx - 6 * k} ${y}h${12 * k}" stroke="#2f2a44" stroke-width="3" stroke-linecap="round"/>`;
    const foot = 13 * k;
    return `<ellipse cx="${x}" cy="${ground + 15}" rx="${(27 - 9 * air) * k}" ry="4.5" fill="#cdbcf3"/>
      ${at(x, ground - 24 * air, `
        <path d="M${-foot} -4V11M${foot} -4V11" stroke="#4a3f7c" stroke-width="4.5"/>
        <path d="M${-foot - 7} 13h10M${foot - 3} 13h10" stroke="#4a3f7c" stroke-width="7" stroke-linecap="round"/>
        <g transform="scale(${wide} ${tall})"><text font-size="${size}" fill="${color}" stroke="${color}" stroke-width="${7 * k}" stroke-linejoin="round">${char}</text>
        ${one(-gap)}${one(gap)}${hat ? at(0, -72 * k, partyHat("#ffd45e", "#ff6f61"), `rotate(${6 * wave(p, i * 0.1)}) scale(.74)`) : ""}</g>`)}`;
  };
  const confetti: [number, number][] = [[34, 60], [86, 112], [62, 28], [120, 46], [556, 36], [604, 74], [524, 88], [584, 124], [28, 138], [612, 20]];
  return `<path fill="#efe7ff" d="M0 0h640v320H0Z"/><path fill="#e2d5fc" d="M0 268c160-22 480-22 640 0v52H0Z"/>
    ${list(confetti, ([x, y], i) => at(x, y + 5 * wave(p, i * 0.17), i % 3
      ? `<rect x="-6" y="-3" width="12" height="6" rx="2" fill="${colors[i % 6]}"/>` : `<circle r="5" fill="${colors[i % 6]}"/>`, `rotate(${i * 47 + 25 * wave(p, i * 0.13)})`))}
    ${list([..."HAPPY"], (char, i) => letter(char, 156 + i * 82, 140, 102, i, i === 2))}
    ${list([..."BIRTHDAY"], (char, i) => letter(char, [66, 128, 188, 260, 333, 410, 488, 565][i], 272, 92, i + 1))}`;
}

/** A close-up lion cub takes a breath and blows out the candle. */
function lion(p: number) {
  const breath = smooth(part(p, 0.24, 0.42)) * (1 - smooth(part(p, 0.46, 0.54)));
  const blow = smooth(part(p, 0.44, 0.5)) * (1 - smooth(part(p, 0.64, 0.72)));
  const lit = p < 0.5 ? 1 - part(p, 0.46, 0.53) : spring(part(p, 0.86, 0.98)) * +(p > 0.86);
  const puff = part(p, 0.54, 0.86);
  const cheer = part(p, 0.68, 0.78) * (1 - part(p, 0.92, 1));
  const closed = blow > 0.3 || (p > 0.14 && p < 0.18);
  const rays = list(Array.from({ length: 12 }, (_, i) => i * 30), (r) => `<path transform="translate(462 178) rotate(${r})" d="M0 0-62-620H62Z" fill="#ffb56b"/>`);
  const mane = (count: number, r: number, size: number, color: string, turn: number) => list(Array.from({ length: count }, (_, i) => (i * 360) / count),
    (a) => `<ellipse transform="rotate(${a + turn}) translate(0 ${-r - 5 * breath})" rx="${size}" ry="${size * 1.3}" fill="${color}"/>`);
  const cheek = 25 + 9 * breath;
  return `<path fill="#ffa454" d="M0 0h640v320H0Z"/>${rays}
    ${at(470, 184 + 3 * wave(p, 0, 1) - 5 * breath, `
      ${mane(14, 104, 32, "#c9552f", 5 * wave(p))}${mane(12, 86, 30, "#e6733a", -5 * wave(p))}
      <g fill="#ffd07a"><circle cx="-66" cy="-66" r="25"/><circle cx="66" cy="-66" r="25"/></g><g fill="#ff9d8a"><circle cx="-66" cy="-66" r="13"/><circle cx="66" cy="-66" r="13"/></g>
      <ellipse rx="93" ry="88" fill="#ffd98c"/>
      <g fill="#ff9d8a"><circle cx="-58" cy="22" r="${cheek * 0.62}"/><circle cx="58" cy="22" r="${cheek * 0.62}"/></g>
      ${eye(-36, -14, 12.5, closed ? 0 : 1 + 0.12 * breath)}${eye(36, -14, 12.5, closed ? 0 : 1 + 0.12 * breath)}
      <path d="M-52-40q14-10 28-3M24-43q14-7 28 3" transform="translate(0 ${-6 * breath - 4 * cheer})" fill="none" stroke="#c9552f" stroke-width="5" stroke-linecap="round"/>
      <g fill="#fff3d9"><circle cx="${-19 - 4 * breath}" cy="28" r="${cheek}"/><circle cx="${19 + 4 * breath}" cy="28" r="${cheek}"/></g>
      <path d="M-13 8h26q-2 14-13 16-11-2-13-16Z" fill="#8c3f2b"/>
      ${blow > 0.15 || breath > 0.6 ? `<ellipse cx="${-8 * blow}" cy="42" rx="${6 + 3 * blow}" ry="${7 + 3 * blow}" fill="#8c3f2b"/>`
        : `<path d="M-22 32q11 13 22 0 11 13 22 0" fill="none" stroke="#8c3f2b" stroke-width="4.5" stroke-linecap="round"/><path d="M-9 41q9 ${16 + 6 * cheer} 18 0Z" fill="#e2574c"/>`}
      ${at(0, -84, partyHat("#5a57d6", "#ffe27a"), `rotate(${5 * wave(p, 0.2)}) scale(1.5)`)}`, `rotate(${-4 * blow + 3 * cheer})`)}
    ${blow > 0.2 ? `<g stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="${blow}"><path d="M432 226h-22M424 242h-34M430 258h-20"/></g>` : ""}
    ${at(344, 308, `<path d="M-37-46h74L27 6h-54Z" fill="#5a57d6"/><path d="M-20-46l5 52M0-46V6M20-46l-5 52" stroke="#7d7af0" stroke-width="5"/>
      <path d="M-44-44c-6-18 10-26 18-24 4-16 48-16 52 0 10-2 24 6 18 24-8 8-80 8-88 0Z" fill="#fff"/>
      <g fill="#ff7f9f"><circle cx="-24" cy="-54" r="3.5"/><circle cx="22" cy="-52" r="3.5"/></g><g fill="#46b9a8"><circle cx="-6" cy="-48" r="3.5"/><circle cx="18" cy="-66" r="3"/></g>
      <path d="M0-76v-32" stroke="#ff7f9f" stroke-width="9"/><path d="M-4-84l8-6M-4-96l8-6" stroke="#fff" stroke-width="3.5"/>
      ${at(0, -109, flame(p, 1.3 * lit), `rotate(${-30 * part(p, 0.43, 0.5) * +(p < 0.55)})`)}
      ${puff > 0 && puff < 1 ? `<g fill="#fff" opacity="${0.9 * (1 - puff)}"><circle cx="${-4 - 12 * puff}" cy="${-116 - 34 * puff}" r="${5 + 8 * puff}"/><circle cx="${4 - 4 * puff}" cy="${-112 - 18 * puff}" r="${4 + 5 * puff}"/></g>` : ""}`)}
    ${title(160, 142, 61, "#fff", "#8c2f3f")}`;
}

export interface Loop {
  frames: number;
  delay: number;
  /** Longer delay for the first frame, so the greeting is easy to read before the action. */
  hold?: number;
  draw: (p: number, color?: AgeCardColor) => string;
}

export const toddlerLoops: Record<string, Loop> = {
  hatch: { frames: 20, delay: 110, hold: 500, draw: dino },
  ducks: { frames: 16, delay: 120, draw: ducks },
  friends: { frames: 20, delay: 110, draw: train },
  letters: { frames: 16, delay: 100, draw: letters },
  lion: { frames: 22, delay: 110, hold: 400, draw: lion },
};
