import React from "react";
import { label, mono, row, sans, serif, type NewsletterCover } from "./newsletterCover";

export const commerceStyles = {
  blueprint: { font: sans,  stories: "index",    radius: 0, accentFooter: true },
  counsel:   { font: serif, stories: "article",  radius: 0 },
  compass:   { font: sans,  stories: "chapters", radius: 24 },
  relay:     { font: sans,  stories: "notes",    radius: 4, accentFooter: true },
  canopy:    { font: serif, stories: "panels",   radius: 16 },
  launch:    { font: sans,  stories: "panels",   radius: 12, accentFooter: true },
  garage:    { font: sans,  stories: "index",    radius: 0, accentFooter: true },
  station:   { font: serif, stories: "notes",    radius: 0 },
  aura:      { font: serif, stories: "center",   radius: 28 },
  facet:     { font: serif, stories: "menu",     radius: 0 },
  hifi:      { font: sans,  stories: "chapters", radius: 24 },
  nook:      { font: serif, stories: "article",  radius: 0 },
  range:     { font: sans,  stories: "panels",   radius: 8 },
  chapter:   { font: serif, stories: "index",    radius: 2 },
  sprout:    { font: sans,  stories: "center",   radius: 28 },
  tempo:     { font: serif, stories: "notes",    radius: 0, accentFooter: true },
} as const;

export function commerceCover(theme: keyof typeof commerceStyles, parts: NewsletterCover) {
  const { kicker, accent, accentText, band, reverse, rule, cover, image, title, lead, pair } = parts;
  switch (theme) {
    case "blueprint":
      return <>
        {row(<>
          <div style={{ ...label, fontFamily: mono, borderBottom: "1px solid " + band.color, paddingBottom: 14, marginBottom: 20 }}>
            <span aria-hidden="true">+　</span>{kicker}
          </div>
          {title(44)}
        </>, { ...band, padding: "5% 6%" })}
        {cover && row(image("2.2 / 1"), { padding: "0 6% 0 0", ...band })}
        {row(lead(), { padding: "5% 6%" })}
      </>;
    case "counsel":
      return <>
        {row(kicker, { ...label, padding: "18px 5%", color: accentText, textAlign: "center",
          letterSpacing: "3px", borderTop: "5px double " + accent, borderBottom: rule })}
        {row(pair(title(40), image("5 / 4", "50% 50% 0 0 / 45% 45% 0 0", "center 28%")),
          { padding: "5% 4% 0", textAlign: "center" })}
        {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 7%", textAlign: "center" })}
      </>;
    case "compass":
      return row(<>
        <div style={{ ...label, ...band, display: "inline-block", padding: "7px 14px", borderRadius: 20 }}>{kicker}</div>
        {title(46, { margin: "20px 0" })}
        {image("2.3 / 1", "12px 64px 12px 12px")}
        {lead({ marginTop: cover ? 20 : 0 })}
      </>, { padding: "6% 6% 1%" });
    case "relay":
      return <>
        {row(<>
          <div style={{ ...label, fontFamily: mono, marginBottom: 16 }}>
            <span aria-hidden="true" style={{ fontSize: 17, letterSpacing: 0 }}>/////　</span>{kicker}
          </div>
          {title(44, { letterSpacing: "-0.05em" })}
        </>, { ...band, padding: "5% 6%" })}
        {cover && row(image("2.7 / 1", 0, "center 65%"), { padding: 0 })}
        {row(lead(), { ...reverse, padding: "5% 6%" })}
      </>;
    case "canopy":
      return <>
        {cover && row(image("2.2 / 1", "0 0 100px 0"), { padding: 0 })}
        {row(<>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title(45)}
          {lead({ marginTop: 16 })}
        </>, { padding: "6%" })}
      </>;
    case "launch":
      return row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, color: accentText, marginBottom: 18 }}>{kicker}</div>
        {title(42)}
        {lead({ fontSize: 16, lineHeight: "25px", marginTop: 18 })}
      </div>, <div style={{ padding: 6, borderRadius: 18, border: "2px solid " + accent }}>
        {image("4 / 5", 11)}
      </div>), { padding: "6% 4%" });
    case "garage":
      return <>
        {row(kicker, { ...label, padding: "18px 5%", color: accentText, borderLeft: "12px solid " + accent })}
        {cover && row(image("2 / 1", 0, "center 58%"), { padding: 0 })}
        {row(<>
          {title(45, { fontStyle: "italic", fontWeight: 900, textTransform: "uppercase" })}
          {lead({ marginTop: 16 })}
        </>, { padding: "5% 6%" })}
      </>;
    case "station":
      return <>
        {row(<>
          <div style={{ ...label, fontFamily: mono, marginBottom: 14 }}>{kicker}</div>
          {title(44, { fontStyle: "italic" })}
        </>, { ...band, padding: "6%" })}
        {row(pair(lead({ fontFamily: serif, fontSize: 20, lineHeight: "29px", textAlign: "left" }),
          image("1 / 1"), true), { padding: "5% 4% 1%" })}
      </>;
    case "aura":
      return row(<>
        <div style={{ ...label, letterSpacing: "3px", color: accentText, padding: "0 0 18px", borderBottom: rule }}>{kicker}</div>
        {title(47, { fontStyle: "italic", margin: "24px 0" })}
        {cover && <div style={{ maxWidth: 360, margin: "0 auto 22px" }}>{image("5 / 4", "50% / 38%")}</div>}
        {lead({ fontFamily: serif, fontSize: 21 })}
      </>, { padding: "6% 8% 2%", textAlign: "center" });
    case "facet":
      return <>
        {row(<>
          <span aria-hidden="true">◇　</span>{kicker}<span aria-hidden="true">　◇</span>
        </>, { ...label, color: accentText, padding: "22px 4%", textAlign: "center" })}
        {cover && row(<div style={{ padding: 6, border: rule }}>{image("2 / 1")}</div>, { padding: "0 6%" })}
        {row(<>
          {title(44, { color: accentText })}
          {lead({ marginTop: 18 })}
        </>, { padding: "5% 8%", textAlign: "center" })}
      </>;
    case "hifi":
      return <>
        {row(<>
          <div style={{ ...label, marginBottom: 18 }}>{kicker}</div>
          {title(52, { fontFamily: "'Arial Black', Arial, sans-serif", fontWeight: 900, lineHeight: 1, textTransform: "uppercase" })}
        </>, { ...reverse, textAlign: "center", padding: "5% 6%" })}
        {cover && row(image("1.85 / 1"), { padding: 0 })}
        {row(lead({ fontWeight: 700 }), { padding: "5% 6% 1%" })}
      </>;
    case "nook":
      return row(pair(<div style={{ textAlign: "left" }}>
        <div style={{ ...label, color: accentText, marginBottom: 20 }}>{kicker}</div>
        {title(41)}
        {lead({ fontFamily: serif, marginTop: 16 })}
      </div>, image("3 / 4", "80px 80px 0 0"), true), { padding: "6% 4%" });
    case "range":
      return <>
        {row(kicker, { ...label, ...band, fontFamily: mono, padding: "14px 6%" })}
        {row(pair(<div style={{ textAlign: "left" }}>
          {title(40, { color: accentText })}
          {lead({ fontSize: 16, lineHeight: "24px", marginTop: 16 })}
        </div>, image("4 / 5", 12)), { padding: "5% 4%" })}
      </>;
    case "chapter":
      return <>
        {row(<>
          <div style={{ ...label, color: accentText, marginBottom: 16 }}>{kicker}</div>
          {title(44, { fontWeight: 700 })}
        </>, { padding: "6%", textAlign: "center", borderTop: "6px solid " + accent })}
        {cover && row(image("2.6 / 1"), { padding: "0 6%" })}
        {row(lead({ fontFamily: serif, fontSize: 21, fontStyle: "italic" }), { padding: "5% 8%", textAlign: "center" })}
      </>;
    case "sprout":
      return row(pair(<>
        <div style={{ ...label, marginBottom: 16 }}>{kicker}</div>
        {title(40)}
        {lead({ fontSize: 17, lineHeight: "25px", marginTop: 16 })}
      </>, image("4 / 5", "50% 50% 50% 8px", "center 65%"), true),
      { ...band, padding: "6% 4%", textAlign: "center" });
    case "tempo":
      return <>
        {row(kicker, { ...label, fontFamily: mono, color: accentText, letterSpacing: "4px", padding: "18px 6%", borderBottom: rule })}
        {cover && row(image("2 / 1", 0, "center 68%"), { padding: 0 })}
        {row(<>
          {title(46, { color: accentText, fontStyle: "italic" })}
          {lead({ marginTop: 16 })}
        </>, { padding: "5% 6% 2%" })}
      </>;
  }
}
