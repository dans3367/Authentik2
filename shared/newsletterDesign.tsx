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
