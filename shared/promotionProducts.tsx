import React, { type CSSProperties, type ReactNode } from "react";
import { newsletterColors, readableOn, SectionFlow } from "./newsletterDesign";
import { emailPhoto, type LetterLayoutProps } from "./newsletterPhoto";
import { isGridProduct, isStackedProduct, type ProductTheme, type Props } from "./newsletterV1";
import { blockSpacing, photoStyle, typography } from "./newsletterV1Styles";
import type { NewsletterDesign } from "./newsletterV2";

// The Ribbon theme trims its artwork in gold, whatever the accent color.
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
  const badge = pulse || sundae || sprout || summit;
  const card = sprout || stack || spritz || summit || ribbon;
  const stacked = isStackedProduct(theme);
  const link = (child: ReactNode) => !editing && href
    ? <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "none" }}>{child}</a>
    : child;
  const right = item.imageSide === "right";
  const photo = image && <div style={theme === "postcard" ? { backgroundColor: "#fff", padding: 6, boxShadow: "0 3px 12px #153c4a22" } : undefined}>{link(image)}</div>;
  const picture = photo && <td width={(item.columnWidth ?? 34) + "%"} style={{ verticalAlign: "middle",
    [right ? "paddingLeft" : "paddingRight"]: item.gap ?? 16 }}>{photo}</td>;
  const amount = price && <strong style={{
    display: "inline-block", fontFamily: market || badge || stack ? "Arial, sans-serif" : "Georgia, serif",
    fontSize: roast || stack || crumb ? 18 : 16, marginTop: roast || crumb ? 0 : 9, lineHeight: 1.3,
    ...(badge ? { backgroundColor: accent, color: readableOn(accent, background),
      padding: pulse ? "4px 9px" : "5px 14px", borderRadius: pulse ? undefined : summit ? 4 : 20 } :
      stack ? { backgroundColor: background, color: text, padding: "5px 12px", borderRadius: 8 } :
      { color: market ? text : readableOn(item.background ?? background, accent) }),
  }}>{price}</strong>;
  const heading = <div style={{ fontWeight: nook ? 400 : stack ? 900 : 700, fontStyle: sundae || spritz ? "italic" : undefined,
      letterSpacing: "-0.025em", whiteSpace: "pre-line" }}>{link(name)}</div>;
  const copy = <>
    {crumb && amount ? <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ tableLayout: "fixed", color: "inherit", font: "inherit" }}>
      <tbody><tr>
        <td style={{ verticalAlign: "top", textAlign: item.align ?? "left" }}>{heading}</td>
        <td width="30%" style={{ verticalAlign: "top", textAlign: "right" }}>{amount}</td>
      </tr></tbody>
    </table> : heading}
    {description && <div style={{ font: "14px/1.45 Arial, sans-serif", marginTop: 6, whiteSpace: "pre-line" }}>{description}</div>}
    {!roast && !crumb && (nook && amount ? <div style={{ marginTop: 14, borderTop: "1px solid " + text + "40" }}>{amount}</div> : amount)}
    {href && productAction && <div data-product-field={annotate ? "action" : undefined} style={{ marginTop: 10, font: "bold 14px/1.4 Arial, sans-serif", textDecoration: "underline" }}>
      {link(productAction)}
    </div>}
  </>;
  const block = { type: "Product" as const, props: item };
  const product = <div style={{ ...typography(block), ...blockSpacing(block),
    ...(sprout ? { border: "2px solid " + accent, borderRadius: 24 } : stack ? { borderRadius: 24 } :
      spritz ? { border: "3px double " + accent, borderRadius: "40px 0" } :
      summit ? { border: "2px solid " + text, borderRadius: 14 } : ribbon ? { border: "2px solid " + gold } :
      crumb ? { borderBottom: "4px double " + accent } :
      { borderBottom: stacked ? undefined : "1px " + (theme === "postcard" ? "dashed " : "solid ") + text + "40" }) }}>
    {stacked ? <>{photo}<div style={{ marginTop: photo ? 12 : 0 }}>{copy}</div></> :
      <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ tableLayout: "fixed", color: "inherit", font: "inherit" }}>
        <tbody><tr>
          {!right && picture}
          <td style={{ verticalAlign: "middle", textAlign: item.align ?? "left",
            ...(summit && picture && { [right ? "borderRight" : "borderLeft"]: "2px dashed " + text, [right ? "paddingRight" : "paddingLeft"]: item.gap ?? 16 }) }}>{copy}</td>
          {roast && amount && <td width="22%" style={{ verticalAlign: "middle", textAlign: "right" }}>{amount}</td>}
          {right && picture}
        </tr></tbody>
      </table>}
  </div>;
  // Space the cards apart, without changing the author's own padding.
  return card ? <div style={{ paddingBottom: 14 }}>{product}</div> : product;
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
  const banded = pulse || sundae || sprout || ribbon;
  const dark = muse || summit;
  const footer = market ? { backgroundColor: "#243fce", color: "#ffffff" } : banded ? { backgroundColor: accent, color: onAccent }
    : dark ? { backgroundColor: text, color: readableOn(text, background) } : { backgroundColor: background, color: text };
  const fontFamily = market || pulse || sprout || stack || summit ? "Arial, Helvetica, sans-serif" : "Georgia, serif";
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
        borderRadius: market || sundae || sprout || stack || ribbon || theme === "roast" ? 40 : postcard || summit ? 5 : 0,
      }}>{action.label} →</a>}
    </td></tr>
  </tbody></table>;
}
