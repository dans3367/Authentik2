import React from "react";
import { label, mono, row, sans, serif, type NewsletterCover } from "./newsletterCover";

interface Layout {
  font: string;
  stories: "index" | "chapters" | "notes" | "center" | "menu" | "article" | "panels";
  radius: number;
  accentFooter?: boolean;
  hero: (parts: NewsletterCover) => React.ReactNode;
}

export const lifestyleStyles = {
  // Wellness
  stride: {
    font: sans, stories: "index", radius: 0, accentFooter: true,
    hero: ({ kicker, band, cover, image, title, lead }) => <>
      {row(kicker, { ...label, ...band, fontFamily: mono, padding: "14px 6%", letterSpacing: "3px" })}
      {row(title(46, { textTransform: "uppercase", fontStyle: "italic", lineHeight: 1 }), { padding: "5% 6%" })}
      {cover && row(image("2.4 / 1", 0, "center 56%"), { padding: 0 })}
      {row(lead(), { padding: "5% 6%" })}
    </>,
  },
  nourish: {
    font: serif, stories: "chapters", radius: 24,
    hero: ({ kicker, accentText, image, title, lead, pair }) => <>
      {row(pair(<>
        <div style={{ ...label, color: accentText, marginBottom: 16 }}>{kicker}</div>
        {title(41, { fontWeight: 700 })}
      </>, image("1 / 1", "50%", "75% center")), { padding: "5% 4%", textAlign: "center" })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "0 7% 3%", textAlign: "center" })}
    </>,
  },
  drift: {
    font: serif, stories: "center", radius: 28,
    hero: ({ kicker, accentText, image, title, lead, cover }) => row(<>
      <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 22 }}>{kicker}</div>
      {cover && <div style={{ margin: "0 auto 22px", maxWidth: 420 }}>{image("1.9 / 1", "120px 120px 8px 8px")}</div>}
      {title(44, { fontStyle: "italic" })}
      {lead({ marginTop: 16, fontFamily: serif, fontSize: 20 })}
    </>, { padding: "6% 8% 2%", textAlign: "center" }),
  },
  pause: {
    font: serif, stories: "article", radius: 4,
    hero: ({ kicker, accentText, cover, image, title, lead }) => <>
      {cover && row(image("2.3 / 1"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title(46)}
        {lead({ fontFamily: serif, fontSize: 20, lineHeight: "29px", marginTop: 18 })}
      </>, { padding: "6% 9% 6% 6%" })}
    </>,
  },
  cadence: {
    font: sans, stories: "notes", radius: 0, accentFooter: true,
    hero: ({ kicker, accent, accentText, cover, image, title, lead }) => <>
      {row(<>
        <div style={{ ...label, fontFamily: mono, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title(43, { letterSpacing: "-0.055em" })}
      </>, { padding: "5% 6%", borderLeft: "10px solid " + accent })}
      {cover && row(image("1.9 / 1", 0, "center 65%"), { padding: 0 })}
      {row(lead(), { padding: "5% 6% 1%" })}
    </>,
  },
  smile: {
    font: sans, stories: "panels", radius: 16,
    hero: ({ kicker, band, pair, title, lead, image }) => <>
      {row(kicker, { ...label, ...band, padding: "16px 6%" })}
      {row(pair(<div style={{ textAlign: "left" }}>
        {title(38)}
        {lead({ fontSize: 16, lineHeight: "24px", marginTop: 16 })}
      </div>, image("1 / 1", "60px 12px 60px 12px")), { padding: "5% 4%" })}
    </>,
  },
  glow: {
    font: serif, stories: "menu", radius: 24,
    hero: ({ kicker, rule, accentText, title, image, lead, cover }) => row(<>
      <div style={{ ...label, letterSpacing: "4px", paddingBottom: 16, borderBottom: rule }}>{kicker}</div>
      {title(45, { fontStyle: "italic", color: accentText, margin: "22px 0" })}
      {image("2.2 / 1", "60px 0")}
      {lead({ marginTop: cover ? 22 : 0 })}
    </>, { padding: "5% 6%", textAlign: "center" }),
  },
  rhythm: {
    font: sans, stories: "chapters", radius: 4, accentFooter: true,
    hero: ({ kicker, band, title, image, lead, cover }) => <>
      {row(<>
        <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
        {title(49, { fontFamily: "'Arial Black', Arial, sans-serif", fontWeight: 900, lineHeight: 1, textTransform: "uppercase" })}
      </>, { ...band, padding: "6%" })}
      {cover && row(image("2 / 1", "0 0 80px 0"), { paddingRight: "5%" })}
      {row(lead(), { padding: "5% 6% 1%" })}
    </>,
  },

  // Travel & events
  detour: {
    font: sans, stories: "chapters", radius: 6,
    hero: ({ kicker, band, title, lead, image, pair, rule }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, ...band, display: "inline-block", fontFamily: mono, padding: "6px 10px", marginBottom: 18 }}>{kicker}</div>
        {title(42, { fontWeight: 900, lineHeight: 1.03 })}
        {lead({ fontSize: 16, lineHeight: "24px", marginTop: 18 })}
      </div>, image("4 / 5", 6)), { padding: "5% 4%", borderBottom: rule })}
    </>,
  },
  lodge: {
    font: serif, stories: "notes", radius: 0, accentFooter: true,
    hero: ({ kicker, accentText, cover, image, title, lead }) => <>
      {row(kicker, { ...label, color: accentText, letterSpacing: "4px", textAlign: "center", padding: "22px 5%" })}
      {cover && row(image("2 / 1"), { padding: "0 5%" })}
      {row(<>
        {title(44, { color: accentText })}
        {lead({ fontFamily: serif, fontSize: 20, marginTop: 16 })}
      </>, { padding: "5% 6% 2%" })}
    </>,
  },
  metro: {
    font: sans, stories: "index", radius: 0, accentFooter: true,
    hero: ({ kicker, band, cover, image, title, lead }) => <>
      {cover && row(image("2.1 / 1"), { padding: 0 })}
      {row(kicker, { ...label, ...band, fontFamily: mono, padding: "10px 6%", letterSpacing: "3px" })}
      {row(<>{title(46)}{lead({ marginTop: 18 })}</>, { padding: "5% 6%" })}
    </>,
  },
  aloft: {
    font: serif, stories: "center", radius: 28,
    hero: ({ kicker, accentText, title, image, lead, cover }) => row(<>
      <div style={{ ...label, color: accentText }}>{kicker}</div>
      {title(48, { margin: "16px 0 22px" })}
      {image("1.9 / 1", "50% / 32%", "center 42%")}
      {lead({ fontFamily: serif, fontSize: 21, marginTop: cover ? 20 : 0 })}
    </>, { padding: "6% 6% 2%", textAlign: "center" }),
  },
  forum: {
    font: sans, stories: "panels", radius: 12, accentFooter: true,
    hero: ({ kicker, band, title, lead, cover, image }) => <>
      {row(<>
        <div style={{ ...label, fontFamily: mono, paddingBottom: 16, marginBottom: 20, borderBottom: "2px dashed " + band.color }}>
          {kicker}
        </div>
        {title(46)}
      </>, { ...band, padding: "5% 6%" })}
      {cover && row(image("2.6 / 1", 0, "center 65%"), { padding: 0 })}
      {row(lead(), { padding: "5% 6%" })}
    </>,
  },
  marquee: {
    font: serif, stories: "menu", radius: 0,
    hero: ({ kicker, accent, accentText, title, image, lead, cover }) => <>
      {row(<div style={{ border: "3px double " + accent, padding: "5%" }}>
        <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 16 }}>
          <span aria-hidden="true">★　</span>{kicker}<span aria-hidden="true">　★</span>
        </div>
        {title(43, { fontStyle: "italic" })}
      </div>, { textAlign: "center", padding: 14 })}
      {cover && row(image("2.5 / 1", 0, "center 60%"), { padding: 0 })}
      {row(lead({ fontFamily: serif, fontSize: 20 }), { textAlign: "center", padding: "5% 8%" })}
    </>,
  },
  confetti: {
    font: sans, stories: "center", radius: 28,
    hero: ({ kicker, band, image, title, lead, pair }) => <>
      {row(pair(<>
        <div style={{ ...label, marginBottom: 18 }}>{kicker}</div>
        {title(44, { fontWeight: 900 })}
      </>, image("1 / 1", "50%", "center 35%"), true), { ...band, padding: "5% 4%", textAlign: "center" })}
      {row(lead({ fontWeight: 700 }), { padding: "5% 8% 1%", textAlign: "center" })}
    </>,
  },
  lagoon: {
    font: serif, stories: "article", radius: 24,
    hero: ({ kicker, accentText, cover, title, image, lead }) => <>
      {cover && row(image("2 / 1", "0 0 0 92px"), { padding: 0 })}
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 12, letterSpacing: "4px" }}>{kicker}</div>
        {title(44, { fontStyle: "italic" })}
        {lead({ marginTop: 16 })}
      </>, { padding: "6% 6% 5% 11%" })}
    </>,
  },

  // Community
  local: {
    font: serif, stories: "article", radius: 0,
    hero: ({ kicker, reverse, title, lead, cover, image }) => <>
      {row(kicker, { ...label, ...reverse, fontFamily: mono, textAlign: "center", padding: "16px 5%" })}
      {row(<>
        {title(43, { fontWeight: 700 })}
        {lead({ marginTop: 16, fontFamily: serif, fontSize: 20 })}
      </>, { padding: "5% 6%" })}
      {cover && row(image("2.5 / 1"), { padding: "0 6% 5%" })}
    </>,
  },
  patch: {
    font: serif, stories: "notes", radius: 12,
    hero: ({ kicker, band, pair, image, title, lead }) => row(pair(<>
      <div style={{ ...label, marginBottom: 18 }}>{kicker}</div>
      {title(39, { fontStyle: "italic" })}
      {lead({ marginTop: 16, fontSize: 16, lineHeight: "24px" })}
    </>, image("4 / 5", "12px 80px 12px 12px", "64% center")), { ...band, padding: "6% 4%", textAlign: "center" }),
  },
  chorus: {
    font: sans, stories: "index", radius: 4, accentFooter: true,
    hero: ({ kicker, accentText, title, image, cover, lead }) => <>
      {row(<>
        <div style={{ ...label, color: accentText, marginBottom: 16 }}>
          <span aria-hidden="true">♫　</span>{kicker}
        </div>
        {title(45)}
      </>, { padding: "5% 6%" })}
      {cover && row(image("2.2 / 1", 0, "center 63%"), { padding: "0 0 0 6%" })}
      {row(lead(), { padding: "5% 6%" })}
    </>,
  },
  beacon: {
    font: serif, stories: "center", radius: 4,
    hero: ({ kicker, accentText, rule, title, cover, image, lead }) => row(<>
      <div style={{ ...label, color: accentText, letterSpacing: "3px", borderBottom: rule, paddingBottom: 16 }}>{kicker}</div>
      {cover && <div style={{ margin: "24px auto 0", maxWidth: 420 }}>{image("2 / 1", "50% 50% 0 0 / 60% 60% 0 0")}</div>}
      {title(43, { margin: "20px 0 16px" })}
      {lead({ fontFamily: serif, fontSize: 20 })}
    </>, { padding: "5% 8% 1%", textAlign: "center" }),
  },
  circle: {
    font: sans, stories: "panels", radius: 20,
    hero: ({ kicker, band, title, lead, image, cover }) => <>
      {row(<>
        <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
        {title(48)}
      </>, { ...band, textAlign: "center", padding: "5% 6%" })}
      {cover && row(image("2.3 / 1", "0 0 70px 70px", "center 60%"), { padding: 0 })}
      {row(lead(), { textAlign: "center", padding: "5% 7%" })}
    </>,
  },
  maker: {
    font: sans, stories: "chapters", radius: 8,
    hero: ({ kicker, band, accent, pair, image, title, lead }) => <>
      {row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, ...band, fontFamily: mono, display: "inline-block", padding: "6px 10px", marginBottom: 16 }}>{kicker}</div>
        {title(41)}
      </div>, image("1 / 1", 12, "66% center"), true), { padding: "5% 4%", borderTop: "5px dashed " + accent })}
      {row(lead(), { padding: "0 6% 2%" })}
    </>,
  },
  shelf: {
    font: serif, stories: "index", radius: 2,
    hero: ({ kicker, accentText, accent, title, cover, image, lead }) => <>
      {row(kicker, { ...label, color: accentText, padding: "18px 5%", borderTop: "4px solid " + accent, textAlign: "center" })}
      {cover && row(image("2.8 / 1"), { padding: "0 5%" })}
      {row(<>
        {title(44, { fontWeight: 700 })}
        {lead({ fontFamily: serif, fontSize: 20, marginTop: 18 })}
      </>, { padding: "5% 6%", textAlign: "center" })}
    </>,
  },
  shoreline: {
    font: sans, stories: "notes", radius: 24, accentFooter: true,
    hero: ({ kicker, band, title, lead, cover, image }) => <>
      {row(kicker, { ...label, ...band, padding: "16px 6%" })}
      {cover && row(image("2.3 / 1", "0 0 90px 0"), { padding: 0 })}
      {row(<>
        {title(43)}
        {lead({ marginTop: 16 })}
      </>, { padding: "5% 6% 1%" })}
    </>,
  },
} as const satisfies Record<string, Layout>;

export function isLifestyleTheme(theme: string): theme is keyof typeof lifestyleStyles {
  return Object.hasOwn(lifestyleStyles, theme);
}
