import React from "react";
import { label, mono, row, sans, serif } from "./newsletterCover";
import type { Layout } from "./newsletterLifestyle";
import { repeat, stripes } from "./newsletterSpecialty";

// Photo-led themes. Each one still reads well when the cover is missing.
export const photographicStyles = {
  // Editorial
  facade: {
    font: sans, stories: "article", radius: 0,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {cover && row(image("1.7 / 1"), { padding: "0 0 0 18%" })}
      {row(<div style={{ borderLeft: "14px solid " + accent, paddingLeft: "5%" }}>
        <div style={{ ...label, color: accentText, letterSpacing: "4px", marginBottom: 18 }}>{kicker}</div>
        {title(54, { fontWeight: 700, letterSpacing: "-0.06em", lineHeight: 1 })}
      </div>, { padding: "6% 6% 4%" })}
      {row(lead(), { padding: "2% 6% 6% 18%" })}
    </>,
  },
  vanitas: {
    font: serif, stories: "menu", radius: 0,
    hero: ({ kicker, accent, accentText, rule, cover, image, title, lead }) => row(<>
      <div style={{ ...label, color: accentText, letterSpacing: "4px", marginBottom: 24 }}>{kicker}</div>
      {cover && <div style={{ maxWidth: 340, margin: "0 auto 28px", padding: 10, border: "6px double " + accent }}>
        {image("4 / 5")}
      </div>}
      {title(48, { fontStyle: "italic" })}
      <div aria-hidden="true" style={{ width: 60, margin: "22px auto", borderTop: rule }}/>
      {lead({ fontFamily: serif, fontSize: 20 })}
    </>, { padding: "6% 8%", textAlign: "center" }),
  },

  // Business
  creamery: {
    font: serif, stories: "notes", radius: 6, accentFooter: true,
    hero: ({ kicker, band, cover, image, title, lead }) => <>
      {cover && row(image("1.9 / 1", 0, "center 40%"), { padding: 0 })}
      {row(kicker, { ...label, ...band, letterSpacing: "3px", padding: "14px 6%", textAlign: "center" })}
      {row(<>
        {title(48, { fontWeight: 700 })}
        {lead({ marginTop: 18, fontFamily: serif, fontSize: 20 })}
      </>, { padding: "6% 7% 4%", textAlign: "center" })}
    </>,
  },
  homebase: {
    font: sans, stories: "panels", radius: 14,
    hero: ({ kicker, accent, text, band, cover, image, title, lead }) => <>
      {row(<>
        <span style={{ ...label, ...band, display: "inline-block", borderRadius: 20, padding: "6px 14px", marginBottom: 20 }}>{kicker}</span>
        {title(46)}
        {lead({ marginTop: 16 })}
      </>, { padding: "7% 6% 5%" })}
      {/* A browser window, drawn with borders so it survives without images. */}
      {cover && row(<div style={{ border: "2px solid " + text, borderRadius: 14, overflow: "hidden" }}>
        <div aria-hidden="true" style={{ padding: "6px 14px", borderBottom: "2px solid " + text, color: accent, fontSize: 18, lineHeight: "20px", letterSpacing: 4 }}>●●●</div>
        {image("2 / 1", "0 0 12px 12px")}
      </div>, { padding: "0 6% 6%" })}
    </>,
  },

  // Retail
  ribbon: {
    font: serif, stories: "center", radius: 30,
    hero: ({ kicker, accentText, image, pair, title, lead }) => <>
      {stripes(["#d9a632"], 8)}
      {row(pair(<>
        <div style={{ ...label, color: accentText, marginBottom: 16 }}>{kicker}</div>
        {title(45, { fontWeight: 700, fontStyle: "italic" })}
      </>, <div style={{ padding: 8, border: "2px solid #d9a632" }}>{image("1 / 1")}</div>), { padding: "7% 4% 5%", textAlign: "center" })}
      {stripes(["#d9a632"], 8)}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "6% 8% 2%", textAlign: "center" })}
    </>,
  },
  brickyard: {
    font: sans, stories: "chapters", radius: 6, accentFooter: true,
    hero: ({ kicker, accent, band, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
        {title(52, { fontFamily: "'Arial Black', Arial, sans-serif", fontWeight: 900, lineHeight: 1 })}
      </>, { ...band, padding: "6%" })}
      {stripes(repeat([accent, "#ffcf24", "#1f66c1", "#2e9a4c"], 3), 22)}
      {cover && row(image("2 / 1"), { padding: 0 })}
      {stripes(repeat(["#1f66c1", "#2e9a4c", accent, "#ffcf24"], 3), 22)}
      {row(lead({ fontWeight: 700 }), { padding: "5% 6% 2%" })}
    </>,
  },

  // Food & drink
  torte: {
    font: serif, stories: "menu", radius: 28,
    hero: ({ kicker, accentText, reverse, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, letterSpacing: "4px", marginBottom: 16 }}>{kicker}</div>
        {title(50, { fontStyle: "italic" })}
      </>, { ...reverse, padding: "7% 7% 6%", textAlign: "center" })}
      {cover && row(image("1.7 / 1", "0 0 50% 50% / 0 0 18% 18%", "center 60%"), { padding: 0 })}
      {row(lead({ fontFamily: serif, fontSize: 21, color: accentText }), { padding: "5% 8% 3%", textAlign: "center" })}
    </>,
  },
  clementine: {
    font: sans, stories: "notes", radius: 40, accentFooter: true,
    hero: ({ kicker, band, image, pair, title, lead }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, marginBottom: 16 }}>{kicker}</div>
        {title(46, { fontWeight: 900, lineHeight: 1 })}
      </div>, image("1 / 1", "50%", "60% center"), true), { ...band, padding: "6% 4%" })}
      {row(lead({ fontSize: 20, lineHeight: "30px" }), { padding: "6% 7% 3%" })}
    </>,
  },

  // Wellness
  reef: {
    font: sans, stories: "index", radius: 10, accentFooter: true,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {cover && row(image("1.6 / 1", "0 0 120px 0"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: accentText, letterSpacing: "3px", marginBottom: 14 }}>{kicker}</div>
        {title(50, { fontWeight: 900 })}
        <div style={{ borderLeft: "5px solid " + accent, paddingLeft: "4%", marginTop: 22 }}>{lead()}</div>
      </>, { padding: "6% 6% 5%" })}
    </>,
  },
  fairway: {
    font: serif, stories: "index", radius: 2,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {row(kicker, { ...label, color: accentText, letterSpacing: "4px", textAlign: "center", padding: "20px 6%", borderTop: "10px solid " + accent })}
      {row(title(48), { padding: "0 7% 5%", textAlign: "center" })}
      {cover && row(image("2 / 1", 0, "center 70%"), { padding: "0 6%" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 6%" })}
    </>,
  },

  // Travel & events
  colosseum: {
    font: serif, stories: "chapters", radius: 0,
    hero: ({ kicker, accent, text, reverse, cover, image, title, lead }) => <>
      {cover && row(image("1.8 / 1"), { padding: 0 })}
      {stripes(repeat([accent, text], 12), 10)}
      {row(<>
        <div style={{ ...label, letterSpacing: "4px", marginBottom: 14 }}>{kicker}</div>
        {title(46, { textTransform: "uppercase", letterSpacing: "0.02em" })}
      </>, { ...reverse, padding: "6%", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "6% 7% 2%" })}
    </>,
  },
  arctic: {
    font: sans, stories: "article", radius: 60,
    hero: ({ kicker, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, color: accentText, letterSpacing: "5px", marginBottom: 20 }}>{kicker}</div>
        {title(52, { fontWeight: 300, letterSpacing: "-0.05em" })}
      </>, { padding: "9% 7% 6%" })}
      {cover && row(image("1.9 / 1", "60px 0 0 60px", "center 35%"), { padding: "0 0 0 7%" })}
      {row(lead({ fontSize: 19, lineHeight: "30px" }), { padding: "6% 7%" })}
    </>,
  },
  skyrocket: {
    font: sans, stories: "panels", radius: 18, accentFooter: true,
    hero: ({ kicker, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 16 }}>
          {kicker}
        </div>
        {title(54, { fontWeight: 900, textTransform: "uppercase", lineHeight: 1 })}
      </>, { padding: "7% 6% 5%", textAlign: "center" })}
      {cover && row(image("1.7 / 1"), { padding: 0 })}
      {stripes(["#ff7a9a", "#ffd166", "#7bdff2", "#b79cff"], 7)}
      {row(lead(), { padding: "6% 8% 5%", textAlign: "center" })}
    </>,
  },

  // Community
  fetch: {
    font: sans, stories: "center", radius: 34,
    hero: ({ kicker, accent, band, cover, image, title, lead }) => <>
      {cover && row(<div style={{ border: "8px solid " + accent, borderRadius: 48 }}>{image("1.8 / 1", 38)}</div>, { padding: "5% 5% 0" })}
      {row(<>
        <span style={{ ...label, ...band, display: "inline-block", borderRadius: 20, padding: "7px 16px", marginBottom: 18 }}>{kicker}</span>
        {title(50, { fontWeight: 900 })}
        {lead({ marginTop: 16 })}
      </>, { padding: "5% 7% 3%", textAlign: "center" })}
    </>,
  },
  splatter: {
    font: sans, stories: "notes", radius: 20, accentFooter: true,
    hero: ({ kicker, accentText, image, pair, title, lead }) => <>
      {stripes(["#ff5c39", "#ffc21f", "#2fb673", "#27a4dd", "#7a4fd0", "#e5267e"], 16)}
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, color: accentText, marginBottom: 16 }}>{kicker}</div>
        {title(47, { fontWeight: 900, lineHeight: 1 })}
        {lead({ marginTop: 18, fontSize: 17, lineHeight: "26px" })}
      </div>, image("4 / 5", "90px 20px 90px 20px")), { padding: "6% 4% 3%" })}
    </>,
  },
} as const satisfies Record<string, Layout>;
