import React from "react";
import { emailPhoto, type LetterLayoutProps, type PhotoStyles } from "./newsletterPhoto";

const ink = "#101b38";
const blue = "#243fce";
const lime = "#dcff68";
const font = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const credit: React.CSSProperties = {
  color: "#545967", fontFamily: font, fontSize: 11, lineHeight: "15px", margin: "6px 0 0", textAlign: "center",
};
const hero: PhotoStyles = {
  image: { aspectRatio: "4 / 5", objectFit: "cover", borderRadius: 12 },
  credit,
};
const product: PhotoStyles = {
  image: { aspectRatio: "5 / 4", objectFit: "cover", borderRadius: 12 },
  credit,
};
const button: React.CSSProperties = {
  display: "inline-block", padding: "14px 22px", borderRadius: 32, backgroundColor: lime,
  color: ink, fontWeight: 700, fontSize: 15, lineHeight: "20px", textDecoration: "none", textAlign: "center",
};

export function MarketLetter({ letter, renderPhoto = emailPhoto }: LetterLayoutProps) {
  const { kicker, headline, intro, sections, action, closing, photos = [] } = letter;
  const cover = photos.find(photo => photo.slot === 0);
  const shop = action && <a href={action.href} target="_blank" rel="noopener noreferrer" style={button}>
    {action.label} <span aria-hidden="true">→</span>
  </a>;

  return <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{
    width: "100%", maxWidth: 660, margin: "0 auto", tableLayout: "fixed", borderCollapse: "collapse",
    color: ink, backgroundColor: "#ffffff", fontFamily: font, textAlign: "left", overflowWrap: "anywhere", letterSpacing: "normal",
  }}>
    <tbody>
      <tr><td style={{
        padding: "12px 4%", backgroundColor: lime, textAlign: "center", color: ink, fontWeight: 800,
        fontSize: 14, lineHeight: "19px", letterSpacing: "0.4px",
      }}>
        <span aria-hidden="true" style={{ marginRight: 14 }}>✹</span>{kicker}<span aria-hidden="true" style={{ marginLeft: 14 }}>✹</span>
      </td></tr>
      <tr><td style={{ backgroundColor: blue, color: "#ffffff", padding: cover ? "2% 5% 5%" : "7%" }}>
        {/* When flex isn't supported the image follows the offer in normal flow. */}
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: "6%" }}>
          <div style={{ flex: "1 1 210px", minWidth: 0, marginTop: cover ? 18 : 0, textAlign: cover ? "left" : "center" }}>
            <h1 style={{
              margin: 0, fontFamily: font, fontWeight: 800, color: "#ffffff",
              fontSize: 41, lineHeight: 1.02, letterSpacing: "-0.045em", textWrap: "balance",
            }}><span style={{ fontSize: "clamp(30px, 6.4vw, 41px)" }}>{headline}</span></h1>
            <p style={{ margin: "16px 0 0", fontSize: 16, lineHeight: "24px", color: "#ffffff", whiteSpace: "pre-line" }}>{intro}</p>
            {shop && <p style={{ margin: "22px 0 0" }}>{shop}</p>}
          </div>
          {cover && <div style={{
            flex: "1 1 184px", minWidth: 0, backgroundColor: "#ffffff", borderRadius: 17, padding: 6, marginTop: 18,
          }}>{renderPhoto(cover, hero)}</div>}
        </div>
      </td></tr>
      {sections.length > 0 && <tr><td style={{ padding: "0 5% 5%" }}>
        <div style={{ display: "flex", flexWrap: "wrap", columnGap: "5%" }}>
          {sections.map(({ heading, text, schedule, price, action: itemAction }, index) => {
            const photo = photos.find(item => item.slot === index + 1);
            return <div key={index} style={{
              flex: "1 1 195px", minWidth: 0, marginTop: 28,
              display: "flex", flexDirection: "column", textAlign: "left",
            }}>
              {photo && renderPhoto(photo, product)}
              <div style={{ marginTop: photo ? 15 : 0, borderTop: photo ? undefined : "2px solid " + ink, paddingTop: photo ? 0 : 16 }}>
                <h2 style={{ margin: 0, fontFamily: font, fontWeight: 700, fontSize: 21, lineHeight: 1.2, letterSpacing: "-0.55px", color: ink }}>{heading}</h2>
                {schedule && <p style={{ margin: "6px 0 0", fontSize: 14, fontWeight: 600, color: ink }}>{schedule}</p>}
                {price && <p style={{ margin: "6px 0 0", fontWeight: 700, color: blue, fontSize: 18, lineHeight: "24px" }}>{price}</p>}
                <p style={{ margin: "9px 0 0", fontSize: 15, lineHeight: "23px", color: "#48536a", whiteSpace: "pre-line" }}>{text}</p>
              </div>
              {itemAction && <div style={{ marginTop: "auto", paddingTop: 16 }}>
                <a href={itemAction.href} target="_blank" rel="noopener noreferrer" style={{
                  ...button, display: "block", backgroundColor: "#ffffff", border: "1px solid " + ink, padding: "11px 14px", fontSize: 14,
                }}>{itemAction.label} <span aria-hidden="true">↗</span></a>
              </div>}
            </div>;
          })}
        </div>
      </td></tr>}
      <tr><td style={{ backgroundColor: "#eff2ff", color: ink, textAlign: "center", padding: "5% 7%" }}>
        <p style={{ margin: 0, fontFamily: font, fontSize: 16, fontWeight: 600, lineHeight: "24px", whiteSpace: "pre-line" }}>{closing}</p>
        {shop && sections.length > 0 && <p style={{ margin: "16px 0 0" }}>
          <a href={action.href} target="_blank" rel="noopener noreferrer" style={{ ...button, color: "#ffffff", backgroundColor: ink }}>{action.label} →</a>
        </p>}
      </td></tr>
    </tbody>
  </table>;
}
