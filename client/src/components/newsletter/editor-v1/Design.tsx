import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Bold, Italic, Underline, Images, Copy, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import type { GridProduct, Props } from "@shared/newsletterV1";
import type { NewsletterImage } from "../NewsletterImagePicker";
import { Alignment, ImageControls, Range } from "./Controls";
import { NewsletterFrame } from "../NewsletterFrame";
import { designHtml, enableText, slotSelector, type PartAction } from "./designLayout";

export interface DesignSelection {
  select: (element: HTMLElement) => void;
  element: HTMLElement;
  save: (group?: string) => void;
}

interface DesignProps {
  html: string;
  onReady?: (body: HTMLElement | null) => void;
  renderBlock?: (id: string) => ReactNode;
  onSelect: (selection: DesignSelection | null) => void;
  onChange: (html: string, group?: string) => void;
  history: (redo: boolean) => void;
}

// Keep native editors in the outer document, where Tiptap, uploads and
// drag sensors work normally. Each empty slot reserves its editor's height.
function EmbeddedBlock({ slot, children }: { slot: HTMLElement; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current!;
    const body = slot.ownerDocument.body;
    function position() {
      const rect = slot.getBoundingClientRect();
      box.style.left = rect.left + "px";
      box.style.width = rect.width + "px";
      box.style.top = rect.top + "px";
      slot.style.height = box.offsetHeight + "px";
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(box);
    observer.observe(slot);
    observer.observe(body);
    return () => observer.disconnect();
  }, [slot]);
  return <div className="ev-embedded" ref={ref} onClick={e => e.stopPropagation()} onFocus={e => e.stopPropagation()}>
    {children}
  </div>;
}

export function Design(props: DesignProps) {
  const [slots, setSlots] = useState<HTMLElement[]>([]);
  const latest = useRef(props);
  latest.current = props;
  useLayoutEffect(() => () => latest.current.onReady?.(null), []);

  function edit(body: HTMLElement, trackEdit: (html: string) => void) {
    const doc = body.ownerDocument;
    const sheet = doc.createElement("style");
    sheet.textContent = `
      [contenteditable]:hover, img:hover { outline: 1px dashed #9473f0; outline-offset: -1px }
      [data-editing] { outline: 2px solid #9473f0; outline-offset: -2px }
      img { cursor: pointer }
      ${slotSelector} { min-height: 8px; width: 100%; min-width: 0 }
      [contenteditable]:empty { min-height: 1em }
      [contenteditable] { cursor: text }
    `;
    doc.head.append(sheet);
    enableText(body);
    latest.current.onReady?.(body);
    setSlots([...body.querySelectorAll<HTMLElement>(slotSelector)]);
    let active: HTMLElement | null = null;
    function save(group?: string) {
      if (!doc.defaultView) return;
      const html = designHtml(body);
      trackEdit(html);
      latest.current.onChange(html, group);
    }
    function select(element: HTMLElement) {
      if (element === body || element.matches(slotSelector)) return;
      active?.removeAttribute("data-editing");
      active = element;
      active.setAttribute("data-editing", "");
      latest.current.onSelect({ element, save, select });
    }
    function choose(event: Event) {
      select(event.target as HTMLElement);
    }
    body.addEventListener("click", event => {
      if ((event.target as HTMLElement).closest("a")) event.preventDefault();
      choose(event);
    });
    body.addEventListener("focusin", choose);
    body.addEventListener("input", event => {
      if (active && !active.isConnected) choose(event);
      save("typing");
    });
    body.addEventListener("drop", event => event.preventDefault());
    body.addEventListener("paste", event => {
      event.preventDefault();
      doc.execCommand("insertText", false, event.clipboardData?.getData("text/plain") ?? "");
    });
    body.addEventListener("keydown", event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        latest.current.history(event.shiftKey);
      } else if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        doc.execCommand("insertLineBreak");
      }
    });
    latest.current.onSelect(null);
  }

  return <>
    <NewsletterFrame html={props.html} onReady={edit}/>
    {slots.map(slot => <EmbeddedBlock key={slot.dataset.v1Block} slot={slot}>
      {props.renderBlock?.(slot.dataset.v1Block!)}
    </EmbeddedBlock>)}
  </>;
}

function color(value: string, fallback = "#ffffff") {
  const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value);
  return rgb ? "#" + rgb.slice(1).map(n => Number(n).toString(16).padStart(2, "0")).join("") : fallback;
}

// Older drafts and HTML imported from the AI editor have no saved palette.
export function importedColors(body: HTMLElement | null) {
  const root = body?.firstElementChild;
  const view = body?.ownerDocument.defaultView;
  if (!body || !root || !view) return;
  const style = view.getComputedStyle(root);
  const background = color(style.backgroundColor);
  const text = color(style.color, "#202133");
  const links = Array.from(body.querySelectorAll("a"), a => view.getComputedStyle(a));
  const accents = [
    ...links.map(link => link.backgroundColor),
    ...links.map(link => link.color),
    ...Array.from(body.querySelectorAll<HTMLElement>("[style]"), el => el.style.borderTopColor),
  ];
  const accent = accents.map(value => color(value, "")).find(c => c && c !== background && c !== text);
  return { background, text, accent: accent ?? text };
}

export function DesignProperties({ selection, chooseImage, edit }: {
  edit: (element: HTMLElement, action: PartAction) => void;
  selection?: DesignSelection;
  chooseImage: (replace: (image: NewsletterImage) => void) => void;
}) {
  const [, redraw] = useState(0);
  if (!selection || !selection.element.ownerDocument.defaultView) {
    return <p>Click to edit text, images and sections. Drag a block between them or click a block to insert it below a selection.</p>;
  }
  const { element, save } = selection;
  const css = element.ownerDocument.defaultView!.getComputedStyle(element);
  const link = element.closest("a");
  const image = element.localName === "img";
  const text = element.isContentEditable;
  function change(action: () => void, group?: string) {
    action();
    save(group);
    redraw(n => n + 1);
  }
  function field(node: HTMLElement, attr: string, label: string) {
    return <label className="ev-field">{label}
      <input value={node.getAttribute(attr) ?? ""} onChange={e =>
        change(() => node.setAttribute(attr, e.target.value), attr)} />
    </label>;
  }
  function addLink() {
    const anchor = element.ownerDocument.createElement("a");
    anchor.style.color = "inherit";
    anchor.setAttribute("href", "");
    if (image) {
      element.before(anchor);
      anchor.append(element);
    } else {
      anchor.append(...element.childNodes);
      element.append(anchor);
      selection?.select(anchor);
    }
    save();
    redraw(n => n + 1);
  }
  function range(label: string, property: "fontSize" | "paddingTop" | "paddingLeft" | "borderRadius", min: number, max: number) {
    const value = Math.round(parseFloat(css[property])) || 0;
    return <Range label={label} min={min} max={max} value={value} change={next => change(() => {
      element.style[property] = next + "px";
      if (property === "paddingTop") element.style.paddingBottom = element.style.paddingTop;
      if (property === "paddingLeft") element.style.paddingRight = element.style.paddingLeft;
      if (image) element.style.boxSizing = "border-box";
    }, property)}/>;
  }
  function swatch(label: string, property: "color" | "backgroundColor") {
    const value = color(css[property]);
    return <label className="ev-swatch">{label}<span>
      <input type="color" value={value} aria-label={label} onChange={e =>
        change(() => { element.style[property] = e.target.value; }, property)}/>
      {value.toUpperCase()}
    </span></label>;
  }
  const parent = element.parentElement;
  const row = element.closest("tr");
  const style = element.style;
  function imageSettings(): GridProduct {
    const ratio = style.aspectRatio.replace(/\s/g, "");
    const width = style.width.endsWith("%") ? parseFloat(style.width)
      : element.getBoundingClientRect().width / (parent?.clientWidth || parent?.parentElement?.clientWidth || 1) * 100;
    return {
      imageWidth: Math.min(100, Math.round(width)) || 100,
      imageFit: style.objectFit === "contain" ? "contain" : "cover",
      imageRadius: Math.round(parseFloat(css.borderTopLeftRadius)) || 0,
      imageRatio: ratio === "4/3" || ratio === "3/4" || ratio === "16/9" || ratio === "1/1" ? ratio : "auto",
    };
  }
  function resize(patch: GridProduct) {
    if (patch.imageRadius !== undefined) {
      style.borderRadius = patch.imageRadius + "px";
      return;
    }
    // Imported HTML may have both hard-coded attributes and inline dimensions.
    element.removeAttribute("height");
    style.height = "auto";
    style.minHeight = style.maxHeight = "";
    style.maxWidth = "100%";
    style.boxSizing = "border-box";
    if (patch.imageWidth !== undefined) {
      style.minWidth = "";
      style.width = patch.imageWidth + "%";
      element.setAttribute("width", style.width);
    }
    if (patch.imageRatio) {
      style.aspectRatio = patch.imageRatio;
      style.objectFit = patch.imageRatio === "auto" ? "" : imageSettings().imageFit!;
    }
    if (patch.imageFit) style.objectFit = patch.imageFit;
  }
  function alignImage(align: Props["align"]) {
    style.display = "block";
    style.marginLeft = align === "left" ? "0" : "auto";
    style.marginRight = align === "right" ? "0" : "auto";
  }
  return <>
    <div>
      <strong>{image ? "Image" : link ? "Link" : text ? "Text" : "Section"} · {element.localName}</strong>
      <div className="ev-buttons">
        {([["up", "Move selection up", ArrowUp], ["down", "Move selection down", ArrowDown],
          ["duplicate", "Duplicate selection", Copy], ["delete", "Delete selection", Trash2]] as const)
          .map(([action, label, Icon]) => <button key={action} aria-label={label} title={label}
            disabled={action === "up" ? !element.previousElementSibling : action === "down" && !element.nextElementSibling}
            onClick={() => edit(element, action)}><Icon /></button>)}
      </div>
      {parent && parent.localName !== "body" && <div className="ev-buttons">
        <button onClick={() => selection.select(parent)}>Select parent</button>
        {row && row !== parent && row !== element && <button onClick={() => selection.select(row)}>Select row</button>}
      </div>}
    </div>
    {image && <>
      <button className="ev-upload" onClick={() => chooseImage(({ src, alt }) =>
        change(() => {
          element.setAttribute("src", src);
          element.setAttribute("alt", alt);
          resize({});
        }))}><Images size={15}/>Replace image</button>
      {field(element, "alt", "Alt text")}
      <ImageControls item={imageSettings()} change={patch => change(() => resize(patch), Object.keys(patch)[0])}/>
      <Alignment value={style.marginLeft === "auto" ? style.marginRight === "auto" ? "center" : "right" : "left"}
        change={align => change(() => alignImage(align))}/>
    </>}
    {link && <>
      {field(link, "href", "Link URL")}
      <button className="ev-clear" onClick={() => {
        const parent = link.parentElement!;
        const span = link.ownerDocument.createElement("span");
        span.style.cssText = link.style.cssText;
        span.append(...link.childNodes);
        link.replaceWith(span);
        if (!image && !parent.isContentEditable) span.contentEditable = "true";
        selection.select(element === link ? span : element);
        save();
      }}>Remove link</button>
    </>}
    {!link && (image || text) && !element.querySelector("a") &&
      <button className="ev-upload" onClick={addLink}>Add link</button>}
    {!image && <>
      <Alignment value={css.textAlign === "right" || css.textAlign === "center" ? css.textAlign : "left"}
        change={align => change(() => { style.textAlign = align ?? "left"; })}/>
      <div className="ev-buttons">
        {([["fontWeight", "Bold", Bold, "700"], ["fontStyle", "Italic", Italic, "italic"],
          ["textDecorationLine", "Underline", Underline, "underline"]] as const).map(([key, label, Icon, value]) => {
          const pressed = key === "fontWeight" ? Number(css.fontWeight) >= 600 : css[key] === value;
          return <button key={key} aria-label={label} aria-pressed={pressed} onClick={() => change(() => {
            if (key === "textDecorationLine") element.style.textDecoration = pressed ? "none" : value;
            else element.style[key] = pressed ? "normal" : value;
          })}><Icon/></button>;
        })}
      </div>
      {range("Font size", "fontSize", 8, 96)}
      <Range label="Line height" min={100} max={240} unit="%"
        value={Math.round(100 * parseFloat(css.lineHeight) / parseFloat(css.fontSize)) || 120}
        change={value => change(() => { style.lineHeight = String(value / 100); }, "lineHeight")}/>
      {range("Corners", "borderRadius", 0, 100)}
      {swatch("Text", "color")}
    </>}
    {range("Vertical padding", "paddingTop", 0, 100)}
    {range("Horizontal padding", "paddingLeft", 0, 100)}
    {swatch("Background", "backgroundColor")}
    {row && row !== element && <div>Section
      <div className="ev-buttons">
        <button disabled={!row.previousElementSibling} onClick={() => edit(row, "up")}>Move up</button>
        <button disabled={!row.nextElementSibling} onClick={() => edit(row, "down")}>Move down</button>
      </div>
    </div>}
  </>;
}
