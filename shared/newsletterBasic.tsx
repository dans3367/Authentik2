import React from "react";
import { emailPhoto, type LetterLayoutProps } from "./newsletterPhoto";
import { newsletterColors, readableOn, SectionFlow } from "./newsletterDesign";
import { sectionTitle } from "./newsletterV2";

export function BasicLetter({ letter, renderPhoto = emailPhoto }: LetterLayoutProps) {
  const { text, background, accent, accentText } = newsletterColors("basic", letter.design);
  const body = letter.design?.text || letter.design?.background ? text : "#47495c";
  function photoAt(slot: number) {
    const photo = letter.photos?.find(p => p.slot === slot);
    return photo && <div style={{ marginTop: 18 }}>{renderPhoto(photo, { image: { borderRadius: 10 } })}</div>;
  }
  function button(action?: typeof letter.action) {
    return action && <a href={action.href} target="_blank" rel="noopener noreferrer" style={{
      display: "inline-block", backgroundColor: accent, color: readableOn(accent, "#ffffff"), textDecoration: "none",
      fontSize: 15, fontWeight: 700, borderRadius: 8, padding: "10px 20px", marginTop: 20,
    }}>{action.label} ↗</a>;
  }
  return <table role="presentation" cellPadding="0" cellSpacing="0" width="100%" style={{
    width: "100%", margin: "0 auto", tableLayout: "fixed", borderCollapse: "collapse", backgroundColor: background,
    color: text, fontFamily: "Arial, sans-serif", fontSize: 16, lineHeight: 1.6, textAlign: "left", overflowWrap: "anywhere",
  }}><tbody>
    <tr><td style={{ padding: "6% 6% 24px", borderTop: letter.design?.accent ? "4px solid " + accent : undefined }}>
      <div style={{ color: accentText, fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>{letter.kicker}</div>
      <h1 style={{ margin: "12px 0 0", fontSize: 34, lineHeight: 1.19, letterSpacing: "-0.03em", fontWeight: 700 }}>{letter.headline}</h1>
      {photoAt(0)}
      <p style={{ margin: "18px 0 0", fontSize: 17, whiteSpace: "pre-line", color: body }}>{letter.intro}</p>
    </td></tr>
    {letter.design?.layout ? <SectionFlow letter={letter} renderPhoto={renderPhoto}/> : letter.sections.map((section, i) =>
      <tr key={i}><td style={{ padding: "0 6% 24px" }}>
        <h2 style={{ margin: "0 0 8px", fontSize: 21, lineHeight: 1.25, fontWeight: 700 }}>{sectionTitle(section)}</h2>
        <p style={{ margin: 0, whiteSpace: "pre-line", color: body }}>{section.text}</p>
        {photoAt(i + 1)}
        {button(section.action)}
      </td></tr>)}
    <tr><td style={{ padding: "0 6% 6%" }}>
      {button(letter.action)}
      <p style={{ margin: "20px 0 0", paddingTop: 20, borderTop: "1px solid #e1e3ea", fontSize: 15, color: body, whiteSpace: "pre-line" }}>{letter.closing}</p>
    </td></tr>
  </tbody></table>;
}
