import { PromotionProduct } from "@shared/promotionProducts";
import { NewsletterFrame } from "../NewsletterFrame";
import { renderNewsletterOffer } from "@shared/newsletterOffer";
import { NewsletterSocialLinks } from "@shared/newsletterSocialLinks";
import { useLayoutEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, Underline, Strikethrough, Sparkles, ImagePlus, Link2, RemoveFormatting, MoveHorizontal } from "lucide-react";
import { linkUrl, type Block, type GridProduct, type Props } from "@shared/newsletterV1";
import { blockSpacing, buttonStyle, dividerStyle, photoStyle, typography } from "@shared/newsletterV1Styles";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
  const [href, setHref] = useState<string>();
  const editor = useEditor({
    // The lazy editor can suspend during handoff. Create Tiptap after mount
    // so it cannot expire while the block is waiting to appear.
    immediatelyRender: false,
    extensions: [StarterKit.configure({
      blockquote: false, bulletList: false, orderedList: false, listItem: false, listKeymap: false,
      codeBlock: false, code: false, heading: false, horizontalRule: false, undoRedo: false,
      link: { isAllowedUri: href => linkUrl.safeParse(href).success, openOnClick: false, autolink: false, linkOnPaste: false, HTMLAttributes: { class: "underline" } },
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
  function openLink() {
    if (!editor) return;
    setHref(editor.getAttributes("link").href ?? "");
  }
  const linked = editor?.isActive("link");
  return <>
    {selected && editor && <div className="ev-format" role="toolbar" aria-label="Text formatting">
      {([["bold", Bold], ["italic", Italic], ["underline", Underline], ["strike", Strikethrough]] as const).map(([mark, Icon]) =>
        <button key={mark} title={mark} aria-label={mark} aria-pressed={editor.isActive(mark)}
          onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleMark(mark).run()}>
          <Icon size={15} />
        </button>)}
      <button aria-label="Edit link" title="Edit link" aria-pressed={linked}
        onMouseDown={e => e.preventDefault()} onClick={openLink}><Link2 size={15}/></button>
      <button aria-label="Clear formatting" title="Clear formatting" onMouseDown={e => e.preventDefault()}
        onClick={() => editor.chain().focus().unsetAllMarks().run()}><RemoveFormatting size={15}/></button>
    </div>}
    {selected && editor && href !== undefined && <Dialog open onOpenChange={open => { if (!open) setHref(undefined); }}>
      <DialogContent className="max-w-sm" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{linked ? "Edit link" : "Add link"}</DialogTitle></DialogHeader>
        <form className="grid gap-4" onSubmit={event => {
          event.preventDefault();
          if (!linkUrl.safeParse(href).success) return;
          const chain = editor.chain().focus();
          if (editor.state.selection.empty && !linked) {
            chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
          } else chain.extendMarkRange("link").setLink({ href }).run();
          setHref(undefined);
        }}>
          <label className="grid gap-2 text-sm">Link URL
            <Input autoFocus placeholder="https://" value={href} maxLength={2048} onChange={e => setHref(e.target.value.trim())}/>
          </label>
          <p className="text-xs text-muted-foreground">Use https://, http://, mailto: or tel:.</p>
          <div className="flex justify-end gap-2">
            {linked && <Button type="button" variant="outline" onClick={() => {
              editor.chain().focus().extendMarkRange("link").unsetLink().run();
              setHref(undefined);
            }}>Remove link</Button>}
            <Button type="submit" disabled={!linkUrl.safeParse(href).success}>Apply link</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>}
    <EditorContent editor={editor} data-list={p.list} onKeyDown={e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openLink(); }
    }}/>
  </>;
}

function BlockPhoto({ item, card, align, choose, resize }: {
  item: GridProduct; card?: number; align: Props["align"]; choose: () => void; resize: (width: number) => void;
}) {
  const [preview, setPreview] = useState<number>();
  const drag = useRef<{ x: number; scale: number } | undefined>(undefined);
  const width = item.imageWidth ?? 100;
  const shown = preview ?? width;
  const edge = align === "right" ? 100 - shown : align === "center" ? 50 + shown / 2 : shown;
  const label = (item.src ? "Replace image" : "Choose image") + (card === undefined ? "" : " for product " + (card + 1));
  const clamp = (n: number) => Math.max(10, Math.min(100, Math.round(n)));
  return <div className="ev-photo">
    <div className="ev-image-frame">
      <button className="ev-image" onClick={choose} aria-label={label} title={label}>
        {item.src ? <img draggable={false} src={/^https?:\/\//i.test(item.src) ? item.src : undefined}
          style={photoStyle({ ...item, imageWidth: shown }, align, card !== undefined)} alt={item.alt ?? item.text ?? ""} /> :
          <span><ImagePlus size={24} />{card === undefined ? "Choose image" : "Add image"}</span>}
      </button>
      {item.src && <div className="ev-resize" role="slider" tabIndex={0} aria-label="Resize image"
        title="Drag to resize" aria-valuemin={10} aria-valuemax={100} aria-valuenow={shown} aria-valuetext={shown + "%"}
        style={{ left: "clamp(12px, " + edge + "%, 100% - 12px)" }}
        onKeyDown={e => {
          const step = e.shiftKey ? 10 : 1;
          const next = { ArrowLeft: width - step, ArrowRight: width + step, ArrowUp: width + step, ArrowDown: width - step, Home: 10, End: 100 };
          if (!Object.hasOwn(next, e.key)) return;
          e.preventDefault();
          resize(clamp(next[e.key as keyof typeof next]));
        }}
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          const frame = e.currentTarget.parentElement!.getBoundingClientRect();
          const direction = align === "right" ? -1 : align === "center" ? 2 : 1;
          drag.current = { x: e.clientX, scale: 100 * direction / frame.width };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (drag.current && e.currentTarget.hasPointerCapture(e.pointerId)) {
            setPreview(clamp(width + (e.clientX - drag.current.x) * drag.current.scale));
          }
        }}
        onPointerUp={e => {
          if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const next = clamp(width + (e.clientX - drag.current.x) * drag.current.scale);
          if (next !== width) resize(next);
        }}
        onLostPointerCapture={() => { drag.current = undefined; setPreview(undefined); }}>
        <MoveHorizontal size={14} />
        {preview !== undefined && <span>{shown}%</span>}
      </div>}
    </div>
  </div>;
}

export function InlineBlock({ block, selected, change, chooseImage, generatePromo, cardIndex, selectCard, changeProduct }: {
  cardIndex: number; selectCard: (i: number) => void; changeProduct: (card: number, patch: GridProduct) => void;
  generatePromo?: () => void;
  block: Block; selected: boolean; change: (next: Props) => void; chooseImage: (card?: number) => void;
}) {
  const { type, props: p } = block;
  const field = (key: "text" | "detail" | "price", label: string) =>
    <Inline label={label} value={p[key]} change={value => change({ [key]: value })} />;
  const image = (item: GridProduct, card?: number) => <BlockPhoto item={item} card={card} align={p.align}
    choose={() => chooseImage(card)}
    resize={imageWidth => card === undefined ? change({ imageWidth }) : changeProduct(card, { imageWidth })}/>;
  if (type === "Product" && p.productTheme) return <div className="ev-content">
    <PromotionProduct item={p} editing image={image(p)} name={field("text", "Product name")}
      description={field("detail", "Product description")} price={field("price", "Price")}/>
  </div>;
  const right = p.imageSide === "right";
  const column = (p.columnWidth ?? 34) + "%";
  return <div className="ev-content" style={{ ...blockSpacing(block), ...typography(block) }}>
    {type === "Heading" && <strong>{field("text", "Heading text")}</strong>}
    {type === "Text" && <RichText p={p} selected={selected} change={change} />}
    {type === "Button" && <span className="ev-cta" style={buttonStyle(p)}>{field("text", "Button label")}</span>}
    {type === "Columns" && <div className="ev-columns" style={{
      gridTemplateColumns: (p.columnWidth ?? 50) + "% minmax(0,1fr)",
    }}>
      <div style={{ paddingRight: (p.gap ?? 20) / 2 }}>{field("text", "First column")}</div>
      <div style={{ paddingLeft: (p.gap ?? 20) / 2 }}>{field("detail", "Second column")}</div>
    </div>}
    {(type === "Image" || type === "AiPromo") && <>
      {generatePromo && !p.src
        ? <button className="ev-image" onClick={generatePromo}><span><Sparkles size={24}/>Create AI Promo</span></button>
        : image(p)}
      {p.src && p.caption && <div style={{ fontSize: 14, marginTop: 6 }}>{p.caption}</div>}
    </>}
    {type === "Product" && <div className="ev-product" style={{
      gridTemplateColumns: right ? "minmax(0,1fr) " + column : column + " minmax(0,1fr)",
    }}>
      <div style={{ order: right ? 1 : 0, [right ? "paddingLeft" : "paddingRight"]: p.gap ?? 16 }}>{image(p)}</div><div>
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
          style={{ borderRadius: p.cardRadius, borderColor: selected && cardIndex === i ? undefined : p.borderColor }}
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
    {type === "Offer" && <NewsletterFrame previewTitle="Offer preview"
      html={renderNewsletterOffer(p.offer || p.text?.trim() ? p : { ...p, text: "Your offer",
        detail: p.detail || "Choose an offer template or write a headline in Properties." })} />}
    {type === "SocialLinks" && (p.socialLinks?.length
      ? <NewsletterSocialLinks block={block} editing />
      : <div className="ev-social-empty">Choose social platforms in Properties</div>)}
    {type === "Divider" && <hr style={dividerStyle(p)} />}
    {type === "Spacer" && <div style={{ height: p.height ?? p.padding ?? 24 }} />}
  </div>;
}
