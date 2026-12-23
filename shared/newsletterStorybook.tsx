import React from "react";
import { label, mono, row, sans, serif } from "./newsletterCover";
import { art, opening } from "./newsletterIllustrated";
import type { Layout } from "./newsletterLifestyle";
import { repeat, stripes } from "./newsletterSpecialty";

// Vector-led themes. The illustration carries the design; a cover photo stays optional.
export const storybookStyles = {
  // Editorial
  postmark: {
    font: serif, stories: "article", radius: 4,
    hero: parts => <>
      {row(art("postmark"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: parts.accentText, display: "inline-block", border: "2px solid " + parts.accent,
          borderRadius: 4, padding: "6px 12px", marginBottom: 20 }}>{parts.kicker}</div>
        {parts.title(47, { fontStyle: "italic" })}
      </>, { padding: "6% 7% 0" })}
      {opening(parts, 4, { fontFamily: serif, fontSize: 20 })}
    </>,
  },
  bauhaus: {
    font: sans, stories: "index", radius: 0,
    hero: parts => <>
      {row(art("bauhaus"), { padding: 0 })}
      {row(<>
        {parts.title(56, { fontWeight: 900, letterSpacing: "-0.06em", lineHeight: 0.98 })}
        <div style={{ ...label, marginTop: 20 }}>{parts.kicker}</div>
      </>, { padding: "6% 6% 4%", borderBottom: "10px solid " + parts.text })}
      {opening(parts, 0)}
    </>,
  },

  // Business
  chatter: {
    font: sans, stories: "panels", radius: 22, accentFooter: true,
    hero: parts => <>
      {row(<div style={{ ...parts.band, borderRadius: "28px 28px 28px 0", padding: "6%" }}>
        <div style={{ ...label, marginBottom: 12 }}>{parts.kicker}</div>
        {parts.title(46)}
      </div>, { padding: "6% 12% 4% 6%" })}
      {row(art("chatter"), { padding: 0 })}
      {opening(parts, "28px 28px 0 28px")}
    </>,
  },
  corkboard: {
    font: sans, stories: "chapters", radius: 2, accentFooter: true,
    hero: parts => <>
      {row(art("corkboard"), { padding: 0 })}
      {row(<div style={{ ...parts.band, padding: "6%" }}>
        <div style={{ ...label, fontFamily: mono, marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(44, { fontWeight: 700 })}
      </div>, { padding: "5% 6% 0" })}
      {opening(parts, 2)}
    </>,
  },
  transit: {
    font: sans, stories: "index", radius: 20,
    hero: parts => <>
      {row(<>
        <span aria-hidden="true" style={{ display: "inline-block", width: 14, height: 14, border: "5px solid " + parts.accent,
          borderRadius: "50%", marginRight: 12, verticalAlign: "middle" }}/>
        {parts.kicker}
      </>, { ...label, ...parts.reverse, padding: "16px 6%" })}
      {row(parts.title(48, { fontWeight: 700 }), { padding: "6% 6% 5%" })}
      {row(art("transit"), { padding: 0, borderTop: "6px solid " + parts.accent })}
      {opening(parts, 20)}
    </>,
  },

  // Retail
  mixtape: {
    font: sans, stories: "chapters", radius: 6,
    hero: parts => <>
      {row(art("mixtape"), { padding: 0 })}
      {stripes(["#e8703a"], 8)}
      {stripes(["#c9402e"], 8)}
      {stripes(["#33204a"], 8)}
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: parts.accentText, marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(50, { fontWeight: 900, fontStyle: "italic", lineHeight: 1 })}
      </>, { padding: "6% 6% 0" })}
      {opening(parts, 6)}
    </>,
  },
  clothesline: {
    font: serif, stories: "center", radius: 24,
    hero: parts => <>
      {row(<>
        <div style={{ ...label, color: parts.accentText, letterSpacing: "3px", marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(48, { fontWeight: 700 })}
      </>, { padding: "7% 7% 5%", textAlign: "center" })}
      {row(art("clothesline"), { padding: 0 })}
      {opening(parts, 24, { textAlign: "center", fontFamily: serif, fontSize: 20 })}
    </>,
  },

  // Food & drink
  lemonade: {
    font: sans, stories: "center", radius: 30,
    hero: parts => <>
      {stripes(repeat([parts.accent, "#ffffff"], 8), 26)}
      {row(<>
        <div style={{ ...label, marginBottom: 12 }}>{parts.kicker}</div>
        {parts.title(52, { fontWeight: 900, lineHeight: 1 })}
      </>, { padding: "6% 7% 3%", textAlign: "center" })}
      {row(art("lemonade"), { padding: 0 })}
      {opening(parts, 30, { textAlign: "center" })}
    </>,
  },
  diner: {
    font: sans, stories: "menu", radius: 10,
    hero: parts => <>
      {row(art("diner"), { padding: 0 })}
      {stripes(repeat([parts.accent, "#ffffff"], 12), 14, 2)}
      {row(<>
        <div style={{ ...label, ...parts.band, display: "inline-block", borderRadius: 20, padding: "6px 16px", marginBottom: 16 }}>{parts.kicker}</div>
        {parts.title(50, { fontWeight: 900, fontStyle: "italic", color: parts.accentText })}
      </>, { padding: "6% 7% 0", textAlign: "center" })}
      {opening(parts, 10, { textAlign: "center" })}
    </>,
  },

  // Wellness
  bamboo: {
    font: serif, stories: "notes", radius: 18,
    hero: parts => <>
      {row(art("bamboo", { borderRadius: 24 }), { padding: "5% 5% 0" })}
      {row(<>
        <div style={{ ...label, color: parts.accentText, letterSpacing: "4px", marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(46)}
      </>, { padding: "5% 7% 0" })}
      {opening(parts, 18, { fontFamily: serif, fontSize: 20 })}
    </>,
  },
  drizzle: {
    font: serif, stories: "article", radius: 28,
    hero: parts => <>
      {row(parts.kicker, { ...label, color: parts.accentText, letterSpacing: "3px", padding: "26px 7% 0" })}
      {row(parts.title(48, { fontStyle: "italic" }), { padding: "3% 7% 5%" })}
      {row(art("drizzle"), { padding: 0 })}
      {opening(parts, 28, { fontFamily: serif, fontSize: 20 })}
    </>,
  },

  // Travel & events
  lighthouse: {
    font: serif, stories: "index", radius: 4,
    hero: parts => <>
      {row(art("lighthouse"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, letterSpacing: "4px", marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(46)}
      </>, { ...parts.reverse, padding: "6%", textAlign: "center" })}
      {stripes(repeat([parts.accent, "#ffffff"], 5), 12)}
      {opening(parts, 4, { fontFamily: serif, fontSize: 20, textAlign: "center" })}
    </>,
  },
  bazaar: {
    font: sans, stories: "panels", radius: 16, accentFooter: true,
    hero: parts => <>
      {row(<>
        <div style={{ ...label, color: parts.accentText, letterSpacing: "4px", marginBottom: 16 }}>{parts.kicker}</div>
        {parts.title(52, { fontWeight: 900, lineHeight: 1 })}
      </>, { padding: "7% 6% 4%", textAlign: "center" })}
      {row(art("bazaar"), { padding: 0 })}
      {opening(parts, 16, { textAlign: "center" })}
    </>,
  },

  // Community
  alumni: {
    font: serif, stories: "menu", radius: 0,
    hero: parts => <>
      {row(art("alumni"), { padding: 0 })}
      {row(<div style={{ border: "4px double " + parts.accent, padding: "6%" }}>
        <div style={{ ...label, color: parts.accentText, letterSpacing: "3px", marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(45, { fontWeight: 700 })}
      </div>, { padding: "6% 6% 0", textAlign: "center" })}
      {opening(parts, 0, { fontFamily: serif, fontSize: 20, textAlign: "center" })}
    </>,
  },
  ninepin: {
    font: sans, stories: "chapters", radius: 24, accentFooter: true,
    hero: parts => <>
      {row(art("ninepin"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, marginBottom: 12 }}>{parts.kicker}</div>
        {parts.title(56, { fontWeight: 900, fontStyle: "italic", textTransform: "uppercase", lineHeight: 0.98 })}
      </>, { ...parts.band, padding: "5% 6%" })}
      {opening(parts, 24)}
    </>,
  },

  // Engineering
  pulley: {
    font: sans, stories: "chapters", radius: 0, accentFooter: true,
    hero: p => <>
      {row(<>
        <div style={{ ...label, fontFamily: mono, marginBottom: 14 }}>{p.kicker}</div>
        {p.title(48, { fontWeight: 900, textTransform: "uppercase", lineHeight: 1 })}
      </>, { padding: "6% 6% 0" })}
      {row(art("pulley"), { padding: 0 })}
      {stripes(repeat([p.text, p.accent, p.accent], 14), 8)}
      {opening(p, 0)}
    </>,
  },
  piston: {
    font: serif, stories: "index", radius: 4,
    hero: p => <>
      {row(p.kicker, { ...label, ...p.reverse, letterSpacing: "4px", padding: "15px 6%", textAlign: "center" })}
      {row(art("piston"), { padding: 0 })}
      {row(p.title(46, { fontWeight: 700 }), { textAlign: "center", padding: "5% 6% 0" })}
      {opening(p, 4, { fontFamily: serif, fontSize: 20, textAlign: "center" })}
    </>,
  },
  booster: {
    font: sans, stories: "panels", radius: 16, accentFooter: true,
    hero: p => <>
      {row(art("booster"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: p.accentText, marginBottom: 16, letterSpacing: "3px" }}>{p.kicker}</div>
        {p.title(48, { fontWeight: 900, fontStyle: "italic" })}
      </>, { padding: "5% 6% 0" })}
      {opening(p, 16)}
    </>,
  },

  // Weather
  swell: {
    font: serif, stories: "notes", radius: 0,
    hero: p => <>
      {row(<>
        <div style={{ ...label, color: p.accentText, fontFamily: mono, marginBottom: 16 }}>{p.kicker}</div>
        {p.title(48)}
      </>, { textAlign: "center", padding: "6% 7% 4%" })}
      {row(art("swell"), { padding: 0, borderBottom: "6px double " + p.accent })}
      {opening(p, 0, { fontFamily: serif, fontSize: 20 })}
    </>,
  },
  rainbow: {
    font: sans, stories: "center", radius: 28,
    hero: p => <>
      {row(art("rainbow"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, ...p.band, display: "inline-block", padding: "7px 16px", borderRadius: 24, marginBottom: 16 }}>{p.kicker}</div>
        {p.title(48, { fontWeight: 900, letterSpacing: "-0.05em" })}
      </>, { padding: "5% 7% 0", textAlign: "center" })}
      {opening(p, 28, { textAlign: "center" })}
    </>,
  },
  gust: {
    font: serif, stories: "chapters", radius: 18, accentFooter: true,
    hero: p => <>
      {row(p.kicker, { ...label, ...p.band, letterSpacing: "3px", padding: "14px 6%" })}
      {row(p.title(46, { fontStyle: "italic", fontWeight: 700 }), { padding: "5% 6% 0" })}
      {row(art("gust"), { padding: 0 })}
      {opening(p, 18, { fontFamily: serif, fontSize: 20 })}
    </>,
  },

  // Languages
  hola: {
    font: sans, stories: "panels", radius: 14, accentFooter: true,
    hero: p => <>
      {row(art("hola"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, letterSpacing: "3px", marginBottom: 14 }}>{p.kicker}</div>
        {p.title(48, { color: p.accentText, fontWeight: 900 })}
      </>, { padding: "5% 6% 0", textAlign: "center" })}
      {opening(p, 14, { textAlign: "center" })}
    </>,
  },
  sushi: {
    font: sans, stories: "index", radius: 0,
    hero: p => <>
      {row(art("sushi"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, fontFamily: mono, marginBottom: 14 }}>{p.kicker}</div>
        {p.title(44)}
      </>, { ...p.reverse, padding: "5% 6%", borderBottom: "6px solid " + p.accent })}
      {opening(p, 0)}
    </>,
  },
  windmill: {
    font: serif, stories: "notes", radius: 12,
    hero: p => <>
      {row(<>
        <div style={{ ...label, letterSpacing: "4px", marginBottom: 12 }}>{p.kicker}</div>
        {p.title(47, { color: p.accentText, fontStyle: "italic" })}
      </>, { padding: "6% 6% 3%", textAlign: "center" })}
      {row(art("windmill"), { padding: 0 })}
      {opening(p, 12, { fontFamily: serif, fontSize: 21, lineHeight: "30px" })}
    </>,
  },

  // Serial fiction
  manor: {
    font: serif, stories: "article", radius: 0,
    hero: p => <>
      {row(art("manor"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, color: p.accentText, letterSpacing: "4px", paddingBottom: 14, borderBottom: p.rule, marginBottom: 20 }}>{p.kicker}</div>
        {p.title(48, { fontStyle: "italic" })}
      </>, { padding: "5% 7% 0", textAlign: "center" })}
      {opening(p, 0, { fontFamily: serif, fontSize: 21, lineHeight: "30px" })}
    </>,
  },
  saucer: {
    font: sans, stories: "notes", radius: 8, accentFooter: true,
    hero: p => <>
      {row(p.kicker, { ...label, ...p.band, fontFamily: mono, padding: "14px 6%", letterSpacing: "3px" })}
      {row(art("saucer"), { padding: 0 })}
      {row(p.title(44, { color: p.accentText, fontFamily: mono, letterSpacing: "-0.06em" }), { padding: "5% 6% 0" })}
      {opening(p, 8, { fontFamily: serif, fontSize: 20 })}
    </>,
  },
  morel: {
    font: serif, stories: "center", radius: 24,
    hero: p => <>
      {row(<>
        <div style={{ ...label, color: p.accentText, marginBottom: 14 }}>{p.kicker}</div>
        {p.title(46, { fontWeight: 700 })}
      </>, { padding: "6% 6% 0", textAlign: "center" })}
      {row(art("morel"), { padding: 0 })}
      {opening(p, 24, { fontFamily: serif, fontSize: 20, textAlign: "center" })}
    </>,
  },

  // Milestones
  trophy: {
    font: sans, stories: "index", radius: 4, accentFooter: true,
    hero: p => <>
      {row(art("trophy"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, letterSpacing: "3px", marginBottom: 14 }}>{p.kicker}</div>
        {p.title(48, { fontWeight: 900, lineHeight: 1, textTransform: "uppercase" })}
      </>, { ...p.band, textAlign: "center", padding: "5% 6%" })}
      {opening(p, 4)}
    </>,
  },
  swing: {
    font: sans, stories: "panels", radius: 22,
    hero: p => <>
      {row(p.kicker, { ...label, color: p.accentText, padding: "22px 6% 0", letterSpacing: "3px" })}
      {row(p.title(46, { fontWeight: 900 }), { padding: "3% 6% 0" })}
      {row(art("swing"), { padding: 0, borderBottom: "3px dashed " + p.accent })}
      {opening(p, 22)}
    </>,
  },
  lullaby: {
    font: serif, stories: "menu", radius: 28,
    hero: p => <>
      {row(art("lullaby"), { padding: 0 })}
      {row(<div style={{ border: p.rule, borderRadius: 28, padding: "5%" }}>
        <div style={{ ...label, letterSpacing: "3px", marginBottom: 12 }}>{p.kicker}</div>
        {p.title(48, { fontStyle: "italic", color: p.accentText })}
      </div>, { padding: "5% 6% 0", textAlign: "center" })}
      {opening(p, 28, { fontFamily: serif, fontSize: 20, textAlign: "center" })}
    </>,
  },
} as const satisfies Record<string, Layout>;
