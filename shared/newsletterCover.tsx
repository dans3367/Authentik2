import React, { type CSSProperties, type ReactNode } from "react";
import { newsletterColors, readableOn } from "./newsletterDesign";
import type { LetterLayoutProps } from "./newsletterPhoto";
import type { NewsletterTheme } from "./newsletterV2";

export const sans = "Helvetica, Arial, sans-serif";
export const serif = "Georgia, 'Times New Roman', serif";
export const mono = "'Courier New', monospace";

export const copy: CSSProperties = { margin: 0, fontSize: 16, lineHeight: "25px", whiteSpace: "pre-line" };
export const label: CSSProperties = {
  fontFamily: sans, fontSize: 12, lineHeight: "18px", fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase",
};

export function row(content: ReactNode, style: CSSProperties) {
  return <tr><td style={style}>{content}</td></tr>;
}

export function createCover(theme: NewsletterTheme, font: string, { letter, renderPhoto }: Required<LetterLayoutProps>) {
  const { photos, kicker, headline, intro, design } = letter;
  const { background, text, accent, accentText } = newsletterColors(theme, design);
  const dark = [
    "airwave", "rally", "spritz", "malt", "atlas", "cinema", "quasar", "launch", "garage", "facet", "tempo",
    "stride", "rhythm", "lodge", "metro", "marquee", "chorus",
    "vanitas", "reef", "skyrocket", "bazaar", "ninepin",
    "vinyl", "wick", "lunar", "pigment", "forge", "console", "volley", "brass", "circuit", "midway",
    "depth", "fret", "bistro", "aurora", "dunk", "roller",
    "crossing", "meridian", "beam", "dusk", "floodlight", "eclipse", "slate", "embers", "observatory", "reel",
    "ruins", "jubilee", "ganache", "burst", "octopus", "prism", "sonar", "diya", "hoot",
    "gleam", "ridge", "russet", "brew", "scuba", "remix", "solstice", "tenpin", "illusion",
    "span", "squall", "neon", "echo", "booster", "manor", "saucer", "trophy",
  ].includes(theme);
  const onAccent = readableOn(accent, dark ? background : text);
  const band = { backgroundColor: accent, color: onAccent };
  const reverse = { backgroundColor: text, color: background };
  const rule = "1px solid " + accent;
  const cover = photos?.find(p => p.slot === 0);

  // The crop and rounded corners are optional. Clients that ignore them
  // get the full, fluid photo with the same reading order.
  function image(ratio: string, curve: CSSProperties["borderRadius"] = 0, position = "center") {
    return cover && renderPhoto(cover, { image: {
      aspectRatio: ratio, objectFit: "cover", objectPosition: position, borderRadius: curve,
    } });
  }
  function title(size: number, style?: CSSProperties) {
    return <h1 style={{
      fontFamily: font, fontWeight: font === serif ? 400 : 800, fontSize: size,
      letterSpacing: "-0.04em", lineHeight: 1.08, textWrap: "balance", margin: 0, ...style,
    }}>{headline}</h1>;
  }
  function lead(style?: CSSProperties) {
    return <p style={{ ...copy, fontSize: 18, lineHeight: "27px", ...style }}>{intro}</p>;
  }
  // Inline blocks wrap in narrow inboxes without media queries. Keep the
  // type sizes explicit so whitespace between columns can be collapsed.
  function pair(content: ReactNode, photo: ReactNode, photoFirst = false) {
    if (!cover) return content;
    const column: CSSProperties = { display: "inline-block", width: "100%", maxWidth: 260, verticalAlign: "middle", fontSize: 16 };
    const picture = <div style={column}>{photo}</div>;
    return <div style={{ fontSize: 0, textAlign: "center" }}>
      {photoFirst && picture}
      <div style={column}><div style={{ padding: "22px 6%" }}>{content}</div></div>
      {!photoFirst && picture}
    </div>;
  }

  return { kicker, background, text, accent, accentText, onAccent, band, reverse, rule, cover, image, title, lead, pair };
}

export type NewsletterCover = ReturnType<typeof createCover>;
