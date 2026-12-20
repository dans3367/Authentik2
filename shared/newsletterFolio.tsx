import React from "react";
import { newsletterColors, SectionFlow } from "./newsletterDesign";
import { sectionTitle } from "./newsletterV2";
import { emailPhoto, type LetterLayoutProps, type PhotoStyles } from "./newsletterPhoto";

const serif = "Georgia, 'Times New Roman', serif";
const sans = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const finePrint: React.CSSProperties = {
  fontFamily: sans, fontSize: 10, lineHeight: "16px", fontWeight: 700,
  letterSpacing: "1.65px", textTransform: "uppercase",
};
const coverStyles: PhotoStyles = {
  image: { aspectRatio: "16 / 9", objectFit: "cover" },
};
const storyStyles: PhotoStyles = {
  image: { aspectRatio: "1 / 1", objectFit: "cover" },
};

export function FolioLetter({ letter, renderPhoto = emailPhoto }: LetterLayoutProps) {
  const { background: paper, text: ink, accent, accentText } = newsletterColors("folio", letter.design);
  const body = letter.design?.background || letter.design?.text ? ink : "#323c36";
  const { edition, photos = [], sections, action } = letter;
  // Give the first available image the cover if the cover search came up empty.
  const cover = photos.find(photo => photo.slot === 0) ?? photos[0];
  const month = edition && new Date(edition.date).toLocaleDateString("en-US", {
    month: "short", year: "numeric", timeZone: "UTC",
  });

  return <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{
    width: "100%", maxWidth: 640, margin: "0 auto", tableLayout: "fixed", borderCollapse: "collapse",
    backgroundColor: paper, color: ink, textAlign: "left", overflowWrap: "anywhere", fontFamily: sans, letterSpacing: "normal",
  }}>
    <tbody>
      <tr><td style={{ padding: "17px 5%", borderTop: "4px solid " + ink, borderBottom: "1px solid " + ink }}>
        <table role="presentation" cellPadding="0" cellSpacing="0" width="100%" style={{ width: "100%", tableLayout: "fixed", borderCollapse: "collapse" }}>
          <tbody><tr>
            <td style={{ fontFamily: serif, fontSize: 26, lineHeight: 1.1, fontWeight: 700, fontStyle: "italic", letterSpacing: "-0.8px", color: ink }}>
              <span style={{ fontSize: "clamp(18px, 5vw, 26px)" }}>
                <span aria-hidden="true" style={{ color: accent, paddingRight: 6 }}>✦</span>{letter.kicker}
              </span>
            </td>
            {month && <td style={{ ...finePrint, width: 68, textAlign: "right", verticalAlign: "middle", color: ink }}>{month}</td>}
          </tr></tbody>
        </table>
      </td></tr>
      {cover && <tr><td>{renderPhoto(cover, coverStyles)}</td></tr>}
      <tr><td style={{ padding: cover ? "4% 7% 7%" : "8% 7%", textAlign: "center" }}>
        {edition?.publisher && <p style={{ ...finePrint, color: accentText, margin: "0 0 12px" }}>{edition.publisher}</p>}
        <h1 style={{
          margin: 0, fontFamily: serif, fontSize: 47, lineHeight: 1.04, fontWeight: 400,
          letterSpacing: "-0.04em", color: ink, textWrap: "balance",
        }}><span style={{ fontSize: "clamp(28px, 8vw, 47px)" }}>{letter.headline}</span></h1>
        <div aria-hidden="true" style={{ margin: "22px auto", width: 48, borderTop: "3px solid " + accent }} />
        <p style={{ margin: 0, fontFamily: serif, fontSize: 20, lineHeight: 1.48, fontStyle: "italic", whiteSpace: "pre-line" }}>{letter.intro}</p>
      </td></tr>
      {letter.design?.layout ? <SectionFlow letter={letter} renderPhoto={renderPhoto} coverSlot={cover?.slot} /> : sections.map((section, index) => {
        const photo = photos.find(item => item.slot === index + 1 && item !== cover);
        // Without flex support the photo and story naturally stack in reading order.
        return <tr key={index}><td style={{ padding: "0 6%" }}>
          <div style={{
            display: "flex", flexDirection: index % 2 ? "row-reverse" : "row", flexWrap: "wrap",
            columnGap: "6%", alignItems: "center", padding: "14px 0 30px", borderTop: "1px solid #b6b9ab",
          }}>
            {photo && <div style={{ flex: "4 1 170px", minWidth: 0, marginTop: 16 }}>
              {renderPhoto(photo, storyStyles)}
            </div>}
            <div style={{ flex: "5 1 210px", minWidth: 0, marginTop: 16 }}>
              <p style={{ margin: "0 0 10px", fontFamily: serif, fontStyle: "italic", fontSize: 21, lineHeight: 1, color: accentText }}>
                {String(index + 1).padStart(2, "0")}
              </p>
              <h2 style={{ margin: "0 0 12px", fontFamily: serif, fontWeight: 400, fontSize: 28, lineHeight: 1.12, letterSpacing: "-0.025em", color: ink }}>{sectionTitle(section)}</h2>
              <p style={{ margin: 0, color: body, fontFamily: sans, fontSize: 16, lineHeight: "25px", whiteSpace: "pre-line" }}>{section.text}</p>
              {section.action && <a href={section.action.href} target="_blank" rel="noopener noreferrer" style={{
                display: "inline-block", color: accentText, fontWeight: 700, marginTop: 12, textDecoration: "underline",
              }}>{section.action.label} →</a>}
            </div>
          </div>
        </td></tr>;
      })}
      <tr><td style={{ backgroundColor: ink, color: paper, textAlign: "center", padding: "7% 8%" }}>
        <p style={{ margin: 0, fontFamily: serif, fontSize: 23, lineHeight: 1.3, fontStyle: "italic", color: paper, whiteSpace: "pre-line" }}>{letter.closing}</p>
        {action && <p style={{ margin: "22px 0 0" }}>
          <a href={action.href} target="_blank" rel="noopener noreferrer" style={{
            ...finePrint, display: "inline-block", backgroundColor: paper, color: ink,
            textDecoration: "none", fontSize: 12, padding: "14px 20px",
          }}>{action.label} →</a>
        </p>}
      </td></tr>
    </tbody>
  </table>;
}
