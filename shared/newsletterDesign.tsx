import React from "react";
import { emailPhoto, type LetterLayoutProps } from "./newsletterPhoto";
import { sectionTitle, type NewsletterDesign, type NewsletterTheme } from "./newsletterV2";

const defaults = {
  basic:    { background: "#ffffff", text: "#202133", accent: "#6846bf" },
  spectrum: { background: "#ffffff", text: "#212121", accent: "#ff6c37" },
  folio:    { background: "#faf7ee", text: "#172e28", accent: "#ba3926" },
  market:   { background: "#ffffff", text: "#101b38", accent: "#dcff68" },
  pulse:    { background: "#111215", text: "#fafafa", accent: "#ff7039" },
  supper:   { background: "#fff6e4", text: "#421812", accent: "#a12918" },
  roast:    { background: "#f8e5bd", text: "#382014", accent: "#753719" },
  habitat:  { background: "#f6f5ef", text: "#233a34", accent: "#38594d" },
  postcard: { background: "#fff9ec", text: "#083e55", accent: "#c63e25" },
  still:    { background: "#edf1e5", text: "#2b4333", accent: "#466043" },
  muse:     { background: "#fce2e5", text: "#48172e", accent: "#982251" },
  orbit:    { background: "#10132c", text: "#ffffff", accent: "#84f0db" },
  gather:   { background: "#fffaf0", text: "#193e36", accent: "#ffcd4a" },
  primer:   { background: "#f5f7ff", text: "#14285b", accent: "#334bc3" },
  encore:   { background: "#211831", text: "#ffffff", accent: "#c0a2ff" },
  shutter:  { background: "#171819", text: "#fafafa", accent: "#ffd044" },
  airwave:  { background: "#22163a", text: "#ffffff", accent: "#c5abff" },
  ledger:   { background: "#ffffff", text: "#102b48", accent: "#006961" },
  workshop: { background: "#fcf7f1", text: "#193432", accent: "#ffb48a" },
  kiln:     { background: "#f4efe6", text: "#40322b", accent: "#95462b" },
  petal:    { background: "#fffbe6", text: "#162e72", accent: "#2454bc" },
  harvest:  { background: "#fff8db", text: "#153d2d", accent: "#ffb438" },
  cellar:   { background: "#fcf6ec", text: "#391521", accent: "#691f36" },
  tide:     { background: "#082f46", text: "#ffffff", accent: "#64eadb" },
  balance:  { background: "#fbece7", text: "#512d3b", accent: "#984958" },
  summit:   { background: "#f2f1e6", text: "#143c36", accent: "#f5ab54" },
  vow:      { background: "#fffcf7", text: "#504039", accent: "#786148" },
  rally:    { background: "#101d3a", text: "#ffffff", accent: "#c3fa42" },
  haven:    { background: "#fff4ee", text: "#372752", accent: "#f6b9cd" },
  slice:    { background: "#fff5dc", text: "#302016", accent: "#b82418" },
  spritz:   { background: "#241428", text: "#ffffff", accent: "#ffc38a" },
  sundae:   { background: "#ffe9f0", text: "#52204a", accent: "#ae1854" },
  umami:    { background: "#f8f7f2", text: "#1e2523", accent: "#ae3825" },
  crumb:    { background: "#fff8e9", text: "#182e54", accent: "#2448a0" },
  steep:    { background: "#e8f1e8", text: "#183b33", accent: "#286251" },
  masa:     { background: "#fff0be", text: "#421433", accent: "#ac1050" },
  malt:     { background: "#191914", text: "#fafafa", accent: "#ffb52a" },
  guide:    { background: "#fff8f0", text: "#282253", accent: "#5634ac" },
  gazette:  { background: "#fcfbf7", text: "#1a2027", accent: "#a52421" },
  margin:   { background: "#f7f1f6", text: "#3b253a", accent: "#8d385c" },
  atlas:    { background: "#133d31", text: "#ffffff", accent: "#e6df91" },
  cinema:   { background: "#430f1c", text: "#ffffff", accent: "#ffce9d" },
  quasar:   { background: "#101632", text: "#ffffff", accent: "#8ddfff" },
  archive:  { background: "#f1e5cd", text: "#392d24", accent: "#77452a" },
  blueprint: { background: "#edf4ff", text: "#092452", accent: "#174fc6" },
  counsel:   { background: "#fcfaf5", text: "#202d39", accent: "#77532d" },
  compass:   { background: "#fffbf2", text: "#352145", accent: "#a83553" },
  relay:     { background: "#ffffff", text: "#1c2634", accent: "#ffca31" },
  canopy:    { background: "#eff8ee", text: "#12382e", accent: "#21634c" },
  launch:    { background: "#22204c", text: "#ffffff", accent: "#b1ffb2" },
  garage:    { background: "#141519", text: "#fafafa", accent: "#ff714e" },
  station:   { background: "#fcf3e8", text: "#2c3331", accent: "#934725" },
  aura:      { background: "#f9e6db", text: "#573429", accent: "#8c4338" },
  facet:     { background: "#303030", text: "#ffffff", accent: "#f8d7be" },
  hifi:      { background: "#fff4c4", text: "#181621", accent: "#ffd632" },
  nook:      { background: "#f2eee3", text: "#343e36", accent: "#425a49" },
  range:     { background: "#e4ebf6", text: "#142338", accent: "#154db4" },
  chapter:   { background: "#fff7ed", text: "#4c1b24", accent: "#a12935" },
  sprout:    { background: "#f1f8d9", text: "#154335", accent: "#27663c" },
  tempo:     { background: "#101521", text: "#ffffff", accent: "#e3bd82" },
  stride:    { background: "#101d37", text: "#ffffff", accent: "#84ebfc" },
  nourish:   { background: "#fff7e5", text: "#383417", accent: "#9e3718" },
  drift:     { background: "#efeffc", text: "#26254b", accent: "#5351a0" },
  pause:     { background: "#edf3e9", text: "#2d3b2c", accent: "#53613e" },
  cadence:   { background: "#f8f6f1", text: "#23272b", accent: "#b73918" },
  smile:     { background: "#ecf9fc", text: "#07334a", accent: "#006980" },
  glow:      { background: "#f8e8e7", text: "#401d31", accent: "#852543" },
  rhythm:    { background: "#200e2e", text: "#ffffff", accent: "#fc92c2" },
  detour:    { background: "#faedcf", text: "#40231e", accent: "#a2391a" },
  lodge:     { background: "#18362b", text: "#ffffff", accent: "#f0cb8b" },
  metro:     { background: "#171832", text: "#ffffff", accent: "#ff9f83" },
  aloft:     { background: "#e1f7ff", text: "#142c54", accent: "#b12948" },
  forum:     { background: "#f7f6ff", text: "#22173c", accent: "#583bc0" },
  marquee:   { background: "#330e17", text: "#ffffff", accent: "#ffdd94" },
  confetti:  { background: "#fff1da", text: "#392455", accent: "#ac245b" },
  lagoon:    { background: "#edf9fb", text: "#0f3951", accent: "#0a6178" },
  local:     { background: "#fff5e7", text: "#203148", accent: "#a43228" },
  patch:     { background: "#f3f3dc", text: "#204229", accent: "#3e6436" },
  chorus:    { background: "#30201e", text: "#fafafa", accent: "#fcc376" },
  beacon:    { background: "#f9f5ff", text: "#312547", accent: "#6b468c" },
  circle:    { background: "#fff4ee", text: "#302444", accent: "#ffc188" },
  maker:     { background: "#fff9ed", text: "#063f4a", accent: "#016371" },
  shelf:     { background: "#faf1dc", text: "#462635", accent: "#863130" },
  shoreline: { background: "#edfaff", text: "#073955", accent: "#006c79" },
  vinyl:     { background: "#17161a", text: "#fafafa", accent: "#ff7a5c" },
  canvas:    { background: "#fbf6ef", text: "#34161a", accent: "#8e1f2b" },
  girder:    { background: "#fffdf5", text: "#1d2226", accent: "#ffb800" },
  acre:      { background: "#faf3dd", text: "#2f3218", accent: "#55661f" },
  optic:     { background: "#eef3f0", text: "#14302e", accent: "#0e6b62" },
  wick:      { background: "#2a1c17", text: "#ffffff", accent: "#ffbf7a" },
  squeeze:   { background: "#fff8d9", text: "#3b1d3f", accent: "#b81f5c" },
  cocoa:     { background: "#f6eadc", text: "#2f1a12", accent: "#5a2e1c" },
  clipper:   { background: "#f7f2e8", text: "#14233b", accent: "#b3262e" },
  boulder:   { background: "#f4f1ec", text: "#23252f", accent: "#f6c51e" },
  alpine:    { background: "#f1f8fd", text: "#0d2b4b", accent: "#c8202f" },
  savanna:   { background: "#fdebd3", text: "#4a2414", accent: "#a63f16" },
  gambit:    { background: "#f8f3e8", text: "#2a231c", accent: "#7a4a22" },
  pantry:    { background: "#fff9ec", text: "#1f3b2c", accent: "#2b6e40" },
  facade:     { background: "#eaf1f8", text: "#11263d", accent: "#1f5c99" },
  vanitas:    { background: "#17120f", text: "#ffffff", accent: "#f0a58a" },
  creamery:   { background: "#fbf0e6", text: "#3c2a22", accent: "#8a4b2a" },
  homebase:   { background: "#f4f6f2", text: "#1f2f2a", accent: "#2f6f5e" },
  ribbon:     { background: "#fdeee6", text: "#4a1230", accent: "#b3126b" },
  brickyard:  { background: "#fffbe8", text: "#16284f", accent: "#c4281c" },
  torte:      { background: "#fdf3ea", text: "#35190d", accent: "#a24d14" },
  clementine: { background: "#eef4ea", text: "#23402c", accent: "#ff9a2e" },
  reef:       { background: "#04293f", text: "#ffffff", accent: "#ffd23f" },
  fairway:    { background: "#f3f8e6", text: "#1c3a1e", accent: "#2f6b22" },
  colosseum:  { background: "#f6ecdd", text: "#1f2f45", accent: "#a4511b" },
  arctic:     { background: "#eef3f7", text: "#1c2c3b", accent: "#2b6685" },
  skyrocket:  { background: "#0b1030", text: "#ffffff", accent: "#ff7a9a" },
  fetch:      { background: "#fff4e3", text: "#3a2618", accent: "#1f6a6a" },
  splatter:   { background: "#ffffff", text: "#1d1b3a", accent: "#d3136f" },
  orchard:   { background: "#fff4d9", text: "#33301a", accent: "#a92a1c" },
  voyage:    { background: "#f3fbfc", text: "#17324d", accent: "#b93a24" },
  lunar:     { background: "#14163a", text: "#ffffff", accent: "#ffd98a" },
  playroom:  { background: "#fff1e6", text: "#33265a", accent: "#5f4bb0" },
  boulevard: { background: "#fdeaee", text: "#4a2140", accent: "#a82c56" },
  postmark:   { background: "#fdf5e3", text: "#1f3357", accent: "#b8322f" },
  bauhaus:    { background: "#f5ead6", text: "#1a1a1a", accent: "#c42a22" },
  chatter:    { background: "#eef1fd", text: "#232a55", accent: "#3a5bd0" },
  corkboard:  { background: "#f3e9de", text: "#3a2e28", accent: "#ffd866" },
  transit:    { background: "#f6f1e6", text: "#1d2536", accent: "#c0282a" },
  mixtape:    { background: "#fff3d9", text: "#33204a", accent: "#b8371f" },
  clothesline:{ background: "#e9f6fc", text: "#1f3a5c", accent: "#b23a6a" },
  lemonade:   { background: "#fffbe0", text: "#2e4a24", accent: "#ffd02e" },
  diner:      { background: "#e6f6f3", text: "#4a1414", accent: "#c0261f" },
  bamboo:     { background: "#eef8e6", text: "#22321f", accent: "#2f7038" },
  drizzle:    { background: "#e6eff7", text: "#233a52", accent: "#1c686c" },
  lighthouse: { background: "#fff0e4", text: "#1f3b52", accent: "#b8352b" },
  bazaar:     { background: "#25123a", text: "#ffffff", accent: "#ffb347" },
  alumni:     { background: "#eef3fe", text: "#1c2a52", accent: "#7a2546" },
  ninepin:    { background: "#0f4a50", text: "#ffffff", accent: "#ffc93c" },
  plume:      { background: "#f5f5e9", text: "#183b35", accent: "#975024" },
  pigment:    { background: "#11122b", text: "#ffffff", accent: "#65eaff" },
  turbine:    { background: "#fbf6e8", text: "#1a333a", accent: "#9d4213" },
  forge:      { background: "#15202b", text: "#ffffff", accent: "#ff923f" },
  velvet:     { background: "#f0e9de", text: "#173e39", accent: "#275951" },
  console:    { background: "#210f39", text: "#ffffff", accent: "#4dfae9" },
  stack:      { background: "#ffd45c", text: "#301714", accent: "#a12413" },
  brunch:     { background: "#fff2ea", text: "#46203c", accent: "#9b2250" },
  freestyle:  { background: "#e1f7ff", text: "#062e52", accent: "#0059a8" },
  lavender:   { background: "#f5ecfa", text: "#402752", accent: "#693a85" },
  highway:    { background: "#ffe7c2", text: "#432319", accent: "#9f351e" },
  rialto:     { background: "#fff7f0", text: "#1f3849", accent: "#126373" },
  whiskers:   { background: "#e8f4eb", text: "#1c3535", accent: "#21604e" },
  volley:     { background: "#211734", text: "#ffffff", accent: "#ffb64f" },
  byline:     { background: "#fff7eb", text: "#402c28", accent: "#16605d" },
  brass:      { background: "#1b1230", text: "#ffffff", accent: "#ffc557" },
  circuit:    { background: "#0d2b2a", text: "#ffffff", accent: "#3ddc97" },
  haul:       { background: "#fffaf3", text: "#173c46", accent: "#ff8755" },
  bobbin:     { background: "#fff4f4", text: "#552139", accent: "#a52d50" },
  glasshouse: { background: "#f1f8f2", text: "#193d30", accent: "#226345" },
  noodle:     { background: "#ffedce", text: "#422016", accent: "#ae2a19" },
  bonbon:     { background: "#ffe6f1", text: "#4d1640", accent: "#a71e60" },
  koi:        { background: "#e7f4f0", text: "#123f43", accent: "#176b71" },
  checkup:    { background: "#f4f9ff", text: "#183858", accent: "#215892" },
  timber:     { background: "#ffd9a0", text: "#2d2238", accent: "#882f29" },
  midway:     { background: "#2a1650", text: "#ffffff", accent: "#ffca64" },
  hive:       { background: "#fff8df", text: "#4e2b11", accent: "#ffb92d" },
  symphony:   { background: "#fff5e5", text: "#4e122a", accent: "#7d1f38" },
  depth:      { background: "#042837", text: "#ffffff", accent: "#78e5ce" },
  sonata:     { background: "#f7f0e3", text: "#2b2022", accent: "#804335" },
  flask:      { background: "#eff6ff", text: "#142c50", accent: "#2159b4" },
  hotline:    { background: "#ffedda", text: "#442333", accent: "#9f3528" },
  skein:      { background: "#fff0ec", text: "#411e36", accent: "#932753" },
  fret:       { background: "#20232b", text: "#ffffff", accent: "#fdc457" },
  frost:      { background: "#fff0bd", text: "#462046", accent: "#a42159" },
  bistro:     { background: "#291f1a", text: "#ffffff", accent: "#ebc38d" },
  baseline:   { background: "#fbf6e5", text: "#192d26", accent: "#a53914" },
  grove:      { background: "#eaf0e2", text: "#163b2e", accent: "#326342" },
  aurora:     { background: "#0b152a", text: "#ffffff", accent: "#6df7be" },
  lantern:    { background: "#fff2e6", text: "#302333", accent: "#9f3227" },
  stables:    { background: "#f4efe4", text: "#22372f", accent: "#765232" },
  dunk:       { background: "#181722", text: "#ffffff", accent: "#ff813b" },
  panel:      { background: "#fff5bf", text: "#171443", accent: "#b21e50" },
  signal:     { background: "#ffefcc", text: "#382137", accent: "#913823" },
  metrics:    { background: "#f1f5ff", text: "#1b2951", accent: "#344cb4" },
  joinery:    { background: "#fcf1d9", text: "#422e22", accent: "#843a21" },
  playbox:    { background: "#fff7db", text: "#152c4d", accent: "#2154a8" },
  rouge:      { background: "#fde6e8", text: "#4c1434", accent: "#9b2146" },
  boba:       { background: "#fff1fa", text: "#412351", accent: "#78378f" },
  picnic:     { background: "#fff9ee", text: "#432220", accent: "#ab252e" },
  soak:       { background: "#e7f8fc", text: "#16404e", accent: "#126373" },
  roller:     { background: "#250e44", text: "#ffffff", accent: "#ff93cd" },
  regatta:    { background: "#effaff", text: "#102f50", accent: "#005d87" },
  caravan:    { background: "#ffdbaf", text: "#512520", accent: "#903b22" },
  kite:       { background: "#f5fbff", text: "#173157", accent: "#1e5596" },
  quilt:      { background: "#f9ede1", text: "#432137", accent: "#90314d" },
  crossing:    { background: "#101533", text: "#ffffff", accent: "#51ede9" },
  meridian:    { background: "#0f1d32", text: "#fff9f0", accent: "#f6be72" },
  syntax:      { background: "#f3f7ff", text: "#18233e", accent: "#4244bb" },
  beam:        { background: "#211c19", text: "#fff8ea", accent: "#f9dcab" },
  iron:        { background: "#eceee9", text: "#131c20", accent: "#d6fb3a" },
  linen:       { background: "#f6f1eb", text: "#423025", accent: "#7e4936" },
  parfait:     { background: "#fff1eb", text: "#582034", accent: "#b2193a" },
  cactus:      { background: "#fbe2e5", text: "#173d33", accent: "#116452" },
  sprint:      { background: "#fff6ed", text: "#21192c", accent: "#b2291b" },
  clay:        { background: "#f8ede3", text: "#3f2828", accent: "#894635" },
  dusk:        { background: "#191b35", text: "#fff5e3", accent: "#ffa471" },
  wreath:      { background: "#f8f6e9", text: "#243e33", accent: "#922c22" },
  floodlight:  { background: "#062635", text: "#f3ffea", accent: "#b7f271" },
  eclipse:     { background: "#090a11", text: "#f5f5ff", accent: "#bdcfff" },
  nib:         { background: "#fffdf6", text: "#13283c", accent: "#245588" },
  pond:        { background: "#eff9db", text: "#123d39", accent: "#17615c" },
  origami:     { background: "#edf2fb", text: "#1d3552", accent: "#9e3037" },
  slate:       { background: "#261f30", text: "#fff8e7", accent: "#ffc855" },
  skate:       { background: "#fff7ea", text: "#192452", accent: "#ff9e39" },
  embers:      { background: "#14213d", text: "#fff9f0", accent: "#ffab55" },
  popsicle:    { background: "#e8fffb", text: "#133753", accent: "#97275e" },
  observatory: { background: "#171942", text: "#ffffff", accent: "#b1dfff" },
  reel:     { background: "#2b1951", text: "#fff7db", accent: "#ffcb63" },
  glaze:       { background: "#fff0ec", text: "#591f40", accent: "#a12259" },
  taqueria:    { background: "#fff8de", text: "#073e3c", accent: "#b02b23" },
  gondola:     { background: "#f0f7ff", text: "#142d52", accent: "#ae2233" },
  pedal:       { background: "#fff5dd", text: "#153b46", accent: "#286351" },
  fossil:      { background: "#fff3ca", text: "#233e2e", accent: "#166450" },
  robotics:    { background: "#eefaff", text: "#122d4a", accent: "#135488" },
  firehouse:   { background: "#fff5e9", text: "#392125", accent: "#ac281c" },
};

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Resolve colors before rendering so emails need no CSS variables or scripts.
export function readableOn(background: string, preferred: string) {
  if (contrast(background, preferred) >= 4.5) return preferred;
  return luminance(background) > 0.179 ? "#000000" : "#ffffff";
}

export function newsletterColors(theme: NewsletterTheme, design?: NewsletterDesign) {
  const base = defaults[theme];
  const accent = design?.accent ?? base.accent;
  const background = design?.background ?? base.background;
  const text = design?.text ?? readableOn(background, base.text);
  const accentText = contrast(accent, background) >= 4.5 ? accent : text;
  return { accent, background, text, accentText, lowContrast: contrast(text, background) < 4.5 };
}

// Replace only the body rows. Each theme retains its masthead, cover and footer.
export function SectionFlow({ letter, renderPhoto = emailPhoto, coverSlot = 0 }: LetterLayoutProps & { coverSlot?: number }) {
  const layout = letter.design?.layout;
  if (!layout || !letter.sections.length) return null;
  const { text, accentText } = newsletterColors(letter.theme ?? "basic", letter.design);
  const Wrapper = layout === "paragraphs" ? "div" : layout === "bullets" ? "ul" : "ol";
  const Item = layout === "paragraphs" ? "div" : "li";
  return <tr><td style={{ padding: letter.theme === "market" ? "5% 6%" : "0 6% 5%", color: text, fontSize: 16, lineHeight: "26px", textAlign: "left" }}>
    <Wrapper style={{
      padding: 0, margin: 0, paddingLeft: layout === "paragraphs" ? 0 : 24,
      listStyleType: layout === "bullets" ? "disc" : layout === "numbered" ? "decimal" : undefined,
    }}>
      {letter.sections.map((section, index) => {
        const photo = letter.photos?.find(p => p.slot === index + 1 && p.slot !== coverSlot);
        const title = sectionTitle(section);
        return <Item key={index} style={{ marginTop: index ? 18 : 0 }}>
          <p style={{ margin: 0, color: text, whiteSpace: "pre-line", lineHeight: "26px" }}>
            <strong>{title}{/[.!?。！？]$/.test(title) ? "" : "."}</strong>{" "}{section.text}
            {section.action && <>{" "}<a href={section.action.href} target="_blank" rel="noopener noreferrer"
              style={{ color: accentText, fontWeight: 700, textDecoration: "underline" }}>{section.action.label}</a></>}
          </p>
          {photo && <div style={{ marginTop: 14 }}>{renderPhoto(photo)}</div>}
        </Item>;
      })}
    </Wrapper>
  </td></tr>;
}
