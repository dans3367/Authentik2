import React from "react";
import { newsletterColors, readableOn, SectionFlow } from "./newsletterDesign";
import { emailPhoto, type LetterLayoutProps, type PhotoStyles } from "./newsletterPhoto";

const font = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const classStyles: PhotoStyles = {
  image: { aspectRatio: "4 / 3", objectFit: "cover" },
};

export function PulseLetter({ letter, renderPhoto = emailPhoto }: LetterLayoutProps) {
  const { photos = [], sections, action, headline } = letter;
  const cover = photos.find(photo => photo.slot === 0);
  const { background, accent, text: ink, accentText } = newsletterColors("pulse", letter.design);
  const onAccent = readableOn(accent, background);
  const body = letter.design?.background || letter.design?.text ? ink : "#d5d7dd";
  const label: React.CSSProperties = {
    color: accentText, fontSize: 12, lineHeight: "18px", fontWeight: 800, letterSpacing: "1.4px", textTransform: "uppercase",
  };
  const coverStyles: PhotoStyles = {
    image: { aspectRatio: "2 / 1", objectFit: "cover", borderBottom: "4px solid " + accent },
  };
  const lastWord = headline.lastIndexOf(" ") + 1;

  return <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{
    width: "100%", maxWidth: 660, margin: "0 auto", tableLayout: "fixed", borderCollapse: "collapse",
    backgroundColor: background, color: ink, fontFamily: font, textAlign: "left", overflowWrap: "anywhere", letterSpacing: "normal",
  }}>
    <tbody>
      <tr><td style={{ padding: "5% 6% 4%" }}>
        <div style={{ ...label, borderBottom: "1px solid #414347", paddingBottom: 15 }}>
          <span aria-hidden="true" style={{ fontSize: 21, fontWeight: 900, letterSpacing: "-1px", marginRight: 12, verticalAlign: "middle" }}>///</span>
          {letter.kicker}
        </div>
        <h1 style={{
          fontFamily: "'Arial Black', 'Helvetica Neue', Arial, sans-serif", fontSize: 52, lineHeight: 0.99,
          margin: "24px 0 0", color: ink, fontStyle: "italic", fontWeight: 900, textTransform: "uppercase",
          letterSpacing: "-0.045em", textWrap: "balance",
        }}>
          <span style={{ fontSize: "clamp(30px, 8vw, 52px)" }}>
            {headline.slice(0, lastWord)}<span style={{ color: accentText }}>{headline.slice(lastWord)}</span>
          </span>
        </h1>
      </td></tr>
      {cover && <tr><td>{renderPhoto(cover, coverStyles)}</td></tr>}
      <tr><td style={{ padding: cover ? "3% 6% 5%" : "0 6% 5%" }}>
        <p style={{ fontSize: 18, lineHeight: "27px", margin: 0, color: ink, whiteSpace: "pre-line" }}>{letter.intro}</p>
      </td></tr>
      {letter.design?.layout ? <SectionFlow letter={letter} renderPhoto={renderPhoto} /> : sections.map(({ heading, text, schedule, price, action: booking }, index) => {
        const photo = photos.find(item => item.slot === index + 1);
        return <tr key={index}><td style={{ padding: "0 6%" }}>
          <div style={{
            borderTop: "1px solid #414347", display: "flex", flexWrap: "wrap", alignItems: "center",
            columnGap: "5%", padding: "8px 0 26px",
          }}>
            <div style={{ flex: "2 1 226px", minWidth: 0, marginTop: 18 }}>
              <p style={{ ...label, margin: "0 0 10px", display: "flex", alignItems: "baseline" }}>
                <span style={{ backgroundColor: accent, color: onAccent, display: "inline-block", padding: "2px 8px", flexShrink: 0, fontStyle: "italic", marginRight: 10 }}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                {schedule && <span>{schedule}</span>}
              </p>
              <h2 style={{ color: ink, fontWeight: 800, fontSize: 24, lineHeight: 1.15, letterSpacing: "-0.6px", margin: 0 }}>
                {heading}{price && <span style={{ color: accentText }}> · {price}</span>}
              </h2>
              <p style={{ color: body, fontSize: 16, lineHeight: "24px", whiteSpace: "pre-line", margin: "10px 0 0" }}>{text}</p>
              {booking && <a href={booking.href} target="_blank" rel="noopener noreferrer" style={{
                color: accentText, display: "inline-block", fontSize: 15, fontWeight: 700, marginTop: 14, textDecoration: "underline",
              }}>{booking.label} ↗</a>}
            </div>
            {photo && <div style={{ flex: "1 1 150px", minWidth: 0, marginTop: 18 }}>{renderPhoto(photo, classStyles)}</div>}
          </div>
        </td></tr>;
      })}
      <tr><td style={{ backgroundColor: accent, padding: "6%", color: onAccent }}>
        <p style={{ color: onAccent, fontWeight: 800, margin: 0, fontSize: 22, lineHeight: 1.25, letterSpacing: "-0.5px", whiteSpace: "pre-line" }}>{letter.closing}</p>
        {action && <a href={action.href} target="_blank" rel="noopener noreferrer" style={{
          display: "inline-block", marginTop: 20, padding: "15px 24px", backgroundColor: background, color: ink,
          fontWeight: 700, textDecoration: "none", fontSize: 15, lineHeight: "20px", borderRadius: 4,
        }}>{action.label} →</a>}
      </td></tr>
    </tbody>
  </table>;
}
