import React from "react";
import { newsletterColors, readableOn, SectionFlow } from "./newsletterDesign";
import { sectionTitle } from "./newsletterV2";
import { emailPhoto, type LetterLayoutProps } from "./newsletterPhoto";

const line = "1px solid #e5e5e5";
const spectrum = "linear-gradient(95deg,#ff7138,#ff79ad 20%,#dc78ed 36%,#9575ef 52%,#2787ef 68%,#00a3ae 84%,#32a551)";
const mono: React.CSSProperties = {
  fontFamily: "'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
  letterSpacing: "1.7px", fontSize: 11, lineHeight: "18px", fontWeight: 600, textTransform: "uppercase",
};
const bodyStyle: React.CSSProperties = {
  margin: 0, fontSize: 16, lineHeight: "26px", color: "#303030", whiteSpace: "pre-line",
};

// Shared markup keeps the editor and the sent body in sync. The color band is
// decorative, so clients without gradients retain all text and a solid rule.
export function SpectrumLetter({ letter, renderPhoto = emailPhoto }: LetterLayoutProps) {
  const { background, text: ink, accent: highlight, accentText } = newsletterColors("spectrum", letter.design);
  const accent = letter.design?.accent || letter.design?.background ? accentText : "#c44414";
  const body = letter.design?.background || letter.design?.text ? { ...bodyStyle, color: ink } : bodyStyle;
  const band = letter.design?.accent ? `linear-gradient(95deg, ${highlight}, ${background})` : spectrum;
  const { edition, sections, action } = letter;
  const words = [letter.headline, letter.intro, ...sections.flatMap(s => [s.heading, s.text]), letter.closing]
    .join(" ").trim().split(/\s+/).length;
  const date = edition && new Date(edition.date).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });
  function photoAt(slot: number) {
    const photo = letter.photos?.find(image => image.slot === slot);
    return photo && <div style={{ marginTop: 22 }}>{renderPhoto(photo)}</div>;
  }

  return <table role="presentation" cellPadding="0" cellSpacing="0" width="100%" style={{
    width: "100%", maxWidth: 600, margin: "0 auto", tableLayout: "fixed", borderCollapse: "collapse",
    backgroundColor: background, color: ink, border: line, textAlign: "left", overflowWrap: "anywhere",
    fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", letterSpacing: "normal",
  }}>
    <tbody>
      <tr><td style={{ height: 4, lineHeight: "4px", fontSize: 1, backgroundColor: highlight, backgroundImage: band }}>&nbsp;</td></tr>
      <tr><td style={{ ...mono, color: accent, padding: "19px 6.6%", borderBottom: line }}>
        <span aria-hidden="true" style={{
          display: "inline-block", borderRadius: "50%", backgroundColor: highlight, color: readableOn(highlight, "#ffffff"),
          width: 28, lineHeight: "28px", textAlign: "center", fontSize: 20, letterSpacing: 0, verticalAlign: "middle", marginRight: 10,
        }}>✳︎</span>
        {letter.kicker}
      </td></tr>
      <tr><td style={{ padding: "8% 6.6% 12px" }}>
        <h1 style={{ margin: 0, fontSize: 38, lineHeight: 1.12, fontWeight: 700, letterSpacing: "-1.5px", color: ink }}>
          {letter.headline}
        </h1>
        {edition?.publisher && <p style={{ margin: "14px 0 0", fontStyle: "italic", fontSize: 18, color: readableOn(background, "#686868") }}>
          {edition.publisher}
        </p>}
        <p style={{ ...mono, margin: "24px 0 0" }}>
          {date && <>{date}<span style={{ color: "#aaa" }}> · </span></>}
          <span style={{ whiteSpace: "nowrap" }}>{Math.ceil(words / 220)} min read</span>
        </p>
      </td></tr>
      <tr><td aria-hidden="true" style={{
        height: 76, fontSize: 1, lineHeight: "1px", backgroundColor: letter.design?.background ?? "#fff5ed",
        backgroundImage: `linear-gradient(${background},transparent), radial-gradient(circle, transparent 1.25px, ${background} 1.6px), ${band}`,
        backgroundSize: "100% 100%, 4px 4px, 100% 100%",
      }}>&nbsp;</td></tr>
      <tr><td style={{ padding: "6.6%" }}>
        <p style={{ ...body, fontSize: 23, lineHeight: "31px", letterSpacing: "-0.4px", color: ink }}>{letter.intro}</p>
        {photoAt(0)}
      </td></tr>
      {letter.design?.layout ? <SectionFlow letter={letter} renderPhoto={renderPhoto} /> : sections.map((section, i) => <tr key={i}><td style={{ padding: "6.6%", borderTop: line }}>
        <h2 style={{ margin: "0 0 12px", color: ink, fontSize: 21, fontWeight: 700, lineHeight: "28px", letterSpacing: "-0.5px" }}>
          <span style={{ color: highlight, marginRight: 9 }}>•</span>{sectionTitle(section)}
        </h2>
        <p style={body}>{section.text}</p>
        {section.action && <a href={section.action.href} target="_blank" rel="noopener noreferrer" style={{
          display: "inline-block", color: accent, fontWeight: 700, marginTop: 12, textDecoration: "underline",
        }}>{section.action.label} →</a>}
        {photoAt(i + 1)}
      </td></tr>)}
      <tr><td style={{ padding: "6.6%", borderTop: line }}>
        <p style={{ ...body, paddingLeft: 18, borderLeft: "3px solid " + highlight, color: ink, fontWeight: 600, fontSize: 19, lineHeight: "28px" }}>
          {letter.closing}
        </p>
        {action && <p style={{ margin: "22px 0 0" }}>
          <a href={action.href} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, fontSize: 16, color: accent, textDecoration: "none" }}>
            {action.label} →
          </a>
        </p>}
      </td></tr>
    </tbody>
  </table>;
}
