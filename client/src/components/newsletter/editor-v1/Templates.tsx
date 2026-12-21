import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ChevronRight, FileText, ShoppingBag, SquareDashed } from "lucide-react";
import { template, type NewsletterV1 } from "@shared/newsletterV1";
import { newsletterLayouts } from "@shared/newsletterLayouts";
import { newsletterThemes, type NewsletterTheme } from "@shared/newsletterV2";
import { themeEdition, ThemeGallery, ThemeSample, type DefaultThemeProps } from "../editor-v2/ThemePicker";
import { toV1 } from "../editor-v3/toV1";

// Only an untouched sample should use V3's new-draft prompt. Undo restores
// the exact snapshot, while any edit or a reopened draft owns its HTML.
const starters = new WeakMap<NewsletterV1, { theme: NewsletterTheme; edition: ReturnType<typeof themeEdition> }>();

export function templateStarter(doc: NewsletterV1) {
  return starters.get(doc);
}

export function themedTemplate(theme: NewsletterTheme, publisher?: string) {
  const edition = themeEdition(theme, publisher);
  // Render only the email, without the inert gallery wrapper or a server renderer.
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    flushSync(() => root.render(<ThemeSample theme={theme} edition={edition} editable/>));
    const doc = toV1(container.innerHTML);
    starters.set(doc, { theme, edition });
    return doc;
  } finally {
    root.unmount();
  }
}

export function Templates({ disabled, publisher, theme, onApply, defaultTheme, onDefaultTheme }: DefaultThemeProps & {
  disabled: boolean;
  publisher?: string;
  theme?: NewsletterTheme;
  onApply: (doc: NewsletterV1) => void;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <div className="ev-templates">
      <button type="button" className="ev-browse" disabled={disabled} aria-haspopup="dialog" aria-expanded={open}
        onClick={() => setOpen(true)}>
        <span className="ev-covers">{["supper", "orbit", "still"].map(name =>
          <img key={name} src={"/images/newsletter-themes/" + name + ".webp"} alt=""/>)}</span>
        Browse {newsletterThemes.length} themes <ChevronRight size={16}/>
      </button>
      {([["Letter", FileText], ["Showcase", ShoppingBag], ["Blank", SquareDashed]] as const).map(([name, Icon]) =>
        <button type="button" key={name} disabled={disabled} onClick={() => onApply(template(name))}>
          <Icon size={18} />{name}
        </button>)}
      <p>Choose a layout to replace the body. Undo restores your previous version.</p>
      {defaultTheme && <p>New newsletters start with your default theme, {newsletterLayouts[defaultTheme].label}.</p>}
    </div>
    {open && <ThemeGallery theme={theme} onSelect={name => onApply(themedTemplate(name, publisher))} onClose={() => setOpen(false)}
      defaultTheme={defaultTheme} onDefaultTheme={onDefaultTheme}/>}
  </>;
}
