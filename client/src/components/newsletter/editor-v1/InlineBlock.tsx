import { useLayoutEffect, useRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, Underline, Strikethrough, ImagePlus } from "lucide-react";
import type { Block, GridProduct, Props } from "@shared/newsletterV1";

// React must not reset the caret on each keystroke. Only write to the DOM
// when an external edit (undo, redo, or AI) actually changed the value.
function Inline({ value = "", label, change }: { value?: string; label: string; change: (value: string) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (ref.current && ref.current.innerText !== value) ref.current.innerText = value;
  }, [value]);
  return <span ref={ref} className="ev-inline" role="textbox" aria-label={label} data-placeholder={label}
    contentEditable="plaintext-only" suppressContentEditableWarning
    onInput={e => change(e.currentTarget.innerText)} />;
}

function content(p: Props) {
  return p.rich ?? { type: "doc", content: (p.text ?? "").split("\n").map(text => ({
    type: "paragraph", content: text ? [{ type: "text", text }] : [],
  })) };
}

function RichText({ p, selected, change }: { p: Props; selected: boolean; change: (next: Props) => void }) {
  const editor = useEditor({
    // The lazy editor can suspend during handoff. Create Tiptap after mount
    // so it cannot expire while the block is waiting to appear.
    immediatelyRender: false,
    extensions: [StarterKit.configure({
      blockquote: false, bulletList: false, orderedList: false, listItem: false, listKeymap: false,
      codeBlock: false, code: false, heading: false, horizontalRule: false, undoRedo: false,
      link: { openOnClick: false, autolink: false, linkOnPaste: false, HTMLAttributes: { class: "underline" } },
    })],
    content: content(p),
    editorProps: { attributes: { "aria-label": "Paragraph text", role: "textbox" } },
    onUpdate({ editor }) {
      change({ text: editor.getText({ blockSeparator: "\n" }), rich: editor.getJSON() as Props["rich"] });
    },
    shouldRerenderOnTransaction: true,
  });
  useLayoutEffect(() => {
    if (!editor) return;
    const next = content(p);
    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(next)) {
      editor.commands.setContent(next, { emitUpdate: false });
    }
  }, [p, editor]);
  return <>
    {selected && editor && <div className="ev-format" role="toolbar" aria-label="Text formatting">
      {([["bold", Bold], ["italic", Italic], ["underline", Underline], ["strike", Strikethrough]] as const).map(([mark, Icon]) =>
        <button key={mark} title={mark} aria-label={mark} aria-pressed={editor.isActive(mark)}
          onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleMark(mark).run()}>
          <Icon size={15} />
        </button>)}
    </div>}
    <EditorContent editor={editor} />
  </>;
}

export function InlineBlock({ block, selected, change, chooseImage, cardIndex, selectCard, changeProduct }: {
  cardIndex: number; selectCard: (i: number) => void; changeProduct: (card: number, patch: GridProduct) => void;
  block: Block; selected: boolean; change: (next: Props) => void; chooseImage: (card?: number) => void;
}) {
  const { type, props: p } = block;
  const field = (key: "text" | "detail" | "price", label: string) =>
    <Inline label={label} value={p[key]} change={value => change({ [key]: value })} />;
  const image = (item: GridProduct, card?: number) => <button className="ev-image" onClick={() => chooseImage(card)}
    aria-label={(item.src ? "Replace image" : "Choose image") + (card === undefined ? "" : " for product " + (card + 1))}>
    {item.src ? <img draggable={false} src={/^https?:\/\//i.test(item.src) ? item.src : undefined} alt={item.alt} /> :
      <span><ImagePlus size={24} />{card === undefined ? "Choose image" : "Add image"}</span>}
  </button>;
  return <div className="ev-content" style={{
    backgroundColor: p.background, color: p.color, fontSize: p.size,
    paddingBlock: type === "Spacer" ? 0 : p.padding ?? 10, paddingInline: type === "ProductGrid" ? 6 : 16,
    textAlign: p.align, lineHeight: type === "Heading" ? 1.2 : 1.55,
  }}>
    {type === "Heading" && <strong>{field("text", "Heading text")}</strong>}
    {type === "Text" && <RichText p={p} selected={selected} change={change} />}
    {type === "Button" && <span className="ev-cta" style={{ backgroundColor: p.fill }}>{field("text", "Button label")}</span>}
    {type === "Columns" && <div className="ev-columns">{field("text", "First column")}{field("detail", "Second column")}</div>}
    {type === "Image" && image(p)}
    {type === "Product" && <div className="ev-product">{image(p)}<div>
      <strong>{field("text", "Product name")}</strong>
      <div style={{ fontSize: 15, margin: "4px 0" }}>{field("detail", "Product description")}</div>
      <strong style={{ fontSize: 16 }}>{field("price", "Price")}</strong>
    </div></div>}
    {type === "ProductGrid" && <div className="ev-product-grid">
      {p.products?.map((item, i) => {
        const label = "Product " + (i + 1);
        const edit = (key: "text" | "detail" | "price", name: string) =>
          <Inline label={label + " " + name} value={item[key]} change={value => changeProduct(i, { [key]: value })} />;
        return <div className="ev-product-item" key={i} data-active={selected && cardIndex === i}
          onFocus={() => selectCard(i)} onClick={() => selectCard(i)}>
          {image(item, i)}
          <div className="ev-product-copy">
            <strong>{edit("text", "name")}</strong>
            <div>{edit("detail", "description")}</div>
            <strong>{edit("price", "price")}</strong>
          </div>
        </div>;
      })}
    </div>}
    {type === "Divider" && <hr style={{ margin: 0, borderTop: "1px solid currentColor" }} />}
    {type === "Spacer" && <div style={{ height: p.padding, minHeight: 6 }} />}
  </div>;
}
