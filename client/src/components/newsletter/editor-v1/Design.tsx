import { useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Underline, Upload } from "lucide-react";
import { NewsletterFrame } from "../NewsletterFrame";

export interface DesignSelection {
  element: HTMLElement;
  save: (group?: string) => void;
}

interface DesignProps {
  html: string;
  onSelect: (selection: DesignSelection | null) => void;
  onChange: (html: string, group?: string) => void;
  history: (redo: boolean) => void;
}

export function Design(props: DesignProps) {
  const latest = useRef(props);
  latest.current = props;

  function edit(body: HTMLElement, trackEdit: (html: string) => void) {
    const doc = body.ownerDocument;
    const sheet = doc.createElement("style");
    sheet.textContent = `
      [contenteditable]:hover, img:hover { outline: 1px dashed #9473f0; outline-offset: -1px }
      [data-editing] { outline: 2px solid #9473f0; outline-offset: -2px }
      img { cursor: pointer }
      [contenteditable] { cursor: text }
    `;
    doc.head.append(sheet);
    // Only make text regions editable. Making the whole body contenteditable
    // lets a single backspace merge table cells or remove a surrounding card.
    for (const el of Array.from(body.querySelectorAll<HTMLElement>("*"))) {
      if (el.parentElement?.isContentEditable || el.querySelector("table,div,p,img,ul,ol,h1,h2,h3,h4,h5,h6")) continue;
      if (Array.from(el.childNodes).some(node => node.nodeType === 3 && node.textContent?.trim())) {
        el.contentEditable = "true";
      }
    }
    let active: HTMLElement | null = null;
    function save(group?: string) {
      if (!doc.defaultView) return;
      const copy = body.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("[contenteditable], [data-editing]").forEach(el => {
        el.removeAttribute("contenteditable");
        el.removeAttribute("data-editing");
      });
      const html = copy.innerHTML;
      trackEdit(html);
      latest.current.onChange(html, group);
    }
    function choose(event: Event) {
      const element = event.target as HTMLElement;
      if (element === body) return;
      active?.removeAttribute("data-editing");
      active = element;
      active.setAttribute("data-editing", "");
      latest.current.onSelect({ element, save });
    }
    body.addEventListener("click", event => {
      if ((event.target as HTMLElement).closest("a")) event.preventDefault();
      choose(event);
    });
    body.addEventListener("focusin", choose);
    body.addEventListener("input", () => save("typing"));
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

  return <NewsletterFrame html={props.html} onReady={edit}/>;
}

function color(value: string) {
  const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value);
  return rgb ? "#" + rgb.slice(1).map(n => Number(n).toString(16).padStart(2, "0")).join("") : "#ffffff";
}

export function DesignProperties({ selection, chooseImage }: {
  selection?: DesignSelection;
  chooseImage: (replace: (url: string) => void) => void;
}) {
  const [, redraw] = useState(0);
  if (!selection || !selection.element.ownerDocument.defaultView) {
    return <p>Click text to edit it directly. Select an image, link or section to change its properties.</p>;
  }
  const { element, save } = selection;
  const css = element.ownerDocument.defaultView!.getComputedStyle(element);
  const link = element.closest("a");
  const image = element.localName === "img";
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
  function range(label: string, property: "fontSize" | "paddingTop", min: number, max: number) {
    const value = Math.round(parseFloat(css[property]));
    return <label className="ev-range"><span>{label}<output>{value}px</output></span>
      <input type="range" min={min} max={max} value={value} onChange={e => change(() => {
        element.style[property] = e.target.value + "px";
        if (property === "paddingTop") element.style.paddingBottom = element.style.paddingTop;
      }, property)} />
    </label>;
  }
  function swatch(label: string, property: "color" | "backgroundColor") {
    const value = color(css[property]);
    return <label className="ev-swatch">{label}<span>
      <input type="color" value={value} aria-label={label} onChange={e =>
        change(() => { element.style[property] = e.target.value; }, property)}/>
      {value.toUpperCase()}
    </span></label>;
  }
  const row = element.closest("tr");
  return <>
    <strong>{image ? "Image" : link ? "Link" : element.isContentEditable ? "Text" : "Section"}</strong>
    {image && <>
      <button className="ev-upload" onClick={() => chooseImage(url =>
        change(() => element.setAttribute("src", url)))}><Upload size={15}/>Replace image</button>
      {field(element, "alt", "Alt text")}
    </>}
    {link && field(link, "href", "Link URL")}
    {!image && <>
      <div className="ev-buttons">
        {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([align, Icon]) =>
          <button key={align} aria-label={"Align " + align} aria-pressed={css.textAlign === align}
            onClick={() => change(() => { element.style.textAlign = align; })}><Icon/></button>)}
      </div>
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
      {swatch("Text", "color")}
    </>}
    {range("Vertical padding", "paddingTop", 0, 100)}
    {swatch("Background", "backgroundColor")}
    {row && <div>Section
      <div className="ev-buttons">
        <button disabled={!row.previousElementSibling} onClick={() => change(() => row.previousElementSibling?.before(row))}>Move up</button>
        <button disabled={!row.nextElementSibling} onClick={() => change(() => row.nextElementSibling?.after(row))}>Move down</button>
      </div>
    </div>}
  </>;
}
