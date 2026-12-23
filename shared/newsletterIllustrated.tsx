import React, { type CSSProperties } from "react";
import { artworkUrl, type IllustratedTheme } from "./newsletterArtwork";
import { label, mono, row, sans, serif, type NewsletterCover } from "./newsletterCover";
import type { Layout } from "./newsletterLifestyle";

// Decorative, so screen readers go straight to the headline.
export function art(theme: IllustratedTheme, style?: CSSProperties) {
  return <img src={artworkUrl(theme)} alt="" width="100%" style={{
    display: "block", width: "100%", maxWidth: "100%", height: "auto", ...style,
  }}/>;
}

export function opening({ cover, image, lead }: NewsletterCover, radius: CSSProperties["borderRadius"], style?: CSSProperties) {
  return <>
    {row(lead(style), { padding: "5% 6%" })}
    {cover && row(image("2.3 / 1", radius), { padding: "0 6% 5%" })}
  </>;
}

// The illustration always leads. A cover photo is optional and sits with the opening.
export const illustratedStyles = {
  orchard: {
    font: serif, stories: "notes", radius: 10, accentFooter: true,
    hero: ({ kicker, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 14 }}>{kicker}</div>
        {title(46, { fontWeight: 700 })}
      </>, { padding: "6% 7% 2%", textAlign: "center" })}
      {row(art("orchard"), { padding: 0 })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 6% 3%" })}
      {cover && row(image("2.4 / 1", 10), { padding: "0 6% 5%" })}
    </>,
  },
  voyage: {
    font: sans, stories: "index", radius: 26,
    hero: ({ kicker, band, cover, image, title, lead }) => <>
      {row(art("voyage"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, ...band, display: "inline-block", borderRadius: 20, padding: "6px 14px", marginBottom: 18 }}>{kicker}</div>
        {title(46)}
        {lead({ marginTop: 16 })}
      </>, { padding: "6% 6% 5%" })}
      {cover && row(image("2.3 / 1", "26px 26px 26px 0"), { padding: "0 6% 5%" })}
    </>,
  },
  lunar: {
    font: serif, stories: "center", radius: 28,
    hero: ({ kicker, accentText, rule, cover, image, title, lead }) => <>
      {row(<>
        <span aria-hidden="true">☾　</span>{kicker}<span aria-hidden="true">　☽</span>
      </>, { ...label, color: accentText, letterSpacing: "3px", textAlign: "center", padding: "22px 5%" })}
      {row(art("lunar"), { padding: 0 })}
      {row(<>
        {title(46, { fontStyle: "italic", color: accentText })}
        {lead({ fontFamily: serif, fontSize: 20, marginTop: 16 })}
        {cover && <div style={{ maxWidth: 300, margin: "24px auto 0", padding: 6, border: rule, borderRadius: "50%" }}>{image("1 / 1", "50%")}</div>}
      </>, { padding: "5% 8% 3%", textAlign: "center" })}
    </>,
  },
  playroom: {
    font: sans, stories: "panels", radius: 22, accentFooter: true,
    hero: ({ kicker, band, cover, image, title, lead }) => <>
      {row(art("playroom"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, marginBottom: 12 }}>{kicker}</div>
        {title(46, { fontWeight: 900 })}
      </>, { ...band, padding: "5% 6%", textAlign: "center" })}
      {row(lead(), { padding: "5% 7%", textAlign: "center" })}
      {cover && row(image("2.2 / 1", 22), { padding: "0 6% 5%" })}
    </>,
  },
  boulevard: {
    font: serif, stories: "menu", radius: 4,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {row(kicker, { ...label, fontFamily: mono, color: accentText, textAlign: "center", padding: "18px 5% 0" })}
      {row(title(48, { fontStyle: "italic" }), { padding: "3% 7% 2%", textAlign: "center" })}
      {row(art("boulevard"), { padding: 0, borderBottom: "8px solid " + accent })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 8%", textAlign: "center" })}
      {cover && row(image("2.3 / 1", 4), { padding: "0 6% 5%" })}
    </>,
  },

  // Editorial
  byline: {
    font: serif, stories: "article", radius: 0,
    hero: parts => <>
      {row(parts.kicker, { ...label, ...parts.reverse, fontFamily: mono, padding: "14px 6%", textAlign: "center" })}
      {row(art("byline"), { padding: 0 })}
      {row(parts.title(46, { fontWeight: 700 }), { padding: "5% 6% 0" })}
      {opening(parts, 0, { fontFamily: serif, fontSize: 20 })}
    </>,
  },
  brass: {
    font: serif, stories: "menu", radius: 4,
    hero: parts => <>
      {row(<>
        <div style={{ ...label, letterSpacing: "4px", marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(48, { color: parts.accentText, fontStyle: "italic" })}
      </>, { padding: "6% 6% 3%", textAlign: "center" })}
      {row(art("brass"), { padding: 0 })}
      {opening(parts, 4, { textAlign: "center" })}
    </>,
  },

  // Business
  circuit: {
    font: sans, stories: "chapters", radius: 4,
    hero: parts => <>
      {row(art("circuit"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: parts.accentText, marginBottom: 16 }}>
          <span aria-hidden="true">&gt;_ </span>{parts.kicker}
        </div>
        {parts.title(44, { fontFamily: mono, letterSpacing: "-0.06em" })}
      </>, { padding: "5% 6% 0", borderTop: parts.rule })}
      {opening(parts, 4)}
    </>,
  },
  haul: {
    font: sans, stories: "index", radius: 8, accentFooter: true,
    hero: parts => <>
      {row(<>
        <div style={{ ...label, marginBottom: 12 }}>{parts.kicker}</div>
        {parts.title(46, { fontWeight: 900 })}
      </>, { ...parts.band, padding: "5% 6%" })}
      {row(art("haul"), { padding: 0 })}
      {opening(parts, 8)}
    </>,
  },

  // Retail
  bobbin: {
    font: serif, stories: "notes", radius: 10,
    hero: parts => <>
      {row(art("bobbin"), { padding: 0 })}
      {row(<div style={{ border: "2px dashed " + parts.accent, borderRadius: 10, padding: "5%" }}>
        <div style={{ ...label, color: parts.accentText, marginBottom: 12 }}>{parts.kicker}</div>
        {parts.title(44, { fontStyle: "italic" })}
      </div>, { padding: "5% 6% 0", textAlign: "center" })}
      {opening(parts, 10, { textAlign: "center", fontFamily: serif, fontSize: 20 })}
    </>,
  },
  glasshouse: {
    font: serif, stories: "center", radius: 26,
    hero: parts => <>
      {row(parts.kicker, { ...label, ...parts.band, padding: "16px 6%", letterSpacing: "4px", textAlign: "center" })}
      {row(art("glasshouse"), { padding: 0 })}
      {row(parts.title(46), { padding: "5% 6% 0", textAlign: "center" })}
      {opening(parts, "120px 120px 0 0", { textAlign: "center" })}
    </>,
  },

  // Food & drink
  noodle: {
    font: sans, stories: "menu", radius: 2,
    hero: parts => <>
      {row(art("noodle"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, fontFamily: mono, marginBottom: 12 }}>{parts.kicker}</div>
        {parts.title(50, { fontWeight: 900, color: parts.accentText, textTransform: "uppercase", lineHeight: 1 })}
      </>, { padding: "5% 6% 0", textAlign: "center" })}
      {opening(parts, 2, { textAlign: "center", fontWeight: 700 })}
    </>,
  },
  bonbon: {
    font: serif, stories: "panels", radius: 24, accentFooter: true,
    hero: parts => <>
      {row(<>
        <div style={{ ...label, ...parts.band, borderRadius: 26, display: "inline-block", padding: "6px 16px", marginBottom: 16 }}>{parts.kicker}</div>
        {parts.title(48, { fontWeight: 700, fontStyle: "italic" })}
      </>, { padding: "6% 6% 4%", textAlign: "center" })}
      {row(art("bonbon"), { padding: 0 })}
      {opening(parts, 24, { fontFamily: serif, fontSize: 20, textAlign: "center" })}
    </>,
  },

  // Wellness
  koi: {
    font: serif, stories: "center", radius: 30,
    hero: parts => <>
      {row(parts.kicker, { ...label, color: parts.accentText, letterSpacing: "4px", textAlign: "center", padding: "22px 6%" })}
      {row(art("koi", { borderRadius: 90 }), { padding: "0 5%" })}
      {row(parts.title(48, { fontStyle: "italic" }), { padding: "5% 6% 0", textAlign: "center" })}
      {opening(parts, 90, { fontSize: 20, fontFamily: serif, textAlign: "center" })}
    </>,
  },
  checkup: {
    font: sans, stories: "panels", radius: 16,
    hero: parts => <>
      {row(art("checkup"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, color: parts.accentText, marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(43, { fontWeight: 700 })}
      </>, { padding: "5% 6% 0" })}
      {opening(parts, 16)}
    </>,
  },

  // Travel & events
  timber: {
    font: sans, stories: "notes", radius: 0,
    hero: parts => <>
      {row(<>
        <div style={{ ...label, fontFamily: mono, marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(50, { textTransform: "uppercase", fontWeight: 900, lineHeight: 1 })}
      </>, { padding: "6% 6% 0", textAlign: "center" })}
      {row(art("timber"), { padding: 0 })}
      {opening(parts, 0, { fontFamily: serif, fontSize: 20 })}
    </>,
  },
  midway: {
    font: sans, stories: "chapters", radius: 24, accentFooter: true,
    hero: parts => <>
      {row(art("midway"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, letterSpacing: "3px", marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(48, { fontStyle: "italic", color: parts.accentText, fontWeight: 900 })}
      </>, { padding: "6% 6% 0", textAlign: "center", borderTop: "3px dashed " + parts.accent })}
      {opening(parts, 24, { textAlign: "center" })}
    </>,
  },

  // Community
  hive: {
    font: sans, stories: "index", radius: 24, accentFooter: true,
    hero: parts => <>
      {row(parts.kicker, { ...label, ...parts.band, padding: "14px 6%", textAlign: "center" })}
      {row(art("hive"), { padding: 0 })}
      {row(parts.title(46, { fontWeight: 900 }), { padding: "5% 6% 0", textAlign: "center" })}
      {opening(parts, 24, { textAlign: "center" })}
    </>,
  },
  symphony: {
    font: serif, stories: "menu", radius: 0,
    hero: parts => <>
      {row(art("symphony"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, color: parts.accentText, letterSpacing: "4px", marginBottom: 18 }}>{parts.kicker}</div>
        {parts.title(48)}
      </>, { padding: "6% 6% 0", textAlign: "center", borderTop: "6px double " + parts.accent })}
      {opening(parts, 0, { textAlign: "center", fontFamily: serif, fontSize: 20, fontStyle: "italic" })}
    </>,
  },

  // Editorial
  panel: {
    font: sans, stories: "panels", radius: 0, accentFooter: true,
    hero: parts => <>
      {row(art("panel"), { padding: 0, borderBottom: "5px solid " + parts.text })}
      {row(<>
        <div style={{ ...label, ...parts.reverse, display: "inline-block", padding: "6px 12px", marginBottom: 16 }}>{parts.kicker}</div>
        {parts.title(50, { fontWeight: 900, textTransform: "uppercase", fontStyle: "italic", lineHeight: 1 })}
      </>, { padding: "5% 6% 0" })}
      {opening(parts, 0, { fontWeight: 700 })}
    </>,
  },
  signal: {
    font: sans, stories: "index", radius: 14,
    hero: parts => <>
      {row(parts.kicker, { ...label, ...parts.reverse, fontFamily: mono, textAlign: "center", letterSpacing: "4px", padding: 16 })}
      {row(parts.title(46, { fontWeight: 900 }), { padding: "5% 6% 4%", textAlign: "center" })}
      {row(art("signal", { borderRadius: 14 }), { padding: "0 6%" })}
      {opening(parts, 14, { fontFamily: serif, fontSize: 20 })}
    </>,
  },

  // Business
  metrics: {
    font: sans, stories: "chapters", radius: 10, accentFooter: true,
    hero: parts => <>
      {row(parts.kicker, { ...label, fontFamily: mono, color: parts.accentText, padding: "20px 6%", borderBottom: parts.rule })}
      {row(art("metrics"), { padding: 0 })}
      {row(parts.title(44, { fontWeight: 700 }), { padding: "5% 6% 0", borderLeft: "8px solid " + parts.accent })}
      {opening(parts, 10)}
    </>,
  },
  joinery: {
    font: serif, stories: "notes", radius: 2,
    hero: parts => <>
      {row(art("joinery"), { padding: 0 })}
      {row(<div style={{ border: "3px double " + parts.accent, padding: "5%" }}>
        <div style={{ ...label, fontFamily: mono, marginBottom: 12 }}>{parts.kicker}</div>
        {parts.title(44, { fontWeight: 700 })}
      </div>, { padding: "5% 6% 0", textAlign: "center" })}
      {opening(parts, 2, { fontFamily: serif, fontSize: 20 })}
    </>,
  },

  // Retail
  playbox: {
    font: sans, stories: "panels", radius: 22, accentFooter: true,
    hero: parts => <>
      {row(parts.kicker, { ...label, ...parts.band, textAlign: "center", padding: 16, letterSpacing: "3px" })}
      {row(parts.title(48, { fontWeight: 900, color: parts.accentText }), { padding: "5% 6% 2%", textAlign: "center" })}
      {row(art("playbox"), { padding: 0 })}
      {opening(parts, 22, { textAlign: "center" })}
    </>,
  },
  rouge: {
    font: serif, stories: "menu", radius: 28,
    hero: parts => <>
      {row(art("rouge"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, color: parts.accentText, letterSpacing: "4px", marginBottom: 16 }}>{parts.kicker}</div>
        {parts.title(49, { fontStyle: "italic" })}
      </>, { padding: "6% 6% 0", textAlign: "center" })}
      {opening(parts, 100, { fontFamily: serif, fontSize: 20, textAlign: "center" })}
    </>,
  },

  // Food & drink
  boba: {
    font: sans, stories: "center", radius: 26,
    hero: parts => <>
      {row(<>
        <div style={{ ...label, ...parts.band, display: "inline-block", padding: "6px 16px", borderRadius: 28, marginBottom: 18 }}>{parts.kicker}</div>
        {parts.title(48, { fontWeight: 900, color: parts.accentText })}
      </>, { padding: "6% 6% 3%", textAlign: "center" })}
      {row(art("boba"), { padding: 0 })}
      {opening(parts, 26, { textAlign: "center" })}
    </>,
  },
  picnic: {
    font: serif, stories: "menu", radius: 6,
    hero: parts => <>
      {row(art("picnic"), { padding: 0 })}
      {row(parts.kicker, { ...label, ...parts.band, textAlign: "center", padding: "14px 6%", letterSpacing: "3px" })}
      {row(parts.title(46, { fontWeight: 700 }), { padding: "5% 6% 0", textAlign: "center" })}
      {opening(parts, 6, { textAlign: "center", fontStyle: "italic", fontFamily: serif, fontSize: 20 })}
    </>,
  },

  // Wellness
  soak: {
    font: serif, stories: "center", radius: 30,
    hero: parts => <>
      {row(<>
        <div style={{ ...label, color: parts.accentText, letterSpacing: "4px", marginBottom: 16 }}>{parts.kicker}</div>
        {parts.title(46, { fontStyle: "italic" })}
      </>, { padding: "6% 6% 4%", textAlign: "center" })}
      {row(art("soak", { borderRadius: "60px 12px" }), { padding: "0 5%" })}
      {opening(parts, "12px 60px", { fontFamily: serif, fontSize: 20, textAlign: "center" })}
    </>,
  },
  roller: {
    font: sans, stories: "chapters", radius: 24, accentFooter: true,
    hero: parts => <>
      {row(parts.kicker, { ...label, ...parts.band, textAlign: "center", padding: 14 })}
      {row(art("roller"), { padding: 0 })}
      {row(parts.title(52, { color: parts.accentText, fontWeight: 900, textTransform: "uppercase", fontStyle: "italic", lineHeight: 1 }),
        { padding: "5% 6% 0", textAlign: "center" })}
      {opening(parts, 24, { textAlign: "center", fontWeight: 700 })}
    </>,
  },

  // Travel & events
  regatta: {
    font: sans, stories: "index", radius: 0,
    hero: parts => <>
      {row(<>
        <div style={{ ...label, fontFamily: mono, letterSpacing: "3px", marginBottom: 12 }}>{parts.kicker}</div>
        {parts.title(44, { fontWeight: 700 })}
      </>, { ...parts.reverse, padding: "5% 6%", borderBottom: "6px solid #ef5342" })}
      {row(art("regatta"), { padding: 0 })}
      {opening(parts, 0)}
    </>,
  },
  caravan: {
    font: serif, stories: "article", radius: 8,
    hero: parts => <>
      {row(parts.kicker, { ...label, letterSpacing: "4px", textAlign: "center", padding: "22px 6% 0" })}
      {row(parts.title(48, { fontStyle: "italic", color: parts.accentText }), { padding: "3% 6% 4%", textAlign: "center" })}
      {row(art("caravan"), { padding: 0, borderBottom: parts.rule })}
      {opening(parts, 8, { fontFamily: serif, fontSize: 20 })}
    </>,
  },

  // Community
  kite: {
    font: sans, stories: "panels", radius: 18,
    hero: parts => <>
      {row(art("kite"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, color: parts.accentText, marginBottom: 14 }}>{parts.kicker}</div>
        {parts.title(46, { fontWeight: 800, fontStyle: "italic" })}
      </>, { padding: "5% 6% 0", textAlign: "center" })}
      {opening(parts, 18, { textAlign: "center" })}
    </>,
  },
  quilt: {
    font: serif, stories: "notes", radius: 4, accentFooter: true,
    hero: parts => <>
      {row(parts.kicker, { ...label, fontFamily: mono, letterSpacing: "3px", padding: "20px 6%", color: parts.accentText })}
      {row(art("quilt"), { padding: 0, borderTop: "2px dashed " + parts.accent, borderBottom: "2px dashed " + parts.accent })}
      {row(parts.title(45, { fontWeight: 700 }), { padding: "5% 6% 0" })}
      {opening(parts, 4, { fontFamily: serif, fontSize: 20 })}
    </>,
  },
} as const satisfies Partial<Record<IllustratedTheme, Layout>>;
