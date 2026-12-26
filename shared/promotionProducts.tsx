import React, { type CSSProperties, type ReactNode } from "react";
import { newsletterColors, readableOn, SectionFlow } from "./newsletterDesign";
import { emailPhoto, type LetterLayoutProps } from "./newsletterPhoto";
import { isGridProduct, isStackedProduct, type ProductTheme, type Props } from "./newsletterV1";
import { blockSpacing, photoStyle, typography } from "./newsletterV1Styles";
import type { NewsletterDesign } from "./newsletterV2";

// Ribbon, Brickyard and Detour trim their artwork in gold, whatever the accent color.
const gold = "#d9a632";

// Product styling travels with each native block, including after duplication
// or moving it out of the original design.
export function productStyle(theme: ProductTheme, index: number, design?: NewsletterDesign): Props {
  const { text, accent, background } = newsletterColors(theme, design);
  const common: Props = {
    productTheme: theme, templateColors: { text, accent, background },
    color: text, font: "Georgia", paddingX: 0, padding: 16, size: 23, lineHeight: 120, imageRatio: "4/3",
  };
  switch (theme) {
    case "market": return { ...common, font: "Arial", size: 19, padding: 10, imageRatio: "1/1", imageRadius: 12 };
    case "pulse": return { ...common, font: "Arial", imageSide: "right", columnWidth: 36, size: 22 };
    case "roast": return { ...common, columnWidth: 25, imageRatio: "1/1", imageRadius: 100, size: 21 };
    case "habitat": return { ...common, columnWidth: 46, gap: 20 };
    case "postcard": return { ...common, imageSide: index % 2 ? "right" : "left", imageRatio: "3/4", columnWidth: 41, gap: 20 };
    case "sundae": return { ...common, align: "center", size: 26, padding: 18, imageRatio: "16/9", imageRadius: 28 };
    case "sprout": return { ...common, font: "Arial", size: 21, padding: 14, paddingX: 14, imageRatio: "1/1", imageRadius: 18, columnWidth: 38 };
    case "nook": return { ...common, imageSide: "right", imageRatio: "1/1", columnWidth: 50, gap: 24, padding: 22, size: 25 };
    case "muse": return { ...common, align: "center", size: 21, padding: 14, imageRatio: "1/1" };
    case "stack": return { ...common, font: "Arial", size: 21, padding: 14, paddingX: 14, imageRatio: "1/1", imageRadius: 14,
      columnWidth: 40, gap: 16, background: accent, color: readableOn(accent, background) };
    case "spritz": return { ...common, align: "center", imageSide: index % 2 ? "right" : "left", imageRatio: "1/1",
      columnWidth: 42, gap: 18, padding: 14, paddingX: 14, size: 24 };
    case "summit": return { ...common, font: "Arial", size: 21, padding: 14, paddingX: 14, imageRatio: "1/1", imageRadius: 8, columnWidth: 38 };
    case "ribbon": return { ...common, align: "center", size: 20, padding: 10, paddingX: 10, imageRatio: "1/1" };
    case "crumb": return { ...common, size: 25, padding: 18, imageRatio: "16/9", imageRadius: 2 };
    case "fret": return { ...common, font: "Arial", size: 22, padding: 0, imageRatio: "16/9",
      background: accent, color: readableOn(accent, background) };
    case "maker": return { ...common, font: "Arial", size: 20, padding: 0, imageRatio: "4/3", imageRadius: 6, columnWidth: 42 };
    case "harvest": return { ...common, font: "Arial", size: 21, imageRatio: "1/1", imageRadius: 14, columnWidth: 32 };
    case "still": return { ...common, align: "center", size: 24, padding: 20, imageRatio: "1/1", imageRadius: 100, imageWidth: 36 };
    case "encore": return { ...common, font: "Arial", size: 22, padding: 14, paddingX: 14, imageRatio: "3/4", columnWidth: 34, gap: 18 };
    case "fetch": return { ...common, font: "Arial", imageSide: index % 2 ? "right" : "left", size: 21, padding: 14, paddingX: 14,
      imageRatio: "1/1", imageRadius: 100, columnWidth: 36 };
    case "chapter": return { ...common, imageSide: "right", size: 24, padding: 20, imageRatio: "3/4", columnWidth: 34, gap: 22 };
    case "brickyard": {
      // Alternate the two colors along each row and column of the grid.
      const fill = index % 4 === 0 || index % 4 === 3 ? accent : text;
      return { ...common, font: "Arial", size: 19, padding: 10, paddingX: 10, imageRatio: "1/1", imageRadius: 6,
        background: fill, color: readableOn(fill, background) };
    }
    case "canvas": return { ...common, size: 19, padding: 12, imageRatio: "1/1" };
    case "detour": return { ...common, font: "Arial", imageSide: "right", size: 22, padding: 20, imageRadius: 12, columnWidth: 44, gap: 20 };
    case "shutter": return { ...common, font: "Arial", size: 22, padding: 14, imageRatio: "16/9" };
    case "tide": return { ...common, font: "Arial", imageSide: "right", size: 21, padding: 16, paddingX: 16, imageRatio: "1/1", imageRadius: 20,
      columnWidth: 38, background: text, color: readableOn(text, background) };
    case "blueprint": return { ...common, font: "Arial", size: 20, padding: 0, columnWidth: 42 };
    case "petal": return { ...common, align: "center", imageSide: index % 2 ? "right" : "left", size: 24, padding: 20,
      imageRatio: "1/1", imageRadius: 100, columnWidth: 38, gap: 20 };
    case "bistro": return { ...common, align: "center", size: 27, padding: 24, imageRatio: "16/9" };
    case "launch": return { ...common, font: "Arial", size: 18, padding: 12, paddingX: 12, imageRadius: 6 };
    case "rally": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", columnWidth: 30, gap: 10 };
    case "primer": return { ...common, font: "Arial", size: 21, padding: 14, paddingX: 14, imageRadius: 6, columnWidth: 40 };
    case "savanna": return { ...common, size: 25, padding: 18, imageRatio: "16/9" };
    case "lantern": return { ...common, align: "center", size: 21, padding: 14, imageRatio: "3/4", imageRadius: 100 };
    case "station": return { ...common, font: "Arial", align: "center", imageSide: index % 2 ? "right" : "left", size: 21, padding: 0,
      imageRatio: "1/1", columnWidth: 50, gap: 0, background: accent, color: readableOn(accent, background) };
    case "lodge": return { ...common, size: 27, padding: 20, imageRatio: "16/9", imageRadius: 4 };
    case "gather": return { ...common, font: "Arial", size: 21, padding: 14, paddingX: 14, imageRatio: "1/1", imageRadius: 18, columnWidth: 34 };
    case "vow": return { ...common, align: "center", size: 26, padding: 20, imageRatio: "3/4" };
    case "glow": return { ...common, size: 23, padding: 18, imageRatio: "3/4", imageRadius: 100, columnWidth: 28, gap: 20 };
    case "smile": return { ...common, font: "Arial", imageSide: "right", size: 21, padding: 14, paddingX: 14, imageRadius: 12, columnWidth: 40 };
    case "ledger": {
      const fill = index % 2 ? background : text;
      return { ...common, font: "Arial", size: 20, padding: 14, paddingX: 14, imageRatio: "1/1", columnWidth: 26,
        background: fill, color: readableOn(fill, background) };
    }
    case "cinema": return { ...common, align: "center", size: 25, padding: 0, imageRatio: "16/9",
      background: accent, color: readableOn(accent, background) };
    case "brew": return { ...common, font: "Courier", align: "center", size: 19, padding: 12, imageRadius: 10 };
    case "confetti": return { ...common, font: "Arial", align: "center", size: 19, padding: 12, imageRatio: "1/1" };
    case "aloft": return { ...common, font: "Arial", imageSide: "right", size: 21, padding: 0, imageRatio: "1/1", columnWidth: 42, gap: 0 };
    case "garage": return { ...common, font: "Arial", size: 22, padding: 14, imageRatio: "16/9", imageRadius: 10 };
    case "clipper": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", columnWidth: 36, gap: 12 };
    case "creamery": return { ...common, align: "center", size: 21, padding: 10, paddingX: 10, imageRatio: "1/1", columnWidth: 46, gap: 10,
      background: accent };
    case "archive": return { ...common, size: 19, padding: 12, imageRatio: "1/1" };
    case "metro": return { ...common, font: "Arial", imageSide: "right", size: 21, padding: 0, imageRadius: 10, columnWidth: 38, gap: 14 };
    case "girder": return { ...common, font: "Arial", size: 23, padding: 0, imageRatio: "16/9" };
    case "airwave": return { ...common, font: "Arial", size: 18, padding: 12, imageRatio: "1/1", imageRadius: 8, columnWidth: 25, gap: 12 };
    case "cellar": return { ...common, align: "center", padding: 14, imageRatio: "3/4", columnWidth: 36, gap: 20 };
    case "masa": return { ...common, font: "Arial", imageSide: "right", size: 22, padding: 0, imageRatio: "1/1", imageRadius: 100, columnWidth: 38, gap: 14 };
    case "facet": return { ...common, align: "center", size: 20, padding: 12, imageRatio: "1/1" };
    case "drift": return { ...common, font: "Arial", size: 20, padding: 14, paddingX: 14, imageRatio: "1/1", imageRadius: 100, columnWidth: 34, gap: 18,
      background: accent, color: readableOn(accent, background) };
    case "workshop": return { ...common, font: "Arial", size: 19, padding: 14, paddingX: 14,
      background: accent, color: readableOn(accent, text) };
    case "guide": return { ...common, font: "Arial", size: 18, padding: 0, imageRatio: "1/1" };
    case "quasar": return { ...common, font: "Arial", align: "center", size: 23, padding: 14, paddingX: 14, imageRatio: "16/9", imageRadius: 10 };
    case "relay": return { ...common, font: "Arial", size: 20, padding: 14, paddingX: 14, imageRatio: "1/1", columnWidth: 34 };
    case "canopy": return { ...common, imageSide: index % 2 ? "right" : "left", size: 24, padding: 18, imageRatio: "1/1", columnWidth: 44, gap: 22 };
    case "stride": return { ...common, font: "Arial", size: 22, padding: 12, paddingX: 14, imageRatio: "1/1", columnWidth: 36,
      background: text, color: readableOn(text, background) };
    case "patch": return { ...common, font: "Arial", align: "center", size: 18, padding: 0, imageRatio: "1/1" };
    case "console": return { ...common, font: "Arial", size: 18, padding: 10, paddingX: 10, imageRadius: 6 };
    case "sonata": return { ...common, size: 23, padding: 0, imageRatio: "4/3", columnWidth: 42 };
    case "alpine": return { ...common, font: "Arial", size: 23, padding: 0, imageRatio: "16/9",
      background: text, color: readableOn(text, background) };
    case "octopus": return { ...common, font: "Arial", align: "center", imageSide: index % 2 ? "left" : "right", size: 22, padding: 14,
      imageRatio: "1/1", imageRadius: 100, columnWidth: 40, gap: 20 };
    case "gazette": return { ...common, size: 28, padding: 14, columnWidth: 48, gap: 18 };
    case "counsel": return { ...common, imageSide: "right", size: 22, padding: 18, imageRatio: "1/1", columnWidth: 26 };
    case "steep": return { ...common, align: "center", size: 22, padding: 14, imageRatio: "16/9", imageRadius: 8 };
    case "doorstep": return { ...common, align: "center", size: 19, padding: 12, paddingX: 12, imageRadius: 8 };
    case "wreath": return { ...common, size: 22, padding: 9, paddingX: 9, imageRatio: "1/1", columnWidth: 38 };
    case "balance": return { ...common, align: "center", size: 25, padding: 18, imageRatio: "16/9" };
    case "slice": return { ...common, imageSide: "right", padding: 0, imageRatio: "1/1", imageRadius: 6, columnWidth: 38 };
    case "malt": return { ...common, font: "Arial", size: 22, padding: 0, imageRatio: "1/1", imageRadius: 10, columnWidth: 36,
      background: accent, color: readableOn(accent, background) };
    case "atlas": return { ...common, font: "Arial", size: 21, padding: 8, paddingX: 8, imageRatio: "1/1", imageRadius: 14, columnWidth: 38,
      background: accent, color: readableOn(accent, background) };
    case "nourish": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", columnWidth: 42, gap: 0 };
    case "vinyl": return { ...common, font: "Arial", size: 22, padding: 16, imageRatio: "1/1", columnWidth: 42, gap: 18 };
    case "cocoa": return { ...common, align: "center", imageSide: index % 2 ? "right" : "left", padding: 0, imageRatio: "1/1", columnWidth: 40,
      background: accent, color: readableOn(accent, background) };
    case "colosseum": return { ...common, imageSide: "right", size: 24, padding: 12, imageRatio: "3/4", columnWidth: 34 };
    case "whiskers": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", imageRadius: 18, columnWidth: 38 };
    case "hotline": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", imageRadius: 16, columnWidth: 34,
      color: readableOn(accent, background) };
    case "iron": return { ...common, font: "Arial", size: 21, padding: 14, imageRatio: "1/1", columnWidth: 30, gap: 14 };
    case "rialto": return { ...common, size: 25, padding: 0, imageRatio: "16/9", background: accent, color: readableOn(accent, background) };
    case "skein": return { ...common, imageSide: index % 2 ? "right" : "left", padding: 0, imageRatio: "1/1", columnWidth: 42 };
    case "latch": return { ...common, align: "center", size: 19, padding: 0, imageRatio: "4/3" };
    case "flask": return { ...common, font: "Arial", size: 18, padding: 12, paddingX: 12, imageRatio: "1/1" };
    case "syntax": return { ...common, font: "Arial", size: 20, padding: 0, imageRadius: 4, columnWidth: 42 };
    case "pasture": return { ...common, size: 25, padding: 0, imageRatio: "16/9" };
    case "freestyle": return { ...common, font: "Arial", imageSide: "right", size: 22, padding: 16, imageRadius: 12, columnWidth: 42 };
    case "thesis": return { ...common, imageSide: "right", size: 22, padding: 16, paddingX: 12, imageRatio: "1/1", columnWidth: 32 };
    case "frost": return { ...common, font: "Arial", align: "center", size: 18, padding: 0, imageRatio: "1/1" };
    case "range": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", imageRadius: 10, columnWidth: 38 };
    case "cadence": return { ...common, font: "Arial", imageSide: index % 2 ? "right" : "left", size: 22, padding: 16, imageRatio: "1/1", imageRadius: 100, columnWidth: 40, gap: 18 };
    case "reef": return { ...common, font: "Arial", imageSide: "right", size: 21, padding: 0, imageRatio: "1/1", columnWidth: 36, gap: 0 };
    case "gambit": return { ...common, imageSide: "right", size: 22, padding: 0, imageRatio: "1/1", columnWidth: 32 };
    case "fairway": return { ...common, imageSide: "right", size: 23, padding: 14, columnWidth: 40 };
    case "lavender": return { ...common, size: 22, padding: 0, imageRatio: "1/1", columnWidth: 38 };
    case "baseline": return { ...common, font: "Arial", size: 21, padding: 9, paddingX: 9, imageRatio: "1/1", columnWidth: 40, gap: 0,
      background: accent, color: readableOn(accent, background) };
    case "beam": return { ...common, font: "Arial", align: "center", size: 24, padding: 0, imageRatio: "16/9" };
    case "clay": return { ...common, size: 19, padding: 0, imageRatio: "4/3", background: accent, color: readableOn(accent, background) };
    case "facade": return { ...common, font: "Arial", size: 24, padding: 14, imageRatio: "16/9" };
    case "skyrocket": return { ...common, font: "Arial", imageSide: "right", size: 21, padding: 10, paddingX: 14, imageRatio: "1/1", imageRadius: 100, columnWidth: 34,
      background: accent, color: readableOn(accent, background) };
    case "pigment": return { ...common, font: "Arial", size: 21, padding: 0, columnWidth: 44 };
    case "sakura": return { ...common, align: "center", imageSide: index % 2 ? "right" : "left", size: 23, padding: 12, imageRatio: "1/1", imageRadius: 24, columnWidth: 42, gap: 18 };
    case "snowfall": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", imageRadius: 10, columnWidth: 38 };
    case "bonsoir": return { ...common, size: 24, padding: 0, columnWidth: 44 };
    case "homebase": return { ...common, font: "Arial", size: 18, padding: 10, paddingX: 10, imageRatio: "1/1", imageRadius: 8 };
    case "squeeze": return { ...common, font: "Arial", imageSide: "right", size: 21, padding: 0, imageRatio: "1/1", imageRadius: 100, columnWidth: 36 };
    case "circle": return { ...common, font: "Arial", imageSide: index % 2 ? "right" : "left", size: 22, padding: 12, imageRadius: 16, columnWidth: 44 };
    case "forum": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", imageRadius: 8, columnWidth: 36 };
    case "arctic": return { ...common, align: "center", size: 19, padding: 10, paddingX: 10, imageRatio: "1/1" };
    case "umami": return { ...common, size: 22, padding: 0, imageRatio: "1/1", columnWidth: 38 };
    case "lounge": return { ...common, font: "Arial", imageSide: index % 2 ? "right" : "left", size: 21, padding: 0, columnWidth: 44,
      background: accent, color: readableOn(accent, background) };
    case "tempo": return { ...common, imageSide: "right", size: 23, padding: 16, imageRatio: "1/1", columnWidth: 38 };
    case "boulder": return { ...common, font: "Arial", imageSide: index % 2 ? "right" : "left", size: 22, padding: 16, imageRadius: 14, columnWidth: 44 };
    case "highway": return { ...common, font: "Arial", imageSide: "right", size: 22, padding: 0, imageRadius: 10, columnWidth: 34 };
    case "stables": return { ...common, size: 21, padding: 12, paddingX: 12, imageRatio: "1/1", columnWidth: 30, gap: 14 };
    case "aurora": return { ...common, font: "Arial", align: "center", size: 24, padding: 0, imageRatio: "16/9" };
    case "crossing": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", columnWidth: 38 };
    case "linen": return { ...common, font: "Arial", align: "center", size: 18, padding: 0, imageRatio: "4/3" };
    case "spark": return { ...common, font: "Arial", imageSide: "right", size: 21, padding: 14, paddingX: 14, imageRatio: "1/1", imageRadius: 10, columnWidth: 34 };
    case "fountain": return { ...common, align: "center", size: 24, padding: 0, imageRatio: "16/9" };
    case "vanitas": return { ...common, imageSide: index % 2 ? "right" : "left", size: 23, padding: 14, imageRatio: "1/1", columnWidth: 40, gap: 18 };
    case "pagi": return { ...common, align: "center", size: 19, padding: 0, imageRatio: "1/1" };
    case "seedbed": return { ...common, font: "Arial", size: 21, padding: 0, imageRatio: "1/1", imageRadius: 8, columnWidth: 38 };
    case "dunk": return { ...common, font: "Arial", imageSide: "right", size: 22, padding: 0, columnWidth: 44 };
    case "brunch": return { ...common, size: 21, padding: 14, imageRatio: "1/1", imageRadius: 14, columnWidth: 32, gap: 14 };
    case "hush": return { ...common, size: 23, padding: 24, imageRatio: "1/1", imageRadius: 100, columnWidth: 38, gap: 26 };
    case "wingtip": return { ...common, font: "Arial", size: 22, padding: 0, columnWidth: 42 };
    case "shelf": return { ...common, imageSide: "right", size: 22, padding: 0, imageRatio: "1/1", columnWidth: 34 };
    case "haven": return { ...common, font: "Arial", imageSide: index % 2 ? "right" : "left", size: 21, padding: 0, imageRatio: "1/1", imageRadius: 100, columnWidth: 38 };
  }
}

type ProductParts = {
  card?: boolean; // Leave space between this product and the next.
  arial?: boolean;
  frame?: CSSProperties;
  photo?: CSSProperties;
  price?: CSSProperties;
  body?: CSSProperties; // The area around the text.
  inner?: CSSProperties; // The area around a whole row.
  titleAbove?: CSSProperties;
  above?: ReactNode;
  between?: ReactNode; // Separates a stacked photo from its text.
  lead?: ReactNode; // An extra table cell before the row.
  below?: ReactNode;
  priceColumn?: boolean; // Put the price across from the text.
  priceStrip?: CSSProperties; // Put the price in a strip under the row.
};

// The decorated parts of a product. Gradients always sit on a solid color, or
// are ornaments, so nothing is lost in mail clients that ignore them.
function productParts(theme: ProductTheme, { accent, background, text }: Record<"accent" | "background" | "text", string>): ProductParts {
  const onAccent = readableOn(accent, background);
  const pill: CSSProperties = { backgroundColor: accent, color: onAccent, padding: "5px 14px", borderRadius: 20 };
  const strip = (height: number, style: CSSProperties) => <div aria-hidden="true" style={{ height, fontSize: 0, lineHeight: 0, ...style }}/>;
  switch (theme) {
    case "cellar": return { card: true, frame: {},
      body: { borderTop: "7px solid " + accent, borderBottom: "7px solid " + accent, padding: "20px 6px" } };
    case "masa": return { card: true, arial: true, frame: { border: "2px solid " + accent, borderTopWidth: 8 }, inner: { padding: "4px 14px 14px" }, price: pill,
      above: strip(14, { marginBottom: 6, backgroundSize: "28px 28px",
        backgroundImage: `linear-gradient(135deg,${accent} 25%,transparent 25%),linear-gradient(225deg,${accent} 25%,transparent 25%)` }) };
    case "facet": return { frame: {}, photo: { border: "1px solid " + accent, padding: 10 },
      between: <div aria-hidden="true" style={{ color: accent, textAlign: "center", font: "14px/1 Arial, sans-serif", marginTop: 12 }}>◆</div> };
    case "drift": return { card: true, arial: true, frame: { borderRadius: 80 }, price: { backgroundColor: background, color: readableOn(background, text), padding: "5px 14px", borderRadius: 20 } };
    case "workshop": return { card: true, arial: true, frame: { borderRadius: "2px 2px 44px 2px", boxShadow: "0 5px 12px #00000026" },
      price: { color: readableOn(accent, text), fontSize: 20 } };
    case "guide": return { card: true, arial: true, frame: { border: "1px solid " + text, borderRadius: 4, overflow: "hidden" }, body: { padding: "12px 12px 14px" },
      between: strip(16, { backgroundColor: accent, backgroundImage: `linear-gradient(90deg,${accent} 0 34%,${gold} 34% 67%,${text} 67% 100%)` }) };
    case "quasar": {
      const star = (at: string, size: number) => `radial-gradient(circle at ${at},${accent} ${size}px,transparent ${size + 1}px)`;
      return { card: true, arial: true, price: pill, frame: { border: "1px solid " + accent, borderRadius: 18,
        backgroundImage: [star("3% 78%", 2), star("15% 91%", 1), star("23% 72%", 1), star("80% 74%", 1), star("88% 89%", 2), star("95% 70%", 1)].join(",") } };
    }
    case "relay": return { card: true, arial: true, frame: { border: "2px solid " + text, borderTop: "10px solid " + accent },
      price: { backgroundColor: accent, color: onAccent, padding: "5px 12px" },
      below: strip(28, { marginTop: 14, backgroundImage: `repeating-linear-gradient(90deg,${text} 0 2px,transparent 2px 5px,${text} 5px 6px,transparent 6px 10px,${text} 10px 14px,transparent 14px 16px,${text} 16px 17px,transparent 17px 21px)` }) };
    case "canopy": return { photo: { borderRadius: "0 70px 0 70px", overflow: "hidden" }, frame: { borderBottom: "2px solid " + accent } };
    case "stride": {
      const hole = <div style={{ width: 12, height: 12, borderRadius: "50%", backgroundColor: background, display: "inline-block" }}/>;
      return { card: true, arial: true, frame: { borderRadius: 6 }, price: { backgroundColor: background, color: readableOn(background, accent), padding: "6px 14px", fontSize: 20 },
        above: <table aria-hidden="true" role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ marginBottom: 8, fontSize: 0, lineHeight: 0 }}><tbody><tr>
          <td>{hole}</td><td style={{ textAlign: "right" }}>{hole}</td>
        </tr></tbody></table> };
    }
    case "patch": return { card: true, arial: true, frame: { border: "2px solid " + accent }, photo: { padding: "10px 10px 0" }, body: { padding: "12px 8px 16px" },
      above: strip(20, { backgroundColor: accent, borderBottom: "2px dashed " + background }) };
    case "console": return { card: true, arial: true, frame: { border: "2px solid " + accent, borderRadius: 12, boxShadow: "0 0 16px " + accent } };
    case "sonata": {
      // One octave: seven white keys with five black keys on their edges.
      const black = [24, 48, 96, 120, 144].map((x, i, all) => `transparent ${i ? all[i - 1] + 7 : 0}px ${x - 7}px,${text} ${x - 7}px ${x + 7}px`).join(",");
      return { card: true, frame: { border: "2px solid " + text }, inner: { padding: 14 },
        below: strip(38, { borderTop: "2px solid " + text, backgroundColor: "#ffffff", backgroundRepeat: "no-repeat", backgroundSize: "100% 62%,100% 100%",
          backgroundImage: `repeating-linear-gradient(90deg,${black},transparent 151px 168px),repeating-linear-gradient(90deg,transparent 0 23px,${text} 23px 24px)` }) };
    }
    case "alpine": return { card: true, arial: true, frame: {}, body: { padding: "8px 18px 20px" }, price: { backgroundColor: accent, color: onAccent, padding: "5px 14px" },
      between: strip(18, { backgroundColor: background, backgroundSize: "36px 36px", backgroundPosition: "0 100%",
        backgroundImage: `linear-gradient(45deg,${text} 25%,transparent 25%),linear-gradient(315deg,${text} 25%,transparent 25%)` }) };
    case "octopus": return { arial: true, frame: {}, price: pill, photo: { border: "9px solid " + accent, borderRadius: "50%", padding: 5 } };
    case "gazette": return { frame: { borderTop: "4px double " + text },
      titleAbove: { textAlign: "center", borderBottom: "1px solid " + text, paddingBottom: 12, marginBottom: 16 } };
    case "counsel": return { frame: { borderTop: "1px solid " + text }, lead: <td width={46} aria-hidden="true" style={{ verticalAlign: "top", color: readableOn(background, accent), font: "38px/1 Georgia, serif" }}>§</td> };
    case "steep": return { frame: {}, body: { border: "2px solid " + accent, borderRadius: "20px 20px 4px 4px", padding: "14px 14px 16px", maxWidth: 280, margin: "0 auto" },
      between: <div aria-hidden="true" style={{ width: 2, height: 26, backgroundColor: accent, margin: "0 auto" }}/> };
    case "doorstep": return { card: true, price: pill, frame: { border: "2px solid " + accent, borderRadius: 18 },
      above: <div aria-hidden="true" style={{ width: 30, height: 30, border: "2px solid " + accent, borderRadius: "50%", margin: "0 auto 12px" }}/> };
    case "wreath": return { card: true, inner: { backgroundColor: background, padding: 12 },
      frame: { backgroundColor: accent, borderRadius: 6, backgroundImage: `repeating-linear-gradient(135deg,${accent} 0 12px,${background} 12px 24px)` } };
    case "balance": return { frame: {}, photo: { width: "80%", margin: "0 auto", borderRadius: "300px 300px 0 0", overflow: "hidden", borderBottom: "5px solid " + accent } };
    case "slice": return { card: true, frame: { border: "2px solid " + accent }, inner: { padding: 14 }, price: { backgroundColor: accent, color: onAccent, padding: "4px 12px" },
      above: strip(20, { backgroundColor: background, borderBottom: "2px solid " + accent,
        backgroundImage: `repeating-linear-gradient(90deg,${accent}99 0 10px,transparent 10px 20px),repeating-linear-gradient(180deg,${accent}99 0 10px,transparent 10px 20px)` }) };
    case "malt": return { card: true, arial: true, inner: { padding: "4px 14px 16px" }, frame: { borderTop: "12px solid #fffaf0", borderRadius: "18px 18px 8px 8px" },
      price: { backgroundColor: background, color: readableOn(background, accent), padding: "5px 14px", borderRadius: 20 },
      above: strip(14, { marginBottom: 6, backgroundSize: "24px 14px", backgroundImage: "radial-gradient(circle at 12px 0,#fffaf0 11px,transparent 12px)" }) };
    case "atlas": return { card: true, arial: true, frame: { borderRadius: 28 }, inner: { border: "2px dashed " + onAccent, borderRadius: 21, padding: 12 },
      price: { backgroundColor: background, color: readableOn(background, accent), padding: "5px 14px", borderRadius: 20 } };
    case "nourish": return { card: true, arial: true, frame: { border: "3px solid " + text, borderRadius: 16, overflow: "hidden" }, body: { padding: 14 },
      price: { color: onAccent }, priceStrip: { backgroundColor: accent, borderTop: "3px solid " + text, padding: "9px 14px", textAlign: "right" } };
    // The square cover hides all but the curved edge of the record behind it.
    case "vinyl": return { arial: true, photo: { backgroundColor: accent, borderRadius: "0 999px 999px 0", paddingRight: 22 } };
    case "cocoa": {
      const edge = (angles: number[], position: string) => strip(9, { backgroundSize: "18px 18px", backgroundPosition: position,
        backgroundImage: angles.map(angle => `linear-gradient(${angle}deg,${background} 25%,transparent 25%)`).join(",") });
      return { card: true, frame: {}, inner: { padding: "10px 16px" }, price: { color: onAccent, borderTop: "1px solid " + onAccent, paddingTop: 6 },
        above: edge([135, 225], "0 0"), below: edge([45, 315], "0 100%") };
    }
    case "colosseum": return { frame: {}, body: { paddingLeft: 16 }, lead: <td width={34} aria-hidden="true" style={{ borderTop: "9px solid " + text, borderBottom: "9px solid " + text,
      backgroundImage: `repeating-linear-gradient(90deg,${accent} 0 5px,transparent 5px 10px)`, fontSize: 0 }}/> };
    case "whiskers": {
      const ear = <div style={{ width: 0, height: 0, display: "inline-block", borderLeft: "17px solid transparent", borderRight: "17px solid transparent", borderBottom: "22px solid " + accent }}/>;
      return { card: true, arial: true, frame: {}, inner: { border: "3px solid " + accent, borderRadius: 26, padding: 14 }, price: pill,
        above: <table aria-hidden="true" role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ fontSize: 0, lineHeight: 0 }}><tbody><tr>
          <td style={{ paddingLeft: 30 }}>{ear}</td><td style={{ paddingRight: 30, textAlign: "right" }}>{ear}</td>
        </tr></tbody></table> };
    }
    case "hotline": return { card: true, arial: true, frame: {}, inner: { backgroundColor: accent, borderRadius: 26, padding: 14 },
      price: { backgroundColor: background, color: text, padding: "5px 14px", borderRadius: 20 },
      below: <div aria-hidden="true" style={{ width: 0, height: 0, marginLeft: 40, borderTop: "18px solid " + accent, borderRight: "26px solid transparent" }}/> };
    case "iron": return { arial: true, priceColumn: true, frame: { borderBottom: "4px solid " + text },
      price: { backgroundColor: accent, color: onAccent, border: "7px solid " + text, borderRadius: 60, padding: "16px 4px", minWidth: 70, boxSizing: "border-box", textAlign: "center", fontWeight: 900 } };
    case "rialto": return { card: true, frame: {}, body: { padding: "10px 18px 20px" }, price: { backgroundColor: background, color: readableOn(background, accent), padding: "5px 14px" },
      between: strip(14, { backgroundColor: background, backgroundSize: "28px 14px", backgroundImage: `radial-gradient(circle at 14px 14px,${accent} 13px,transparent 14px)` }) };
    case "skein": return { card: true, frame: { border: "2px solid " + accent }, inner: { padding: 14 },
      above: strip(20, { borderBottom: "2px solid " + accent, backgroundSize: "20px 20px", backgroundPosition: "-10px 0,-10px 0,0 0,0 0",
        backgroundImage: [135, 225, 315, 45].map(angle => `linear-gradient(${angle}deg,${accent} 25%,transparent 25%)`).join(",") }) };
    case "latch": return { card: true, frame: {}, photo: { borderLeft: "3px solid " + accent, borderRight: "3px solid " + accent },
      body: { border: "3px solid " + accent, borderTop: "0", padding: "12px 8px 16px" },
      above: strip(38, { backgroundRepeat: "no-repeat", backgroundSize: "50.5% 100%", backgroundPosition: "0 0,100% 0",
        backgroundImage: `linear-gradient(to bottom right,transparent 50%,${accent} 50.5%),linear-gradient(to bottom left,transparent 50%,${accent} 50.5%)` }) };
    case "flask": return { card: true, arial: true, frame: { border: "1px solid " + accent, backgroundSize: "14px 14px",
      backgroundImage: `linear-gradient(${accent}22 1px,transparent 1px),linear-gradient(90deg,${accent}22 1px,transparent 1px)` } };
    case "syntax": return { card: true, frame: { border: "2px solid " + text, borderRadius: 10, overflow: "hidden" }, inner: { padding: 14 },
      price: { fontFamily: "Courier New, monospace", color: readableOn(background, accent), fontSize: 18 },
      above: <div aria-hidden="true" style={{ backgroundColor: text, padding: "9px 12px", fontSize: 0, lineHeight: 0 }}>
        {[accent, gold, background].map(color => <span key={color} style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", backgroundColor: color, marginRight: 7 }}/>)}
      </div> };
    case "pasture": return { card: true, frame: { border: "4px solid " + accent }, body: { padding: "14px 16px 18px" },
      between: strip(40, { backgroundColor: accent, borderTop: "4px solid " + accent, borderBottom: "4px solid " + accent, backgroundSize: "80px 40px",
        backgroundImage: `linear-gradient(to bottom right,transparent 46%,${background} 46% 54%,transparent 54%),linear-gradient(to bottom left,transparent 46%,${background} 46% 54%,transparent 54%)` }) };
    case "freestyle": return { arial: true, frame: { paddingBottom: 0 }, price: pill,
      below: strip(12, { marginTop: 18, borderRadius: 6, backgroundImage: `repeating-linear-gradient(90deg,${accent} 0 20px,transparent 20px 23px,${text} 23px 43px,transparent 43px 46px)` }) };
    case "thesis": return { card: true, body: { paddingLeft: 12 }, lead: <td width={18} aria-hidden="true" style={{ borderRight: "2px solid " + accent, fontSize: 0 }}/>,
      frame: { border: "1px solid " + text + "40", boxShadow: "0 3px 8px #0000001a", backgroundImage: `repeating-linear-gradient(180deg,transparent 0 23px,${text}14 23px 24px)` } };
    case "frost": return { card: true, arial: true, price: pill, frame: { border: "3px solid " + accent, borderRadius: 18, overflow: "hidden" }, body: { padding: "6px 8px 16px" },
      between: strip(22, { backgroundSize: "44px 22px", backgroundImage: `linear-gradient(180deg,${accent} 0 5px,transparent 5px),radial-gradient(circle at 11px 5px,${accent} 9px,transparent 10px),radial-gradient(circle at 32px 5px,${accent} 14px,transparent 15px)` }) };
    case "range": return { card: true, arial: true, price: pill, frame: {}, inner: { border: "3px solid " + accent, borderRadius: 18, padding: 14 },
      above: <div aria-hidden="true" style={{ width: 74, height: 13, margin: "0 auto", borderStyle: "solid", borderColor: accent, borderWidth: "5px 5px 0", borderRadius: "10px 10px 0 0" }}/>,
      below: <div aria-hidden="true" style={{ padding: "0 26px", fontSize: 0, lineHeight: 0 }}>
        <span style={{ display: "inline-block", width: "50%" }}><i style={{ display: "inline-block", width: 20, height: 9, backgroundColor: text, borderRadius: "0 0 9px 9px" }}/></span>
        <span style={{ display: "inline-block", width: "50%", textAlign: "right" }}><i style={{ display: "inline-block", width: 20, height: 9, backgroundColor: text, borderRadius: "0 0 9px 9px" }}/></span>
      </div> };
    case "cadence": return { arial: true, frame: { paddingBottom: 0 }, photo: { border: "5px solid " + text, borderRadius: "50%", padding: 6 },
      below: strip(14, { marginTop: 16, backgroundSize: "20px 14px",
        backgroundImage: `radial-gradient(circle at 10px 7px,transparent 3px,${accent} 3.5px 6px,transparent 6.5px),linear-gradient(180deg,transparent 6px,${accent} 6px 8px,transparent 8px)` }) };
    case "reef": return { card: true, arial: true, price: pill, frame: { border: "2px solid " + accent }, body: { padding: 14 },
      lead: <td width={34} aria-hidden="true" style={{ backgroundColor: accent, fontSize: 0,
        backgroundImage: `linear-gradient(45deg,transparent calc(50% - 8px),${background} calc(50% - 8px) calc(50% + 8px),transparent calc(50% + 8px))` }}/> };
    case "gambit": {
      const squares = (offset: number) => strip(16, { backgroundImage: `repeating-linear-gradient(90deg,transparent 0 ${offset}px,${accent} ${offset}px ${offset + 16}px,transparent ${offset + 16}px 32px)` });
      return { card: true, frame: { border: "2px solid " + accent }, above: squares(0), below: squares(16), inner: { padding: "14px 14px 14px 10px" },
        lead: <td width={52} aria-hidden="true" style={{ verticalAlign: "middle", color: accent, font: "42px/1 Georgia, serif" }}>♞</td> };
    }
    case "fairway": return { frame: { paddingBottom: 0 }, body: { paddingBottom: 12 },
      lead: <td width={42} aria-hidden="true" style={{ verticalAlign: "top", borderLeft: "3px solid " + text, fontSize: 0, lineHeight: 0 }}>
        <div style={{ width: 0, height: 0, borderTop: "10px solid transparent", borderBottom: "10px solid transparent", borderLeft: "26px solid " + accent }}/>
      </td>,
      below: strip(9, { backgroundColor: accent, borderRadius: 9 }) };
    case "lavender": return { card: true, frame: { border: "1px solid " + accent }, inner: { padding: "14px 14px 8px" },
      below: strip(36, { borderBottom: "6px solid " + accent, backgroundSize: "15px 36px",
        backgroundImage: [6, 13, 20].map(y => `radial-gradient(circle at 7px ${y}px,${accent} 3.5px,transparent 4px)`).join(",") + `,linear-gradient(90deg,transparent 6px,${accent} 6px 8px,transparent 8px)` }) };
    case "baseline": return { card: true, arial: true, frame: {}, inner: { border: "3px solid " + onAccent }, body: { padding: 14, borderLeft: "3px solid " + onAccent },
      price: { backgroundColor: background, color: readableOn(background, accent), padding: "5px 12px" } };
    case "beam": return { card: true, arial: true, price: pill, frame: {}, body: { padding: "14px 8px 18px" },
      above: <div aria-hidden="true" style={{ fontSize: 0, lineHeight: 0 }}>
        <div style={{ width: 34, height: 12, margin: "0 auto", backgroundColor: accent, borderRadius: "8px 8px 0 0" }}/>
        {strip(44, { opacity: 0.45, backgroundRepeat: "no-repeat", backgroundSize: "50.5% 100%", backgroundPosition: "0 0,100% 0",
          backgroundImage: `linear-gradient(to bottom right,transparent 50%,${accent} 50.5%),linear-gradient(to bottom left,transparent 50%,${accent} 50.5%)` })}
      </div> };
    case "clay": return { card: true, frame: { borderRadius: "6px 6px 26px 26px", overflow: "hidden" }, body: { padding: "8px 14px 20px" }, price: { color: onAccent },
      between: strip(26, { backgroundColor: background, backgroundImage: `linear-gradient(to bottom right,transparent 49%,${accent} 50%)` }) };
    case "facade": return { arial: true, frame: {}, body: { borderLeft: "2px solid " + accent, marginTop: 14, padding: "2px 0 2px 16px" },
      above: strip(14, { borderLeft: "2px solid " + accent, borderRight: "2px solid " + accent, marginBottom: 10,
        backgroundImage: `linear-gradient(180deg,transparent 6px,${accent} 6px 8px,transparent 8px)` }) };
    case "skyrocket": return { card: true, arial: true, frame: { borderRadius: 60, overflow: "hidden" }, price: { backgroundColor: background, color: readableOn(background, accent), padding: "5px 14px", borderRadius: 20 },
      lead: <td width={34} aria-hidden="true" style={{ fontSize: 0, backgroundSize: "34px 24px", backgroundImage: `radial-gradient(circle at 14px 12px,${background} 5px,transparent 5.5px)` }}/> };
    case "pigment": {
      const marks = (edge: string, far: string) => strip(14, { backgroundRepeat: "no-repeat", backgroundSize: "2px 10px,2px 10px,10px 2px,10px 2px",
        backgroundPosition: `left 14px ${edge},right 14px ${edge},left 0 ${far},right 0 ${far}`, backgroundImage: Array(4).fill(`linear-gradient(${text},${text})`).join(",") });
      return { card: true, arial: true, frame: {}, inner: { margin: "0 14px", border: "1px solid " + text + "55", padding: 12 }, above: marks("top 0", "bottom 0"),
        below: <>{marks("bottom 0", "top 0")}<div aria-hidden="true" style={{ textAlign: "center", fontSize: 0, lineHeight: 0 }}>
          {["#00aeef", "#ec008c", "#ffd800", text].map(color => <span key={color} style={{ display: "inline-block", width: 11, height: 11, margin: "0 3px", borderRadius: "50%", backgroundColor: color }}/>)}
        </div></> };
    }
    case "sakura": return { card: true, frame: {}, above: strip(26, { marginBottom: 12, backgroundSize: "44px 26px",
      backgroundImage: `radial-gradient(circle at 22px 13px,${gold} 2.5px,transparent 3px),` + [[22, 7], [28, 11], [26, 18], [18, 18], [16, 11]].map(([x, y]) => `radial-gradient(circle at ${x}px ${y}px,${accent} 3.5px,transparent 4px)`).join(",")
        + `,linear-gradient(180deg,transparent 12px,${accent} 12px 13px,transparent 13px)` }) };
    case "snowfall": return { card: true, arial: true, price: pill, frame: {}, inner: { border: "3px solid " + accent, borderRadius: 16, padding: 14 },
      above: strip(38, { backgroundRepeat: "no-repeat", backgroundSize: "100% 24px,4px 27px", backgroundPosition: "0 0,50% 100%",
        backgroundImage: `linear-gradient(to top right,transparent calc(50% - 1.5px),${text} calc(50% - 1.5px) calc(50% + 1.5px),transparent calc(50% + 1.5px)),linear-gradient(${accent},${accent})` }) };
    case "bonsoir": return { card: true, frame: {}, inner: { border: "2px solid " + accent, padding: 14 },
      above: <div aria-hidden="true" style={{ width: 64, backgroundColor: accent, color: onAccent, borderRadius: "10px 10px 0 0", font: "italic 700 16px/28px Georgia, serif", textAlign: "center" }}>Aa</div> };
    case "homebase": return { card: true, arial: true, frame: { borderStyle: "solid", borderColor: accent, borderWidth: "2px 2px 9px", borderRadius: 14 } };
    case "squeeze": return { card: true, arial: true, price: pill, frame: {}, inner: { border: "3px solid " + accent, borderRadius: "0 0 24px 24px", padding: 14 },
      above: strip(24, { backgroundSize: "48px 24px", backgroundImage: `radial-gradient(circle at 24px 24px,${gold} 14px,${background} 14.5px 17px,${accent} 17.5px 22px,transparent 22.5px)` }) };
    case "circle": return { card: true, arial: true, price: pill, frame: {}, above: <div aria-hidden="true" style={{ borderTop: "2px solid " + text, height: 20, marginBottom: 12, overflow: "hidden", textAlign: "center", fontSize: 0, lineHeight: 0 }}>
      {Array.from({ length: 11 }, (_, i) => <span key={i} style={{ display: "inline-block", width: 0, height: 0, margin: "0 2px", borderLeft: "11px solid transparent", borderRight: "11px solid transparent",
        borderTop: "20px solid " + [accent, text, gold][i % 3] }}/>)}
    </div> };
    case "forum": return { card: true, arial: true, frame: {}, inner: { border: "2px solid " + accent, borderRadius: "14px 14px 0 0", padding: "18px 14px 14px" }, price: { color: onAccent },
      priceStrip: { backgroundColor: accent, borderRadius: "0 0 14px 14px", padding: "9px 14px", textAlign: "center" },
      above: strip(30, { width: 30, margin: "0 auto", backgroundImage: `linear-gradient(90deg,${accent} 0 11px,transparent 11px 19px,${accent} 19px)` }) };
    case "arctic": return { card: true, frame: { border: "5px double " + accent },
      below: <div aria-hidden="true" style={{ width: 36, margin: "12px auto 0", borderRadius: "50%", backgroundColor: accent, color: onAccent, font: "18px/36px Arial, sans-serif", textAlign: "center" }}>★</div> };
    case "umami": return { card: true, frame: {}, inner: { border: "2px solid " + accent, padding: 14 },
      above: strip(30, { borderTop: "4px solid " + text, backgroundSize: "25% 100%", backgroundImage: `linear-gradient(90deg,transparent 2px,${accent} 2px calc(100% - 2px),transparent calc(100% - 2px))` }) };
    case "lounge": {
      const fringe = strip(11, { backgroundColor: background, backgroundImage: `repeating-linear-gradient(90deg,${text} 0 2px,transparent 2px 8px)` });
      return { card: true, arial: true, frame: {}, inner: { border: "5px double " + onAccent, padding: 14 }, above: fringe, below: fringe,
        price: { backgroundColor: background, color: readableOn(background, accent), padding: "5px 12px" } };
    }
    case "tempo": return { frame: { paddingTop: 0 }, above: strip(16, { marginBottom: 16, borderTop: "1px solid " + accent, backgroundRepeat: "no-repeat", backgroundSize: "100% 7px,100% 14px",
      backgroundImage: `repeating-linear-gradient(90deg,${accent} 0 1px,transparent 1px 10px),repeating-linear-gradient(90deg,${accent} 0 2px,transparent 2px 50px)` }) };
    case "boulder": return { arial: true, price: pill, frame: { paddingBottom: 0 },
      below: strip(12, { marginTop: 18, borderRadius: 6, backgroundColor: text, backgroundImage: `repeating-linear-gradient(120deg,${text} 0 6px,${accent} 6px 8px)` }) };
    // Without space between them, the pieces of road join up.
    case "highway": return { arial: true, price: pill, frame: {}, body: { padding: "24px 0 24px 18px" },
      lead: <td width={38} aria-hidden="true" style={{ backgroundColor: text, fontSize: 0, backgroundRepeat: "no-repeat", backgroundSize: "4px 100%", backgroundPosition: "50% 0",
        backgroundImage: `repeating-linear-gradient(180deg,${background} 0 14px,transparent 14px 26px)` }}/> };
    case "stables": return { card: true, priceColumn: true, frame: { border: "2px solid " + accent, borderRadius: 6 },
      // The dotted border bites into the solid circle, like a pleated ribbon.
      price: { backgroundColor: accent, color: onAccent, border: "6px dotted " + background, borderRadius: "50%", padding: "17px 2px", minWidth: 70, boxSizing: "border-box", textAlign: "center" } };
    case "aurora": return { card: true, arial: true, price: pill, frame: { border: "1px solid " + accent + "66", borderRadius: 14, overflow: "hidden" }, body: { padding: "10px 16px 20px" },
      between: strip(30, { backgroundImage: `linear-gradient(180deg,transparent,${background}),linear-gradient(90deg,${accent},#8b6cff,${accent})` }) };
    case "crossing": return { card: true, arial: true, price: pill, frame: {}, inner: { border: "2px solid " + accent, padding: 14 },
      above: <div aria-hidden="true" style={{ height: 34, overflow: "hidden", textAlign: "center", fontSize: 0, lineHeight: 0 }}>
        {[34, 14, 22, 30, 12, 26, 18, 34, 20, 10, 28, 16, 32, 24].map((height, i) => <span key={i} style={{ display: "inline-block", verticalAlign: "top", width: i % 3 ? 16 : 22, height, marginTop: 34 - height, marginRight: 2, backgroundColor: accent }}/>)}
      </div> };
    case "linen": return { card: true, arial: true, frame: {}, body: { borderStyle: "solid", borderColor: accent, borderWidth: "0 2px 2px", padding: "12px 8px 16px" },
      above: strip(20, { borderTop: "2px solid " + text, backgroundRepeat: "no-repeat", backgroundSize: "8px 100%", backgroundPosition: "20% 0,80% 0", backgroundImage: `linear-gradient(${accent},${accent}),linear-gradient(${accent},${accent})` }) };
    case "spark": return { card: true, arial: true, frame: { border: "2px solid " + accent, borderRadius: 14 },
      lead: <td width={44} aria-hidden="true" style={{ verticalAlign: "middle", fontSize: 0, lineHeight: 0 }}>
        <div style={{ width: 26, height: 46, boxSizing: "border-box", border: "2px solid " + accent, borderRadius: 7, padding: 3 }}><div style={{ height: 19, borderRadius: 3, backgroundColor: accent }}/></div>
      </td> };
    case "fountain": return { card: true, frame: { border: "2px solid " + accent }, body: { padding: "14px 16px 20px" },
      between: strip(24, { backgroundColor: accent, backgroundSize: "24px 24px", backgroundImage: `radial-gradient(circle at 12px 12px,${gold} 4px,transparent 4.5px),`
        + [45, 135, 225, 315].map(angle => `linear-gradient(${angle}deg,${background} 25%,transparent 25%)`).join(",") }) };
    case "vanitas": return { frame: { paddingBottom: 0 }, photo: { border: "5px solid " + gold, padding: 5 },
      below: strip(34, { marginTop: 14, backgroundSize: "80px 34px", backgroundImage: `linear-gradient(90deg,${gold} 4px,transparent 4px),radial-gradient(circle at 42px -20px,transparent 41px,${accent} 42px 46px,transparent 47px)` }) };
    case "pagi": return { card: true, frame: {}, body: { borderBottom: "6px solid " + accent, padding: "12px 6px 14px" },
      above: <div aria-hidden="true" style={{ fontSize: 0, lineHeight: 0 }}>
        {[8, 30, 54, 78, 100].map(width => <div key={width} style={{ width: width + "%", height: 6, margin: "0 auto 3px", backgroundColor: accent, borderRadius: "3px 3px 0 0" }}/>)}
      </div> };
    case "seedbed": return { card: true, arial: true, price: pill, frame: { border: "2px solid " + accent }, inner: { padding: "14px 14px 10px" },
      below: strip(32, { backgroundRepeat: "repeat-x", backgroundSize: "20px 32px,20px 24px,100% 32px", backgroundPosition: "0 0,0 100%,0 0",
        backgroundImage: `radial-gradient(circle at 10px 9px,${accent} 7px,transparent 7.5px),linear-gradient(90deg,transparent 3px,${accent} 3px 17px,transparent 17px),linear-gradient(180deg,transparent 17px,${accent} 17px 21px,transparent 21px)` }) };
    case "dunk": return { card: true, arial: true, price: pill, frame: { border: "2px solid " + text + "66" }, inner: { padding: 14 },
      above: strip(22, { borderTop: "6px solid " + accent, borderBottom: "1px solid " + text + "66",
        backgroundImage: [55, 125].map(angle => `repeating-linear-gradient(${angle}deg,${text}88 0 1.5px,transparent 1.5px 13px)`).join(",") }) };
    case "brunch": return { priceColumn: true, frame: { borderBottom: "2px solid " + accent },
      price: { backgroundColor: "#ffc23d", color: "#3a2413", border: "8px solid #ffffff", borderRadius: "56% 44% 60% 40%", boxShadow: "0 2px 6px #46203c40", padding: "15px 2px", minWidth: 72, boxSizing: "border-box", textAlign: "center" } };
    case "hush": return { frame: {}, photo: { margin: 8, border: "1px solid " + accent, borderRadius: "50%", padding: 6, boxShadow: `0 0 0 7px ${background},0 0 0 8px ${accent}99` } };
    case "wingtip": return { card: true, arial: true, frame: { border: "2px solid " + text, borderRadius: 10, overflow: "hidden" }, inner: { padding: 14 }, price: { backgroundColor: text, color: readableOn(text, background), borderRadius: 5, padding: "5px 12px" },
      titleAbove: { backgroundColor: text, color: readableOn(text, background), padding: "10px 14px", backgroundImage: "linear-gradient(180deg,transparent calc(50% - 1px),#00000066 calc(50% - 1px) calc(50% + 1px),transparent calc(50% + 1px))" } };
    case "shelf": return { card: true, frame: {}, inner: { padding: "14px 0 18px" }, above: <div aria-hidden="true" style={{ height: 34, overflow: "hidden", borderBottom: "7px solid " + text, paddingLeft: 10, fontSize: 0, lineHeight: 0 }}>
      {[30, 24, 34, 28, 20, 32, 26, 34, 22, 30, 27, 34].map((height, i) => <span key={i} style={{ display: "inline-block", verticalAlign: "top", width: i % 4 ? 11 : 17, height, marginTop: 34 - height, marginRight: 2, backgroundColor: [accent, gold, text][i % 3] }}/>)}
    </div> };
    case "haven": return { card: true, arial: true, price: pill, frame: {}, inner: { border: "2px solid " + text, borderRadius: 26, padding: 14 },
      above: strip(34, { backgroundSize: "56px 34px", backgroundImage: [[28, 21, 6], [18, 14, 2.8], [24, 8, 2.8], [32, 8, 2.8], [38, 14, 2.8]].map(([x, y, r]) => `radial-gradient(circle at ${x}px ${y}px,${text} ${r}px,transparent ${r + 0.5}px)`).join(",") }) };
    default: return {};
  }
}

type ProductContent = {
  item: Props;
  image?: ReactNode;
  name: ReactNode;
  description?: ReactNode;
  price?: ReactNode;
  editing?: boolean;
  annotate?: boolean;
};

// This is shared by the gallery, the live editing controls and delivery.
// In the editor each field is an independent input, never inside a link.
export function PromotionProduct({ item, image, name, description, price, editing, annotate }: ProductContent) {
  const { productTheme: theme, href, productAction } = item;
  if (!theme) throw new Error("Missing product theme");
  const { accent, background, text } = item.templateColors ?? newsletterColors(theme);
  const market = theme === "market";
  const roast = theme === "roast";
  const pulse = theme === "pulse";
  const sundae = theme === "sundae";
  const sprout = theme === "sprout";
  const nook = theme === "nook";
  const stack = theme === "stack";
  const spritz = theme === "spritz";
  const summit = theme === "summit";
  const ribbon = theme === "ribbon";
  const crumb = theme === "crumb";
  const fret = theme === "fret";
  const maker = theme === "maker";
  const harvest = theme === "harvest";
  const encore = theme === "encore";
  const fetch = theme === "fetch";
  const brickyard = theme === "brickyard";
  const detour = theme === "detour";
  const shutter = theme === "shutter";
  const tide = theme === "tide";
  const blueprint = theme === "blueprint";
  const petal = theme === "petal";
  const bistro = theme === "bistro";
  const launch = theme === "launch";
  const rally = theme === "rally";
  const primer = theme === "primer";
  const savanna = theme === "savanna";
  const station = theme === "station";
  const lodge = theme === "lodge";
  const gather = theme === "gather";
  const vow = theme === "vow";
  const glow = theme === "glow";
  const smile = theme === "smile";
  const ledger = theme === "ledger";
  const cinema = theme === "cinema";
  const brew = theme === "brew";
  const confetti = theme === "confetti";
  const aloft = theme === "aloft";
  const garage = theme === "garage";
  const clipper = theme === "clipper";
  const creamery = theme === "creamery";
  const archive = theme === "archive";
  const metro = theme === "metro";
  const girder = theme === "girder";
  const airwave = theme === "airwave";
  // Mail clients that drop the gradient still show its solid fallback color.
  const stripes = (backgroundColor: string, gradient: string): CSSProperties => ({ backgroundColor, backgroundImage: gradient });
  const parts = productParts(theme, { accent, background, text });
  const badge = pulse || sundae || sprout || summit || maker || fetch || tide || primer || confetti || metro;
  const card = sprout || stack || spritz || summit || ribbon || fret || maker || encore || fetch || brickyard || tide || blueprint
    || launch || rally || primer || theme === "gather"
    || smile || cinema || aloft || clipper || creamery || girder || parts.card;
  // The price sits in its own column, across from the name and description.
  const priceColumn = roast || harvest || crumb || fret || shutter || rally || lodge || ledger || garage || airwave || !!parts.priceColumn;
  // The price fills a strip below the other details.
  const priceStrip = blueprint || gather || smile || glow || !!parts.priceStrip;
  const stacked = isStackedProduct(theme);
  const link = (child: ReactNode) => !editing && href
    ? <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "none" }}>{child}</a>
    : child;
  const right = item.imageSide === "right";
  const photo = image && <div style={parts.photo ?? (theme === "postcard" ? { backgroundColor: "#fff", padding: 6, boxShadow: "0 3px 12px #153c4a22" }
    : theme === "chapter" ? { backgroundColor: accent, padding: "0 0 7px 7px" }
    : theme === "canvas" ? { backgroundColor: "#ffffff", border: "5px solid " + text, padding: 9 }
    : shutter ? { borderTop: "5px dashed " + text, borderBottom: "5px dashed " + text, padding: "7px 0" }
    : petal ? { border: "3px double " + accent, borderRadius: "50%", padding: 5 }
    : confetti ? { border: "5px solid " + accent, borderRadius: "50%", overflow: "hidden" }
    : vow ? { width: "50%", margin: "0 auto", border: "1px solid " + accent, borderRadius: "200px 200px 0 0", padding: 6 }
    : brew ? { border: "2px dashed " + text, borderRadius: 16, padding: 6 }
    : archive ? { border: "1px solid " + text, padding: 7 } : undefined)}>
    {vow ? <div style={{ borderRadius: "200px 200px 0 0", overflow: "hidden" }}>{link(image)}</div> : link(image)}
  </div>;
  const picture = photo && <td width={(item.columnWidth ?? 34) + "%"} style={{ verticalAlign: "middle",
    ...(aloft && { backgroundColor: accent }),
    ...(metro && { paddingTop: 10, paddingBottom: 10 }),
    ...(rally || clipper ? { padding: item.gap ?? 10 } : { [right ? "paddingLeft" : "paddingRight"]: item.gap ?? 16 }) }}>{photo}</td>;
  const amount = price && <strong style={{
    display: "inline-block", fontFamily: blueprint || garage || brew ? "Courier New, monospace" : market || badge || stack || fret || harvest || encore || brickyard || detour || shutter || launch || rally || station || gather
      || smile || ledger || aloft || clipper || girder || airwave || parts.arial ? "Arial, sans-serif" : "Georgia, serif",
    fontSize: launch ? 24 : priceColumn || stack || priceStrip ? 18 : 16, marginTop: priceColumn || priceStrip ? 0 : 9, lineHeight: 1.3,
    ...(parts.price ?? (badge ? { backgroundColor: accent, color: readableOn(accent, background),
      padding: pulse ? "4px 9px" : "5px 14px", borderRadius: pulse ? undefined : summit || maker ? 4 : 20 } :
      stack || brickyard || station ? { backgroundColor: background, color: text, padding: "5px 12px", borderRadius: stack ? 8 : 4 } :
      garage ? { backgroundColor: text, color: readableOn(text, background), border: "2px solid " + accent, borderRadius: 6, padding: "5px 10px" } :
      girder ? { backgroundColor: text, color: readableOn(text, accent), padding: "6px 14px" } :
      archive ? { backgroundColor: accent, color: readableOn(accent, background), padding: "5px 14px 5px 10px", borderRadius: "20px 3px 3px 20px" } :
      creamery ? { color: readableOn(background, accent) } :
      smile ? { backgroundColor: accent, color: readableOn(accent, background), padding: "7px 20px 9px", borderRadius: "0 0 16px 16px" } :
      rally || gather ? { color: readableOn(accent, background), fontWeight: 900 } :
      // The double border leaves a thin inner line, like a road sign.
      detour ? { backgroundColor: accent, color: readableOn(accent, background), border: "3px double " + readableOn(accent, background),
        padding: "4px 12px", borderRadius: 8 } :
      encore ? { border: "2px solid " + accent, color: readableOn(item.background ?? background, accent), padding: "4px 12px" } :
      harvest ? { backgroundColor: accent, color: readableOn(accent, background), padding: "20px 6px", borderRadius: 60,
        minWidth: 64, boxSizing: "border-box", textAlign: "center" } :
      { color: market ? text : readableOn(item.background ?? background, accent) })),
  }}>{archive && <span aria-hidden="true">● </span>}{price}</strong>;
  const heading = <div style={{ fontWeight: nook ? 400 : stack || harvest || encore || brickyard || detour || shutter || rally || garage || girder ? 900 : 700, fontStyle: sundae || spritz ? "italic" : undefined,
      letterSpacing: "-0.025em", whiteSpace: "pre-line" }}>{link(name)}</div>;
  const details = <>
    {description && <div style={{ font: "14px/1.45 Arial, sans-serif", marginTop: 6, whiteSpace: "pre-line" }}>{description}</div>}
    {!priceColumn && !priceStrip && (nook && amount ? <div style={{ marginTop: 14, borderTop: "1px solid " + text + "40" }}>{amount}</div> : amount)}
    {href && productAction && <div data-product-field={annotate ? "action" : undefined} style={{ marginTop: 10, font: "bold 14px/1.4 Arial, sans-serif", textDecoration: "underline" }}>
      {link(productAction)}
    </div>}
  </>;
  const copy = <>{!maker && !lodge && !parts.titleAbove && heading}{details}</>;
  const block = { type: "Product" as const, props: item };
  const product = <div style={{ ...typography(block), ...blockSpacing(block),
    ...(parts.frame ?? (sprout ? { border: "2px solid " + accent, borderRadius: 24 } : stack ? { borderRadius: 24 } :
      spritz ? { border: "3px double " + accent, borderRadius: "40px 0" } :
      summit ? { border: "2px solid " + text, borderRadius: 14 } : ribbon ? { border: "2px solid " + gold } :
      crumb ? { borderBottom: "4px double " + accent } : maker ? { border: "2px solid " + accent } :
      encore ? { borderStyle: "solid", borderColor: accent, borderWidth: "1px 1px 1px 7px" } :
      fetch ? { border: "3px dashed " + accent, borderRadius: 28 } : brickyard ? { borderRadius: 10 } :
      tide ? { borderRadius: "28px 28px 28px 0" } : blueprint ? { border: "1px solid " + accent } :
      detour ? { borderBottom: "4px dashed " + accent } : petal ? { borderBottom: "3px dotted " + accent } :
      launch ? { border: "1px solid " + accent, borderTopWidth: 6, borderRadius: 10 } : rally ? { border: "2px solid " + accent } :
      primer ? { borderStyle: "solid", borderColor: accent, borderWidth: "2px 6px 6px 2px", borderRadius: 12 } :
      bistro ? { borderBottom: "1px solid " + accent } : gather ? { border: "2px solid " + text, borderRadius: 28 } :
      smile ? { border: "2px solid " + accent, borderRadius: "18px 18px 0 18px" } :
      glow ? { borderBottom: undefined } : cinema ? { border: "6px dotted " + background } :
      aloft ? { border: "2px solid " + text, borderRadius: 22, overflow: "hidden" } : garage ? { borderTop: "3px solid " + accent } :
      clipper ? { border: "2px solid " + text } : creamery ? { borderRadius: 8 } : girder ? { border: "3px solid " + text } :
      station || ledger || metro || vow ? undefined : lodge ? { borderBottom: "1px dashed " + accent } :
      { borderBottom: stacked ? undefined : "1px " + (theme === "postcard" ? "dashed " : "solid ") + text + "40" })) }}>
    {parts.above}
    {parts.titleAbove && <div style={parts.titleAbove}>{heading}</div>}
    {maker && <div style={{ backgroundColor: accent, color: readableOn(accent, background), padding: "10px 14px" }}>{heading}</div>}
    {crumb || fret || shutter || lodge || garage ? <>{lodge && heading}{lodge && photo ? <div style={{ marginTop: 14 }}>{photo}</div> : photo}<div style={{ padding: fret ? "14px 16px 16px" : photo ? "12px 0 0" : 0 }}><table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ tableLayout: "fixed", color: "inherit", font: "inherit" }}>
      <tbody><tr>
        <td style={{ verticalAlign: "top", textAlign: item.align ?? "left" }}>{copy}</td>
        {amount && <td width={garage ? "38%" : "24%"} style={{ verticalAlign: "top", textAlign: "right" }}>{amount}</td>}
      </tr></tbody>
    </table></div></> : savanna ? <>{photo}<table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ tableLayout: "fixed", color: "inherit", font: "inherit", marginTop: photo ? 14 : 0 }}>
      <tbody><tr>
        <td width="42%" style={{ verticalAlign: "top", textAlign: item.align ?? "left", paddingRight: 14 }}>{heading}</td>
        <td style={{ verticalAlign: "top", textAlign: item.align ?? "left", borderLeft: "3px solid " + accent, paddingLeft: 14 }}>{details}</td>
      </tr></tbody>
    </table></> : bistro ? <>{copy}{photo && <div style={{ marginTop: 18 }}>{photo}</div>}</> : stacked ? <>
      {photo}
      {photo && parts.between}
      {girder && <div style={{ height: 14, ...stripes(accent, `repeating-linear-gradient(135deg,${accent} 0 14px,${text} 14px 28px)`) }}/>}
      <div style={parts.body ?? (cinema || girder ? { padding: "14px 16px 18px" } : { marginTop: photo ? 12 : 0 })}>{copy}</div>
    </> :
      <div style={parts.inner ?? (maker || blueprint ? { padding: 14 } : undefined)}><table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ tableLayout: "fixed", color: "inherit", font: "inherit" }}>
        <tbody><tr>
          {parts.lead}
          {clipper && <td width={14} style={stripes(accent, `repeating-linear-gradient(135deg,${accent} 0 9px,${background} 9px 18px,${text} 18px 27px,${background} 27px 36px)`)}/>}
          {metro && <td width={28} style={{ verticalAlign: "middle", backgroundImage: `linear-gradient(90deg,transparent 9px,${accent} 9px 13px,transparent 13px)` }}>
            <div style={{ width: 12, height: 12, border: "5px solid " + accent, borderRadius: "50%", backgroundColor: background }}/>
          </td>}
          {airwave && <td width={42} style={{ verticalAlign: "middle" }}>
            <div aria-hidden="true" style={{ width: 30, height: 30, borderRadius: "50%", backgroundColor: accent, color: readableOn(accent, background),
              font: "12px/30px Arial, sans-serif", textAlign: "center" }}>▶&#xFE0E;</div>
          </td>}
          {!right && picture}
          <td style={{ verticalAlign: "middle", textAlign: item.align ?? "left", padding: rally || clipper ? "12px 10px" : station || aloft ? 16 : metro ? "20px 0 20px 8px" : undefined, ...parts.body,
            ...(aloft && { [right ? "borderRight" : "borderLeft"]: "3px dashed " + text }),
            ...(summit && picture && { [right ? "borderRight" : "borderLeft"]: "2px dashed " + text, [right ? "paddingRight" : "paddingLeft"]: item.gap ?? 16 }) }}>
            {creamery ? <div style={{ backgroundColor: background, border: "4px double " + accent, padding: "14px 8px" }}>{copy}</div> : copy}
            {glow && amount && <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ color: "inherit", marginTop: 12 }}><tbody><tr>
              <td style={{ borderBottom: "3px dotted " + accent }}/>
              <td width="1%" style={{ paddingLeft: 10, whiteSpace: "nowrap" }}>{amount}</td>
            </tr></tbody></table>}
          </td>
          {priceColumn && amount && <td width={harvest || parts.priceColumn ? "25%" : "22%"} style={{ verticalAlign: "middle", textAlign: rally ? "center" : "right",
            ...(rally && { backgroundColor: accent, padding: 6 }) }}>{amount}</td>}
          {right && picture}
        </tr></tbody>
      </table></div>}
    {parts.priceStrip && amount && <div style={parts.priceStrip}>{amount}</div>}
    {parts.below}
    {blueprint && amount && <div style={{ borderTop: "1px dashed " + accent, padding: "9px 14px", textAlign: "right" }}>{amount}</div>}
    {gather && amount && <div style={{ backgroundColor: accent, borderRadius: 30, marginTop: 14, padding: "9px 14px", textAlign: "center" }}>{amount}</div>}
  </div>;
  // Space the cards apart, without changing the author's own padding.
  return card ? <div style={{ paddingBottom: 14 }}>
    {product}{smile && amount && <div style={{ textAlign: "right" }}>{amount}</div>}
  </div> : product;
}

export function PromotionLetter({ theme, letter, renderPhoto = emailPhoto, slots }: LetterLayoutProps & {
  theme: ProductTheme;
  slots?: ReactNode;
}) {
  const { kicker, headline, intro, sections, closing, action, photos, design } = letter;
  const { accent, text, background, accentText } = newsletterColors(theme, design);
  const onAccent = readableOn(accent, background);
  const market = theme === "market";
  const pulse = theme === "pulse";
  const postcard = theme === "postcard";
  const habitat = theme === "habitat";
  const sundae = theme === "sundae";
  const sprout = theme === "sprout";
  const nook = theme === "nook";
  const muse = theme === "muse";
  const stack = theme === "stack";
  const summit = theme === "summit";
  const ribbon = theme === "ribbon";
  const maker = theme === "maker";
  const harvest = theme === "harvest";
  const fret = theme === "fret";
  const still = theme === "still";
  const encore = theme === "encore";
  const fetch = theme === "fetch";
  const brickyard = theme === "brickyard";
  const detour = theme === "detour";
  const tide = theme === "tide";
  const blueprint = theme === "blueprint";
  const savanna = theme === "savanna";
  const lantern = theme === "lantern";
  const station = theme === "station";
  const gather = theme === "gather";
  const petal = theme === "petal";
  const launch = theme === "launch";
  const rally = theme === "rally";
  const primer = theme === "primer";
  const banded = pulse || sundae || sprout || ribbon || harvest || fret || encore || fetch || brickyard
    || theme === "shutter" || tide || blueprint || launch || rally || primer || lantern || gather
    || ["glow", "smile", "confetti", "clipper", "garage", "girder", "airwave", "metro", "cinema", "ledger",
      "cellar", "masa", "quasar", "relay", "canopy", "patch", "console", "alpine", "octopus", "doorstep", "wreath",
      "balance", "slice", "malt", "atlas", "nourish", "vinyl", "cocoa", "hotline", "iron", "rialto", "skein", "latch", "syntax",
      "pasture", "freestyle", "frost",
      "range", "reef", "lavender", "baseline", "beam", "clay", "facade", "skyrocket", "pigment", "sakura", "snowfall", "bonsoir",
      "homebase", "squeeze", "circle", "forum", "arctic",
      "umami", "lounge", "tempo", "boulder", "highway", "aurora", "crossing", "spark", "fountain", "vanitas", "pagi", "seedbed",
      "dunk", "brunch", "wingtip", "haven"].includes(theme);
  const dark = muse || summit || maker || detour || savanna || station || theme === "chapter"
    || ["aloft", "archive", "creamery", "drift", "workshop", "guide", "stride", "sonata", "gazette", "counsel",
      "colosseum", "whiskers", "flask", "thesis", "cadence", "gambit", "fairway",
      "stables", "linen", "hush", "shelf"].includes(theme);
  const footer = market ? { backgroundColor: "#243fce", color: "#ffffff" } : banded ? { backgroundColor: accent, color: onAccent }
    : dark ? { backgroundColor: text, color: readableOn(text, background) } : { backgroundColor: background, color: text };
  const fontFamily = market || pulse || sprout || stack || summit || maker || harvest || fret || encore || fetch || brickyard
    || detour || theme === "shutter" || tide || blueprint || launch || rally || primer || station || gather
    || ["smile", "ledger", "confetti", "aloft", "garage", "clipper", "metro", "girder", "airwave",
      "masa", "drift", "workshop", "guide", "quasar", "relay", "stride", "patch", "console", "alpine", "octopus",
      "malt", "atlas", "nourish", "vinyl", "whiskers", "hotline", "iron", "flask", "syntax", "freestyle", "frost",
      "range", "cadence", "reef", "baseline", "beam", "facade", "skyrocket", "pigment", "snowfall", "homebase", "squeeze", "circle", "forum",
      "lounge", "boulder", "highway", "aurora", "crossing", "linen", "spark", "seedbed", "dunk", "wingtip", "haven"].includes(theme) ? "Arial, Helvetica, sans-serif" : "Georgia, serif";
  const cover = photos?.find(photo => photo.slot === 0);
  const photo = (ratio: string, radius = "0") => cover && renderPhoto(cover, {
    image: { aspectRatio: ratio, objectFit: "cover", borderRadius: radius },
  });
  const label: CSSProperties = { font: "700 12px/1.5 Arial, sans-serif", letterSpacing: "0.16em" };
  const title = (style: CSSProperties) => <h1 style={{
    fontFamily, color: "inherit", lineHeight: 1.02, margin: 0, fontWeight: 700,
    letterSpacing: "-0.045em", textWrap: "balance", ...style,
  }}>{headline}</h1>;
  const opening = <p style={{ margin: "14px 0 0", font: "16px/1.5 Arial, sans-serif", color: "inherit", whiteSpace: "pre-line" }}>{intro}</p>;
  function header() {
    switch (theme) {
      case "market": return <>
        <div style={{ ...label, padding: "12px 4%", textAlign: "center", color: readableOn(accent, text), backgroundColor: accent }}>✳　{kicker}　✳</div>
        <div style={{ backgroundColor: "#243fce", padding: "6% 5%", color: "#ffffff" }}>
          {title({ fontSize: "clamp(38px,9vw,62px)" })}
          {opening}
        </div>
        {photo("2 / 1")}
      </>;
      case "pulse": return <>
        <div style={{ padding: "5% 6%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>///　{kicker}</div>
          {title({ textTransform: "uppercase", fontStyle: "italic", fontWeight: 900, fontSize: "clamp(36px,8vw,56px)" })}
        </div>
        {photo("2.6 / 1")}
        <div style={{ borderTop: "5px solid " + accent, padding: "0 6% 2%", color: accentText }}>{opening}</div>
      </>;
      case "roast": return <div style={{ backgroundColor: accent, color: onAccent, display: "flex", flexWrap: "wrap",
        alignItems: "center", gap: 20, padding: "6%", textAlign: "center" }}>
        <div style={{ flex: "1.2 1 190px", minWidth: 0 }}>
          <div style={{ ...label, marginBottom: 18 }}>✦　{kicker}　✦</div>
          {title({ fontSize: "clamp(38px,8vw,51px)" })}
          {opening}
        </div>
        {cover && <div style={{ flex: "1 1 150px", minWidth: 0 }}>{photo("4 / 5", "50% 50% 6px 6px")}</div>}
      </div>;
      case "habitat": return <>
        <div style={{ ...label, backgroundColor: accent, color: onAccent, padding: "17px 6%" }}>◩　{kicker}</div>
        {photo("2.25 / 1")}
        <div style={{ padding: "5% 6% 3%" }}>
          {title({ fontSize: "clamp(34px,7vw,47px)", fontWeight: 400 })}
          {opening}
        </div>
      </>;
      case "postcard": return <div style={{ textAlign: "center", padding: "0 6% 3%" }}>
        <div style={{ height: 8, backgroundImage: "repeating-linear-gradient(120deg," + accent + " 0 14px,transparent 14px 24px," + text + " 24px 38px,transparent 38px 48px)" }}/>
        <div style={{ ...label, color: accentText, fontFamily: "Courier New, monospace", margin: "26px 0 12px" }}>✈　{kicker}</div>
        {title({ fontSize: "clamp(38px,8vw,56px)", fontStyle: "italic" })}
        {cover && <div style={{ marginTop: 20 }}>{photo("2.4 / 1")}</div>}
        {opening}
      </div>;
      case "sundae": return <>
        <div style={{ backgroundColor: accent, color: onAccent, textAlign: "center", padding: "7% 8% 9%",
          borderRadius: "0 0 50% 50% / 0 0 44px 44px" }}>
          <div style={{ ...label, marginBottom: 16 }}>●　{kicker}　●</div>
          {title({ fontSize: "clamp(40px,9vw,60px)", fontStyle: "italic" })}
          {opening}
        </div>
        {cover && <div style={{ padding: "5% 6% 0" }}>{photo("2.2 / 1", "28px")}</div>}
      </>;
      case "sprout": return <div style={{ padding: "6% 6% 2%" }}>
        <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, borderRadius: 20,
          padding: "6px 14px", marginBottom: 16 }}>{kicker}</div>
        {title({ fontSize: "clamp(36px,8vw,54px)" })}
        {opening}
        {cover && <div style={{ marginTop: 22 }}>{photo("2.4 / 1", "80px 24px 80px 24px")}</div>}
      </div>;
      case "nook": return <div style={{ padding: "6% 6% 0" }}>
        <div style={{ ...label, color: accentText, borderBottom: "1px solid " + text + "40", paddingBottom: 14, marginBottom: 22 }}>{kicker}</div>
        {title({ fontSize: "clamp(38px,8vw,56px)", fontWeight: 400 })}
        {opening}
        {cover && <div style={{ marginTop: 24 }}>{photo("2 / 1", "120px 120px 0 0")}</div>}
      </div>;
      case "muse": return <>
        <div style={{ ...label, letterSpacing: "0.32em", textAlign: "center", padding: "17px 5%", borderBottom: "1px solid " + text + "40" }}>{kicker}</div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center" }}>
          {cover && <div style={{ flex: "1 1 195px", minWidth: 0 }}>{photo("4 / 5")}</div>}
          <div style={{ flex: "1 1 195px", minWidth: 0, boxSizing: "border-box", padding: "7% 5%", textAlign: cover ? "left" : "center" }}>
            {title({ fontSize: "clamp(36px,8vw,52px)", fontWeight: 400, textTransform: "uppercase" })}
            {opening}
          </div>
        </div>
      </>;
      case "stack": return <>
        <div style={{ textAlign: "center", padding: "6% 6% 5%" }}>
          <div style={{ ...label, marginBottom: 12 }}>★　{kicker}　★</div>
          {title({ fontSize: "clamp(42px,10vw,66px)", fontWeight: 900, textTransform: "uppercase", color: accentText })}
          {opening}
          {cover && <div style={{ marginTop: 22 }}>{photo("2 / 1", "120px 120px 28px 28px")}</div>}
        </div>
        <div style={{ height: 16, marginBottom: 14, backgroundImage: "repeating-linear-gradient(90deg," + accent + " 0 20px,#fff5d6 20px 40px)" }}/>
      </>;
      case "spritz": return <div style={{ textAlign: "center", padding: "6% 6% 3%" }}>
        <div style={{ ...label, color: accentText, letterSpacing: "0.24em", marginBottom: 16 }}>✦　{kicker}　✦</div>
        {title({ fontSize: "clamp(40px,8vw,58px)", fontStyle: "italic", fontWeight: 400 })}
        {opening}
        {cover && <div style={{ marginTop: 24 }}>{photo("2 / 1", "60px 0")}</div>}
      </div>;
      case "summit": return <>
        <div style={{ ...footer, padding: "6%", borderBottom: "6px solid " + accent }}>
          <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, borderRadius: 4, padding: "6px 12px", marginBottom: 18 }}>▲　{kicker}</div>
          {title({ fontSize: "clamp(36px,8vw,56px)" })}
          {opening}
          {cover && <div style={{ marginTop: 24 }}>{photo("2 / 1", "8px")}</div>}
        </div>
        <div style={{ height: 14 }}/>
      </>;
      case "ribbon": return <div style={{ textAlign: "center", borderTop: "8px solid " + gold, padding: "6% 6% 2%" }}>
        <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title({ fontSize: "clamp(40px,9vw,60px)", fontStyle: "italic", color: accentText })}
        {opening}
        {cover && <div style={{ marginTop: 24, padding: 8, border: "2px solid " + gold }}>{photo("2 / 1")}</div>}
      </div>;
      case "crumb": return <div style={{ textAlign: "center", padding: "4% 6% 0" }}>
        <div style={{ ...label, color: accentText, padding: "11px 0", borderTop: "4px double " + accent, borderBottom: "1px solid " + accent }}>◆　{kicker}　◆</div>
        {title({ fontSize: "clamp(38px,8vw,56px)", color: accentText, margin: "24px 0 0" })}
        {opening}
        {cover && <div style={{ marginTop: 22 }}>{photo("2.2 / 1", "2px")}</div>}
      </div>;
      case "fret": return <>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 24, padding: "6%", borderBottom: "6px double " + accent }}>
          <div style={{ flex: "1.2 1 195px", minWidth: 0 }}>
            <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, padding: "6px 12px", marginBottom: 16 }}>{kicker}</div>
            {title({ fontSize: "clamp(38px,8vw,54px)", fontWeight: 900, textTransform: "uppercase" })}
            {opening}
          </div>
          {cover && <div style={{ flex: "1 1 195px", minWidth: 0 }}>{photo("1 / 1", "140px 140px 8px 8px")}</div>}
        </div>
        <div style={{ height: 14 }}/>
      </>;
      case "maker": return <div style={{ borderTop: "5px dashed " + accent, padding: "6% 6% 3%" }}>
        <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, fontFamily: "Courier New, monospace", padding: "6px 10px", marginBottom: 16 }}>{kicker}</div>
        {title({ fontSize: "clamp(36px,8vw,54px)" })}
        {opening}
        {cover && <div style={{ marginTop: 22 }}>{photo("2.2 / 1", "12px")}</div>}
      </div>;
      case "harvest": return <>
        <div style={{ backgroundColor: accent, color: onAccent, textAlign: "center", padding: "6%" }}>
          <div style={{ ...label, display: "inline-block", border: "2px solid " + onAccent, borderRadius: 22, padding: "5px 14px", marginBottom: 16 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,62px)", fontWeight: 900 })}
          {opening}
        </div>
        {cover && <div style={{ borderBottom: "8px solid " + accent }}>{photo("2.4 / 1")}</div>}
      </>;
      case "still": return <div style={{ textAlign: "center", padding: "7% 6% 2%" }}>
        <div style={{ ...label, color: accentText, letterSpacing: "0.3em", marginBottom: 18 }}>{kicker}</div>
        {title({ fontSize: "clamp(38px,8vw,56px)", fontWeight: 400 })}
        {opening}
        {cover && <div style={{ marginTop: 26 }}>{photo("2.2 / 1", "200px")}</div>}
      </div>;
      case "encore": return <>
        {photo("2 / 1")}
        <div style={{ padding: "5% 6% 3%", borderTop: "7px solid " + accent }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.24em", marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,68px)", fontWeight: 900, textTransform: "uppercase" })}
          {opening}
        </div>
      </>;
      case "fetch": return <>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 24, padding: "6%", backgroundColor: accent, color: onAccent }}>
          <div style={{ flex: "1.4 1 195px", minWidth: 0 }}>
            <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
            {title({ fontSize: "clamp(36px,8vw,52px)" })}
            {opening}
          </div>
          {cover && <div style={{ flex: "1 1 160px", minWidth: 0, maxWidth: 240, margin: "0 auto" }}>{photo("1 / 1", "50%")}</div>}
        </div>
        <div style={{ height: 14 }}/>
      </>;
      case "chapter": return <div style={{ borderTop: "10px solid " + accent, padding: "6% 6% 0" }}>
        <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title({ fontSize: "clamp(38px,8vw,58px)" })}
        {opening}
        {cover && <div style={{ marginTop: 24 }}>{photo("2.4 / 1")}</div>}
        <div style={{ borderBottom: "4px double " + text, height: 22 }}/>
      </div>;
      case "brickyard": return <>
        <div style={{ height: 18, backgroundImage: "repeating-linear-gradient(90deg," + accent + " 0 40px," + gold + " 40px 80px," + text + " 80px 120px)" }}/>
        <div style={{ textAlign: "center", padding: "6% 5% 2%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>■　{kicker}　■</div>
          {title({ fontSize: "clamp(40px,10vw,64px)", fontWeight: 900 })}
          {opening}
          {cover && <div style={{ marginTop: 22, border: "6px solid " + text, borderRadius: 14 }}>{photo("2.2 / 1", "8px")}</div>}
        </div>
      </>;
      case "canvas": return <>
        <div style={{ backgroundColor: accent, color: onAccent, textAlign: "center", padding: "6% 7%" }}>
          <div style={{ ...label, letterSpacing: "0.26em", marginBottom: 16 }}>{kicker}</div>
          {title({ fontSize: "clamp(38px,8vw,58px)", fontWeight: 400 })}
          {opening}
        </div>
        {photo("2.2 / 1")}
      </>;
      case "detour": return <>
        <div style={{ padding: "6% 6% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,66px)", fontWeight: 900, textTransform: "uppercase" })}
          {opening}
          {cover && <div style={{ marginTop: 22 }}>{photo("2.2 / 1", "12px")}</div>}
        </div>
        <div style={{ backgroundColor: text, padding: "10px 0" }}><div style={{ borderTop: "4px dashed " + gold }}/></div>
      </>;
      case "shutter": return <div style={{ padding: "6% 0 1%" }}>
        <div style={{ ...label, color: accentText, fontFamily: "Courier New, monospace", padding: "0 6%", marginBottom: 14 }}>●　{kicker}</div>
        <div style={{ padding: "0 6%" }}>
          {title({ fontSize: "clamp(38px,9vw,60px)", fontWeight: 900 })}
          {opening}
        </div>
        {cover && <div style={{ marginTop: 24, borderTop: "6px solid " + accent }}>{photo("2.2 / 1")}</div>}
      </div>;
      case "tide": return <>
        {photo("2.1 / 1", "0 0 0 90px")}
        <div style={{ padding: "6% 6% 3%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>≈　{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,60px)", fontStyle: "italic" })}
          {opening}
        </div>
      </>;
      case "blueprint": return <>
        <div style={{ backgroundColor: accent, color: onAccent, padding: 14 }}>
          <div style={{ border: "1px solid " + onAccent, padding: "5%" }}>
            <div style={{ ...label, fontFamily: "Courier New, monospace", borderBottom: "1px dashed " + onAccent, paddingBottom: 14, marginBottom: 20 }}>+　{kicker}</div>
            {title({ fontSize: "clamp(36px,8vw,54px)" })}
            {opening}
          </div>
        </div>
        {photo("2.3 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "petal": return <div style={{ textAlign: "center", borderTop: "5px double " + accent, padding: "6% 6% 1%" }}>
        <div style={{ ...label, color: accentText, marginBottom: 16 }}>✿　{kicker}　✿</div>
        {title({ fontSize: "clamp(40px,8vw,58px)", fontStyle: "italic" })}
        {opening}
        {cover && <div style={{ marginTop: 24 }}>{photo("2 / 1", "50%")}</div>}
      </div>;
      case "bistro": return <>
        {photo("2.2 / 1")}
        <div style={{ textAlign: "center", padding: "7% 8% 5%", borderBottom: "4px double " + accent }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.3em", marginBottom: 18 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,8vw,60px)", fontWeight: 400, color: accentText })}
          {opening}
        </div>
      </>;
      case "launch": return <div style={{ textAlign: "center", padding: "7% 5% 3%" }}>
        <div style={{ ...label, display: "inline-block", color: accentText, border: "1px solid " + accent, borderRadius: 20, padding: "6px 16px", marginBottom: 20 }}>{kicker}</div>
        {title({ fontSize: "clamp(38px,9vw,60px)" })}
        {opening}
        {cover && <div style={{ marginTop: 26 }}>{photo("2.2 / 1", "14px")}</div>}
      </div>;
      case "rally": return <>
        <div style={{ ...label, letterSpacing: "0.24em", backgroundColor: accent, color: onAccent, padding: "13px 6%" }}>{kicker}</div>
        <div style={{ padding: "6%" }}>
          {title({ fontSize: "clamp(42px,10vw,68px)", fontWeight: 900, fontStyle: "italic", textTransform: "uppercase" })}
          {opening}
        </div>
        {photo("2.4 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "primer": return <>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "6%" }}>
          <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(38px,8vw,56px)" })}
          {opening}
        </div>
        {cover && <div style={{ borderBottom: "6px solid " + text }}>{photo("2.4 / 1")}</div>}
        <div style={{ height: 14 }}/>
      </>;
      case "savanna": return <>
        {photo("2 / 1")}
        <div style={{ height: 14, backgroundImage: "repeating-linear-gradient(115deg," + text + " 0 12px,transparent 12px 24px)" }}/>
        <div style={{ padding: "5% 6% 2%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,68px)" })}
          {opening}
        </div>
      </>;
      case "lantern": return <div style={{ textAlign: "center" }}>
        {photo("2 / 1", "0 0 200px 200px")}
        <div style={{ padding: "5% 7% 2%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.28em", marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(38px,8vw,58px)", color: accentText })}
          {opening}
        </div>
      </div>;
      case "station": return <>
        <div style={{ padding: "6% 6% 5%" }}>
          <div style={{ ...label, borderBottom: "3px solid " + text, paddingBottom: 12, marginBottom: 20 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,62px)", fontWeight: 900 })}
          {opening}
        </div>
        {photo("2.4 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "lodge": return <div style={{ textAlign: "center" }}>
        {photo("2 / 1")}
        <div style={{ padding: "6% 7% 4%", borderBottom: "1px dashed " + accent }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>▲　{kicker}　▲</div>
          {title({ fontSize: "clamp(40px,8vw,60px)", fontWeight: 400 })}
          {opening}
        </div>
      </div>;
      case "gather": return <>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "6%" }}>
          <div style={{ ...label, marginBottom: 14 }}>♥　{kicker}</div>
          {title({ fontSize: "clamp(38px,9vw,60px)" })}
          {opening}
          {cover && <div style={{ marginTop: 24 }}>{photo("2.2 / 1", "28px")}</div>}
        </div>
        <div style={{ height: 14 }}/>
      </>;
      case "vow": return <div style={{ padding: 14 }}>
        <div style={{ border: "4px double " + accent, padding: "7% 6%", textAlign: "center" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.28em", marginBottom: 18 }}>{kicker}</div>
          {title({ fontSize: "clamp(38px,8vw,60px)", fontStyle: "italic", fontWeight: 400 })}
          {opening}
        </div>
        {cover && <div style={{ marginTop: 14 }}>{photo("2.2 / 1")}</div>}
      </div>;
      case "glow": return <>
        {photo("2 / 1", "0 0 50% 50%")}
        <div style={{ padding: "6% 6% 2%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>✧　{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,62px)", fontWeight: 400, color: accentText })}
          {opening}
        </div>
      </>;
      case "smile": return <div style={{ padding: "5% 6% 3%" }}>
        {cover && <div style={{ borderBottom: "8px solid " + accent, borderRadius: 24 }}>{photo("2.1 / 1", "20px")}</div>}
        <div style={{ ...label, color: accentText, margin: "26px 0 10px" }}>✚　{kicker}</div>
        {title({ fontSize: "clamp(38px,9vw,58px)" })}
        {opening}
      </div>;
      case "ledger": return <>
        <div style={{ borderTop: "10px solid " + accent, padding: "6% 6% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(38px,8vw,56px)" })}
          <div style={{ borderTop: "2px solid " + text, marginTop: 20 }}>{opening}</div>
        </div>
        {photo("2.6 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "cinema": return <div style={{ textAlign: "center" }}>
        <div style={{ backgroundColor: accent, color: onAccent, margin: "5% 6% 0", border: "6px dotted " + background, padding: "5%" }}>
          <div style={{ ...label, letterSpacing: "0.24em", marginBottom: 14 }}>★　{kicker}　★</div>
          {title({ fontSize: "clamp(38px,8vw,58px)" })}
        </div>
        <div style={{ padding: "0 8% 5%" }}>{opening}</div>
        {photo("2.3 / 1")}
        <div style={{ height: 14 }}/>
      </div>;
      case "brew": return <>
        {photo("2.2 / 1")}
        <div style={{ padding: "5% 5% 2%" }}>
          <div style={{ border: "2px dashed " + text, borderRadius: 16, padding: "6% 5%", textAlign: "center" }}>
            <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
            {title({ fontFamily: "Courier New, monospace", fontSize: "clamp(34px,8vw,52px)" })}
            {opening}
          </div>
        </div>
      </>;
      case "confetti": return <div style={{ textAlign: "center" }}>
        <div style={{ height: 16, backgroundImage: `radial-gradient(circle at 12px 0,${accent} 11px,transparent 12px)`, backgroundSize: "24px 16px" }}/>
        <div style={{ padding: "5% 7%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>✦　{kicker}　✦</div>
          {title({ fontSize: "clamp(42px,10vw,68px)", fontWeight: 900, color: accentText })}
          {opening}
        </div>
        {cover && <div style={{ padding: "0 5%" }}>{photo("2.4 / 1", "80px")}</div>}
      </div>;
      case "aloft": return <>
        {photo("2 / 1")}
        <div style={{ backgroundColor: accent, color: onAccent, padding: "12px 6%", ...label }}>✈　{kicker}</div>
        <div style={{ padding: "5% 6% 3%" }}>
          {title({ fontSize: "clamp(42px,10vw,66px)" })}
          {opening}
        </div>
      </>;
      case "garage": return <>
        {photo("2.2 / 1")}
        <div style={{ borderTop: "5px solid " + accent, padding: "5% 6% 3%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,62px)", fontWeight: 900, textTransform: "uppercase" })}
          {opening}
        </div>
      </>;
      case "clipper": return <>
        <div style={{ height: 18, backgroundColor: accent, backgroundImage: `repeating-linear-gradient(135deg,${accent} 0 18px,${background} 18px 36px,${text} 36px 54px,${background} 54px 72px)` }}/>
        <div style={{ backgroundColor: text, color: readableOn(text, background), padding: "6%", textAlign: "center" }}>
          <div style={{ ...label, marginBottom: 14 }}>✂　{kicker}</div>
          {title({ fontSize: "clamp(38px,9vw,60px)", fontWeight: 900 })}
          {opening}
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "creamery": return <>
        <div style={{ backgroundColor: accent, padding: "6%" }}>
          <div style={{ backgroundColor: background, border: "4px double " + accent, padding: "6% 5%", textAlign: "center" }}>
            <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
            {title({ fontSize: "clamp(36px,8vw,56px)" })}
            {opening}
          </div>
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "archive": return <div style={{ padding: "5% 5% 2%" }}>
        <div style={{ ...label, fontFamily: "Courier New, monospace", borderTop: "1px solid " + text, borderBottom: "1px solid " + text, padding: "10px 0", marginBottom: 22 }}>◆　{kicker}</div>
        {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 400 })}
        {opening}
        {cover && <div style={{ border: "1px solid " + text, padding: 7, marginTop: 24 }}>{photo("2.3 / 1")}</div>}
      </div>;
      case "metro": return <>
        <div style={{ padding: "6% 6% 5%" }}>
          <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, borderRadius: 20, padding: "6px 16px", marginBottom: 18 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,62px)" })}
          {opening}
        </div>
        {photo("2.2 / 1")}
      </>;
      case "girder": return <>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "6%" }}>
          <div style={{ ...label, marginBottom: 14 }}>■　{kicker}</div>
          {title({ fontSize: "clamp(40px,10vw,66px)", fontWeight: 900, textTransform: "uppercase" })}
          {opening}
        </div>
        <div style={{ height: 18, backgroundColor: text, backgroundImage: `repeating-linear-gradient(135deg,${accent} 0 18px,${text} 18px 36px)` }}/>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "airwave": return <div style={{ textAlign: "center" }}>
        <div style={{ padding: "6% 6% 5%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.24em", marginBottom: 14 }}>▂▅▇▃　{kicker}</div>
          {title({ fontSize: "clamp(38px,9vw,60px)" })}
          {opening}
        </div>
        {cover && <div style={{ padding: "0 6% 2%" }}>{photo("2.2 / 1", "16px")}</div>}
      </div>;
      case "cellar": return <div style={{ textAlign: "center", padding: "6% 6% 2%" }}>
        <div style={{ borderTop: "7px solid " + accent, borderBottom: "7px solid " + accent, padding: "6% 3%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.28em", marginBottom: 16 }}>{kicker}</div>
          {title({ fontSize: "clamp(38px,8vw,60px)", color: accentText })}
          {opening}
        </div>
        {cover && <div style={{ marginTop: 22 }}>{photo("2.2 / 1")}</div>}
      </div>;
      case "masa": return <div style={{ textAlign: "center" }}>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "6% 6% 4%" }}>
          <div style={{ ...label, marginBottom: 14 }}>✹　{kicker}　✹</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 900 })}
          {opening}
        </div>
        <div style={{ height: 24, backgroundSize: "48px 48px", backgroundImage: `linear-gradient(135deg,${accent} 25%,transparent 25%),linear-gradient(225deg,${accent} 25%,transparent 25%)` }}/>
        {cover && <div style={{ padding: "3% 6%" }}>{photo("2.2 / 1", "20px")}</div>}
      </div>;
      case "facet": return <div style={{ textAlign: "center", padding: "7% 6% 3%" }}>
        <div aria-hidden="true" style={{ color: accentText, fontSize: 18, marginBottom: 14 }}>◆</div>
        <div style={{ ...label, color: accentText, letterSpacing: "0.3em", marginBottom: 16 }}>{kicker}</div>
        {title({ fontSize: "clamp(38px,8vw,58px)", fontWeight: 400 })}
        {opening}
        {cover && <div style={{ border: "1px solid " + accent, padding: 10, marginTop: 26 }}>{photo("2.2 / 1")}</div>}
      </div>;
      case "drift": return <>
        {photo("2 / 1", "0 0 60px 60px")}
        <div style={{ textAlign: "center", padding: "6% 8% 4%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>☾　{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,62px)" })}
          {opening}
        </div>
      </>;
      case "workshop": return <>
        <div style={{ padding: "6%" }}>
          <div style={{ backgroundColor: accent, color: readableOn(accent, text), borderRadius: "2px 2px 60px 2px", boxShadow: "0 5px 12px #00000026", padding: "7% 6%" }}>
            <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
            {title({ fontSize: "clamp(38px,8vw,58px)" })}
            {opening}
          </div>
        </div>
        {photo("2.4 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "guide": return <>
        {photo("2.2 / 1")}
        <div style={{ height: 22, backgroundColor: accent, backgroundImage: `linear-gradient(90deg,${accent} 0 34%,${gold} 34% 67%,${text} 67% 100%)` }}/>
        <div style={{ padding: "5% 5% 2%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,64px)", fontWeight: 900 })}
          {opening}
        </div>
      </>;
      case "quasar": return <div style={{ textAlign: "center" }}>
        {photo("2 / 1")}
        <div style={{ borderTop: "1px solid " + accent, padding: "6% 7% 3%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.3em", marginBottom: 14 }}>✦　{kicker}　✦</div>
          {title({ fontSize: "clamp(40px,9vw,64px)", color: accentText })}
          {opening}
        </div>
      </div>;
      case "relay": return <>
        <div style={{ ...label, backgroundColor: text, color: readableOn(text, accent), padding: "12px 6%" }}>→　{kicker}</div>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "6%" }}>
          {title({ fontSize: "clamp(42px,10vw,68px)", fontWeight: 900 })}
          {opening}
        </div>
        {photo("2.4 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "canopy": return <div style={{ padding: "5% 6% 2%" }}>
        {cover && <div style={{ borderRadius: "0 100px 0 100px", overflow: "hidden" }}>{photo("2 / 1")}</div>}
        <div style={{ ...label, color: accentText, margin: "28px 0 12px" }}>☀　{kicker}</div>
        {title({ fontSize: "clamp(40px,9vw,60px)" })}
        {opening}
      </div>;
      case "stride": return <>
        <div style={{ textAlign: "center", padding: "6% 6% 5%" }}>
          <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, padding: "7px 16px", marginBottom: 18 }}>{kicker}</div>
          {title({ fontSize: "clamp(44px,11vw,76px)", fontWeight: 900, fontStyle: "italic" })}
          {opening}
        </div>
        {cover && <div style={{ borderTop: "4px solid " + accent, borderBottom: "4px solid " + accent }}>{photo("2.4 / 1")}</div>}
        <div style={{ height: 14 }}/>
      </>;
      case "patch": return <>
        <div style={{ backgroundColor: accent, color: onAccent, textAlign: "center", padding: "6%", borderBottom: "3px dashed " + background }}>
          <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(38px,9vw,60px)" })}
          {opening}
        </div>
        {photo("2.2 / 1")}
      </>;
      case "console": return <div style={{ padding: "5%" }}>
        <div style={{ border: "2px solid " + accent, borderRadius: 18, boxShadow: "0 0 24px " + accent, padding: "6% 5%", textAlign: "center" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>▶　{kicker}</div>
          {title({ fontSize: "clamp(38px,9vw,60px)", fontWeight: 900 })}
          {opening}
        </div>
        {cover && <div style={{ marginTop: 24 }}>{photo("2.3 / 1", "18px")}</div>}
      </div>;
      case "sonata": return <>
        {photo("2.3 / 1")}
        <div style={{ height: 12, backgroundColor: text }}/>
        <div style={{ padding: "5% 6% 3%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>♫　{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,64px)", fontStyle: "italic" })}
          {opening}
        </div>
      </>;
      case "alpine": return <>
        {photo("2 / 1")}
        <div style={{ height: 26, backgroundColor: background, backgroundSize: "52px 52px", backgroundPosition: "0 100%",
          backgroundImage: `linear-gradient(45deg,${accent} 25%,transparent 25%),linear-gradient(315deg,${accent} 25%,transparent 25%)` }}/>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "3% 6% 6%" }}>
          <div style={{ ...label, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,66px)", fontWeight: 900 })}
          {opening}
        </div>
        <div style={{ height: 14 }}/>
      </>;
      case "octopus": return <div style={{ textAlign: "center", padding: "6% 6% 2%" }}>
        {cover && <div style={{ width: "56%", margin: "0 auto 26px", border: "12px solid " + accent, borderRadius: "50%", padding: 6 }}>{photo("1 / 1", "50%")}</div>}
        <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
        {title({ fontSize: "clamp(40px,9vw,62px)" })}
        {opening}
      </div>;
      case "gazette": return <div style={{ textAlign: "center", padding: "4% 6% 2%" }}>
        <div style={{ ...label, borderTop: "1px solid " + text, borderBottom: "4px double " + text, padding: "10px 0", marginBottom: 20 }}>{kicker}</div>
        {title({ fontSize: "clamp(44px,11vw,76px)", fontWeight: 900 })}
        {opening}
        {cover && <div style={{ borderTop: "1px solid " + text, marginTop: 20, paddingTop: 20 }}>{photo("2.1 / 1")}</div>}
      </div>;
      case "counsel": return <>
        {photo("2.4 / 1")}
        <div style={{ padding: "6% 6% 4%" }}>
          <div style={{ borderLeft: "5px solid " + accent, paddingLeft: "5%" }}>
            <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
            {title({ fontSize: "clamp(36px,8vw,54px)", fontWeight: 400 })}
            {opening}
          </div>
        </div>
      </>;
      case "steep": return <div style={{ textAlign: "center" }}>
        {photo("2 / 1")}
        <div aria-hidden="true" style={{ width: 2, height: 36, backgroundColor: accent, margin: "0 auto" }}/>
        <div style={{ padding: "0 6% 3%" }}>
          <div style={{ border: "2px solid " + accent, borderRadius: "36px 36px 6px 6px", padding: "6% 5%" }}>
            <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
            {title({ fontSize: "clamp(36px,8vw,56px)", color: accentText })}
            {opening}
          </div>
        </div>
      </div>;
      case "doorstep": return <>
        <div style={{ textAlign: "center", padding: "6% 7% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>⌂　{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,62px)" })}
          {opening}
        </div>
        {cover && <div style={{ padding: "0 5% 1%" }}>{photo("2.2 / 1", "200px 200px 12px 12px")}</div>}
      </>;
      case "wreath": return <>
        <div style={{ backgroundColor: accent, backgroundImage: `repeating-linear-gradient(135deg,${accent} 0 16px,${background} 16px 32px)`, padding: 14 }}>
          <div style={{ backgroundColor: background, textAlign: "center", padding: "7% 6%" }}>
            <div style={{ ...label, color: accentText, marginBottom: 14 }}>❄　{kicker}　❄</div>
            {title({ fontSize: "clamp(38px,8vw,60px)", fontStyle: "italic", color: accentText })}
            {opening}
          </div>
        </div>
        {photo("2.3 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "balance": return <div style={{ textAlign: "center", padding: "7% 6% 2%" }}>
        <div style={{ ...label, color: accentText, letterSpacing: "0.28em", marginBottom: 16 }}>{kicker}</div>
        {title({ fontSize: "clamp(40px,9vw,64px)", fontWeight: 400 })}
        {opening}
        {cover && <div style={{ borderRadius: "300px 300px 0 0", overflow: "hidden", borderBottom: "6px solid " + accent, marginTop: 26 }}>{photo("2 / 1")}</div>}
      </div>;
      case "slice": return <>
        <div style={{ height: 40, backgroundImage: `repeating-linear-gradient(90deg,${accent}99 0 20px,transparent 20px 40px),repeating-linear-gradient(180deg,${accent}99 0 20px,transparent 20px 40px)` }}/>
        <div style={{ textAlign: "center", padding: "6% 7% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,68px)", color: accentText })}
          {opening}
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "malt": return <>
        {photo("2.2 / 1")}
        <div style={{ height: 16, backgroundColor: "#fffaf0" }}/>
        <div style={{ height: 20, backgroundSize: "36px 20px", backgroundImage: "radial-gradient(circle at 18px 0,#fffaf0 17px,transparent 18px)" }}/>
        <div style={{ padding: "4% 6% 3%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 900 })}
          {opening}
        </div>
      </>;
      case "atlas": return <div style={{ padding: "5% 6% 2%" }}>
        {cover && <div style={{ border: "2px dashed " + accent, borderRadius: 28, padding: 8 }}>{photo("2.1 / 1", "20px")}</div>}
        <div style={{ ...label, color: accentText, margin: "28px 0 12px" }}>▲　{kicker}</div>
        {title({ fontSize: "clamp(40px,9vw,64px)", fontWeight: 900 })}
        {opening}
      </div>;
      case "nourish": return <div style={{ padding: "5% 6% 3%" }}>
        <div style={{ border: "3px solid " + text, borderRadius: 18, overflow: "hidden" }}>
          <div style={{ ...label, backgroundColor: accent, color: onAccent, borderBottom: "3px solid " + text, padding: "11px 5%" }}>{kicker}</div>
          <div style={{ padding: "6% 5%" }}>
            {title({ fontSize: "clamp(38px,9vw,60px)", fontWeight: 900 })}
            {opening}
          </div>
          {cover && <div style={{ borderTop: "3px solid " + text }}>{photo("2.4 / 1")}</div>}
        </div>
      </div>;
      case "vinyl": return <>
        {photo("1.9 / 1")}
        <div style={{ borderTop: "3px solid " + accent, borderBottom: "1px solid " + accent, marginTop: 5, padding: "6% 6% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>Side A　/　{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,72px)", fontWeight: 900 })}
          {opening}
        </div>
      </>;
      case "cocoa": return <>
        <div style={{ backgroundColor: accent, color: onAccent, textAlign: "center", padding: "7% 7% 5%" }}>
          <div style={{ ...label, letterSpacing: "0.3em", marginBottom: 16 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,64px)", fontStyle: "italic", fontWeight: 400 })}
          {opening}
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "colosseum": return <>
        {photo("2.1 / 1")}
        <div style={{ height: 12, backgroundColor: text }}/>
        <div style={{ height: 26, backgroundImage: `repeating-linear-gradient(90deg,${accent} 0 6px,transparent 6px 12px)` }}/>
        <div style={{ textAlign: "center", padding: "5% 7% 3%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.3em", marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,64px)", fontWeight: 400 })}
          {opening}
        </div>
      </>;
      case "whiskers": return <>
        <div style={{ textAlign: "center", padding: "6% 7% 5%" }}>
          <div style={{ ...label, display: "inline-block", border: "3px solid " + accent, borderRadius: 30, color: accentText, padding: "7px 18px", marginBottom: 18 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,64px)" })}
          {opening}
        </div>
        {cover && <div style={{ padding: "0 6% 2%" }}>{photo("2.2 / 1", "32px")}</div>}
      </>;
      case "hotline": return <>
        <div style={{ padding: "6% 6% 0" }}>
          <div style={{ backgroundColor: accent, color: onAccent, borderRadius: 32, padding: "7% 6%" }}>
            <div style={{ ...label, marginBottom: 14 }}>☎　{kicker}</div>
            {title({ fontSize: "clamp(38px,9vw,60px)" })}
            {opening}
          </div>
          <div style={{ width: 0, height: 0, marginLeft: 56, borderTop: "26px solid " + accent, borderRight: "38px solid transparent" }}/>
        </div>
        {cover && <div style={{ padding: "3% 6% 2%" }}>{photo("2.3 / 1", "26px")}</div>}
      </>;
      case "iron": return <>
        <div style={{ backgroundColor: text, color: readableOn(text, background), padding: "6%" }}>
          <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, padding: "6px 14px", marginBottom: 18 }}>{kicker}</div>
          {title({ fontSize: "clamp(44px,11vw,76px)", fontWeight: 900, textTransform: "uppercase" })}
          {opening}
        </div>
        {photo("2.4 / 1")}
      </>;
      case "rialto": return <>
        {photo("2 / 1")}
        <div style={{ height: 22, backgroundColor: background, backgroundSize: "44px 22px", backgroundImage: `radial-gradient(circle at 22px 22px,${accent} 21px,transparent 22px)` }}/>
        <div style={{ backgroundColor: accent, color: onAccent, textAlign: "center", padding: "3% 7% 6%" }}>
          <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,64px)", fontStyle: "italic" })}
          {opening}
        </div>
        <div style={{ height: 14 }}/>
      </>;
      case "skein": return <>
        <div style={{ height: 40, backgroundSize: "40px 40px", backgroundPosition: "-20px 0,-20px 0,0 0,0 0",
          backgroundImage: [135, 225, 315, 45].map(angle => `linear-gradient(${angle}deg,${accent} 25%,transparent 25%)`).join(",") }}/>
        <div style={{ textAlign: "center", padding: "6% 7% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,64px)" })}
          {opening}
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "latch": return <>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "6%" }}>
          <div style={{ ...label, marginBottom: 14 }}>⌂　{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,64px)" })}
          {opening}
        </div>
        {photo("2.1 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "flask": return <>
        <div style={{ padding: "6% 5% 5%", backgroundSize: "20px 20px",
          backgroundImage: `linear-gradient(${accent}22 1px,transparent 1px),linear-gradient(90deg,${accent}22 1px,transparent 1px)` }}>
          <div style={{ ...label, color: accentText, fontFamily: "Courier New, monospace", marginBottom: 12 }}>Fig. 1　{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,64px)", fontWeight: 900 })}
          {opening}
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 10 }}/>
      </>;
      case "syntax": return <div style={{ padding: "5% 6% 3%" }}>
        <div style={{ border: "2px solid " + text, borderRadius: 14, overflow: "hidden" }}>
          <div style={{ ...label, fontFamily: "Courier New, monospace", backgroundColor: text, color: readableOn(text, background), padding: "11px 5%" }}>&gt;　{kicker}</div>
          <div style={{ padding: "6% 5%" }}>
            {title({ fontSize: "clamp(38px,9vw,60px)", color: accentText })}
            {opening}
          </div>
          {photo("2.4 / 1")}
        </div>
      </div>;
      case "pasture": return <>
        {photo("2 / 1")}
        <div style={{ height: 52, backgroundColor: accent, borderTop: "6px solid " + accent, borderBottom: "6px solid " + accent, backgroundSize: "104px 52px",
          backgroundImage: `linear-gradient(to bottom right,transparent 46%,${background} 46% 54%,transparent 54%),linear-gradient(to bottom left,transparent 46%,${background} 46% 54%,transparent 54%)` }}/>
        <div style={{ textAlign: "center", padding: "5% 7% 4%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)" })}
          {opening}
        </div>
      </>;
      case "freestyle": return <>
        {photo("2 / 1")}
        <div style={{ height: 14, backgroundImage: `repeating-linear-gradient(90deg,${accent} 0 24px,transparent 24px 28px,${text} 28px 52px,transparent 52px 56px)` }}/>
        <div style={{ padding: "5% 6% 2%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 900, fontStyle: "italic", color: accentText })}
          {opening}
        </div>
      </>;
      case "thesis": return <>
        {photo("2.3 / 1")}
        <div style={{ padding: "6% 6% 4%" }}>
          <div style={{ borderLeft: "2px solid " + accent, padding: "2% 0 2% 5%", backgroundImage: `repeating-linear-gradient(180deg,transparent 0 23px,${text}14 23px 24px)` }}>
            <div style={{ ...label, color: accentText, marginBottom: 12 }}>✎　{kicker}</div>
            {title({ fontSize: "clamp(40px,9vw,60px)", fontStyle: "italic" })}
            {opening}
          </div>
        </div>
      </>;
      case "range": return <div style={{ padding: "6% 6% 3%" }}>
        <div style={{ width: 130, height: 20, margin: "0 auto", borderStyle: "solid", borderColor: accent, borderWidth: "8px 8px 0", borderRadius: "18px 18px 0 0" }}/>
        <div style={{ border: "5px solid " + accent, borderRadius: 28, overflow: "hidden" }}>
          {photo("2.2 / 1")}
          <div style={{ padding: "6%" }}>
            <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
            {title({ fontSize: "clamp(38px,9vw,60px)", fontWeight: 900 })}
            {opening}
          </div>
        </div>
      </div>;
      case "cadence": return <>
        {photo("2 / 1")}
        <div style={{ height: 20, marginTop: 8, backgroundSize: "30px 20px",
          backgroundImage: `radial-gradient(circle at 15px 10px,transparent 5px,${accent} 5.5px 9px,transparent 9.5px),linear-gradient(180deg,transparent 9px,${accent} 9px 11px,transparent 11px)` }}/>
        <div style={{ padding: "5% 6% 2%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,72px)", fontWeight: 900, fontStyle: "italic" })}
          {opening}
        </div>
      </>;
      case "reef": return <>
        {photo("2 / 1")}
        <div style={{ borderTop: "6px solid " + accent, padding: "6% 6% 4%" }}>
          <div aria-hidden="true" style={{ width: 66, height: 44, backgroundColor: accent, marginBottom: 20, backgroundImage: `linear-gradient(to top right,transparent 38%,${background} 38% 62%,transparent 62%)` }}/>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,72px)", fontWeight: 900, color: accentText })}
          {opening}
        </div>
      </>;
      case "gambit": return <>
        {[0, 1].map(row => <div key={row} style={{ height: 24, backgroundImage: `repeating-linear-gradient(90deg,transparent 0 ${row * 24}px,${accent} ${row * 24}px ${row * 24 + 24}px,transparent ${row * 24 + 24}px 48px)` }}/>)}
        <div style={{ textAlign: "center", padding: "6% 7% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 400 })}
          {opening}
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "fairway": return <>
        {photo("2 / 1")}
        <div style={{ height: 12, backgroundColor: accent }}/>
        <div style={{ padding: "6% 6% 3%" }}>
          <div style={{ borderLeft: "4px solid " + text }}>
            <div aria-hidden="true" style={{ width: 0, height: 0, borderTop: "16px solid transparent", borderBottom: "16px solid transparent", borderLeft: "46px solid " + accent }}/>
            <div style={{ padding: "14px 0 6px 22px" }}>
              <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
              {title({ fontSize: "clamp(38px,9vw,64px)" })}
              {opening}
            </div>
          </div>
        </div>
      </>;
      case "lavender": return <>
        <div style={{ textAlign: "center", padding: "7% 7% 4%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.28em", marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 400, fontStyle: "italic", color: accentText })}
          {opening}
        </div>
        <div style={{ height: 48, backgroundSize: "20px 48px", backgroundImage: [7, 16, 25].map(y => `radial-gradient(circle at 10px ${y}px,${accent} 4.5px,transparent 5px)`).join(",") + `,linear-gradient(90deg,transparent 9px,${accent} 9px 11px,transparent 11px)` }}/>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "baseline": return <>
        <div style={{ backgroundColor: accent, color: onAccent, padding: 14 }}>
          <div style={{ border: "4px solid " + onAccent }}>
            <div style={{ ...label, borderBottom: "4px solid " + onAccent, padding: "12px 6%" }}>{kicker}</div>
            <div style={{ padding: "6%" }}>
              {title({ fontSize: "clamp(38px,9vw,62px)", fontWeight: 900 })}
              {opening}
            </div>
          </div>
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "beam": return <div style={{ textAlign: "center" }}>
        <div aria-hidden="true" style={{ width: 60, height: 20, margin: "0 auto", backgroundColor: accent, borderRadius: "0 0 6px 6px" }}/>
        <div style={{ height: 90, opacity: 0.45, backgroundRepeat: "no-repeat", backgroundSize: "50.5% 100%", backgroundPosition: "0 0,100% 0",
          backgroundImage: `linear-gradient(to bottom right,transparent 50%,${accent} 50.5%),linear-gradient(to bottom left,transparent 50%,${accent} 50.5%)` }}/>
        {photo("2.1 / 1")}
        <div style={{ padding: "6% 6% 4%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,72px)", fontWeight: 900, color: accentText })}
          {opening}
        </div>
      </div>;
      case "clay": return <>
        {photo("2 / 1")}
        <div style={{ height: 44, backgroundImage: `linear-gradient(to bottom right,transparent 49%,${accent} 50%)` }}/>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "3% 6% 6%" }}>
          <div style={{ ...label, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)" })}
          {opening}
        </div>
        <div style={{ height: 14 }}/>
      </>;
      case "facade": return <div style={{ padding: "6% 6% 2%" }}>
        <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
        {title({ fontSize: "clamp(42px,10vw,72px)", fontWeight: 400 })}
        {opening}
        <div style={{ height: 18, margin: "26px 0 10px", borderLeft: "2px solid " + accent, borderRight: "2px solid " + accent, backgroundImage: `linear-gradient(180deg,transparent 8px,${accent} 8px 10px,transparent 10px)` }}/>
        {photo("2 / 1")}
      </div>;
      case "skyrocket": return <>
        {photo("1.8 / 1")}
        <div style={{ textAlign: "center", padding: "6% 6% 4%" }}>
          <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, borderRadius: 30, padding: "8px 20px", marginBottom: 18 }}>✦　{kicker}　✦</div>
          {title({ fontSize: "clamp(44px,11vw,78px)", fontWeight: 900, color: accentText })}
          {opening}
        </div>
      </>;
      case "pigment": return <div style={{ padding: "6% 6% 3%" }}>
        <div aria-hidden="true" style={{ fontSize: 0, lineHeight: 0, marginBottom: 18 }}>
          {["#00aeef", "#ec008c", "#ffd800", text].map(color => <span key={color} style={{ display: "inline-block", width: 34, height: 34, marginRight: 8, borderRadius: "50%", backgroundColor: color }}/>)}
        </div>
        <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
        {title({ fontSize: "clamp(42px,10vw,72px)", fontWeight: 900 })}
        {opening}
        {cover && <div style={{ border: "1px solid " + text + "55", padding: 12, marginTop: 26 }}>{photo("2 / 1")}</div>}
      </div>;
      case "sakura": return <>
        {photo("2 / 1")}
        <div style={{ textAlign: "center", padding: "6% 7% 3%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>✿　{kicker}　✿</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontStyle: "italic", color: accentText })}
          {opening}
        </div>
      </>;
      case "snowfall": return <>
        {photo("2 / 1")}
        <div style={{ height: 44, backgroundColor: accent, backgroundImage: `linear-gradient(to bottom left,${background} 49%,transparent 50%)` }}/>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "3% 6% 6%" }}>
          <div style={{ ...label, marginBottom: 12 }}>❄&#xFE0E;　{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,72px)", fontWeight: 900 })}
          {opening}
        </div>
        <div style={{ height: 14 }}/>
      </>;
      case "bonsoir": return <div style={{ padding: "6% 6% 3%" }}>
        <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, borderRadius: "12px 12px 0 0", padding: "10px 20px" }}>{kicker}</div>
        <div style={{ border: "3px solid " + accent }}>
          <div style={{ padding: "6%" }}>
            {title({ fontSize: "clamp(38px,9vw,62px)", fontStyle: "italic" })}
            {opening}
          </div>
          {photo("2.2 / 1")}
        </div>
      </div>;
      case "homebase": return <div style={{ padding: "5% 6% 3%" }}>
        {cover && <div style={{ borderStyle: "solid", borderColor: accent, borderWidth: "3px 3px 14px", borderRadius: 22, overflow: "hidden" }}>{photo("2 / 1")}</div>}
        <div style={{ ...label, color: accentText, margin: "28px 0 12px" }}>{kicker}</div>
        {title({ fontSize: "clamp(40px,9vw,66px)" })}
        {opening}
      </div>;
      case "squeeze": return <>
        {photo("2 / 1")}
        <div style={{ height: 40, marginTop: 8, borderBottom: "4px solid " + accent, backgroundSize: "80px 40px", backgroundImage: `radial-gradient(circle at 40px 40px,${gold} 24px,${background} 24.5px 29px,${accent} 29.5px 37px,transparent 37.5px)` }}/>
        <div style={{ textAlign: "center", padding: "5% 6% 3%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(44px,11vw,76px)", fontWeight: 900, color: accentText })}
          {opening}
        </div>
      </>;
      case "circle": return <>
        {photo("1.9 / 1")}
        <div aria-hidden="true" style={{ borderTop: "3px solid " + text, height: 34, overflow: "hidden", textAlign: "center", fontSize: 0, lineHeight: 0 }}>
          {Array.from({ length: 15 }, (_, i) => <span key={i} style={{ display: "inline-block", width: 0, height: 0, margin: "0 2px", borderLeft: "18px solid transparent", borderRight: "18px solid transparent",
            borderTop: "34px solid " + [accent, text, gold][i % 3] }}/>)}
        </div>
        <div style={{ textAlign: "center", padding: "4% 6% 3%" }}>
          <div style={{ ...label, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,72px)", fontWeight: 900 })}
          {opening}
        </div>
      </>;
      case "forum": return <div style={{ padding: "0 6% 3%", textAlign: "center" }}>
        <div aria-hidden="true" style={{ width: 54, height: 48, margin: "0 auto", backgroundImage: `linear-gradient(90deg,${accent} 0 20px,transparent 20px 34px,${accent} 34px)` }}/>
        <div style={{ border: "3px solid " + accent, borderRadius: 22, overflow: "hidden" }}>
          <div style={{ padding: "6%" }}>
            <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
            {title({ fontSize: "clamp(38px,9vw,62px)", fontWeight: 900 })}
            {opening}
          </div>
          {photo("2.2 / 1")}
        </div>
      </div>;
      case "umami": return <>
        <div style={{ height: 56, borderTop: "8px solid " + text, backgroundSize: "20% 100%", backgroundImage: `linear-gradient(90deg,transparent 3px,${accent} 3px calc(100% - 3px),transparent calc(100% - 3px))` }}/>
        <div style={{ textAlign: "center", padding: "6% 7% 5%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.28em", marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 400 })}
          {opening}
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "lounge": return <>
        {photo("2 / 1")}
        <div style={{ padding: "5% 6% 2%" }}>
          <div style={{ height: 14, backgroundImage: `repeating-linear-gradient(90deg,${text} 0 2px,transparent 2px 10px)` }}/>
          <div style={{ backgroundColor: accent, color: onAccent, padding: 9 }}><div style={{ border: "6px double " + onAccent, padding: "6%" }}>
            <div style={{ ...label, marginBottom: 12 }}>{kicker}</div>
            {title({ fontSize: "clamp(38px,9vw,60px)", fontWeight: 900 })}
            {opening}
          </div></div>
          <div style={{ height: 14, backgroundImage: `repeating-linear-gradient(90deg,${text} 0 2px,transparent 2px 10px)` }}/>
        </div>
      </>;
      case "tempo": return <>
        {photo("2 / 1")}
        <div style={{ textAlign: "center", padding: "7% 7% 4%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.3em", marginBottom: 16 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,66px)", fontWeight: 400, color: accentText })}
          {opening}
        </div>
      </>;
      case "boulder": return <>
        {photo("1.9 / 1")}
        <div style={{ height: 18, backgroundColor: text, backgroundImage: `repeating-linear-gradient(120deg,${text} 0 9px,${accent} 9px 12px)` }}/>
        <div style={{ padding: "6% 6% 2%" }}>
          <div style={{ ...label, display: "inline-block", backgroundColor: text, color: readableOn(text, accent), borderRadius: 20, padding: "7px 16px", marginBottom: 18 }}>{kicker}</div>
          {title({ fontSize: "clamp(44px,11vw,78px)", fontWeight: 900 })}
          {opening}
        </div>
      </>;
      case "highway": return <>
        {photo("1.9 / 1")}
        <div style={{ height: 34, backgroundColor: text, backgroundRepeat: "no-repeat", backgroundSize: "100% 5px", backgroundPosition: "0 50%", backgroundImage: `repeating-linear-gradient(90deg,${background} 0 28px,transparent 28px 52px)` }}/>
        <div style={{ padding: "6% 6% 4%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,74px)", fontWeight: 900, color: accentText })}
          {opening}
        </div>
      </>;
      case "stables": return <>
        <div style={{ textAlign: "center", padding: "7% 7% 5%" }}>
          <div style={{ width: 84, height: 84, boxSizing: "border-box", margin: "0 auto 18px", backgroundColor: accent, color: onAccent, border: "7px dotted " + background, borderRadius: "50%", font: "34px/70px Georgia, serif" }}>★</div>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(40px,9vw,66px)" })}
          {opening}
        </div>
        {photo("2.2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "aurora": return <div style={{ textAlign: "center" }}>
        {photo("1.7 / 1")}
        <div style={{ height: 48, backgroundImage: `linear-gradient(180deg,transparent,${background}),linear-gradient(90deg,${accent},#8b6cff,${accent})` }}/>
        <div style={{ padding: "3% 7% 5%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.26em", marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,72px)", color: accentText })}
          {opening}
        </div>
      </div>;
      case "crossing": return <>
        <div style={{ padding: "7% 6% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(44px,11vw,80px)", fontWeight: 900 })}
          {opening}
        </div>
        <div aria-hidden="true" style={{ height: 56, overflow: "hidden", textAlign: "center", fontSize: 0, lineHeight: 0, borderBottom: "4px solid " + accent }}>
          {[56, 24, 38, 50, 18, 44, 30, 56, 34, 16, 46, 26, 52, 40].map((height, i) => <span key={i} style={{ display: "inline-block", verticalAlign: "top", width: "6.4%", height, marginTop: 56 - height, marginRight: 2, backgroundColor: accent }}/>)}
        </div>
        {photo("2 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "linen": return <>
        <div style={{ height: 30, marginTop: 24, borderTop: "3px solid " + text, backgroundRepeat: "no-repeat", backgroundSize: "11px 100%", backgroundPosition: "18% 0,82% 0", backgroundImage: `linear-gradient(${accent},${accent}),linear-gradient(${accent},${accent})` }}/>
        <div style={{ padding: "0 6% 3%" }}>
          <div style={{ border: "2px solid " + accent }}>
            {photo("2.1 / 1")}
            <div style={{ textAlign: "center", padding: "6%" }}>
              <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
              {title({ fontSize: "clamp(38px,9vw,60px)" })}
              {opening}
            </div>
          </div>
        </div>
      </>;
      case "spark": return <>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "7% 6% 6%" }}>
          <div aria-hidden="true" style={{ width: 44, height: 76, boxSizing: "border-box", border: "4px solid " + onAccent, borderRadius: 12, padding: 5, marginBottom: 20 }}><div style={{ height: 32, borderRadius: 5, backgroundColor: onAccent }}/></div>
          <div style={{ ...label, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 900 })}
          {opening}
        </div>
        {photo("2.1 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "fountain": return <>
        {photo("1.9 / 1")}
        <div style={{ height: 36, backgroundColor: accent, backgroundSize: "36px 36px", backgroundImage: `radial-gradient(circle at 18px 18px,${gold} 6px,transparent 6.5px),`
          + [45, 135, 225, 315].map(angle => `linear-gradient(${angle}deg,${background} 25%,transparent 25%)`).join(",") }}/>
        <div style={{ textAlign: "center", padding: "6% 7% 5%" }}>
          <div style={{ ...label, color: accentText, letterSpacing: "0.26em", marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", color: accentText })}
          {opening}
        </div>
      </>;
      case "vanitas": return <div style={{ padding: "6% 6% 2%", textAlign: "center" }}>
        {cover && <div style={{ border: "9px solid " + gold, padding: 8 }}>{photo("1.7 / 1")}</div>}
        <div style={{ ...label, color: accentText, letterSpacing: "0.26em", margin: "30px 0 14px" }}>{kicker}</div>
        {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 400, fontStyle: "italic" })}
        {opening}
      </div>;
      case "pagi": return <div style={{ padding: "6% 6% 3%", textAlign: "center" }}>
        {[6, 24, 42, 60, 80, 100].map(width => <div key={width} aria-hidden="true" style={{ width: width + "%", height: 9, margin: "0 auto 5px", backgroundColor: accent, borderRadius: "5px 5px 0 0" }}/>)}
        {photo("2 / 1")}
        <div style={{ ...label, color: accentText, margin: "28px 0 14px" }}>{kicker}</div>
        {title({ fontSize: "clamp(42px,10vw,70px)" })}
        {opening}
      </div>;
      case "seedbed": return <>
        {photo("2 / 1")}
        <div style={{ padding: "6% 6% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 900, color: accentText })}
          {opening}
        </div>
        <div style={{ height: 48, backgroundRepeat: "repeat-x", backgroundSize: "30px 48px,30px 35px,100% 48px", backgroundPosition: "0 0,0 100%,0 0",
          backgroundImage: `radial-gradient(circle at 15px 14px,${accent} 11px,transparent 11.5px),linear-gradient(90deg,transparent 4px,${accent} 4px 26px,transparent 26px),linear-gradient(180deg,transparent 26px,${accent} 26px 32px,transparent 32px)` }}/>
        <div style={{ height: 8, backgroundColor: accent, marginBottom: 14 }}/>
      </>;
      case "dunk": return <>
        {photo("1.9 / 1")}
        <div style={{ height: 40, borderTop: "10px solid " + accent, backgroundImage: [55, 125].map(angle => `repeating-linear-gradient(${angle}deg,${text}88 0 2px,transparent 2px 20px)`).join(",") }}/>
        <div style={{ textAlign: "center", padding: "6% 6% 4%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(44px,11vw,80px)", fontWeight: 900, fontStyle: "italic" })}
          {opening}
        </div>
      </>;
      case "brunch": return <>
        <div style={{ backgroundColor: accent, color: onAccent, textAlign: "center", padding: "7% 7% 6%" }}>
          <div aria-hidden="true" style={{ width: 92, height: 76, boxSizing: "border-box", margin: "0 auto 20px", backgroundColor: "#ffc23d", border: "18px solid #ffffff", borderRadius: "56% 44% 60% 40%" }}/>
          <div style={{ ...label, marginBottom: 12 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontStyle: "italic" })}
          {opening}
        </div>
        {photo("2.1 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "hush": return <div style={{ textAlign: "center", padding: "7% 6% 2%" }}>
        {cover && <div style={{ width: "46%", margin: "14px auto 44px", border: "1px solid " + accent, borderRadius: "50%", padding: 8, boxShadow: `0 0 0 9px ${background},0 0 0 10px ${accent}99,0 0 0 20px ${background},0 0 0 21px ${accent}66` }}>{photo("1 / 1", "50%")}</div>}
        <div style={{ ...label, color: accentText, letterSpacing: "0.24em", marginBottom: 14 }}>{kicker}</div>
        {title({ fontSize: "clamp(40px,9vw,64px)", fontWeight: 400 })}
        {opening}
      </div>;
      case "wingtip": return <>
        {photo("2 / 1")}
        <div style={{ padding: "6% 6% 2%" }}>
          <div style={{ backgroundColor: text, color: readableOn(text, background), borderRadius: 14, padding: "6%" }}>
            <div style={{ ...label, borderBottom: "1px solid " + readableOn(text, background) + "66", paddingBottom: 12, marginBottom: 18 }}>✈&#xFE0E;　{kicker}</div>
            {title({ fontSize: "clamp(38px,9vw,60px)", fontWeight: 900 })}
            {opening}
          </div>
        </div>
      </>;
      case "shelf": return <>
        <div aria-hidden="true" style={{ height: 70, overflow: "hidden", borderBottom: "14px solid " + text, paddingTop: 12, textAlign: "center", fontSize: 0, lineHeight: 0 }}>
          {[58, 46, 70, 54, 38, 64, 50, 68, 44, 60, 52, 70, 42, 56].map((height, i) => <span key={i} style={{ display: "inline-block", verticalAlign: "top", width: i % 4 ? "5%" : "7.5%", height, marginTop: 70 - height, marginRight: 3, backgroundColor: [accent, gold, text][i % 3] }}/>)}
        </div>
        <div style={{ textAlign: "center", padding: "6% 7% 5%" }}>
          <div style={{ ...label, color: accentText, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", color: accentText })}
          {opening}
        </div>
        {photo("2.1 / 1")}
        <div style={{ height: 14 }}/>
      </>;
      case "haven": return <div style={{ padding: "5% 6% 1%", textAlign: "center" }}>
        {cover && <div style={{ border: "3px solid " + text, borderRadius: 34, padding: 8 }}>{photo("2 / 1", "24px")}</div>}
        <div style={{ ...label, display: "inline-block", backgroundColor: accent, color: onAccent, borderRadius: 30, padding: "8px 18px", margin: "28px 0 16px" }}>{kicker}</div>
        {title({ fontSize: "clamp(42px,10vw,68px)", fontWeight: 900 })}
        {opening}
      </div>;
      case "arctic": return <div style={{ padding: "5% 5% 3%" }}>
        <div style={{ border: "7px double " + accent, padding: 12, textAlign: "center" }}>
          {photo("2 / 1")}
          <div style={{ padding: "6% 4% 5%" }}>
            <div style={{ ...label, color: accentText, letterSpacing: "0.26em", marginBottom: 14 }}>{kicker}</div>
            {title({ fontSize: "clamp(38px,9vw,62px)", fontWeight: 400 })}
            {opening}
          </div>
        </div>
      </div>;
      case "frost": return <div style={{ textAlign: "center" }}>
        <div style={{ backgroundColor: accent, color: onAccent, padding: "6% 7% 4%" }}>
          <div style={{ ...label, marginBottom: 14 }}>{kicker}</div>
          {title({ fontSize: "clamp(42px,10vw,70px)", fontWeight: 900 })}
          {opening}
        </div>
        <div style={{ height: 36, backgroundSize: "72px 36px", backgroundImage: `linear-gradient(180deg,${accent} 0 8px,transparent 8px),radial-gradient(circle at 18px 8px,${accent} 15px,transparent 16px),radial-gradient(circle at 52px 8px,${accent} 23px,transparent 24px)` }}/>
        {cover && <div style={{ padding: "2% 5%" }}>{photo("2.3 / 1", "26px")}</div>}
      </div>;
    }
  }
  return <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{
    width: "100%", maxWidth: 660, tableLayout: "fixed", borderCollapse: "collapse", margin: "0 auto",
    textAlign: "left", color: text, backgroundColor: background, fontFamily, overflowWrap: "anywhere",
  }}><tbody>
    <tr><td>{header()}</td></tr>
    {design?.layout && !slots ? <SectionFlow letter={letter} renderPhoto={renderPhoto}/> :
      <tr><td style={{ padding: isGridProduct(theme) ? "3% 5%" : "2% 6%" }}>
        <div role="group" aria-label="Products" style={isGridProduct(theme) ? { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", columnGap: "5%", alignItems: "start" } : undefined}>
          {slots ?? sections.map((section, index) => {
            const item = { ...productStyle(theme, index, design), href: section.action?.href, productAction: section.action?.label };
            const picture = photos?.find(photo => photo.slot === index + 1);
            return <PromotionProduct key={index} item={item} name={section.heading} price={section.price}
              description={[section.schedule, section.text].filter(Boolean).join("\n")}
              image={picture && renderPhoto(picture, { image: photoStyle(item, item.align) })}/>;
          })}
        </div>
      </td></tr>}
    <tr><td style={{ textAlign: habitat || pulse || nook ? "left" : "center", padding: "5% 6% 6%",
      ...footer }}>
      <div style={{ fontSize: 17, lineHeight: 1.45, whiteSpace: "pre-line" }}>{closing}</div>
      {action && <a href={action.href} target="_blank" rel="noopener noreferrer" style={{
        display: "inline-block", marginTop: 18, padding: "14px 24px", font: "bold 15px/1.35 Arial, sans-serif",
        textDecoration: "none", backgroundColor: banded || dark ? background : accent, color: banded || dark ? text : readableOn(accent, market ? text : background),
        borderRadius: market || sundae || sprout || stack || ribbon || still || fetch || tide || petal || launch || lantern || gather || theme === "roast"
          || ["glow", "smile", "confetti", "metro", "airwave", "masa", "drift", "quasar", "octopus", "steep", "doorstep",
            "balance", "malt", "whiskers", "hotline", "freestyle", "frost",
            "range", "cadence", "skyrocket", "sakura", "squeeze", "circle",
            "boulder", "highway", "aurora", "crossing", "seedbed", "dunk", "brunch", "hush", "haven"].includes(theme) ? 40 : postcard || summit || maker || harvest || fret || brickyard || detour || primer || savanna
          || ["cinema", "aloft", "garage", "creamery", "archive", "relay", "stride", "patch", "console", "alpine", "wreath",
            "slice", "atlas", "nourish", "rialto", "latch", "flask", "syntax", "pasture",
            "lavender", "clay", "snowfall", "homebase", "forum",
            "stables", "spark", "wingtip", "shelf"].includes(theme) ? 5 : 0,
      }}>{action.label} →</a>}
    </td></tr>
  </tbody></table>;
}
