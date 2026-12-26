import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ChevronRight, SquareDashed } from "lucide-react";
import { documentSchema, insertBlock, isProductTheme, template, type ProductTheme, type NewsletterV1 } from "@shared/newsletterV1";
import { newsletterColors } from "@shared/newsletterDesign";
import { newsletterLayouts } from "@shared/newsletterLayouts";
import { newsletterThemes, type Draft, type NewsletterTheme } from "@shared/newsletterV2";
import { themeEdition, ThemeGallery, ThemeSample, type DefaultThemeProps } from "../editor-v2/ThemePicker";
import { productStyle, PromotionLetter } from "@shared/promotionProducts";
import { promotionSample } from "../editor-v2/promotionSamples";
import { toV1 } from "../editor-v3/toV1";

// Only an untouched sample should start a new AI draft. Undo restores
// the exact snapshot, while any edit or a reopened draft owns its HTML.
const starters = new WeakMap<NewsletterV1, { theme: NewsletterTheme; edition: ReturnType<typeof themeEdition> }>();

export function templateStarter(doc: NewsletterV1) {
  return starters.get(doc);
}

// Render only the email, without the inert gallery wrapper or a server renderer.
function markup(content: React.ReactNode) {
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    flushSync(() => root.render(content));
    return container.innerHTML;
  } finally {
    root.unmount();
  }
}

// Keep the surrounding artwork editable as HTML, with one independent native
// Product per slot. No gallery photos or sample URLs are copied on generation.
export function productDocument(theme: ProductTheme, letter: Draft["letter"]) {
  let doc = template("Blank");
  const { accent, background, text } = newsletterColors(theme, letter.design);
  doc = insertBlock(doc, "Design", { productTheme: theme, templateColors: { accent, background, text } });
  const [parent] = doc.order;
  const slots = letter.sections.map((section, i) => {
    const photo = letter.photos?.find(p => p.slot === i + 1);
    doc = insertBlock(doc, "Product", {
      ...productStyle(theme, i, letter.design), text: section.heading, detail: [section.schedule, section.text].filter(Boolean).join("\n"),
      price: section.price ?? "", src: photo?.src, alt: photo?.alt, href: section.action?.href,
      photoCredit: photo?.credit.profileUrl.startsWith("https://unsplash.com/") ? photo.credit : undefined,
      productAction: section.action?.label,
    });
    const id = doc.order.at(-1)!;
    return <div key={id} data-v1-block={id}/>;
  });
  doc.elements[parent].props.html = markup(<PromotionLetter theme={theme} letter={letter} slots={slots}/>);
  return documentSchema.parse({ ...doc, order: [parent] });
}

export function themedTemplate(theme: NewsletterTheme, publisher?: string, promotion?: boolean) {
  const edition = themeEdition(theme, publisher);
  const doc = promotion && isProductTheme(theme)
    ? productDocument(theme, promotionSample(theme, true))
    : toV1(markup(<ThemeSample theme={theme} edition={edition} editable/>));
  const { accent, background, text } = newsletterColors(theme);
  doc.elements[doc.order[0]].props.templateColors = { accent, background, text };
  starters.set(doc, { theme, edition });
  return doc;
}

export function Templates({ disabled, promotion, publisher, theme, onApply, defaultTheme, onDefaultTheme }: DefaultThemeProps & {
  disabled: boolean;
  promotion?: boolean;
  publisher?: string;
  theme?: NewsletterTheme;
  onApply: (doc: NewsletterV1) => void;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <div className="ev-templates">
      <button type="button" className="ev-browse" disabled={disabled} aria-haspopup="dialog" aria-expanded={open}
        onClick={() => setOpen(true)}>
        <span className="ev-covers">{(promotion ? ["market", "roast", "postcard"] : ["supper", "orbit", "still"]).map(name =>
          <img key={name} src={"/images/newsletter-themes/" + name + ".webp"} alt=""/>)}</span>
        Browse {newsletterThemes.length} themes <ChevronRight size={16}/>
      </button>
      <button type="button" disabled={disabled} onClick={() => onApply(template("Blank"))}>
        <SquareDashed size={18} />Blank
      </button>
      <p>Choose a layout to replace the body. Undo restores your previous version.</p>
      {defaultTheme && <p>New {promotion ? "promotions" : "newsletters"} start with your default theme, {newsletterLayouts[defaultTheme].label}.</p>}
    </div>
    {open && <ThemeGallery promotion={promotion} theme={theme} onSelect={name => onApply(themedTemplate(name, publisher, promotion))} onClose={() => setOpen(false)}
      defaultTheme={defaultTheme} onDefaultTheme={onDefaultTheme}/>}
  </>;
}
