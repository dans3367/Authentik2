import React from "react";
import { emailPhoto, type LetterLayoutProps } from "./newsletterPhoto";
import { sectionTitle, type NewsletterDesign, type NewsletterTheme } from "./newsletterV2";

const defaults = {
  basic:    { background: "#ffffff", text: "#202133", accent: "#6846bf" },
  spectrum: { background: "#ffffff", text: "#212121", accent: "#ff6c37" },
  folio:    { background: "#faf7ee", text: "#172e28", accent: "#ba3926" },
  market:   { background: "#ffffff", text: "#101b38", accent: "#dcff68" },
  pulse:    { background: "#111215", text: "#fafafa", accent: "#ff7039" },
  supper:   { background: "#fff6e4", text: "#421812", accent: "#a12918" },
  roast:    { background: "#f8e5bd", text: "#382014", accent: "#753719" },
  habitat:  { background: "#f6f5ef", text: "#233a34", accent: "#38594d" },
  postcard: { background: "#fff9ec", text: "#083e55", accent: "#c63e25" },
  still:    { background: "#edf1e5", text: "#2b4333", accent: "#466043" },
  muse:     { background: "#fce2e5", text: "#48172e", accent: "#982251" },
  orbit:    { background: "#10132c", text: "#ffffff", accent: "#84f0db" },
  gather:   { background: "#fffaf0", text: "#193e36", accent: "#ffcd4a" },
  primer:   { background: "#f5f7ff", text: "#14285b", accent: "#334bc3" },
  encore:   { background: "#211831", text: "#ffffff", accent: "#c0a2ff" },
};

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Resolve colors before rendering so emails need no CSS variables or scripts.
export function readableOn(background: string, preferred: string) {
  if (contrast(background, preferred) >= 4.5) return preferred;
  return luminance(background) > 0.179 ? "#000000" : "#ffffff";
}

export function newsletterColors(theme: NewsletterTheme, design?: NewsletterDesign) {
  const base = defaults[theme];
  const accent = design?.accent ?? base.accent;
  const background = design?.background ?? base.background;
  const text = design?.text ?? readableOn(background, base.text);
  const accentText = contrast(accent, background) >= 4.5 ? accent : text;
  return { accent, background, text, accentText, lowContrast: contrast(text, background) < 4.5 };
}

// Replace only the body rows. Each theme retains its masthead, cover and footer.
export function SectionFlow({ letter, renderPhoto = emailPhoto, coverSlot = 0 }: LetterLayoutProps & { coverSlot?: number }) {
  const layout = letter.design?.layout;
  if (!layout || !letter.sections.length) return null;
  const { text, accentText } = newsletterColors(letter.theme ?? "basic", letter.design);
  const Wrapper = layout === "paragraphs" ? "div" : layout === "bullets" ? "ul" : "ol";
  const Item = layout === "paragraphs" ? "div" : "li";
  return <tr><td style={{ padding: letter.theme === "market" ? "5% 6%" : "0 6% 5%", color: text, fontSize: 16, lineHeight: "26px", textAlign: "left" }}>
    <Wrapper style={{
      padding: 0, margin: 0, paddingLeft: layout === "paragraphs" ? 0 : 24,
      listStyleType: layout === "bullets" ? "disc" : layout === "numbered" ? "decimal" : undefined,
    }}>
      {letter.sections.map((section, index) => {
        const photo = letter.photos?.find(p => p.slot === index + 1 && p.slot !== coverSlot);
        const title = sectionTitle(section);
        return <Item key={index} style={{ marginTop: index ? 18 : 0 }}>
          <p style={{ margin: 0, color: text, whiteSpace: "pre-line", lineHeight: "26px" }}>
            <strong>{title}{/[.!?。！？]$/.test(title) ? "" : "."}</strong>{" "}{section.text}
            {section.action && <>{" "}<a href={section.action.href} target="_blank" rel="noopener noreferrer"
              style={{ color: accentText, fontWeight: 700, textDecoration: "underline" }}>{section.action.label}</a></>}
          </p>
          {photo && <div style={{ marginTop: 14 }}>{renderPhoto(photo)}</div>}
        </Item>;
      })}
    </Wrapper>
  </td></tr>;
}
