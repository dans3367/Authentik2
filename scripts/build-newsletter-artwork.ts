// Export the illustrated newsletter themes after editing their SVGs.
// Run with node --import tsx scripts/build-newsletter-artwork.ts
import { join } from "node:path";
import sharp from "sharp";
import { artworkPath, illustratedThemes, type IllustratedTheme } from "../shared/newsletterArtwork";

// Reuse the vector masters shared with the form gallery.
const sharedArt: Partial<Record<IllustratedTheme, string>> = {
  postmark: "airmail",
  bauhaus: "bauhaus",
  chatter: "chat-bubbles",
  corkboard: "sticky-notes",
  transit: "metro-map",
  mixtape: "mixtape",
  clothesline: "laundry-day",
  lemonade: "lemonade-stand",
  diner: "diner-counter",
  bamboo: "panda-grove",
  drizzle: "rainy-day",
  lighthouse: "lighthouse",
  bazaar: "night-market",
  alumni: "cap-and-gown",
  ninepin: "strike",
  byline: "newsroom",
  brass: "jazz-club",
  circuit: "circuit-board",
  haul: "moving-day",
  bobbin: "sewing-box",
  glasshouse: "greenhouse",
  noodle: "ramen-shop",
  bonbon: "sweet-shop",
  koi: "koi-pond",
  checkup: "check-up",
  timber: "national-park",
  midway: "fun-fair",
  hive: "honeybee",
  symphony: "orchestra",
  panel: "halftone",
  signal: "test-pattern",
  metrics: "growth-chart",
  joinery: "workshop",
  playbox: "toy-box",
  rouge: "beauty-counter",
  boba: "bubble-tea",
  picnic: "picnic",
  soak: "bubble-bath",
  roller: "roller-disco",
  regatta: "regatta",
  caravan: "desert-caravan",
  kite: "kite-day",
  quilt: "patchwork",
  pond: "frog-chorus",
  origami: "paper-cranes",
  slate: "film-set",
  skate: "skate-park",
  embers: "campfire",
  popsicle: "ice-pops",
  observatory: "stargazers",
  reel: "drive-in",
  glaze: "donut-box",
  taqueria: "taco-truck",
  gondola: "cable-car",
  pedal: "sunday-ride",
  fossil: "dino-park",
  robotics: "robot-lab",
  firehouse: "fire-station",
  hearth: "fireside",
  terrace: "row-houses",
  larder: "kitchen-shelf",
  puppet: "puppet-show",
  prism: "stained-glass",
  modulo: "bauhaus",
  fable: "fairy-tale",
  sonar: "submarine",
  crayon: "pencil-case",
  ginger: "gingerbread",
  blossom: "lunar-new-year",
  diya: "festival-lamps",
  hoot: "owl-woods",
  floe: "penguin-parade",
  flutter: "butterfly-garden",
  sitter: "paws",
  airmail: "airmail",
  rinse: "laundry-day",
  magma: "volcano-island",
  relief: "contour",
  sediment: "seashells",
  solstice: "winter-village",
  pumpkin: "pumpkin-patch",
  hop: "egg-hunt",
  mentor: "helping-hands",
  dialogue: "chat-bubbles",
  memo: "sticky-notes",
  tenpin: "strike",
  quest: "treasure-map",
  illusion: "magic-show",
};

const root = "client/public";
for (const theme of illustratedThemes) {
  const png = join(root, artworkPath(theme));
  const source = sharedArt[theme];
  const file = source ? `shared/form-themes/illustrations/${source}.svg` : png.replace(/\.png$/, ".svg");
  const svg = () => sharp(file, { density: 144 });
  // Email clients don't render SVG, and older ones don't render WebP.
  const { size } = await svg().resize({ width: 1200 }).png({ palette: true, compressionLevel: 9, effort: 10 }).toFile(png);
  await svg().resize({ width: 960 }).webp({ quality: 82 }).toFile(join(root, `images/newsletter-themes/${theme}.webp`));
  console.log(theme, Math.round(size / 1024) + " KB");
}
