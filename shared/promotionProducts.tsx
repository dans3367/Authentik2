import React, { type CSSProperties, type ReactNode } from "react";
import { newsletterColors, readableOn, SectionFlow } from "./newsletterDesign";
import { emailPhoto, type LetterLayoutProps } from "./newsletterPhoto";
import { type ProductTheme, type Props } from "./newsletterV1";
import { blockSpacing, photoStyle, typography } from "./newsletterV1Styles";
import type { NewsletterDesign } from "./newsletterV2";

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
  const link = (child: ReactNode) => !editing && href
    ? <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "none" }}>{child}</a>
    : child;
  const right = item.imageSide === "right";
  const photo = image && <div style={theme === "postcard" ? { backgroundColor: "#fff", padding: 6, boxShadow: "0 3px 12px #153c4a22" } : undefined}>{link(image)}</div>;
  const picture = photo && <td width={(item.columnWidth ?? 34) + "%"} style={{ verticalAlign: "middle",
    [right ? "paddingLeft" : "paddingRight"]: item.gap ?? 16 }}>{photo}</td>;
  const amount = price && <strong style={{
    display: "inline-block", fontFamily: market || pulse ? "Arial, sans-serif" : "Georgia, serif",
    fontSize: roast ? 18 : 16, marginTop: roast ? 0 : 9, lineHeight: 1.3,
    ...(pulse ? { backgroundColor: accent, color: readableOn(accent, background), padding: "4px 9px" } :
      { color: market ? text : readableOn(item.background ?? background, accent) }),
  }}>{price}</strong>;
  const copy = <>
    <div style={{ fontWeight: 700, letterSpacing: "-0.025em", whiteSpace: "pre-line" }}>{link(name)}</div>
    {description && <div style={{ font: "14px/1.45 Arial, sans-serif", marginTop: 6, whiteSpace: "pre-line" }}>{description}</div>}
    {!roast && amount}
    {href && productAction && <div data-product-field={annotate ? "action" : undefined} style={{ marginTop: 10, font: "bold 14px/1.4 Arial, sans-serif", textDecoration: "underline" }}>
      {link(productAction)}
    </div>}
  </>;
  const block = { type: "Product" as const, props: item };
  return <div style={{ ...typography(block), ...blockSpacing(block),
    borderBottom: market ? undefined : "1px " + (theme === "postcard" ? "dashed " : "solid ") + text + "40" }}>
    {market ? <>{photo}<div style={{ marginTop: photo ? 12 : 0 }}>{copy}</div></> :
      <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ tableLayout: "fixed", color: "inherit", font: "inherit" }}>
        <tbody><tr>
          {!right && picture}
          <td style={{ verticalAlign: "middle", textAlign: item.align ?? "left" }}>{copy}</td>
          {roast && amount && <td width="22%" style={{ verticalAlign: "middle", textAlign: "right" }}>{amount}</td>}
          {right && picture}
        </tr></tbody>
      </table>}
  </div>;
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
  const fontFamily = market || pulse ? "Arial, Helvetica, sans-serif" : "Georgia, serif";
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
    }
  }
  return <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{
    width: "100%", maxWidth: 660, tableLayout: "fixed", borderCollapse: "collapse", margin: "0 auto",
    textAlign: "left", color: text, backgroundColor: background, fontFamily, overflowWrap: "anywhere",
  }}><tbody>
    <tr><td>{header()}</td></tr>
    {design?.layout && !slots ? <SectionFlow letter={letter} renderPhoto={renderPhoto}/> :
      <tr><td style={{ padding: market ? "3% 5%" : "2% 6%" }}>
        <div role="group" aria-label="Products" style={market ? { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", columnGap: "5%", alignItems: "start" } : undefined}>
          {slots ?? sections.map((section, index) => {
            const item = { ...productStyle(theme, index, design), href: section.action?.href, productAction: section.action?.label };
            const picture = photos?.find(photo => photo.slot === index + 1);
            return <PromotionProduct key={index} item={item} name={section.heading} price={section.price}
              description={[section.schedule, section.text].filter(Boolean).join("\n")}
              image={picture && renderPhoto(picture, { image: photoStyle(item, item.align) })}/>;
          })}
        </div>
      </td></tr>}
    <tr><td style={{ textAlign: habitat || pulse ? "left" : "center", padding: "5% 6% 6%",
      backgroundColor: market ? "#243fce" : pulse ? accent : background, color: market ? "#ffffff" : pulse ? onAccent : text }}>
      <div style={{ fontSize: 17, lineHeight: 1.45, whiteSpace: "pre-line" }}>{closing}</div>
      {action && <a href={action.href} target="_blank" rel="noopener noreferrer" style={{
        display: "inline-block", marginTop: 18, padding: "14px 24px", font: "bold 15px/1.35 Arial, sans-serif",
        textDecoration: "none", backgroundColor: pulse ? background : accent, color: pulse ? text : readableOn(accent, market ? text : background),
        borderRadius: market || theme === "roast" ? 40 : postcard ? 5 : 0,
      }}>{action.label} →</a>}
    </td></tr>
  </tbody></table>;
}
