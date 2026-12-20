import React, { type CSSProperties } from "react";
import { newsletterColors, readableOn, SectionFlow } from "./newsletterDesign";
import { emailPhoto, type LetterLayoutProps } from "./newsletterPhoto";
import { sectionTitle } from "./newsletterV2";

const sans = "Helvetica, Arial, sans-serif";
const serif = "Georgia, 'Times New Roman', serif";
const mono = "'Courier New', monospace";

// Each design has its own cover. Body patterns share the same handling of
// optional photos, section actions and v2 author overrides.
const treatments = {
  supper:   { font: serif, rows: "menu",     radius: 0 },
  roast:    { font: serif, rows: "columns",  radius: 24 },
  habitat:  { font: serif, rows: "features", radius: 0 },
  postcard: { font: serif, rows: "itinerary",radius: 2 },
  still:    { font: serif, rows: "center",   radius: 32 },
  muse:     { font: serif, rows: "columns",  radius: 0 },
  orbit:    { font: sans,  rows: "panels",   radius: 12 },
  gather:   { font: sans,  rows: "features", radius: 28 },
  primer:   { font: sans,  rows: "panels",   radius: 10 },
  encore:   { font: sans,  rows: "lineup",   radius: 0 },
} as const;
type Theme = keyof typeof treatments;
const split: CSSProperties = { display: "flex", alignItems: "center", flexWrap: "wrap", gap: "22px 6%" };
const half: CSSProperties = { flex: "1 1 195px", minWidth: 0 };
const fine: CSSProperties = {
  fontFamily: sans, fontSize: 12, lineHeight: 1.5, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase",
};
const copy: CSSProperties = { margin: 0, fontSize: 16, lineHeight: 1.6, whiteSpace: "pre-line" };

export function collectionLayout(theme: Theme) {
  const { font, rows, radius } = treatments[theme];
  return function CollectionLetter({ letter, renderPhoto = emailPhoto }: LetterLayoutProps) {
    const { kicker, headline, intro, photos, sections, action, closing, design } = letter;
    const { text, background, accent, accentText } = newsletterColors(theme, design);
    const onAccent = readableOn(accent, background);
    const rule = "1px solid " + text + "40";
    const cover = photos?.find(p => p.slot === 0);

    function image(ratio: string, curve: CSSProperties["borderRadius"] = 0) {
      return cover && renderPhoto(cover, { image: { aspectRatio: ratio, objectFit: "cover", borderRadius: curve } });
    }
    function title(style: CSSProperties = {}) {
      return <h1 style={{
        margin: 0, fontFamily: font, fontSize: "clamp(34px,8vw,54px)", lineHeight: 1.04, letterSpacing: "-0.045em",
        fontWeight: font === serif ? 400 : 800, textWrap: "balance", color: "inherit", ...style,
      }}>{headline}</h1>;
    }
    function opening(style: CSSProperties = {}) {
      return <p style={{ ...copy, fontSize: 18, lineHeight: 1.5, marginTop: 18, ...style }}>{intro}</p>;
    }
    function hero() {
      switch (theme) {
        case "supper":
          return <div style={{ padding: "4% 5%", textAlign: "center" }}>
            <div style={{ ...fine, color: accentText, padding: "10px 0",
              borderTop: "3px double " + accent, borderBottom: "1px solid " + accent }}>
              <span aria-hidden="true">✳　</span>{kicker}<span aria-hidden="true">　✳</span>
            </div>
            {title({ color: accentText, fontStyle: "italic", margin: "5% 0", fontSize: "clamp(39px,9vw,64px)" })}
            {image("2 / 1", "50% / 38%")}
            {opening({ fontFamily: serif, fontSize: 21, padding: "0 5%" })}
          </div>;
        case "roast":
          return <div style={{ padding: "6%", backgroundColor: accent, color: onAccent }}>
            <div style={split}>
              <div style={{ ...half, textAlign: "center" }}>
                <div style={{ ...fine, display: "inline-block", padding: "6px 14px", marginBottom: 20,
                  border: "1px solid currentColor", borderRadius: 30 }}>{kicker}</div>
                {title({ fontWeight: 700, letterSpacing: "-0.055em", lineHeight: 0.98 })}
                {opening({ fontSize: 16 })}
              </div>
              {cover && <div style={half}>{image("4 / 5", "48% 48% 12px 12px")}</div>}
            </div>
          </div>;
        case "habitat":
          return <>
            <div style={{ ...fine, backgroundColor: accent, color: onAccent, padding: "18px 6%", letterSpacing: "0.24em" }}>
              <span aria-hidden="true" style={{ fontSize: 20, marginRight: 15 }}>◩</span>{kicker}
            </div>
            {image("2 / 1")}
            <div style={{ padding: "5% 6%" }}>
              {title({ letterSpacing: "-0.035em", fontSize: "clamp(34px,7vw,48px)" })}
              <div style={{ width: 50, borderTop: "2px solid " + accent, marginTop: 22 }}/>
              {opening()}
            </div>
          </>;
        case "postcard":
          return <div style={{ padding: "0 5% 6%", textAlign: "center" }}>
            <div style={{ height: 9, backgroundColor: background,
              backgroundImage: "repeating-linear-gradient(120deg," + accent + " 0 16px,transparent 16px 28px," + text + " 28px 44px,transparent 44px 56px)" }}/>
            <p style={{ ...fine, fontFamily: mono, color: accentText, margin: "24px 0 12px", fontSize: 14 }}>✈　{kicker}</p>
            {title({ fontStyle: "italic", fontSize: "clamp(36px,9vw,62px)" })}
            {cover && <div style={{ marginTop: 24, backgroundColor: "#fff", padding: "2%", boxShadow: "0 4px 14px #153c4a22" }}>
              {image("2 / 1")}
            </div>}
            {opening({ padding: "0 3%" })}
          </div>;
        case "still":
          return <div style={{ textAlign: "center", padding: "6% 7%" }}>
            <div style={{ ...fine, color: accentText, letterSpacing: "0.32em" }}>{kicker}</div>
            <div aria-hidden="true" style={{ fontFamily: serif, color: accentText, fontSize: 28, margin: "6px 0" }}>☼</div>
            {cover && <div style={{ maxWidth: 390, margin: "0 auto 26px" }}>{image("5 / 3", "50% 50% 8px 8px / 80% 80% 8px 8px")}</div>}
            {title({ letterSpacing: "-0.025em" })}
            {opening({ fontFamily: serif, fontStyle: "italic", fontSize: 21, padding: "0 5%" })}
          </div>;
        case "muse":
          return <>
            <div style={{ ...fine, padding: "17px 5%", textAlign: "center", letterSpacing: "0.38em", borderBottom: rule }}>{kicker}</div>
            <div style={{ ...split, gap: 0 }}>
              {cover && <div style={half}>{image("4 / 5")}</div>}
              <div style={{ ...half, padding: "7% 5%" }}>
                {title({ fontSize: "clamp(36px,8vw,53px)", textTransform: "uppercase", lineHeight: 0.98 })}
                {opening({ fontFamily: serif, fontSize: 19, fontStyle: "italic", color: accentText })}
              </div>
            </div>
          </>;
        case "orbit":
          return <div style={{ padding: "7%", backgroundImage: "radial-gradient(ellipse at 95% 0%,#6c55ff66,transparent 58%)" }}>
            <div style={{ ...fine, fontFamily: mono, color: accentText, marginBottom: 26 }}>
              <span aria-hidden="true" style={{ color: accent, fontSize: 24, verticalAlign: "middle" }}>◉　</span>{kicker}
            </div>
            {title({ fontSize: "clamp(36px,8vw,56px)" })}
            {opening()}
            {cover && <div style={{ padding: 6, marginTop: 26, border: rule, borderRadius: 19 }}>{image("2.4 / 1", 14)}</div>}
          </div>;
        case "gather":
          return <div style={{ backgroundColor: accent, color: onAccent, padding: "6%" }}>
            <div style={{ ...fine, marginBottom: 15 }}><span aria-hidden="true" style={{ fontSize: 21 }}>♥　</span>{kicker}</div>
            {title({ fontWeight: 900, lineHeight: 1.01 })}
            {cover && <div style={{ marginTop: 22 }}>{image("2 / 1", "10px 80px 10px 10px")}</div>}
            {opening({ fontWeight: 600 })}
          </div>;
        case "primer":
          return <div style={{ padding: "6%", backgroundColor: accent, color: onAccent,
            backgroundImage: "linear-gradient(#ffffff12 1px,transparent 1px),linear-gradient(90deg,#ffffff12 1px,transparent 1px)",
            backgroundSize: "24px 24px" }}>
            <div style={split}>
              <div style={half}>
                <div style={{ ...fine, display: "inline-block", letterSpacing: "0.08em", backgroundColor: "#ffdf75",
                  padding: "6px 11px", color: "#14285b", marginBottom: 20, borderRadius: 5 }}>{kicker}</div>
                {title({ fontSize: "clamp(32px,7vw,47px)" })}
                {opening({ fontSize: 16 })}
              </div>
              {cover && <div style={{ ...half, padding: 8, backgroundColor: "#fff", borderRadius: 14 }}>{image("1 / 1", 9)}</div>}
            </div>
          </div>;
        case "encore":
          return <>
            <div style={{ backgroundColor: accent, color: onAccent, padding: "5% 6%" }}>
              <div style={{ ...fine, fontFamily: mono, borderBottom: "2px dashed currentColor", paddingBottom: 14, marginBottom: 20 }}>
                <span aria-hidden="true" style={{ float: "right", letterSpacing: 0 }}>▍▏▌▎▏▎▌▍▏▍</span>{kicker}
              </div>
              {title({ fontFamily: "'Arial Black', Arial, sans-serif", fontSize: "clamp(38px,10vw,70px)", textTransform: "uppercase", lineHeight: 0.94, fontWeight: 900 })}
            </div>
            {image("2.4 / 1")}
            {opening({ padding: "5% 6%", margin: 0 })}
          </>;
      }
    }

    function stories() {
      if (design?.layout) return <SectionFlow letter={letter} renderPhoto={renderPhoto}/>;
      if (!sections.length) return null;
      const columns = rows === "columns";
      const panel = rows === "panels";
      const centered = rows === "center";
      const numbered = rows === "itinerary" || rows === "lineup" || panel;
      return <tr><td style={{ padding: "0 6% 5%" }}>
        <div style={columns ? { ...split, alignItems: "stretch", gap: "0 6%" } : undefined}>
          {sections.map((section, index) => {
            const photo = photos?.find(p => p.slot === index + 1);
            const side = rows === "features" || rows === "itinerary" || rows === "lineup" || rows === "menu";
            const inset = rows === "menu" || rows === "lineup";
            return <div key={index} style={{
              ...(columns && half), ...(side && split), textAlign: centered ? "center" : "left",
              flexDirection: side && (inset || index % 2) ? "row-reverse" : undefined,
              padding: panel ? "5%" : "24px 0", marginTop: panel ? 18 : 0,
              border: panel ? rule : undefined, borderRadius: panel ? radius : undefined,
              borderTop: panel || columns ? undefined : rows === "lineup" ? "1px dashed " + accent : rule,
              backgroundColor: panel ? text + "08" : undefined,
            }}>
              {photo && <div style={side ? { flex: inset ? "1 1 120px" : "1 1 165px", minWidth: 0 } : { marginBottom: 18 }}>
                {renderPhoto(photo, { image: {
                  aspectRatio: columns ? theme === "muse" ? "4 / 5" : "5 / 4" : side ? "1 / 1" : "2 / 1",
                  borderRadius: rows === "menu" ? "50%" : radius, objectFit: "cover",
                } })}
              </div>}
              <div style={side ? { flex: "2 1 205px", minWidth: 0 } : undefined}>
                {numbered && <div style={{ ...fine, fontFamily: mono, display: "inline-block", marginBottom: 12,
                  color: onAccent, backgroundColor: accent, padding: "3px 9px", borderRadius: panel ? 5 : 0 }}>
                  {String(index + 1).padStart(2, "0")}
                </div>}
                <h2 style={{ color: text, fontFamily: font, fontSize: font === serif ? 28 : 24, fontWeight: font === serif ? 400 : 750,
                  lineHeight: 1.16, letterSpacing: "-0.025em", margin: "0 0 10px", textTransform: rows === "lineup" ? "uppercase" : undefined }}>
                  {sectionTitle(section)}
                </h2>
                <p style={copy}>{section.text}</p>
                {section.action && <a href={section.action.href} target="_blank" rel="noopener noreferrer" style={{
                  color: accentText, display: "inline-block", textDecoration: "underline", marginTop: 14, fontSize: 16, fontWeight: 700,
                }}>{section.action.label} →</a>}
              </div>
            </div>;
          })}
        </div>
      </td></tr>;
    }

    return <table role="presentation" cellPadding="0" cellSpacing="0" width="100%" style={{
      width: "100%", tableLayout: "fixed", margin: "0 auto", borderCollapse: "collapse", textAlign: "left",
      color: text, backgroundColor: background, fontFamily: sans, overflowWrap: "anywhere", letterSpacing: "normal",
    }}><tbody>
      <tr><td style={{ padding: 0 }}>{hero()}</td></tr>
      {stories()}
      <tr><td style={{ textAlign: font === serif ? "center" : "left", padding: "6%", borderTop: "3px solid " + accent,
        backgroundColor: text, color: background }}>
        <p style={{ ...copy, fontFamily: font, fontSize: 21, lineHeight: 1.4, fontWeight: font === serif ? 400 : 700 }}>{closing}</p>
        {action && <a href={action.href} target="_blank" rel="noopener noreferrer" style={{
          display: "inline-block", padding: "14px 24px", fontWeight: 700, fontSize: 15, textDecoration: "none",
          marginTop: 20, borderRadius: radius, backgroundColor: background, color: text,
        }}>{action.label} →</a>}
      </td></tr>
    </tbody></table>;
  };
}
