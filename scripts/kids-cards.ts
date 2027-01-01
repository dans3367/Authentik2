// Artwork for the kids card library (ages 5 to 12), exported by build-age-cards.ts.
// The rules in toddler-cards.ts apply here too: 640 x 320, a seamless loop, and a
// first frame that works alone.
import { at, eye, list, part, partyHat, smile, smooth, spring, wave, type Loop } from "./toddler-cards";
import { kidsAdventures } from "./kids-adventures";
import { kidsCakes } from "./kids-cakes";

const INK = "#241c45";
const TURN = 2 * Math.PI;

/** Draw rows of characters as square pixels. Runs of one color share a rectangle. */
const pixels = (rows: string[], size: number, colors: Record<string, string>) => rows.map((row, y) =>
  [...row.matchAll(/([^.])\1*/g)].map((run) =>
    `<rect x="${run.index * size}" y="${y * size}" width="${run[0].length * size + 0.3}" height="${size + 0.3}" fill="${colors[run[1]]}"/>`).join("")).join("");

const glyphs: Record<string, string> = {
  H: "#...##...##...#######...##...##...#", A: ".###.#...##...#######...##...##...#",
  P: "####.#...##...#####.#....#....#....", Y: "#...##...#.#.#...#....#....#....#..",
  B: "####.#...##...#####.#...##...#####.", I: "#####..#....#....#....#....#..#####",
  R: "####.#...##...#####.#.#..#..#.#...#", T: "#####..#....#....#....#....#....#..",
  D: "####.#...##...##...##...##...#####.", "!": "..#....#....#....#....#.........#..",
};
const pixelText = (text: string, x: number, y: number, size: number, color: string, shadow: string, lift: (i: number) => number) =>
  list([...text], (char, i) => {
    const rows = glyphs[char].match(/.{5}/g)!;
    const left = x + (i - text.length / 2) * 6 * size + size / 2;
    return at(left, y - lift(i), pixels(rows, size, { "#": shadow }).replace(/<rect/g, `<rect transform="translate(${size * 0.6} ${size * 0.6})"`) + pixels(rows, size, { "#": color }));
  });

/** A side-scrolling game: a robot jumps a slime and grabs the coins above it. */
function arcade(p: number) {
  const step = (n: number, size = 4) => Math.round(n / size) * size;
  const GROUND = 276, HERO = 150;
  const travel = 640 * p;
  const air = part(p, 0.42, 0.74);
  const jump = step(66 * 4 * air * (1 - air));
  const run = air > 0 && air < 1 ? 0 : Math.floor(p * 12) % 2;
  const palette = { t: "#5de0d0", w: "#fff", k: INK, r: "#ff5f8a", y: "#ffd84d", b: "#3aa7f0", o: "#2b7fd0", m: "#1d6d78", p: "#ff7ac2", s: "#c94a96" };
  const robot = [
    "....yy......", "....rr......", "...rrrr.....", "..tttttttt..", ".tttttttttt.", ".twwkttwwkt.", ".twwkttwwkt.",
    ".tmttttttmt.", ".ttmmmmmmtt.", "..tttttttt..", ".obbybbybbo.", ".obbbbbbbbo.", run ? "...kk..kk..." : "..kk....kk..",
  ];
  const slime = ["...pppp...", ".pppppppp.", "ppwkppwkpp", "pppppppppp", "ppsssssspp", "pppppppppp"];
  const coin = (x: number, y: number, i: number) => {
    if (x < HERO + 34 && x > -200) {
      const gone = (HERO + 34 - x) / 70;
      return gone < 1 ? at(step(HERO + 30), step(y - 34 * gone), pixels(["..y..", "yyyyy", ".yyy.", ".y.y."], 4, palette)) : "";
    }
    const w = [22, 14, 6, 14][Math.floor(p * 12 + i) % 4];
    return `<rect x="${step(x) - w / 2}" y="${y}" width="${w}" height="24" fill="#ffd84d"/><rect x="${step(x) - w / 6}" y="${y + 6}" width="${w / 3}" height="12" fill="#f29b2e"/>`;
  };
  const world = list([0, 640], (offset) => {
    const x = 488 - travel + offset;
    return at(step(x), GROUND - 30 + (Math.floor(p * 8) % 2) * 2, pixels(slime, 5, palette))
      + coin(x - 48, 188, 0) + coin(x + 25, 168, 1) + coin(x + 98, 188, 2);
  });
  const stars: [number, number][] = [[36, 40], [92, 118], [148, 26], [508, 30], [566, 96], [612, 44], [60, 190], [600, 170], [548, 208]];
  const hills = (y: number, width: number, color: string) => `<path fill="${color}" d="M0 ${y}${Array.from({ length: Math.ceil(640 / width) }, () =>
    `h${width * 0.2}v-16h${width * 0.15}v-16h${width * 0.3}v16h${width * 0.15}v16h${width * 0.2}`).join("")}V320H0Z"/>`;
  return `<path fill="#2a1f66" d="M0 0h640v320H0Z"/>
    ${list(stars, ([x, y], i) => `<rect x="${x}" y="${y}" width="${wave(p, i / 4, 2) > 0 ? 8 : 4}" height="${wave(p, i / 4, 2) > 0 ? 8 : 4}" fill="${i % 2 ? "#ff9ad0" : "#9fe8ff"}"/>`)}
    ${hills(250, 160, "#43329a")}${hills(270, 128, "#5b45bd")}
    ${pixelText("HAPPY", 320, 22, 8, "#fff", "#ff5f8a", (i) => (Math.floor(p * 12) % 12 === i ? 8 : 0))}
    ${pixelText("BIRTHDAY!", 320, 92, 7, "#ffd84d", "#e0592a", (i) => (Math.floor(p * 12) % 12 === i + 3 ? 8 : 0))}
    <path fill="#37c978" d="M0 ${GROUND}h640v12H0Z"/><path fill="#8a5a3c" d="M0 ${GROUND + 12}h640v40H0Z"/>
    ${list(Array.from({ length: 12 }, (_, i) => i), (i) => `<g transform="translate(${step(i * 64 - (travel % 64))} ${GROUND})"><rect y="12" width="32" height="6" fill="#23a05b"/><rect x="40" y="26" width="16" height="8" fill="#6d4329"/></g>`)}
    ${world}${at(HERO - 30, GROUND - 65 - jump, pixels(robot, 5, palette))}`;
}

/** Three monsters play a birthday gig, all on the same beat. */
function band(p: number) {
  const beat = Math.abs(Math.sin(p * TURN * 2));
  const hop = (offset: number) => 11 * Math.abs(Math.sin((p + offset) * TURN * 2));
  // Stage lights snap to the beat. Moving them on every frame would triple the file size.
  const cue = Math.floor(p * 4) / 4;
  const beam = (x: number, color: string, i: number) => `<path transform="translate(${x} -20) rotate(${13 * wave(cue, i * 0.3)})" d="M-8 0-74 380H74L8 0Z" fill="${color}" opacity=".3"/>`;
  const note = (x: number, i: number) => {
    const t = (p + i * 0.27) % 1;
    return at(x + 9 * wave(t, 0, 2), 214 - 96 * t, `<path d="M0 0v-24l15-5v24" fill="none" stroke="${["#ffe066", "#7df0d0", "#ff9ad0"][i % 3]}" stroke-width="4.5"/>
      <ellipse cx="-5" cy="1" rx="6.5" ry="5" fill="${["#ffe066", "#7df0d0", "#ff9ad0"][i % 3]}"/><ellipse cx="10" cy="-4" rx="6.5" ry="5" fill="${["#ffe066", "#7df0d0", "#ff9ad0"][i % 3]}"/>`, `scale(${Math.min(1, t * 6, (1 - t) * 6)})`);
  };
  const teeth = (x: number, y: number, w: number, open: number) => `<path d="M${x - w / 2} ${y}h${w}q-2 ${10 + 15 * open} ${-w / 2} ${10 + 15 * open}t${-w / 2} ${-10 - 15 * open}Z" fill="#5a1637"/>
    <path d="M${x - w / 2 + 5} ${y}l5 8 5-8ZM${x + w / 2 - 15} ${y}l5 8 5-8Z" fill="#fff"/>`;
  const ball = (x: number, y: number, r: number, look: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + look}" cy="${y + 1}" r="${r * 0.5}" fill="${INK}"/><circle cx="${x + look + r * 0.16}" cy="${y - r * 0.18}" r="${r * 0.16}" fill="#fff"/>`;
  const bars = list(Array.from({ length: 32 }, (_, i) => i), (i) => {
    const h = 20 + 34 * Math.abs(Math.sin(p * TURN + i * 1.7)) + 16 * beat;
    return `<rect x="${i * 20 + 3}" y="${262 - h}" width="14" height="${h}" rx="4" fill="${i % 2 ? "#7a2f9e" : "#8f3bb3"}"/>`;
  });
  const strum = 15 * wave(p, 0, 4);
  const guitarist = at(124, 292 - hop(0), `<path d="M-46 24V-46C-46-86-24-104 0-104S46-86 46-46V24Z" fill="#35b8e0"/><path d="M-30-88-46-118-14-100ZM30-88 46-118 14-100Z" fill="#ffe9b0"/>
    <g fill="#2196c4"><circle cx="-30" cy="-32" r="5"/><circle cx="33" cy="-50" r="4"/><circle cx="-22" cy="-16" r="3.5"/></g>
    ${ball(-16, -66, 17, 4 * wave(p))}${ball(20, -70, 12, 3 * wave(p))}${teeth(0, -38, 36, 0.4 * beat)}
    ${at(2, 2, `<path d="M20-7h72v13H20Z" fill="#8a4a2a"/><path d="M88-12h22v22H88Z" fill="#ff5f6e"/><path d="M-34-20c14-10 22 4 34 0s24-10 28 4-2 40-22 36-14-2-24 2-36 2-36-18 10-16 20-24Z" fill="#ff5f6e"/><circle cx="-4" cy="2" r="8" fill="${INK}"/><path d="M-14 0H104" stroke="#ffe9b0" stroke-width="2"/>`, "rotate(-20)")}
    <path d="M44-28Q76-34 72-22" fill="none" stroke="#35b8e0" stroke-width="15" stroke-linecap="round"/><path d="M-42-26Q-60 ${4 + strum * 0.4}-8 ${4 + strum}" fill="none" stroke="#35b8e0" stroke-width="15" stroke-linecap="round"/>`, `rotate(${5 * wave(p, 0, 2)})`);
  const stick = (side: number) => {
    const swing = Math.max(0, side * wave(p, 0, 2));
    return `<path d="M${side * 48}-62Q${side * 80}-${66 + 26 * swing} ${side * 64}-${70 + 34 * swing}" fill="none" stroke="#ff8a3d" stroke-width="15" stroke-linecap="round"/>
      <path d="M${side * 66}-${72 + 34 * swing}L${side * 34}-${50 + 58 * swing}" stroke="#ffe9b0" stroke-width="6" stroke-linecap="round"/>`;
  };
  const drummer = at(322, 306, `${at(0, -hop(0.06) * 0.7, `<path d="M-52 0V-84C-52-120-28-132 0-132S52-120 52-84V0Z" fill="#ff8a3d"/>
      ${list([-34, -12, 12, 34], (x) => `<path d="M${x - 11}-122 ${x}-${148 + 5 * beat} ${x + 11}-122Z" fill="#ffc44d"/>`)}
      ${ball(-26, -104, 12, 3 * wave(p, 0.2))}${ball(0, -110, 12, 3 * wave(p, 0.2))}${ball(26, -104, 12, 3 * wave(p, 0.2))}${teeth(0, -86, 44, beat)}${stick(-1)}${stick(1)}`)}
    <path d="M-94-46h50v32h-50ZM44-46h50v32H44Z" fill="#3aa7f0"/><path d="M-98-51h58v9h-58ZM40-51h58v9H40Z" fill="#fff"/>
    <circle cy="-16" r="42" fill="#ff4f8b"/><circle cy="-16" r="${33 + 1.5 * beat}" fill="#fff"/><path d="M0-36 6-23 20-21 10-11 12 3 0-4-12 3-10-11-20-21-6-23Z" fill="#ffc44d"/>`);
  const singer = at(518, 292 - hop(0.12), `<path d="M-44 24V-30q-10-8 0-18-10-10 2-18-6-12 8-16 0-14 14-12 6-12 20-6 14-6 20 6 14-2 14 12 14 4 8 16 12 8 2 18 10 10 0 18V24Z" fill="#9a7bff"/>
    <path d="M-14-94q-4-22-18-26M14-94q4-22 18-26" fill="none" stroke="#9a7bff" stroke-width="6"/><circle cx="-33" cy="-122" r="8" fill="#ffe066"/><circle cx="33" cy="-122" r="8" fill="#ffe066"/>
    ${ball(-17, -62, 14, -3)}${ball(17, -62, 14, -3)}${teeth(0, -40, 42, 0.5 + 0.7 * beat)}<g fill="#ff9ad0"><circle cx="-34" cy="-42" r="6"/><circle cx="34" cy="-42" r="6"/></g>
    <path d="M42-20Q74-${30 + 26 * beat} 66-${62 + 22 * beat}" fill="none" stroke="#9a7bff" stroke-width="15" stroke-linecap="round"/>
    <path d="M-42-10Q-62 6-38-14" fill="none" stroke="#9a7bff" stroke-width="15" stroke-linecap="round"/><path d="M-38-14-28-26" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><circle cx="-25" cy="-29" r="9.5" fill="#d9d4f2"/>`, `rotate(${-5 * wave(p, 0, 2)})`);
  return `<path fill="#4b1a72" d="M0 0h640v320H0Z"/>${beam(90, "#ff7ac2", 0)}${beam(320, "#ffe066", 1)}${beam(550, "#6fe3ff", 2)}
    ${bars}<path fill="#341052" d="M0 262h640v58H0Z"/><path fill="#5f2489" d="M0 262h640v7H0Z"/>
    <text x="320" y="88" font-size="70" fill="#fff" letter-spacing="-2" stroke="#4b1a72" stroke-width="10" stroke-linejoin="round" paint-order="stroke">Happy <tspan fill="#ffe066">Birthday!</tspan></text>
    ${note(222, 0)}${note(420, 1)}${note(606, 2)}${note(36, 3)}${guitarist}${singer}${drummer}`;
}

/** A dog swings from side to side in a half-pipe that frames the greeting. */
function skate(p: number) {
  const RX = 282, RY = 246, CY = 34;
  const angle = 1.16 * Math.cos(p * TURN);
  const x = 320 + RX * Math.sin(angle), y = CY + RY * Math.cos(angle);
  const lean = (Math.atan2(-RY * Math.sin(angle), RX * Math.cos(angle)) * 180) / Math.PI;
  const speed = Math.abs(Math.sin(p * TURN));
  const way = Math.sin(p * TURN) > 0 ? 1 : -1;
  const top = 1 - speed;
  const flap = 26 * speed;
  const star = "M0-15 4.5-5 15-4 7 3 10 14 0 8-10 14-7 3-15-4-4.5-5Z";
  const dog = `<g transform="scale(${1 + 0.05 * speed} ${1 - 0.1 * speed + 0.05 * top})">
      <path d="M-23-24q23-20 46 0l5 21H-28Z" fill="#fff"/><path d="M-24-8h17v8h-17ZM7-8h17v8H7Z" fill="#ff5470"/><path d="M-22-40h44v28q-22 8-44 0Z" fill="#3a63e0"/>
      <path d="M-20-36-${46 + 4 * speed}-${30 + 24 * top}M20-36 ${46 + 4 * speed}-${30 + 24 * top}" stroke="#d98b4a" stroke-width="12" stroke-linecap="round"/>
      <path transform="rotate(${flap} -27 -78)" d="M-26-82q-20 2-18 32 12 6 20-14Z" fill="#a85f2c"/><path transform="rotate(${-flap} 27 -78)" d="M26-82q20 2 18 32-12 6-20-14Z" fill="#a85f2c"/>
      <ellipse cy="-64" rx="31" ry="29" fill="#d98b4a"/><path d="M-7-90h14l5 26q12 4 12 14 0 14-24 14t-24-14q0-10 12-14Z" fill="#fff"/>
      ${eye(-14, -66, 5)}${eye(14, -66, 5)}<ellipse cy="-55" rx="7" ry="5" fill="${INK}"/><path d="M-9-48q9 ${10 + 8 * top} 18 0Z" fill="#ff5470"/>
      <path d="M-34-74C-34-104-18-112 0-112s34 8 34 38q-34-14-68 0Z" fill="#17b3a6"/><path d="M-6-112h12v32H-6Z" fill="#ffe066"/></g>`;
  const board = `<path d="M-46-14q8 8 18 8h56q10 0 18-8" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><circle cx="-24" cy="1" r="6.5" fill="#fff" stroke="#ff5470" stroke-width="4"/><circle cx="24" cy="1" r="6.5" fill="#fff" stroke="#ff5470" stroke-width="4"/>`;
  const trail = list([0.13, 0.24, 0.35], (back, i) => {
    const a = angle + way * back * speed;
    return speed < 0.35 ? "" : `<circle cx="${320 + (RX - 16) * Math.sin(a)}" cy="${CY + (RY - 12) * Math.cos(a)}" r="${(8 - 2 * i) * speed}" fill="#fff" opacity="${0.8 - 0.2 * i}"/>`;
  });
  const curve = (rx: number, ry: number) => `M${320 - rx} ${CY - 60}V${CY}A${rx} ${ry} 0 0 0 ${320 + rx} ${CY}V${CY - 60}`;
  const spots: [number, number, string][] = [[186, 40, "#ff5470"], [456, 34, "#3a63e0"], [40, 284, "#ffd34f"], [98, 304, "#fff"], [600, 284, "#ffd34f"], [542, 304, "#fff"]];
  return `<path fill="#ff7a59" d="M0 0h640v320H0Z"/>
    <path d="M0 40h640M0 90h640M0 140h640M0 190h640M0 240h640M0 290h640" stroke="#ff8f6d" stroke-width="6"/>
    <path d="${curve(RX + 5, RY + 5)}Z" fill="#ffd34f"/><path d="${curve(RX + 5, RY + 5)}" fill="none" stroke="${INK}" stroke-width="9"/>
    ${list(spots, ([sx, sy, color], i) => `<path transform="translate(${sx} ${sy}) rotate(${16 * wave(p, i / 6)}) scale(${0.9 + 0.12 * wave(p, i / 5, 2)})" d="${star}" fill="${color}"/>`)}
    <g transform="rotate(-4 320 120)" stroke="${INK}" stroke-width="13" stroke-linejoin="round" paint-order="stroke" letter-spacing="-1">
      <text x="320" y="82" font-size="62" fill="#fff">Happy</text><text x="320" y="138" font-size="54" fill="#ff8fb0">Birthday!</text></g>
    ${trail}${at(x, y, board + at(0, -9, dog), `rotate(${lean}) scale(.86)`)}`;
}

/** One drop turns the potion pink and it erupts in confetti. */
function lab(p: number) {
  const drop = part(p, 0.12, 0.26);
  const shake = part(p, 0.26, 0.34) * (1 - part(p, 0.62, 0.74));
  const pink = part(p, 0.26, 0.34) * (1 - part(p, 0.84, 0.98));
  const mix = (a: number[], b: number[]) => `rgb(${a.map((n, i) => Math.round(n + (b[i] - n) * pink)).join(",")})`;
  const liquid = mix([124, 230, 120], [255, 105, 170]);
  const light = mix([178, 246, 160], [255, 164, 206]);
  const wow = part(p, 0.32, 0.4) * (1 - part(p, 0.78, 0.88));
  const colors = ["#ffe066", "#ff7ab0", "#6fe3ff", "#9df08a", "#ff9a4d"];
  const FLASK = 352;
  const burst = list(Array.from({ length: 24 }, (_, i) => i), (i) => {
    const t = part(p, 0.32 + (i % 6) * 0.025, 0.86 + (i % 5) * 0.02);
    if (t <= 0 || t >= 1) return "";
    const spread = ((i * 37) % 24) / 23 - 0.5;
    const cx = FLASK + spread * 320 * Math.sqrt(t), cy = 126 - (98 + (i % 4) * 12) * 4 * t * (1 - t) * 0.92 + 60 * t * t;
    const size = Math.min(1, (1 - t) * 5);
    return at(cx, cy, i % 3 ? `<rect x="-6" y="-3.5" width="12" height="7" rx="2" fill="${colors[i % 5]}"/>` : `<path d="M0-10 3-3 10-3 4 2 6 9 0 5-6 9-4 2-10-3-3-3Z" fill="${colors[i % 5]}"/>`, `rotate(${i * 50 + 420 * t}) scale(${size})`);
  });
  const foam = list([-17, 0, 17, -9, 10], (dx, i) => {
    const grow = smooth(part(p, 0.28 + i * 0.015, 0.38)) * (1 - smooth(part(p, 0.68, 0.84)));
    return grow > 0.02 ? `<circle cx="${dx * (0.6 + 0.6 * grow)}" cy="${(i > 2 ? -16 : -5) * grow + 2 * wave(p, i * 0.2, 4)}" r="${15 * grow}" fill="${light}"/>` : "";
  });
  const bubbles = list([0, 1, 2, 3, 4], (i) => {
    const t = (p * 2 + i * 0.21) % 1;
    return `<circle cx="${[-26, -8, 12, 28, 2][i]}" cy="${-16 - 48 * t}" r="${(3 + (i % 3) * 1.8) * Math.min(1, (1 - t) * 4)}" fill="${light}"/>`;
  });
  const shelf = `<path d="M34 34h176" stroke="#0c3a4a" stroke-width="8" stroke-linecap="round"/>`;
  const cat = at(520, 252 - 5 * wow, `
    <path d="M-62 40C-66-20-40-42 0-42s66 22 62 82Z" fill="#fff"/><path d="M-14-42 0 6 14-42Z" fill="#ff9a4d"/><path d="M0 4V40" stroke="#cfe0ea" stroke-width="4"/><circle cx="9" cy="18" r="3" fill="#8fb0c4"/>
    <path d="M-52-96-50-148-14-122ZM52-96 50-148 14-122Z" fill="#ff9a4d"/><path d="M-44-108-43-134-24-120ZM44-108 43-134 24-120Z" fill="#ffc6b0"/>
    <ellipse cy="-84" rx="58" ry="48" fill="#ff9a4d"/><path d="M-7-131 0-112 7-131ZM-24-128-15-112-13-130ZM24-128 15-112 13-130Z" fill="#d86e25"/>
    ${at(0, -126, partyHat("#ff69aa", "#ffe066"), "scale(1.15)")}
    <path d="M-60-90h120" stroke="${INK}" stroke-width="8"/>
    <g fill="#d5f6ff" stroke="${INK}" stroke-width="6"><circle cx="-24" cy="-88" r="21"/><circle cx="24" cy="-88" r="21"/></g>
    <circle cx="${-26 - 2 * wow}" cy="-87" r="${7.5 + 3.5 * wow}" fill="${INK}"/><circle cx="${22 - 2 * wow}" cy="-87" r="${7.5 + 3.5 * wow}" fill="${INK}"/><circle cx="-24" cy="-91" r="3" fill="#fff"/><circle cx="24" cy="-91" r="3" fill="#fff"/>
    <path d="M-5-64h10l-5 6Z" fill="${INK}"/>${wow > 0.4 ? `<ellipse cy="-49" rx="${7 + 2 * wow}" ry="${7 + 3 * wow}" fill="#8a2f3f"/>` : smile(0, -55, 18, INK, 3.4)}
    <path d="M-66-68-46-64M-66-54-46-56M66-68 46-64M66-54 46-56" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`);
  const tilt = -112 + 34 * part(p, 0.3, 0.42) - 34 * part(p, 0.86, 0.98);
  const arm = `<path d="M474 236Q440 196 ${424 + 14 * wow} ${112 - 6 * wow}" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round"/>
    ${at(422 + 14 * wow, 106 - 6 * wow, `<path d="M-9-34h18V20a9 9 0 0 1-18 0Z" fill="#d5f6ff"/><path d="M-9-8h18V20a9 9 0 0 1-18 0Z" fill="#ff69aa"/><path d="M-13-36h26" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`, `rotate(${tilt + 40})`)}
    <circle cx="${424 + 14 * wow}" cy="${112 - 6 * wow}" r="14" fill="#ff9a4d"/>`;
  return `<path fill="#12566b" d="M0 0h640v320H0Z"/><g fill="#17657d"><circle cx="352" cy="150" r="${128 + 10 * wow}"/></g>
    ${shelf}${at(62, 30, `<path d="M-14 0v-22h28V0Z" fill="#ffe066"/>`)}${at(104, 30, `<path d="M-6-26h12v8L18 0h-36L-6-18Z" fill="#6fe3ff"/>`)}${at(148, 30, `<path d="M-10 0v-26h20V0Z" fill="#ff7ab0"/>`)}${at(186, 30, `<circle cy="-11" r="11" fill="#9df08a"/>`)}
    ${cat}<path fill="#0c3a4a" d="M0 284h640v36H0Z"/><path fill="#ffb35c" d="M0 278h640v10H0Z"/>
    ${at(FLASK + 3 * shake * wave(p, 0, 9), 278, `<path d="M-20-150h40v54L66-18Q74 0 54 0H-54Q-74 0-66-18L-20-96Z" fill="#d5f6ff" opacity=".45"/>
      <path d="M-41-60Q${-20} ${-60 + 5 * wave(p, 0, 2)} 0-60T41-60L64-18Q71-4 54-4H-54Q-71-4-64-18Z" fill="${liquid}"/>${bubbles}
      <path d="M-20-150v54L-66-18Q-74 0-54 0H54Q74 0 66-18L20-96v-54" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M-27-150h54" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M-46-24-30-52" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>
      ${at(0, -154, foam)}`)}
    ${drop > 0 && drop < 1 ? `<path transform="translate(${382 - 30 * drop} ${108 + 100 * drop * drop})" d="M0-10q8 11 0 16-8-5 0-16Z" fill="#ff69aa"/>` : ""}
    ${arm}${burst}
    <text x="146" y="146" font-size="62" fill="#fff" letter-spacing="-2">Happy</text><text x="146" y="206" font-size="56" fill="#9df08a" letter-spacing="-2">Birthday!</text>`;
}

/** A raccoon hero flies through a comic panel. */
function hero(p: number) {
  const spikes = (count: number, outer: number, inner: number) => `M${Array.from({ length: count * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer * (1 + 0.1 * Math.sin(i * 2.6));
    const a = (i / (count * 2)) * TURN;
    return `${(Math.cos(a) * r * 1.62).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  }).join("L")}Z`;
  // The burst pops between two poses, like a printed comic. It also keeps the file small.
  const pose = p < 0.5 ? 0 : 1;
  const pop = 1 + 0.04 * pose;
  const dots = list(Array.from({ length: 60 }, (_, i) => i), (i) => {
    const col = i % 12, row = Math.floor(i / 12);
    return `<circle cx="${col * 30 + (row % 2) * 15 - 6}" cy="${316 - row * 26}" r="${9 - row * 1.5 - col * 0.35}" fill="#2f86ea"/>`;
  });
  const lines = list([0, 1, 2, 3, 4, 5, 6], (i) => {
    const t = (p * 2 + i * 0.29) % 1;
    const y = [20, 74, 118, 176, 226, 270, 304][i];
    return `<path d="M${700 - 860 * t} ${y + 90 * t - 45}l${76 + (i % 3) * 26}-${8 + (i % 3) * 3}" stroke="#fff" stroke-width="${i % 2 ? 4 : 7}" stroke-linecap="round" opacity=".75"/>`;
  });
  const flutter = (offset: number) => 7 * wave(p, offset, 2);
  const blink = p > 0.72 && p < 0.78 ? 0 : 1;
  const raccoon = at(170 + 6 * wave(p, 0.25), 196 + 9 * wave(p), `
    <path d="M10-22C-34-${44 + flutter(0)}-78-${20 + flutter(0.2)}-142-${34 + flutter(0.4)} -128-${10 + flutter(0.45)}-140 ${14 - flutter(0.5)}-128 ${40 - flutter(0.5)} -80 ${44 - flutter(0.3)}-36 ${40 - flutter(0.15)} 8 26Z" fill="#ff4d5e" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M-50 12C-78 ${20 + flutter(0.1) * 0.5}-96 8-118 ${22 + flutter(0.25)}" fill="none" stroke="${INK}" stroke-width="34" stroke-linecap="round"/><path d="M-50 12C-78 ${20 + flutter(0.1) * 0.5}-96 8-118 ${22 + flutter(0.25)}" fill="none" stroke="#a9afc4" stroke-width="23" stroke-linecap="round"/><path d="M-50 12C-78 ${20 + flutter(0.1) * 0.5}-96 8-118 ${22 + flutter(0.25)}" fill="none" stroke="#4b4f6b" stroke-width="23" stroke-dasharray="11 14"/>
    <path d="M-40 26-72 48" stroke="${INK}" stroke-width="28" stroke-linecap="round"/><path d="M-40 26-64 43" stroke="#a9afc4" stroke-width="17" stroke-linecap="round"/><path d="M-62 41-73 49" stroke="#ff4d5e" stroke-width="19" stroke-linecap="round"/>
    <path d="M-54 0Q-46-26 0-26 40-26 40 6 36 40-6 40-50 38-54 0Z" fill="#ffd34f" stroke="${INK}" stroke-width="6"/><path transform="translate(-6 8)" d="M0-17 5-5 17-4 8 4 11 16 0 9-11 16-8 4-17-4-5-5Z" fill="#ff4d5e"/>
    <path d="M42 22 112 4" stroke="${INK}" stroke-width="29" stroke-linecap="round"/><path d="M42 22 108 5" stroke="#a9afc4" stroke-width="17" stroke-linecap="round"/><circle cx="116" cy="3" r="17" fill="#ff4d5e" stroke="${INK}" stroke-width="6"/><path d="M110-3h13M111 5h13" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    ${at(40, -40, `<path d="M-42-26-46-64-12-46ZM42-26 46-64 12-46Z" fill="#a9afc4" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M-54 4C-54-32-30-48 0-48s54 16 54 52C54 32 28 42 0 42S-54 32-54 4Z" fill="#c3c8d9" stroke="${INK}" stroke-width="6"/>
      <path d="M-51 4C-46-22-22-24-4-6h8C22-24 46-22 51 4 40 24 18 22 6 8H-6C-18 22-40 24-51 4Z" fill="#3c3f5c"/><path d="M-17 14Q0-2 17 14 22 36 0 38-22 36-17 14Z" fill="#fff"/>
      ${blink ? `<g fill="#fff"><circle cx="-24" cy="-1" r="10.5"/><circle cx="24" cy="-1" r="10.5"/></g><g fill="${INK}"><circle cx="-21" cy="-1" r="6"/><circle cx="27" cy="-1" r="6"/></g><g fill="#fff"><circle cx="-19" cy="-3.5" r="2"/><circle cx="29" cy="-3.5" r="2"/></g>`
        : `<path d="M-33 0q9 7 18 0M15 0q9 7 18 0" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>`}
      <ellipse cy="13" rx="7" ry="5" fill="${INK}"/><path d="M-10 22q10 13 20 0Z" fill="#ff4d5e" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`)}`, `rotate(${-7 + 2 * wave(p, 0.25)})`);
  const bits: [number, number, string][] = [[318, 44, "#ff4d5e"], [610, 32, "#ffd34f"], [604, 286, "#ff4d5e"], [330, 292, "#ffd34f"]];
  return `<path fill="#4aa3ff" d="M0 0h640v320H0Z"/>${dots}${lines}
    ${at(458, 158, `<path d="${spikes(15, 158, 112)}" fill="#ff4d5e" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="${spikes(15, 134, 94)}" fill="#ffe066"/>`, `rotate(${-5 + 2 * pose}) scale(${pop * 0.72} ${pop * 0.94})`)}
    ${list(bits, ([x, y, color], i) => at(x, y, `<path d="M0-17 5-5 17-4 8 4 11 16 0 9-11 16-8 4-17-4-5-5Z" fill="${color}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`, `rotate(${pose === i % 2 ? 14 : -8}) scale(${pose === i % 2 ? 1.12 : 0.92})`))}
    <g transform="translate(458 158) rotate(-6) scale(${pop * 0.97})" stroke="${INK}" stroke-width="12" stroke-linejoin="round" paint-order="stroke" letter-spacing="-1">
      <text y="-4" font-size="62" fill="#fff">Happy</text><text y="50" font-size="54" fill="#ff8a2b">Birthday!</text></g>
    ${raccoon}`;
}

export const kidsLoops: Record<string, Loop> = {
  arcade: { frames: 24, delay: 100, draw: arcade },
  band: { frames: 16, delay: 100, draw: band },
  skate: { frames: 24, delay: 90, hold: 180, draw: skate },
  lab: { frames: 24, delay: 110, hold: 300, draw: lab },
  hero: { frames: 16, delay: 100, draw: hero },
  ...kidsAdventures,
  ...kidsCakes,
};
