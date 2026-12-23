import React, { type CSSProperties } from "react";
import { commerceCover, commerceStyles } from "./newsletterCommerce";
import { illustratedStyles } from "./newsletterIllustrated";
import { lifestyleStyles } from "./newsletterLifestyle";
import { photographicStyles } from "./newsletterPhotographic";
import { specialtyStyles } from "./newsletterSpecialty";
import { storybookStyles } from "./newsletterStorybook";
import { copy, createCover, label, mono, row, sans, serif } from "./newsletterCover";
import { SectionFlow } from "./newsletterDesign";
import { emailPhoto, type LetterLayoutProps } from "./newsletterPhoto";
import { sectionTitle } from "./newsletterV2";
import type { IllustratedTheme } from "./newsletterArtwork";
import type { Layout } from "./newsletterLifestyle";

// Every illustrated theme needs a layout in one of these two sets.
const drawnStyles = { ...illustratedStyles, ...storybookStyles } satisfies Record<IllustratedTheme, Layout>;

// These themes define their own cover next to their settings.
const customStyles = {
  ...lifestyleStyles, ...specialtyStyles, ...photographicStyles, ...drawnStyles,
};
function isCustomTheme(theme: string): theme is keyof typeof customStyles {
  return Object.hasOwn(customStyles, theme);
}

const styles = {
  ...commerceStyles,
  ...customStyles,
  shutter:  { font: sans,  stories: "index",    radius: 0 },
  airwave:  { font: sans,  stories: "chapters", radius: 24 },
  ledger:   { font: serif, stories: "index",    radius: 0 },
  workshop: { font: sans,  stories: "notes",    radius: 8 },
  kiln:     { font: serif, stories: "notes",    radius: 0 },
  petal:    { font: serif, stories: "center",   radius: 26 },
  harvest:  { font: sans,  stories: "chapters", radius: 8, accentFooter: true },
  cellar:   { font: serif, stories: "menu",     radius: 0 },
  tide:     { font: sans,  stories: "notes",    radius: 30 },
  balance:  { font: serif, stories: "center",   radius: 30 },
  summit:   { font: sans,  stories: "index",    radius: 4 },
  vow:      { font: serif, stories: "menu",     radius: 0 },
  rally:    { font: sans,  stories: "chapters", radius: 0 },
  haven:    { font: sans,  stories: "center",   radius: 30 },
  slice:    { font: sans,  stories: "notes",    radius: 6 },
  spritz:   { font: serif, stories: "menu",     radius: 0 },
  sundae:   { font: serif, stories: "center",   radius: 28 },
  umami:    { font: serif, stories: "index",    radius: 0 },
  crumb:    { font: serif, stories: "menu",     radius: 2 },
  steep:    { font: serif, stories: "notes",    radius: 28 },
  masa:     { font: sans,  stories: "chapters", radius: 22 },
  malt:     { font: sans,  stories: "index",    radius: 0, accentFooter: true },
  guide:    { font: sans,  stories: "chapters", radius: 10, accentFooter: true },
  gazette:  { font: serif, stories: "article",  radius: 0 },
  margin:   { font: serif, stories: "article",  radius: 24 },
  atlas:    { font: serif, stories: "notes",    radius: 2, accentFooter: true },
  cinema:   { font: serif, stories: "menu",     radius: 0 },
  quasar:   { font: sans,  stories: "index",    radius: 24, accentFooter: true },
  archive:  { font: serif, stories: "index",    radius: 0 },
} as const;
type Theme = keyof typeof styles;
const table: CSSProperties = { width: "100%", tableLayout: "fixed", borderCollapse: "collapse" };

export function featureLayout(theme: Theme) {
  const style = styles[theme];
  const { font, stories, radius } = style;
  const centered = stories === "center" || stories === "menu";
  return function FeatureLetter({ letter, renderPhoto = emailPhoto }: LetterLayoutProps) {
    const { photos, sections, closing, action, design } = letter;
    const parts = createCover(theme, font, { letter, renderPhoto });
    const { kicker, background, text, accent, accentText, onAccent, band, reverse, rule, cover, image, title, lead, pair } = parts;

    function hero() {
      switch (theme) {
        case "shutter":
          return <>
            {row(kicker, { ...label, fontFamily: mono, color: accentText, padding: "20px 5%", borderTop: "6px solid " + accent })}
            {cover && row(image("2 / 1"), { padding: "8px 0", borderTop: "4px dashed " + background, borderBottom: "4px dashed " + background, ...reverse })}
            {row(<>{title(46)}{lead({ marginTop: 16 })}</>, { padding: "6%" })}
          </>;
        case "airwave":
          return <>
            {row(<>
              <div style={{ ...label, marginBottom: 18 }}>
                <span aria-hidden="true" style={{ fontSize: 17, letterSpacing: 1 }}>▂▅▇▃▆▂　</span>{kicker}
              </div>
              {title(48)}
            </>, { ...band, padding: "6% 6% 5%" })}
            {cover && row(image("2.2 / 1", "0 0 80px 0"), { padding: "0 6% 0 0" })}
            {row(lead(), { padding: "5% 6%" })}
          </>;
        case "ledger":
          return <>
            {row(kicker, { ...label, ...reverse, padding: "18px 6%", borderLeft: "10px solid " + accent })}
            {row(<>{title(42)}{lead({ marginTop: 16, color: accentText })}</>, { padding: "6%" })}
            {cover && row(image("2.5 / 1"), { padding: "0 6% 5%" })}
          </>;
        case "workshop":
          return row(pair(<div style={{ textAlign: "left" }}>
            <div style={{ ...label, marginBottom: 20 }}>{kicker}</div>
            {title(40)}
            {lead({ marginTop: 16, fontSize: 16, lineHeight: "24px" })}
          </div>, image("4 / 5", "80px 8px 8px 8px")), { ...band, padding: "5% 4%" });
        case "kiln":
          return <>
            {row(kicker, { ...label, letterSpacing: "4px", padding: "24px 6%", color: accentText, borderBottom: rule })}
            {cover && row(image("2 / 1"), { padding: "6% 12% 0 6%" })}
            {row(<>{title(43, { fontStyle: "italic" })}{lead({ marginTop: 14 })}</>, { padding: "5% 6% 3% 12%" })}
          </>;
        case "petal":
          return row(<>
            <div style={{ ...label, color: accentText }}>
              <span aria-hidden="true">✿　</span>{kicker}<span aria-hidden="true">　✿</span>
            </div>
            {title(48, { margin: "18px 0", fontStyle: "italic" })}
            {image("2 / 1", "50%")}
            {lead({ fontFamily: serif, fontSize: 21, marginTop: 18 })}
          </>, { padding: "6% 7%", textAlign: "center", borderTop: "5px double " + accent });
        case "harvest":
          return <>
            {row(<>
              <div style={{ ...label, display: "inline-block", border: "2px solid " + onAccent, borderRadius: 22,
                marginBottom: 16, padding: "5px 14px" }}>{kicker}</div>
              {title(50, { fontWeight: 900, letterSpacing: "-0.055em" })}
            </>, { ...band, textAlign: "center", padding: "5% 5% 6%" })}
            {cover && row(image("2.4 / 1"), { borderBottom: "8px solid " + accent })}
            {row(lead({ fontWeight: 700 }), { padding: "5% 6%" })}
          </>;
        case "cellar":
          return <>
            {row(<div style={{ border: "3px double " + onAccent, padding: "6%" }}>
              <div style={{ ...label, letterSpacing: "3px", marginBottom: 20 }}>{kicker}</div>
              {title(42)}
            </div>, { ...band, textAlign: "center", padding: 12 })}
            {cover && row(image("2.3 / 1"), { padding: 0 })}
            {row(lead({ fontFamily: serif, fontStyle: "italic", fontSize: 21 }), { textAlign: "center", padding: "6% 9%" })}
          </>;
        case "tide":
          return <>
            {cover && row(image("2.1 / 1", "0 0 0 90px"), { padding: 0 })}
            {row(<>
              <div style={{ ...label, color: accentText, marginBottom: 12 }}>{kicker}</div>
              {title(46, { fontStyle: "italic" })}
              {lead({ marginTop: 18 })}
            </>, { padding: "6% 6% 3%" })}
          </>;
        case "balance":
          return row(<>
            <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 24 }}>{kicker}</div>
            {pair(<>
              {title(39, { color: accentText, fontStyle: "italic" })}
              {lead({ fontFamily: serif, fontSize: 19, marginTop: 16 })}
            </>, image("1 / 1", "50%"), true)}
          </>, { padding: "7% 4% 4%", textAlign: "center" });
        case "summit":
          return <>
            {row(<>
              <span style={{ ...label, ...band, display: "inline-block", padding: "6px 12px", borderRadius: 4 }}>
                <span aria-hidden="true">▲　</span>{kicker}
              </span>
              {title(44, { marginTop: 18 })}
            </>, { ...reverse, padding: "6%" })}
            {cover && row(image("2 / 1"), { padding: "0 4%", ...reverse })}
            {row(lead(), { padding: "5% 6%", borderTop: "6px solid " + accent })}
          </>;
        case "vow":
          return row(<>
            <div style={{ ...label, color: accentText, letterSpacing: "4px", marginBottom: 22 }}>{kicker}</div>
            {cover && <div style={{ maxWidth: 380, margin: "0 auto 22px", border: rule, borderRadius: "50% 50% 0 0", padding: 6 }}>
              {image("1.7 / 1", "50% 50% 0 0")}
            </div>}
            {title(43, { fontStyle: "italic" })}
            {lead({ marginTop: 18, fontFamily: serif, fontSize: 20 })}
          </>, { padding: "7% 8% 6%", textAlign: "center" });
        case "rally":
          return <>
            {row(kicker, { ...label, ...band, padding: "12px 6%", letterSpacing: "3px", borderLeft: "12px double " + text })}
            {row(title(48, { fontFamily: "'Arial Black', Arial, sans-serif", textTransform: "uppercase",
              fontWeight: 900, fontStyle: "italic", lineHeight: 1 }), { padding: "5% 6%" })}
            {cover && row(image("2.6 / 1", 0, "center 35%"), { padding: 0 })}
            {row(lead(), { padding: "5% 6%" })}
          </>;
        case "haven":
          return row(pair(<>
            <div style={{ ...label, marginBottom: 16 }}>{kicker}</div>
            {title(42)}
            {lead({ marginTop: 18, fontSize: 17, lineHeight: "25px" })}
          </>, image("1 / 1", "50% 50% 12% 50%", "center 25%"), true), { ...band, padding: "6% 4%", textAlign: "center" });
        case "slice":
          return <>
            {/* Alternating cell borders keep the checkerboard visible without background images. */}
            {row(<table role="presentation" aria-hidden="true" width="100%" cellPadding="0" cellSpacing="0" style={table}>
              <tbody><tr>{Array.from({ length: 24 }, (_, i) =>
                <td key={i} style={{ borderTop: "14px solid " + (i % 2 ? accent : background),
                  borderBottom: "14px solid " + (i % 2 ? background : accent) }}/>)}</tr></tbody>
            </table>, { padding: 0 })}
            {row(pair(<>
              <div style={{ ...label, fontFamily: mono, marginBottom: 14 }}>{kicker}</div>
              {title(43, { color: accentText, fontWeight: 900, lineHeight: 1, textTransform: "uppercase" })}
            </>, image("1 / 1", "50%")), { textAlign: "center", padding: "5% 4%" })}
            {row(lead({ fontWeight: 700 }), { ...band, padding: "4% 6%" })}
          </>;
        case "spritz":
          return row(<>
            <div style={{ ...label, color: accentText, letterSpacing: "3px", marginBottom: 18 }}>
              <span aria-hidden="true">✦　</span>{kicker}<span aria-hidden="true">　✦</span>
            </div>
            {title(47, { fontStyle: "italic" })}
            {cover && <div style={{ padding: 6, border: rule, marginTop: 24, borderRadius: "60px 0" }}>
              {image("2 / 1", "54px 0")}
            </div>}
            {lead({ marginTop: 20, padding: "0 3%" })}
          </>, { textAlign: "center", padding: "6%" });
        case "sundae":
          return <>
            {row(kicker, { ...band, ...label, textAlign: "center", padding: "14px 5%" })}
            {cover && row(image("2.2 / 1", "0 0 50% 50% / 0 0 24% 24%"), { padding: 0 })}
            {row(<>
              {title(46, { color: accentText, fontWeight: 700, fontStyle: "italic" })}
              {lead({ marginTop: 16 })}
            </>, { textAlign: "center", padding: "5% 8% 2%" })}
          </>;
        case "umami":
          return <>
            {row(<>
              <span aria-hidden="true" style={{ display: "inline-block", backgroundColor: accent, borderRadius: "50%",
                width: 22, height: 22, marginRight: 12, verticalAlign: "middle" }}/>
              {kicker}
            </>, { ...label, padding: "24px 6%" })}
            {row(title(43), { padding: "0 6% 5%" })}
            {cover && row(image("2.3 / 1"), { padding: "0 0 0 6%", borderLeft: "6px solid " + accent })}
            {row(lead({ fontFamily: serif, fontSize: 21 }), { padding: "5% 6% 5% 14%" })}
          </>;
        case "crumb":
          return row(<>
            <div style={{ ...label, fontFamily: mono, color: accentText, padding: "10px 0",
              borderTop: "4px double " + accent, borderBottom: rule }}>
              <span aria-hidden="true">◆　</span>{kicker}<span aria-hidden="true">　◆</span>
            </div>
            {title(45, { color: accentText, fontWeight: 700, margin: "22px 0" })}
            {image("2.2 / 1", 2)}
            {lead({ fontFamily: serif, fontSize: 20, marginTop: cover ? 20 : 0, padding: "0 3%" })}
          </>, { padding: "4% 6% 5%", textAlign: "center" });
        case "steep":
          return <>
            {row(kicker, { ...label, ...band, textAlign: "center", letterSpacing: "4px", padding: "16px 5%" })}
            {row(pair(<>
              {title(43, { fontStyle: "italic", color: accentText })}
              <div aria-hidden="true" style={{ width: 44, margin: "20px auto", borderTop: rule }}/>
              {lead({ fontFamily: serif, fontSize: 20 })}
            </>, image("4 / 5", "50% 50% 8px 8px / 36% 36% 8px 8px"), true), { padding: "6% 4% 2%", textAlign: "center" })}
          </>;
        case "masa":
          return <>
            {row(pair(<>
              <div style={{ ...label, fontSize: 12, marginBottom: 18 }}>{kicker}</div>
              {title(42, { fontFamily: "'Arial Black', Arial, sans-serif", fontWeight: 900, lineHeight: 1,
                textTransform: "uppercase", letterSpacing: "-0.05em" })}
            </>, image("4 / 5", "8px 72px 8px 72px")), { ...band, padding: "5% 4%", textAlign: "center" })}
            {row(lead({ fontWeight: 700 }), { padding: "5% 6%", borderBottom: "2px dashed " + accent })}
          </>;
        case "malt":
          return <>
            {row(kicker, { ...label, ...band, fontFamily: mono, fontSize: 14, letterSpacing: "3px", padding: "14px 6%" })}
            {cover && row(image("2.5 / 1", 0, "center 42%"), { padding: 0 })}
            {row(<>
              {title(48, { textTransform: "uppercase", color: accentText, fontWeight: 900 })}
              {lead({ marginTop: 16 })}
            </>, { padding: "5% 6%" })}
          </>;
        case "guide":
          return <>
            {row(<>
              <div style={{ ...label, marginBottom: 18 }}>{kicker}</div>
              {title(44)}
            </>, { ...band, padding: "6%" })}
            {cover && row(image("2.4 / 1", "0 0 12px 12px"), { padding: "0 6%" })}
            {row(lead(), { padding: "5% 6% 1%" })}
          </>;
        case "gazette":
          return row(<>
            <div style={{ fontFamily: serif, fontSize: 30, fontWeight: 700, fontStyle: "italic", letterSpacing: "-1px",
              textAlign: "center", borderTop: "4px solid " + text, borderBottom: "3px double " + text, padding: "10px 0" }}>
              {kicker}
            </div>
            {title(44, { fontWeight: 700, margin: "24px 0 16px" })}
            {lead({ fontFamily: serif, fontSize: 20, marginBottom: cover ? 22 : 0 })}
            {image("2.5 / 1")}
          </>, { padding: "4% 6%" });
        case "margin":
          return <>
            {row(<>
              <div style={{ ...label, fontFamily: mono, color: accentText, letterSpacing: "1px" }}>{kicker}</div>
              {title(45, { fontStyle: "italic", marginTop: 20 })}
            </>, { padding: "7% 7% 5%", borderLeft: "6px solid " + accent })}
            {cover && row(image("2.6 / 1", "0 70px 70px 0"), { padding: "0 9% 0 0" })}
            {row(lead({ fontFamily: serif, fontSize: 21, lineHeight: "31px" }), { padding: "6% 8%" })}
          </>;
        case "atlas":
          return <>
            {cover && row(image("2 / 1"), { padding: 0 })}
            {row(<>
              <div style={{ ...label, ...band, fontFamily: mono, display: "inline-block", padding: "6px 12px", marginBottom: 18 }}>
                {kicker}
              </div>
              {title(47)}
              {lead({ marginTop: 16, fontFamily: serif, fontSize: 20 })}
            </>, { padding: "5% 6% 2%" })}
          </>;
        case "cinema":
          return <>
            {row(<>
              <div style={{ ...label, color: accentText, letterSpacing: "3px", paddingBottom: 14, borderBottom: rule }}>
                <span aria-hidden="true">★　</span>{kicker}<span aria-hidden="true">　★</span>
              </div>
              {title(48, { fontStyle: "italic", marginTop: 20 })}
            </>, { padding: "5% 6%", textAlign: "center" })}
            {cover && row(image("2.6 / 1", 0, "center 78%"), { padding: 0 })}
            {row(lead({ fontFamily: serif, fontSize: 21 }), { textAlign: "center", padding: "5% 8%" })}
          </>;
        case "quasar":
          return row(pair(<div style={{ textAlign: "left" }}>
            <div style={{ ...label, fontFamily: mono, color: accentText, marginBottom: 18 }}>
              <span aria-hidden="true">✦　</span>{kicker}
            </div>
            {title(42)}
            {lead({ fontSize: 16, lineHeight: "25px", marginTop: 18 })}
          </div>, <div style={{ padding: 7, border: rule, borderRadius: "50%" }}>{image("1 / 1", "50%")}</div>),
          { padding: "6% 4%" });
        case "archive":
          return <>
            {row(kicker, { ...label, ...reverse, fontFamily: mono, padding: "16px 6%", textAlign: "center" })}
            {row(pair(title(42, { textAlign: "left" }),
              <div style={{ padding: "8px 8px 20px", backgroundColor: "#fffdf6", border: rule }}>
                {image("5 / 4")}
              </div>, true), { padding: "5% 4% 0" })}
            {row(lead({ fontFamily: serif, fontSize: 20 }), { padding: "5% 6%" })}
          </>;
        default:
          return isCustomTheme(theme) ? customStyles[theme].hero(parts) : commerceCover(theme, parts);
      }
    }

    function body() {
      if (design?.layout) return <SectionFlow letter={letter} renderPhoto={renderPhoto}/>;
      return sections.map((section, index) => {
        const photo = photos?.find(p => p.slot === index + 1);
        const chapter = stories === "chapters";
        const numbered = chapter || stories === "index";
        const note = stories === "notes";
        const article = stories === "article";
        const panel = stories === "panels";
        const divider = stories === "menu" ? "3px double " + accent : rule;
        return <tr key={index}><td style={{ padding: panel ? "0 6% 20px" : "0 6%" }}>
          <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{
            ...table, ...(panel ? { borderCollapse: "separate", border: rule, borderRadius: radius }
              : { borderTop: note || chapter || (!index && stories === "center") ? undefined : divider }),
          }}><tbody><tr>
            {numbered && <td width="54" valign="top" style={{ width: 54, paddingTop: 22, verticalAlign: "top" }}>
              <span style={{ display: "inline-block", fontFamily: mono, fontSize: 18, lineHeight: "26px", fontWeight: 700,
                color: accentText, ...(chapter && { ...band, padding: "4px 9px", borderRadius: radius }) }}>
                {String(index + 1).padStart(2, "0")}
              </span>
            </td>}
            <td style={{ padding: panel ? "22px 5%" : "22px 0 26px", color: text, fontFamily: sans, textAlign: centered ? "center" : "left" }}>
              {photo && <div style={{ marginBottom: 18 }}>
                {renderPhoto(photo, { image: { aspectRatio: "2 / 1", objectFit: "cover", borderRadius: radius } })}
              </div>}
              <div style={note ? { borderLeft: "4px solid " + accent, paddingLeft: "4%" } : undefined}>
                <h2 style={{
                  margin: "0 0 8px", fontFamily: font, fontSize: font === serif ? 27 : 23, lineHeight: 1.2,
                  fontWeight: font === serif && !article ? 400 : 700, letterSpacing: "-0.02em", color: centered || article ? accentText : text,
                  fontStyle: stories === "menu" || theme === "rally" ? "italic" : "normal",
                }}>{sectionTitle(section)}</h2>
                <p style={article ? { ...copy, fontFamily: serif, fontSize: 18, lineHeight: "28px" } : copy}>{section.text}</p>
                {section.action && <a href={section.action.href} target="_blank" rel="noopener noreferrer" style={{
                  display: "inline-block", color: accentText, fontSize: 16, fontWeight: 700, marginTop: 12, textDecoration: "underline",
                }}>{section.action.label}</a>}
              </div>
            </td>
          </tr></tbody></table>
        </td></tr>;
      });
    }

    const footer = centered || ("accentFooter" in style && style.accentFooter) ? band : reverse;
    return <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{
      ...table, maxWidth: 640, margin: "0 auto", color: text, backgroundColor: background, textAlign: "left",
      fontFamily: sans, letterSpacing: "normal", overflowWrap: "anywhere",
    }}><tbody>
      {hero()}
      {body()}
      <tr><td style={{ ...footer, padding: "6%", textAlign: centered ? "center" : "left", borderTop: "4px solid " + accent }}>
        <p style={{ ...copy, fontFamily: font, fontSize: 21, lineHeight: "29px", fontWeight: font === serif ? 400 : 700 }}>{closing}</p>
        {action && <p style={{ margin: "20px 0 0" }}>
          <a href={action.href} target="_blank" rel="noopener noreferrer" style={{
            display: "inline-block", color: footer.backgroundColor, backgroundColor: footer.color, borderRadius: radius,
            fontFamily: sans, fontSize: 16, lineHeight: "22px", fontWeight: 700, textDecoration: "none", padding: "13px 22px",
          }}>{action.label}</a>
        </p>}
      </td></tr>
    </tbody></table>;
  };
}
