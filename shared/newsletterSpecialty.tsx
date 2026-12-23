import React from "react";
import { label, mono, row, sans, serif } from "./newsletterCover";
import type { Layout } from "./newsletterLifestyle";

// Solid table cells keep these patterns visible without background images.
export function stripes(colors: string[], height: number, rows = 1) {
  return row(<table role="presentation" aria-hidden="true" width="100%" cellPadding="0" cellSpacing="0"
    style={{ width: "100%", tableLayout: "fixed", borderCollapse: "collapse" }}>
    <tbody>{Array.from({ length: rows }, (_, y) => <tr key={y}>{colors.map((_, x) =>
      <td key={x} style={{ height, padding: 0, fontSize: 0, lineHeight: 0, backgroundColor: colors[(x + y) % colors.length] }}/>)}
    </tr>)}</tbody>
  </table>, { padding: 0 });
}
export const repeat = (colors: string[], times: number) => Array.from({ length: times }, () => colors).flat();

export const specialtyStyles = {
  // Editorial
  vinyl: {
    font: sans, stories: "index", radius: 0, accentFooter: true,
    hero: ({ kicker, text, accentText, cover, image, title, lead }) => row(<>
      <div style={{ ...label, fontFamily: mono, color: accentText, letterSpacing: "3px" }}>{kicker}</div>
      {cover && <div style={{ maxWidth: 300, margin: "24px auto 0", padding: 10, border: "2px solid " + text, borderRadius: "50%" }}>
        {image("1 / 1", "50%")}
      </div>}
      {title(48, { textTransform: "uppercase", fontWeight: 900, lineHeight: 1, margin: "24px 0 16px" })}
      {lead()}
    </>, { padding: "6% 7%", textAlign: "center" }),
  },
  canvas: {
    font: serif, stories: "article", radius: 0,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {cover && row(<div style={{ border: "10px solid " + accent, backgroundColor: "#ffffff", padding: "4%" }}>{image("2 / 1")}</div>,
        { padding: "6% 6% 0" })}
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title(45)}
        {lead({ fontFamily: serif, fontSize: 20, marginTop: 16 })}
      </>, { padding: "5% 6%" })}
    </>,
  },

  // Business
  girder: {
    font: sans, stories: "chapters", radius: 0,
    hero: ({ kicker, accent, text, cover, image, title, lead }) => <>
      {stripes(repeat([accent, text], 10), 16)}
      {row(<>
        <div style={{ ...label, fontFamily: mono, marginBottom: 14 }}>{kicker}</div>
        {title(47, { fontWeight: 900, textTransform: "uppercase", lineHeight: 1 })}
      </>, { padding: "5% 6%" })}
      {cover && row(image("2.2 / 1"), { padding: 0, borderBottom: "8px solid " + accent })}
      {row(lead(), { padding: "5% 6% 1%" })}
    </>,
  },
  acre: {
    font: serif, stories: "notes", radius: 4, accentFooter: true,
    hero: ({ kicker, band, rule, cover, image, title, lead }) => <>
      {cover && row(image("2.2 / 1", 0, "center 70%"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, letterSpacing: "3px", marginBottom: 12 }}>{kicker}</div>
        {title(44)}
      </>, { ...band, padding: "5% 6%" })}
      {row(<div style={{ borderBottom: rule, paddingBottom: 22 }}>{lead({ fontFamily: serif, fontSize: 20 })}</div>, { padding: "5% 6% 2%" })}
    </>,
  },

  // Retail
  optic: {
    font: sans, stories: "center", radius: 28,
    hero: ({ kicker, accentText, text, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title(45, { fontWeight: 700 })}
      </>, { padding: "6% 7% 4%", textAlign: "center" })}
      {cover && row(<div style={{ border: "5px solid " + text, borderRadius: 160 }}>{image("2.2 / 1", 154, "center 58%")}</div>, { padding: "0 6%" })}
      {row(lead(), { padding: "5% 8% 2%", textAlign: "center" })}
    </>,
  },
  wick: {
    font: serif, stories: "menu", radius: 26,
    hero: ({ kicker, accentText, rule, cover, image, title, lead }) => row(<>
      {cover && <div style={{ maxWidth: 270, margin: "0 auto 26px", padding: 8, border: rule, borderRadius: "150px 150px 0 0" }}>
        {image("4 / 5", "142px 142px 0 0", "center 60%")}
      </div>}
      <div style={{ ...label, color: accentText, letterSpacing: "4px", marginBottom: 14 }}>{kicker}</div>
      {title(45, { fontStyle: "italic" })}
      {lead({ fontFamily: serif, fontSize: 20, marginTop: 16 })}
    </>, { padding: "7% 8% 5%", textAlign: "center" }),
  },

  // Food & drink
  squeeze: {
    font: sans, stories: "chapters", radius: 24, accentFooter: true,
    hero: ({ kicker, accent, accentText, pair, image, title, lead }) => <>
      {stripes(["#ff9a2e", "#7fb539", accent], 14)}
      {row(pair(<>
        <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
        {title(44, { fontWeight: 900, color: accentText })}
      </>, image("1 / 1", "40px 40px 120px 120px", "center 60%")), { padding: "5% 4%", textAlign: "center" })}
      {row(lead({ fontWeight: 700 }), { padding: "0 7% 3%", textAlign: "center" })}
    </>,
  },
  cocoa: {
    font: serif, stories: "center", radius: 4,
    hero: ({ kicker, band, onAccent, cover, image, title, lead }) => <>
      {row(<div style={{ border: "1px solid " + onAccent, padding: "6%" }}>
        <div style={{ ...label, letterSpacing: "4px", marginBottom: 16 }}>{kicker}</div>
        {title(43)}
        {cover && <div style={{ marginTop: 26 }}>{image("2 / 1")}</div>}
      </div>, { ...band, padding: "4%", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 20, fontStyle: "italic" }), { padding: "5% 8% 2%", textAlign: "center" })}
    </>,
  },

  // Wellness
  clipper: {
    font: sans, stories: "menu", radius: 0,
    hero: ({ kicker, accent, text, accentText, cover, image, title, lead }) => <>
      {stripes(repeat([accent, "#ffffff", text, "#ffffff"], 6), 18)}
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: accentText, letterSpacing: "3px", marginBottom: 14 }}>{kicker}</div>
        {title(44, { fontFamily: "'Arial Black', Arial, sans-serif", fontWeight: 900, textTransform: "uppercase", lineHeight: 1 })}
      </>, { padding: "5% 6%", textAlign: "center" })}
      {cover && row(image("2.1 / 1"), { padding: "0 6%" })}
      {row(lead(), { padding: "5% 8%", textAlign: "center" })}
    </>,
  },
  boulder: {
    font: sans, stories: "index", radius: 14,
    hero: ({ kicker, band, pair, image, title, lead }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
        {title(43, { fontWeight: 900, lineHeight: 1.02 })}
      </div>, image("1 / 1", "62% 38% 46% 54% / 48% 58% 42% 52%"), true), { ...band, padding: "6% 4%" })}
      {row(lead(), { padding: "5% 6%" })}
    </>,
  },

  // Travel & events
  alpine: {
    font: sans, stories: "panels", radius: 8,
    hero: ({ kicker, reverse, accent, cover, image, title, lead }) => <>
      {row(<><span aria-hidden="true">❄　</span>{kicker}</>, { ...label, ...reverse, padding: "14px 6%", borderBottom: "5px solid " + accent })}
      {cover && row(image("1.9 / 1", 0, "center 40%"), { padding: 0 })}
      {row(<>
        {title(50, { fontWeight: 900, fontStyle: "italic", textTransform: "uppercase", lineHeight: 1 })}
        {lead({ marginTop: 16 })}
      </>, { padding: "5% 6%" })}
    </>,
  },
  savanna: {
    font: serif, stories: "article", radius: 4,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {/* A half sun rests on the horizon above the photo. */}
      {row(<div aria-hidden="true" style={{ width: 92, height: 46, margin: "0 auto", backgroundColor: accent, borderRadius: "46px 46px 0 0" }}/>,
        { padding: "22px 0 0", borderBottom: "4px solid " + accent })}
      {cover && row(image("2.1 / 1", 0, "center 60%"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 14 }}>{kicker}</div>
        {title(46)}
        {lead({ fontFamily: serif, fontSize: 20, marginTop: 16 })}
      </>, { padding: "5% 7%", textAlign: "center" })}
    </>,
  },

  // Community
  gambit: {
    font: serif, stories: "index", radius: 0,
    hero: ({ kicker, accent, accentText, background, pair, image, title, lead }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, fontFamily: mono, color: accentText, marginBottom: 16 }}>{kicker}</div>
        {title(41, { fontWeight: 700 })}
        {lead({ fontSize: 16, lineHeight: "24px", marginTop: 16 })}
      </div>, image("4 / 5", 0, "60% center")), { padding: "5% 4%" })}
      {stripes(repeat([accent, background], 8), 22, 2)}
    </>,
  },
  pantry: {
    font: sans, stories: "notes", radius: 18,
    hero: ({ kicker, band, accent, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
        {title(45)}
        {cover && <div style={{ marginTop: 24 }}>{image("2.3 / 1", 18)}</div>}
      </>, { ...band, padding: "6%" })}
      {row(<div style={{ border: "2px dashed " + accent, borderRadius: 18, padding: "5%" }}>{lead()}</div>, { padding: "5% 6% 2%" })}
    </>,
  },

  // Editorial
  plume: {
    font: serif, stories: "article", radius: 6,
    hero: ({ kicker, accentText, rule, image, pair, title, lead }) => <>
      {row(kicker, { ...label, color: accentText, letterSpacing: "4px", textAlign: "center", padding: "20px 6%", borderBottom: rule })}
      {row(pair(<div style={{ textAlign: "left" }}>
        {title(44, { fontStyle: "italic" })}
        {lead({ fontFamily: serif, marginTop: 18 })}
      </div>, image("4 / 5", "50% 50% 6px 6px", "60% center")), { padding: "5% 4%" })}
    </>,
  },
  pigment: {
    font: sans, stories: "chapters", radius: 0, accentFooter: true,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {cover && row(image("2.5 / 1"), { padding: 0 })}
      {stripes(["#ff4b26", "#ff9565", "#c151da", "#4357f1", accent], 12)}
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title(52, { fontWeight: 900, lineHeight: 1 })}
        {lead({ marginTop: 20 })}
      </>, { padding: "6%" })}
    </>,
  },

  // Business
  turbine: {
    font: sans, stories: "index", radius: 8,
    hero: ({ kicker, reverse, accent, cover, image, title, lead }) => <>
      {row(kicker, { ...label, ...reverse, padding: "16px 6%", borderLeft: "14px solid " + accent })}
      {row(title(45, { fontWeight: 700 }), { padding: "5% 6% 4%" })}
      {cover && row(image("2.6 / 1", "0 100px 100px 0", "center 60%"), { padding: "0 6% 0 0" })}
      {row(lead(), { padding: "5% 6%" })}
    </>,
  },
  forge: {
    font: sans, stories: "notes", radius: 0, accentFooter: true,
    hero: ({ kicker, band, accent, image, pair, title, lead }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, ...band, fontFamily: mono, display: "inline-block", padding: "5px 10px", marginBottom: 18 }}>{kicker}</div>
        {title(44, { textTransform: "uppercase", fontWeight: 900, lineHeight: 1 })}
      </div>, image("1 / 1"), true), { padding: "6% 4%", borderTop: "8px solid " + accent })}
      {row(lead(), { padding: "0 6% 2%" })}
    </>,
  },

  // Retail
  velvet: {
    font: serif, stories: "center", radius: 2,
    hero: ({ kicker, accentText, rule, cover, image, title, lead }) => row(<>
      <div style={{ ...label, color: accentText, letterSpacing: "4px", marginBottom: 16 }}>{kicker}</div>
      {title(48)}
      {cover && <div style={{ padding: 7, border: rule, marginTop: 24 }}>{image("2.1 / 1", 0, "center 62%")}</div>}
      {lead({ fontFamily: serif, fontSize: 20, marginTop: 20 })}
    </>, { padding: "6% 7% 2%", textAlign: "center" }),
  },
  console: {
    font: sans, stories: "panels", radius: 20,
    hero: ({ kicker, accentText, band, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: accentText, marginBottom: 12 }}>{kicker}</div>
        {title(50, { fontStyle: "italic", fontWeight: 900, lineHeight: 1 })}
        {cover && <div style={{ marginTop: 24 }}>{image("2 / 1", "60px 12px")}</div>}
      </>, { padding: "6%", textAlign: "center" })}
      {row(<div style={{ ...band, borderRadius: 20, padding: "5%" }}>{lead({ fontWeight: 700 })}</div>, { padding: "0 6% 20px" })}
    </>,
  },

  // Food & drink
  stack: {
    font: sans, stories: "menu", radius: 30,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, marginBottom: 12 }}>{kicker}</div>
        {title(54, { textTransform: "uppercase", fontWeight: 900, lineHeight: 1, color: accentText })}
        {cover && <div style={{ margin: "24px auto 0", maxWidth: 400 }}>{image("1.7 / 1", "120px 120px 36px 36px")}</div>}
      </>, { padding: "5% 6%", textAlign: "center" })}
      {stripes(repeat([accent, "#fff5d6"], 10), 15, 2)}
      {row(lead({ fontWeight: 700 }), { padding: "5% 8%", textAlign: "center" })}
    </>,
  },
  brunch: {
    font: serif, stories: "notes", radius: 24,
    hero: ({ kicker, band, image, pair, title, lead }) => row(pair(<div style={{ textAlign: "left" }}>
      <div style={{ ...label, ...band, display: "inline-block", padding: "6px 14px", borderRadius: 30, marginBottom: 16 }}>{kicker}</div>
      {title(44, { fontWeight: 700, fontStyle: "italic" })}
      {lead({ fontFamily: serif, marginTop: 16 })}
    </div>, image("3 / 4", "140px 140px 16px 16px"), true), { padding: "6% 4% 2%" }),
  },

  // Wellness
  freestyle: {
    font: sans, stories: "chapters", radius: 10,
    hero: ({ kicker, reverse, accent, cover, image, title, lead }) => <>
      {stripes(repeat([accent, "#45cdf6", "#ffffff"], 8), 10)}
      {cover && row(image("2.35 / 1"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, fontFamily: mono, marginBottom: 12 }}>{kicker}</div>
        {title(46, { fontStyle: "italic", lineHeight: 1 })}
      </>, { ...reverse, padding: "5% 6%" })}
      {row(lead(), { padding: "5% 6% 2%" })}
    </>,
  },
  lavender: {
    font: serif, stories: "center", radius: 28,
    hero: ({ kicker, accentText, rule, cover, image, title, lead }) => row(<>
      <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 22 }}>{kicker}</div>
      {cover && <div style={{ padding: 6, border: rule, borderRadius: "50%", marginBottom: 24 }}>{image("2.1 / 1", "50%")}</div>}
      {title(46, { fontStyle: "italic" })}
      {lead({ fontFamily: serif, fontSize: 20, marginTop: 16 })}
    </>, { padding: "6% 8% 2%", textAlign: "center" }),
  },

  // Travel & events
  highway: {
    font: sans, stories: "index", radius: 0, accentFooter: true,
    hero: ({ kicker, band, accentText, cover, image, title, lead }) => <>
      {row(kicker, { ...label, ...band, fontFamily: mono, textAlign: "center", padding: "14px 6%" })}
      {cover && row(image("2.2 / 1", 0, "center 62%"), { padding: 0 })}
      {stripes(["#e88c3e"], 8)}
      {row(<>
        {title(48, { textTransform: "uppercase", color: accentText, fontWeight: 900, lineHeight: 1 })}
        {lead({ marginTop: 16 })}
      </>, { padding: "5% 6%" })}
    </>,
  },
  rialto: {
    font: serif, stories: "article", radius: 4,
    hero: ({ kicker, rule, accentText, image, pair, title, lead }) => <>
      {row(pair(<>
        <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 16 }}>{kicker}</div>
        {title(46)}
      </>, <div style={{ padding: 7, border: rule, borderRadius: "50% 50% 0 0" }}>{image("1 / 1", "50% 50% 0 0")}</div>, true),
      { padding: "6% 4% 0", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 20, fontStyle: "italic" }), { padding: "5% 7%", textAlign: "center" })}
    </>,
  },

  // Community
  whiskers: {
    font: sans, stories: "panels", radius: 24, accentFooter: true,
    hero: ({ kicker, accent, accentText, image, pair, title, lead }) => <>
      {row(pair(<>
        <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title(42, { fontFamily: serif, fontWeight: 700 })}
      </>, <div style={{ border: "6px solid " + accent, borderRadius: "50%" }}>{image("1 / 1", "50%")}</div>),
      { padding: "6% 4% 0", textAlign: "center" })}
      {row(lead(), { padding: "5% 8%", textAlign: "center" })}
    </>,
  },
  volley: {
    font: sans, stories: "chapters", radius: 26,
    hero: ({ kicker, band, accentText, cover, image, title, lead }) => <>
      {cover && row(image("2 / 1", "0 0 100px 0"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, ...band, display: "inline-block", borderRadius: 26, padding: "6px 14px", marginBottom: 16 }}>{kicker}</div>
        {title(48, { color: accentText, fontWeight: 900, fontStyle: "italic", textTransform: "uppercase", lineHeight: 1 })}
        {lead({ marginTop: 16 })}
      </>, { padding: "6% 6% 2%" })}
    </>,
  },

  // Editorial
  depth: {
    font: sans, stories: "index", radius: 18,
    hero: ({ kicker, accentText, rule, cover, image, title, lead }) => <>
      {cover && row(image("1.95 / 1", "0 0 50% 50% / 0 0 24% 24%"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: accentText, letterSpacing: "4px", marginBottom: 14 }}>{kicker}</div>
        {title(48)}
        {lead({ borderTop: rule, paddingTop: 18, marginTop: 22 })}
      </>, { padding: "5% 7%", textAlign: "center" })}
    </>,
  },
  sonata: {
    font: serif, stories: "article", radius: 0,
    hero: ({ kicker, accentText, text, background, cover, image, title, lead }) => <>
      {stripes(repeat([text, text, background, text, text, text, background], 4), 20)}
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
        {title(48, { fontStyle: "italic" })}
      </>, { padding: "5% 6% 4%" })}
      {cover && row(image("2.65 / 1"), { padding: "0 6%" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "4% 6%" })}
    </>,
  },

  // Business
  flask: {
    font: sans, stories: "chapters", radius: 8,
    hero: ({ kicker, accent, band, image, pair, title, lead }) => <>
      {row(kicker, { ...label, ...band, fontFamily: mono, padding: "16px 6%" })}
      {row(pair(<div style={{ textAlign: "left" }}>
        {title(42, { fontWeight: 700 })}
        {lead({ marginTop: 16, fontSize: 16, lineHeight: "24px" })}
      </div>, <div style={{ borderBottom: "6px solid " + accent }}>{image("1 / 1", "8px 80px 0 0")}</div>), { padding: "5% 4% 2%" })}
    </>,
  },
  hotline: {
    font: serif, stories: "notes", radius: 26, accentFooter: true,
    hero: ({ kicker, accentText, band, cover, image, title, lead }) => <>
      {row(<>
        {cover && <div style={{ marginBottom: 22 }}>{image("2.25 / 1", "22px 22px 22px 0")}</div>}
        <div style={{ ...label, fontFamily: mono, marginBottom: 12 }}>{kicker}</div>
        {title(45, { fontWeight: 700 })}
      </>, { ...band, padding: "5% 6%" })}
      {row(lead({ fontFamily: serif, color: accentText, fontSize: 21 }), { padding: "5% 6% 1%" })}
    </>,
  },

  // Retail
  skein: {
    font: serif, stories: "menu", radius: 24,
    hero: ({ kicker, accent, accentText, image, pair, title, lead }) => <>
      {row(pair(<>
        <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title(44, { fontWeight: 700, fontStyle: "italic" })}
      </>, <div style={{ padding: 7, border: "2px dashed " + accent, borderRadius: "50%" }}>{image("1 / 1", "50%")}</div>, true),
      { padding: "6% 4% 4%", textAlign: "center" })}
      {stripes(repeat([accent, "#e78457", "#f5c68e", "#8fc4cf", "#405986"], 5), 9)}
      {row(lead({ fontSize: 20, fontFamily: serif }), { padding: "5% 7%", textAlign: "center" })}
    </>,
  },
  fret: {
    font: sans, stories: "index", radius: 4,
    hero: ({ kicker, accent, band, image, pair, title, lead }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, ...band, display: "inline-block", padding: "6px 12px", marginBottom: 16 }}>{kicker}</div>
        {title(46, { fontWeight: 900, textTransform: "uppercase", lineHeight: 1 })}
      </div>, image("4 / 5", "140px 140px 8px 8px")), { padding: "5% 4%" })}
      {row(lead(), { padding: "5% 6%", borderTop: "6px double " + accent })}
    </>,
  },

  // Food & drink
  frost: {
    font: sans, stories: "panels", radius: 28, accentFooter: true,
    hero: ({ kicker, band, accentText, image, pair, title, lead }) => <>
      {row(kicker, { ...label, ...band, textAlign: "center", letterSpacing: "4px", padding: "14px 6%" })}
      {row(pair(title(46, { color: accentText, fontWeight: 900, lineHeight: 1.02 }), image("1 / 1", "50% 50% 12px 50%"), true),
        { padding: "5% 4% 0", textAlign: "center" })}
      {row(lead({ fontWeight: 700 }), { padding: "5% 7%", textAlign: "center" })}
    </>,
  },
  bistro: {
    font: serif, stories: "menu", radius: 0,
    hero: ({ kicker, accentText, rule, cover, image, title, lead }) => row(<>
      <div style={{ ...label, color: accentText, borderTop: rule, borderBottom: rule, letterSpacing: "4px", padding: "12px 0", marginBottom: 22 }}>{kicker}</div>
      {title(46, { fontStyle: "italic" })}
      {cover && <div style={{ marginTop: 22 }}>{image("2.25 / 1", 0, "center 60%")}</div>}
      {lead({ marginTop: 22, fontFamily: serif, fontSize: 20 })}
    </>, { padding: "5% 7%", textAlign: "center" }),
  },

  // Wellness
  baseline: {
    font: sans, stories: "chapters", radius: 0, accentFooter: true,
    hero: ({ kicker, reverse, accentText, cover, image, title, lead }) => <>
      {row(kicker, { ...label, ...reverse, fontFamily: mono, padding: "15px 6%" })}
      {cover && row(image("2.4 / 1", 0, "center 55%"), { padding: "5% 6% 0" })}
      {row(<>
        {title(48, { color: accentText, fontWeight: 900, textTransform: "uppercase", fontStyle: "italic", lineHeight: 1 })}
        {lead({ marginTop: 18 })}
      </>, { padding: "4% 6% 2%" })}
    </>,
  },
  grove: {
    font: serif, stories: "center", radius: 26,
    hero: ({ kicker, accentText, cover, image, title, lead }) => row(<>
      {cover && <div style={{ maxWidth: 330, margin: "0 auto 24px" }}>{image("1.45 / 1", "120px 6px")}</div>}
      <div style={{ ...label, letterSpacing: "4px", color: accentText, marginBottom: 12 }}>{kicker}</div>
      {title(46)}
      {lead({ fontFamily: serif, fontSize: 20, marginTop: 18 })}
    </>, { padding: "6% 8% 1%", textAlign: "center" }),
  },

  // Travel & events
  aurora: {
    font: serif, stories: "notes", radius: 16,
    hero: ({ kicker, accentText, accent, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, letterSpacing: "4px", marginBottom: 16 }}><span aria-hidden="true">✧　</span>{kicker}<span aria-hidden="true">　✧</span></div>
        {title(48, { color: accentText })}
      </>, { padding: "6% 6% 4%", textAlign: "center" })}
      {cover && row(image("2.15 / 1"), { padding: 0 })}
      {stripes(["#7182ca", "#71cbc2", accent, "#8ac9f6", "#a48dec"], 6)}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 7% 2%", textAlign: "center" })}
    </>,
  },
  lantern: {
    font: serif, stories: "article", radius: 2,
    hero: ({ kicker, accentText, accent, pair, image, title, lead }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, fontFamily: mono, color: accentText, marginBottom: 16 }}>{kicker}</div>
        {title(44)}
        {lead({ marginTop: 18, fontFamily: serif })}
      </div>, image("3 / 4", "0 0 120px 120px"), true), { padding: "0 4% 5%", borderTop: "10px solid " + accent })}
    </>,
  },

  // Community
  stables: {
    font: serif, stories: "index", radius: 4,
    hero: ({ kicker, accent, rule, cover, image, title, lead }) => <>
      {row(kicker, { ...label, letterSpacing: "4px", textAlign: "center", padding: "20px 6%", borderBottom: rule })}
      {cover && row(<div style={{ padding: 6, border: "3px double " + accent }}>{image("2.15 / 1")}</div>, { padding: "5% 6% 0" })}
      {row(<>
        {title(46, { fontWeight: 700 })}
        {lead({ fontFamily: serif, fontSize: 20, marginTop: 16 })}
      </>, { padding: "4% 6% 5%" })}
    </>,
  },
  dunk: {
    font: sans, stories: "panels", radius: 12, accentFooter: true,
    hero: ({ kicker, band, accent, cover, image, title, lead }) => <>
      {row(kicker, { ...label, ...band, padding: "14px 6%", fontFamily: mono, letterSpacing: "3px" })}
      {cover && row(image("1.85 / 1", 0, "center 20%"), { padding: 0, borderBottom: "5px solid " + accent })}
      {row(<>
        {title(52, { textTransform: "uppercase", fontWeight: 900, fontStyle: "italic", lineHeight: 1 })}
        {lead({ marginTop: 18 })}
      </>, { padding: "5% 6%" })}
    </>,
  },

  // Travel & events
  crossing: {
    font: sans, stories: "index", radius: 0, accentFooter: true,
    hero: ({ kicker, band, cover, image, title, lead, accent, background }) => <>
      {row(kicker, { ...label, ...band, fontFamily: mono, letterSpacing: "3px", padding: "14px 6%" })}
      {cover && row(image("2 / 1", 0, "center 65%"), { padding: 0 })}
      {stripes(repeat([background, accent], 14), 9)}
      {row(<>
        {title(49, { textTransform: "uppercase", lineHeight: 1, fontWeight: 900 })}
        {lead({ marginTop: 18 })}
      </>, { padding: "6%" })}
    </>,
  },

  // Business
  meridian: {
    font: serif, stories: "index", radius: 4,
    hero: ({ kicker, accentText, rule, cover, image, title, lead }) => <>
      {row(kicker, { ...label, color: accentText, padding: "20px 6%", letterSpacing: "4px", textAlign: "center", borderBottom: rule })}
      {row(title(48), { padding: "5% 7%", textAlign: "center" })}
      {cover && row(image("2.5 / 1", "50% 50% 0 0", "center 60%"), { padding: 0 })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 6%", borderTop: rule })}
    </>,
  },
  syntax: {
    font: sans, stories: "panels", radius: 12, accentFooter: true,
    hero: ({ kicker, accent, reverse, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, ...reverse, fontFamily: mono, padding: "14px 5%", borderRadius: cover ? "12px 12px 0 0" : 12 }}>
          <span aria-hidden="true">[ ]　</span>{kicker}
        </div>
        {image("2.6 / 1", "0 0 12px 12px")}
      </>, { padding: "6% 6% 0" })}
      {row(<>
        {title(41, { fontFamily: mono, letterSpacing: "-0.06em" })}
        {lead({ marginTop: 20, borderLeft: "4px solid " + accent, paddingLeft: "4%" })}
      </>, { padding: "5% 6%" })}
    </>,
  },
  nib: {
    font: serif, stories: "article", radius: 0,
    hero: ({ kicker, accentText, accent, rule, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: accentText, padding: "14px 0", borderTop: rule, borderBottom: rule }}>{kicker}</div>
        {title(46, { fontStyle: "italic", marginTop: 22 })}
      </>, { padding: "5% 6% 0" })}
      {cover && row(image("2.8 / 1", 0, "center 74%"), { padding: "4% 6% 0" })}
      {row(lead({ fontFamily: serif, fontSize: 20, paddingLeft: "4%", borderLeft: "2px solid " + accent }), { padding: "5% 6%" })}
    </>,
  },

  // Editorial
  beam: {
    font: serif, stories: "menu", radius: 0,
    hero: ({ kicker, accent, accentText, background, cover, image, title, lead }) => <>
      {row(kicker, { ...label, color: accentText, padding: "22px 6%", textAlign: "center", letterSpacing: "4px" })}
      {stripes(repeat([background, accent, background], 16), 8)}
      {cover && row(image("2.3 / 1"), { padding: "10px 0" })}
      {stripes(repeat([background, accent, background], 16), 8)}
      {row(<>
        {title(46, { fontStyle: "italic" })}
        {lead({ marginTop: 16 })}
      </>, { padding: "6% 8%", textAlign: "center" })}
    </>,
  },
  eclipse: {
    font: serif, stories: "notes", radius: 22,
    hero: ({ kicker, accentText, pair, image, title, lead }) => <>
      {row(pair(<>
        <div style={{ ...label, fontFamily: mono, color: accentText, marginBottom: 18 }}>{kicker}</div>
        {title(42)}
      </>, image("1 / 1", "50%", "100% center"), true), { padding: "6% 4% 0", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 21, lineHeight: "30px" }), { padding: "5% 8% 2%", textAlign: "center" })}
    </>,
  },

  // Wellness
  iron: {
    font: sans, stories: "chapters", radius: 0, accentFooter: true,
    hero: ({ kicker, reverse, band, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, ...band, display: "inline-block", padding: "7px 12px", marginBottom: 18 }}>{kicker}</div>
        {title(52, { textTransform: "uppercase", lineHeight: 1, letterSpacing: "-0.05em", fontWeight: 900 })}
      </>, { ...reverse, padding: "6%" })}
      {cover && row(image("2.4 / 1"), { padding: 0 })}
      {row(lead({ fontWeight: 700 }), { ...band, padding: "5% 6%" })}
    </>,
  },
  sprint: {
    font: sans, stories: "index", radius: 6,
    hero: ({ kicker, band, accent, background, cover, image, title, lead }) => <>
      {cover && row(image("2.15 / 1", 0, "center 48%"), { padding: 0 })}
      {row(kicker, { ...band, ...label, fontStyle: "italic", padding: "14px 6%" })}
      {stripes([accent, accent, accent, background, accent, background, accent, background], 7)}
      {row(<>
        {title(50, { fontStyle: "italic", fontWeight: 900 })}
        {lead({ marginTop: 16 })}
      </>, { padding: "5% 6%" })}
    </>,
  },
  dusk: {
    font: serif, stories: "center", radius: 32,
    hero: ({ kicker, accentText, rule, cover, image, title, lead }) => <>
      {row(kicker, { ...label, color: accentText, letterSpacing: "4px", textAlign: "center", padding: "6% 6% 4%" })}
      {cover && row(<div style={{ padding: 7, border: rule, borderRadius: "180px 180px 0 0" }}>
        {image("1.9 / 1", "174px 174px 0 0")}
      </div>, { padding: "0 9%" })}
      {row(<>
        {title(47, { color: accentText })}
        {lead({ marginTop: 16, fontFamily: serif, fontSize: 20 })}
      </>, { padding: "5% 9% 2%", textAlign: "center" })}
    </>,
  },

  // Retail
  linen: {
    font: serif, stories: "center", radius: 2,
    hero: ({ kicker, rule, image, pair, title, lead }) => <>
      {row(pair(<>
        <div style={{ ...label, letterSpacing: "3px", marginBottom: 18 }}>{kicker}</div>
        {title(42, { fontStyle: "italic" })}
      </>, image("4 / 5", "130px 130px 0 0")), { padding: "6% 5%", borderBottom: rule, textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 9% 2%", textAlign: "center" })}
    </>,
  },
  cactus: {
    font: sans, stories: "panels", radius: 24,
    hero: ({ kicker, band, image, pair, title, lead }) => <>
      {row(pair(<>
        <div style={{ ...label, ...band, display: "inline-block", borderRadius: 22, padding: "7px 14px", marginBottom: 14 }}>{kicker}</div>
        {title(43, { fontWeight: 900 })}
      </>, image("1 / 1", "50% 50% 24px 24px"), true), { padding: "6% 4% 0", textAlign: "center" })}
      {row(lead(), { padding: "5% 7%", textAlign: "center" })}
    </>,
  },
  wreath: {
    font: serif, stories: "menu", radius: 14,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, letterSpacing: "3px", marginBottom: 14, color: accentText }}>{kicker}</div>
        {title(46)}
      </>, { padding: "6% 6% 4%", textAlign: "center", borderTop: "6px double " + accent })}
      {cover && row(image("2 / 1", 14), { padding: "0 6%" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "4% 8% 5%", textAlign: "center" })}
    </>,
  },

  // Food & drink
  parfait: {
    font: serif, stories: "center", radius: 30,
    hero: ({ kicker, band, cover, image, title, lead, accentText }) => <>
      {cover && row(image("2 / 1", "0 0 50% 50%", "center 45%"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, ...band, display: "inline-block", padding: "7px 16px", borderRadius: 30, marginBottom: 16 }}>{kicker}</div>
        {title(48, { color: accentText, fontWeight: 700, fontStyle: "italic" })}
        {lead({ marginTop: 16 })}
      </>, { padding: "5% 7% 2%", textAlign: "center" })}
    </>,
  },

  // Community
  clay: {
    font: serif, stories: "notes", radius: 16, accentFooter: true,
    hero: ({ kicker, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 15 }}>{kicker}</div>
        {title(48)}
      </>, { padding: "6% 6% 4%" })}
      {cover && row(image("2.1 / 1", "0 120px 120px 0", "center 65%"), { padding: "0 6% 0 0" })}
      {row(lead({ fontFamily: serif, fontSize: 21, lineHeight: "30px" }), { padding: "5% 6% 1%" })}
    </>,
  },
  floodlight: {
    font: sans, stories: "chapters", radius: 8, accentFooter: true,
    hero: ({ kicker, accent, band, cover, image, title, lead }) => <>
      {row(kicker, { ...label, ...band, fontFamily: mono, textAlign: "center", padding: "14px 6%" })}
      {cover && row(image("2 / 1", 0, "center 80%"), { padding: 0 })}
      {row(<>
        {title(48, { fontWeight: 900, letterSpacing: "-0.05em" })}
        {lead({ marginTop: 16 })}
      </>, { padding: "5% 6% 2%", borderTop: "3px solid " + accent })}
    </>,
  },

  // Home & garden
  seedbed: {
    font: serif, stories: "chapters", radius: 12,
    hero: ({ kicker, accentText, cover, image, title, lead, rule }) => <>
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: accentText, marginBottom: 12 }}>{kicker}</div>
        {title(46, { fontWeight: 700 })}
      </>, { padding: "6% 6% 4%" })}
      {cover && row(<div style={{ border: rule, padding: 6, borderRadius: 18 }}>
        {image("2.35 / 1", 12, "center 43%")}
      </div>, { padding: "0 6%" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 6% 1%" })}
    </>,
  },
  lounge: {
    font: sans, stories: "notes", radius: 0, accentFooter: true,
    hero: ({ kicker, band, accent, cover, image, title, lead }) => <>
      {cover && row(image("2 / 1", 0, "center 70%"), { padding: "0 0 0 6%", borderLeft: "12px solid " + accent })}
      {row(<>
        <div style={{ ...label, ...band, display: "inline-block", padding: "8px 14px", marginBottom: 16 }}>{kicker}</div>
        {title(49, { fontWeight: 700, letterSpacing: "-0.055em" })}
        {lead({ marginTop: 18 })}
      </>, { padding: "5% 6% 2%" })}
    </>,
  },
  aloe: {
    font: sans, stories: "center", radius: 28,
    hero: ({ kicker, accentText, title, lead, pair, image, rule }) => <>
      {row(pair(<>
        <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 18 }}>{kicker}</div>
        {title(42, { fontFamily: serif, fontStyle: "italic", fontWeight: 400 })}
      </>, <div style={{ border: rule, borderRadius: "50%", padding: 7 }}>{image("1 / 1", "50%")}</div>),
      { padding: "6% 5% 0", textAlign: "center" })}
      {row(lead(), { padding: "5% 8% 2%", textAlign: "center" })}
    </>,
  },

  // Arts & culture
  ruins: {
    font: serif, stories: "article", radius: 0,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {cover && row(image("2.1 / 1", 0, "center 65%"), { padding: 0, borderBottom: "6px double " + accent })}
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 18, letterSpacing: "4px" }}>{kicker}</div>
        {title(50)}
        {lead({ fontFamily: serif, fontSize: 21, lineHeight: "30px", marginTop: 20 })}
      </>, { padding: "6%" })}
    </>,
  },
  marble: {
    font: serif, stories: "menu", radius: 6,
    hero: ({ kicker, accentText, rule, pair, image, title, lead }) => <>
      {row(kicker, { ...label, color: accentText, letterSpacing: "4px", textAlign: "center", padding: "20px 6%", borderBottom: rule })}
      {row(pair(title(42), image("1 / 1", "50% 50% 0 0"), true), { padding: "5% 4% 0", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { textAlign: "center", padding: "4% 8% 5%" })}
    </>,
  },
  swirl: {
    font: sans, stories: "panels", radius: 24, accentFooter: true,
    hero: ({ kicker, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title(48, { fontWeight: 900, fontStyle: "italic" })}
      </>, { padding: "6% 6% 4%" })}
      {cover && row(image("2.65 / 1", "100px 0 100px 0"), { padding: 0 })}
      {row(lead(), { padding: "5% 6%" })}
    </>,
  },

  // Learning
  pasture: {
    font: serif, stories: "index", radius: 8, accentFooter: true,
    hero: ({ kicker, band, cover, image, title, lead }) => <>
      {row(kicker, { ...label, ...band, letterSpacing: "3px", padding: "14px 6%", textAlign: "center" })}
      {cover && row(image("2.15 / 1", "0 0 48px 48px", "center 45%"), { padding: 0 })}
      {row(<>
        {title(46, { fontWeight: 700 })}
        {lead({ marginTop: 18, fontFamily: serif, fontSize: 20 })}
      </>, { padding: "5% 7%", textAlign: "center" })}
    </>,
  },
  spark: {
    font: sans, stories: "chapters", radius: 16,
    hero: ({ kicker, accentText, pair, image, title, lead, band }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, color: accentText, fontFamily: mono, marginBottom: 16 }}>{kicker}</div>
        {title(42, { fontWeight: 900 })}
      </div>, image("1 / 1", "50% 50% 16px 16px")), { padding: "5% 4%" })}
      {row(lead(), { ...band, padding: "4% 6%" })}
    </>,
  },
  teddy: {
    font: serif, stories: "panels", radius: 22,
    hero: ({ kicker, accent, accentText, image, title, lead, pair }) => <>
      {row(pair(<>
        <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
        {title(41, { fontWeight: 700, fontStyle: "italic" })}
      </>, <div style={{ border: "2px dashed " + accent, padding: 8, borderRadius: 36 }}>
        {image("1 / 1", 28)}
      </div>, true), { padding: "6% 4% 0", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 8%", textAlign: "center" })}
    </>,
  },

  // Celebrations
  jubilee: {
    font: sans, stories: "center", radius: 30,
    hero: ({ kicker, accent, background, band, cover, image, title, lead }) => <>
      {cover && row(image("3 / 1"), { padding: 0 })}
      {stripes(repeat([accent, background], 12), 8, 2)}
      {row(<>
        <div style={{ ...label, ...band, display: "inline-block", padding: "6px 16px", borderRadius: 30, marginBottom: 18 }}>{kicker}</div>
        {title(50, { fontWeight: 900, lineHeight: 1.02 })}
        {lead({ marginTop: 18 })}
      </>, { textAlign: "center", padding: "6% 7% 2%" })}
    </>,
  },
  ganache: {
    font: serif, stories: "menu", radius: 18,
    hero: ({ kicker, accentText, cover, image, title, lead, rule }) => <>
      {row(<>
        <div style={{ ...label, letterSpacing: "4px", marginBottom: 14 }}>{kicker}</div>
        {title(48, { fontStyle: "italic", color: accentText })}
      </>, { textAlign: "center", padding: "6% 6% 4%" })}
      {cover && row(<div style={{ border: rule, borderRadius: 24, padding: 6 }}>
        {image("2.25 / 1", 18, "center 48%")}
      </div>, { padding: "0 7%" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "4% 8% 5%", textAlign: "center" })}
    </>,
  },
  burst: {
    font: sans, stories: "index", radius: 0, accentFooter: true,
    hero: ({ kicker, band, cover, image, title, lead, accentText }) => <>
      {row(kicker, { ...label, ...band, padding: "15px 6%", letterSpacing: "3px", fontFamily: mono })}
      {cover && row(image("2.35 / 1", 0, "center 32%"), { padding: 0 })}
      {row(<>
        {title(49, { color: accentText, fontWeight: 900, textTransform: "uppercase", lineHeight: 1 })}
        {lead({ marginTop: 18 })}
      </>, { padding: "5% 6%" })}
    </>,
  },

  // Wildlife
  stripes: {
    font: sans, stories: "notes", radius: 0,
    hero: ({ kicker, text, accent, background, cover, image, title, lead }) => <>
      {stripes(repeat([text, background, text, text, background, accent], 7), 14)}
      {row(<>
        <div style={{ ...label, fontFamily: mono, marginBottom: 12 }}>{kicker}</div>
        {title(48, { fontWeight: 900 })}
      </>, { padding: "5% 6% 4%" })}
      {cover && row(image("2.3 / 1", 0, "center 40%"), { padding: 0 })}
      {row(lead(), { padding: "5% 6% 2%" })}
    </>,
  },
  flamingo: {
    font: serif, stories: "center", radius: 24,
    hero: ({ kicker, accentText, title, lead, image, pair }) => <>
      {row(pair(<>
        <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 16 }}>{kicker}</div>
        {title(43, { fontStyle: "italic", fontWeight: 700 })}
      </>, image("4 / 5", "140px 140px 140px 12px"), true), { padding: "6% 4% 0", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "4% 8% 2%", textAlign: "center" })}
    </>,
  },
  octopus: {
    font: sans, stories: "panels", radius: 22,
    hero: ({ kicker, accentText, cover, image, title, lead, rule }) => <>
      {row(kicker, { ...label, color: accentText, padding: "18px 6%", borderBottom: rule, fontFamily: mono, letterSpacing: "3px" })}
      {cover && row(image("2.2 / 1", "0 0 100px 0", "center 42%"), { padding: "0 6% 0 0" })}
      {row(<>
        {title(47, { letterSpacing: "-0.05em" })}
        {lead({ marginTop: 16 })}
      </>, { padding: "5% 6%" })}
    </>,
  },

  // Local services
  latch: {
    font: sans, stories: "index", radius: 6, accentFooter: true,
    hero: ({ kicker, band, image, pair, title, lead, rule }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, ...band, display: "inline-block", padding: "6px 12px", marginBottom: 18 }}>{kicker}</div>
        {title(41, { fontWeight: 900 })}
      </div>, image("1 / 1", "6px 60px 6px 6px")), { padding: "5% 4%", borderBottom: rule })}
      {row(lead(), { padding: "4% 6%" })}
    </>,
  },
  gleam: {
    font: serif, stories: "panels", radius: 4,
    hero: ({ kicker, accentText, cover, image, title, lead, rule }) => <>
      {row(kicker, { ...label, letterSpacing: "4px", color: accentText, textAlign: "center", padding: "20px 6%" })}
      {cover && row(image("2.1 / 1", 0, "center 62%"), { padding: 0, borderBottom: rule, borderTop: rule })}
      {row(<>
        {title(48)}
        {lead({ fontFamily: serif, fontSize: 20, marginTop: 16 })}
      </>, { padding: "5% 7%", textAlign: "center" })}
    </>,
  },
  skimmer: {
    font: sans, stories: "chapters", radius: 24, accentFooter: true,
    hero: ({ kicker, accentText, cover, image, title, lead, band }) => <>
      {row(<>
        <div style={{ ...label, marginBottom: 14, color: accentText }}>{kicker}</div>
        {title(46, { fontWeight: 900 })}
      </>, { padding: "6% 6% 4%" })}
      {cover && row(image("2.45 / 1", "80px 0 0 0", "center 74%"), { padding: "0 0 0 6%" })}
      {row(lead(), { ...band, padding: "5% 6%" })}
    </>,
  },

  // Earth science
  ridge: {
    font: serif, stories: "article", radius: 0, accentFooter: true,
    hero: ({ kicker, accentText, cover, image, title, lead }) => <>
      {cover && row(image("2.25 / 1", 0, "center 56%"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, fontFamily: mono, letterSpacing: "3px", color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title(50, { fontStyle: "italic" })}
        {lead({ fontFamily: serif, fontSize: 21, lineHeight: "30px", marginTop: 18 })}
      </>, { padding: "6%" })}
    </>,
  },
  moraine: {
    font: serif, stories: "index", radius: 0,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 16, letterSpacing: "4px" }}>{kicker}</div>
        {title(47)}
      </>, { padding: "6% 7% 4%", textAlign: "center" })}
      {cover && row(image("2.3 / 1"), { padding: "0 6%" })}
      {row(lead({ borderLeft: "3px solid " + accent, paddingLeft: "4%" }), { padding: "5% 6%" })}
    </>,
  },
  cascade: {
    font: sans, stories: "notes", radius: 18,
    hero: ({ kicker, reverse, image, pair, title, lead }) => <>
      {row(kicker, { ...label, ...reverse, fontFamily: mono, padding: "14px 6%", letterSpacing: "3px" })}
      {row(pair(<div style={{ textAlign: "left" }}>
        {title(40, { fontWeight: 900 })}
        {lead({ marginTop: 16, fontSize: 16, lineHeight: "25px" })}
      </div>, image("4 / 5", "0 0 130px 130px"), true), { padding: "0 4% 3%" })}
    </>,
  },

  // Seasons
  snowfall: {
    font: serif, stories: "center", radius: 16,
    hero: ({ kicker, accentText, cover, image, title, lead, rule }) => <>
      {row(<>
        <span aria-hidden="true">✳　</span>{kicker}<span aria-hidden="true">　✳</span>
      </>, { ...label, color: accentText, padding: "20px 6%", textAlign: "center", borderBottom: rule })}
      {cover && row(image("2.5 / 1", 0, "center 62%"), { padding: 0 })}
      {row(<>
        {title(49, { fontStyle: "italic" })}
        {lead({ marginTop: 16, fontFamily: serif, fontSize: 20 })}
      </>, { padding: "5% 8% 2%", textAlign: "center" })}
    </>,
  },
  russet: {
    font: serif, stories: "notes", radius: 8, accentFooter: true,
    hero: ({ kicker, band, cover, image, title, lead, accentText }) => <>
      {row(kicker, { ...label, ...band, padding: "14px 6%", letterSpacing: "3px" })}
      {row(title(48, { color: accentText, fontWeight: 700 }), { padding: "5% 6% 4%" })}
      {cover && row(image("2.55 / 1", "0 60px 60px 0", "center 54%"), { padding: "0 6% 0 0" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 6% 1%" })}
    </>,
  },
  sakura: {
    font: serif, stories: "menu", radius: 28,
    hero: ({ kicker, accentText, rule, image, pair, title, lead }) => <>
      {row(pair(<>
        <div style={{ ...label, letterSpacing: "3px", color: accentText, marginBottom: 16 }}>{kicker}</div>
        {title(43, { fontStyle: "italic" })}
      </>, <div style={{ borderRadius: "50%", padding: 6, border: rule }}>{image("1 / 1", "50%")}</div>, true),
      { padding: "6% 4% 0", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "4% 8% 5%", textAlign: "center" })}
    </>,
  },

  // Work life
  brew: {
    font: sans, stories: "chapters", radius: 12,
    hero: ({ kicker, band, cover, image, title, lead }) => <>
      {cover && row(image("2.6 / 1", 0, "center 55%"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, ...band, padding: "7px 14px", borderRadius: 22, display: "inline-block", marginBottom: 16 }}>{kicker}</div>
        {title(47, { fontFamily: serif, fontWeight: 400 })}
        {lead({ marginTop: 18 })}
      </>, { padding: "5% 6% 2%" })}
    </>,
  },
  remote: {
    font: sans, stories: "panels", radius: 14, accentFooter: true,
    hero: ({ kicker, band, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, ...band, fontFamily: mono, padding: "12px 5%", borderRadius: cover ? "14px 14px 0 0" : 14 }}>
          <span aria-hidden="true">● ● ●　</span>{kicker}
        </div>
        {image("2.5 / 1", "0 0 14px 14px")}
      </>, { padding: "6% 6% 0" })}
      {row(<>
        {title(46, { letterSpacing: "-0.05em" })}
        {lead({ marginTop: 16 })}
      </>, { padding: "5% 6%" })}
    </>,
  },
  hush: {
    font: serif, stories: "article", radius: 2,
    hero: ({ kicker, accentText, image, title, pair, lead, rule }) => <>
      {row(pair(<>
        <div style={{ ...label, color: accentText, padding: "14px 0", borderTop: rule, borderBottom: rule, marginBottom: 22 }}>{kicker}</div>
        {title(43)}
      </>, image("4 / 5", "130px 130px 2px 2px")), { padding: "6% 5% 0", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 21, lineHeight: "30px" }), { padding: "5% 6%" })}
    </>,
  },

  // Pastimes
  putt: {
    font: serif, stories: "index", radius: 0,
    hero: ({ kicker, reverse, cover, image, title, lead, accent }) => <>
      {row(kicker, { ...label, ...reverse, padding: "15px 6%", letterSpacing: "4px", textAlign: "center" })}
      {row(title(48, { fontWeight: 700, fontStyle: "italic" }), { padding: "5% 6% 4%", textAlign: "center" })}
      {cover && row(image("2.4 / 1", 0, "center 55%"), { padding: 0, borderBottom: "6px double " + accent })}
      {row(lead(), { padding: "5% 7%", textAlign: "center" })}
    </>,
  },
  scuba: {
    font: sans, stories: "notes", radius: 26, accentFooter: true,
    hero: ({ kicker, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, color: accentText, fontFamily: mono, letterSpacing: "3px", marginBottom: 14 }}>{kicker}</div>
        {title(48, { fontWeight: 900 })}
      </>, { padding: "6% 6% 4%" })}
      {cover && row(image("2.25 / 1", "100px 0 100px 0", "center 42%"), { padding: 0 })}
      {row(lead(), { padding: "5% 6% 1%" })}
    </>,
  },
  remix: {
    font: sans, stories: "chapters", radius: 0, accentFooter: true,
    hero: ({ kicker, band, accent, background, text, cover, image, title, lead }) => <>
      {cover && row(image("2.35 / 1", 0, "center 65%"), { padding: 0 })}
      {stripes(repeat([accent, background, text, background, background], 12), 7, 2)}
      {row(kicker, { ...label, ...band, padding: "12px 6%", fontFamily: mono, letterSpacing: "3px" })}
      {row(<>
        {title(50, { lineHeight: 1, fontStyle: "italic", textTransform: "uppercase", fontWeight: 900 })}
        {lead({ marginTop: 18 })}
      </>, { padding: "5% 6% 1%" })}
    </>,
  },
} as const satisfies Record<string, Layout>;
