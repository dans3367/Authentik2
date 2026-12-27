import type { ProfileLinks } from "@shared/socialLinks";
import { OfferControls } from "./OfferControls";
import { SocialControls } from "./SocialControls";
import { Alignment, ImageControls, Options, Range } from "./Controls";
import { ArrowDown, ArrowUp, Copy, Trash2, Images } from "lucide-react";
import { blockLabel, editableProps, isStackedProduct, type Block, type GridProduct, type Props } from "@shared/newsletterV1";

function Swatch({ label, value, change }: { label: string; value?: string; change: (color: string) => void }) {
  return <label className="ev-swatch">{label}
    <span><input aria-label={label} type="color" value={value || "#ffffff"} onChange={e => change(e.target.value)} />
      {value?.toUpperCase() || "None"}</span>
  </label>;
}

export function Inspector({ socialProfile, children, block, index, count, total, slot, change, move, duplicate, remove, chooseImage, cardIndex, selectCard, changeProduct }: {
  socialProfile?: ProfileLinks | null;
  children?: React.ReactNode;
  total: number; slot?: HTMLElement | null;
  cardIndex: number; selectCard: (i: number) => void; changeProduct: (patch: GridProduct) => void;
  block: Block; index: number; count: number; change: (props: Props) => void;
  move: (index: number) => void; duplicate: () => void; remove: () => void; chooseImage: () => void;
}) {
  const { type, props: p } = block;
  const products = p.products;
  const image = type === "Image" || type === "AiPromo";
  const themedProduct = type === "Product" && !!p.productTheme;
  const item = products?.[cardIndex] ?? p;
  const changeItem = products ? changeProduct : change;
  const typography = type === "SocialLinks" ? p.socialDisplay === "both" || p.socialDisplay === "labels"
    : !image && !["Spacer", "Divider", "Offer"].includes(type);
  function input(key: "src" | "alt" | "href", label: string) {
    const invalid = !editableProps.shape[key].safeParse(item[key]).success;
    return <label className="ev-field">{label}
      <input type={key === "alt" ? "text" : "url"} maxLength={key === "alt" ? 500 : 2048} value={item[key] ?? ""} aria-invalid={invalid}
        placeholder={key === "alt" ? "Describe this image" : "https://"}
        onChange={e => changeItem({ [key]: e.target.value })} />
      {invalid && <small role="alert">{key === "alt" ? "Use up to 500 characters." : key === "href" ? "Use https://, http://, mailto: or tel:." : "Use a full http or https URL."}</small>}
    </label>;
  }
  return <>
    <div className="ev-head"><strong>{type === "Design" ? "Entire design" : blockLabel(type)}</strong><span>{index < 0 ? "In design" : `${index + 1} of ${count}`}</span></div>
    <div className="ev-controls">
      <div className="ev-buttons">
        <button aria-label="Move up" title="Move up" disabled={index < 0 ? !slot?.previousElementSibling : index === 0} onClick={() => move(index - 1)}><ArrowUp /></button>
        <button aria-label="Move down" title="Move down" disabled={index < 0 ? !slot?.nextElementSibling : index === count - 1} onClick={() => move(index + 1)}><ArrowDown /></button>
        <button aria-label="Duplicate block" title="Duplicate block" disabled={total >= 100} onClick={duplicate}><Copy /></button>
        <button aria-label="Delete block" title="Delete block" onClick={remove}><Trash2 /></button>
      </div>
      {type === "Design" ? children : <>
        {type === "Offer" && <OfferControls value={p} change={change} />}
        {type === "SocialLinks" && <SocialControls profile={socialProfile} value={p} change={change} />}
        {products && <div className="ev-product-picker">
          <span>Product</span>
          <div className="ev-buttons" role="group" aria-label="Select product">
            {products.map((product, i) => <button key={i} aria-label={"Product " + (i + 1)} title={product.text}
              aria-pressed={cardIndex === i} onClick={() => selectCard(i)}>{i + 1}</button>)}
          </div>
        </div>}
        {themedProduct && <>
          {input("href", "Link URL")}
          {p.href && <label className="ev-field">Link label
            <input maxLength={60} value={p.productAction ?? ""} placeholder="Optional" onChange={e => change({ productAction: e.target.value })}/>
          </label>}
        </>}
        {type === "AiPromo" && children}
        {(image || type === "Product" || products) && <fieldset>
          <legend>Image</legend>
          <button className="ev-upload" onClick={chooseImage}><Images size={16} />{item.src ? "Replace image" : "Choose image"}</button>
          {item.src && <button className="ev-clear" onClick={() => changeItem({ src: "", alt: "", photoCredit: undefined })}>Remove image</button>}
          {input("src", "Image URL")}{input("alt", "Alt text")}
          {image && <label className="ev-field">Caption
            <input value={p.caption ?? ""} maxLength={500} placeholder="Optional" onChange={e => change({ caption: e.target.value })} />
          </label>}
          <ImageControls item={item} grid={!!products} change={changeItem} />
        </fieldset>}
        {(image || ["Button", "Product", "ProductGrid"].includes(type)) && !themedProduct && input("href", type === "Button" ? "Button URL" : "Link URL")}
        {type !== "Spacer" && type !== "Offer" && <Alignment value={p.align} change={align => change({ align })} />}
        {type === "Heading" && <Options label="Heading level" value={p.level ?? "h2"}
          options={{ h1: "H1 · Title", h2: "H2 · Section", h3: "H3 · Subsection", h4: "H4 · Minor heading" }} change={level => change({ level })} />}
        {type === "Text" && <Options label="Paragraph style" value={p.list ?? "plain"}
          options={{ plain: "Paragraphs", ul: "Bulleted list", ol: "Numbered list" }} change={list => change({ list: list === "plain" ? undefined : list })} />}
        {type === "Button" && <fieldset>
          <legend>Button</legend>
          <label className="ev-check"><input type="checkbox" checked={!!p.fullWidth} onChange={e => change({ fullWidth: e.target.checked })}/>Full width</label>
          <Range label="Button corners" max={80} value={p.buttonRadius ?? 8} change={buttonRadius => change({ buttonRadius })}/>
          <Range label="Side inset" max={64} value={p.buttonX ?? 22} change={buttonX => change({ buttonX })}/>
          <Range label="Top and bottom inset" max={48} value={p.buttonY ?? 12} change={buttonY => change({ buttonY })}/>
          <Swatch label="Button" value={p.fill ?? "#6644ca"} change={fill => change({ fill })} />
        </fieldset>}
        {type === "Product" && !isStackedProduct(p.productTheme) && <Options label="Image position" value={p.imageSide ?? "left"}
          options={{ left: "Left", right: "Right" }} change={imageSide => change({ imageSide })} />}
        {(type === "Columns" || type === "Product" && !isStackedProduct(p.productTheme)) && <>
          <Range label={type === "Product" ? "Image column" : "First column width"} min={25} max={75} unit="%"
            value={p.columnWidth ?? (type === "Product" ? 34 : 50)} change={columnWidth => change({ columnWidth })}/>
          <Range label="Column gap" max={48} value={p.gap ?? (type === "Product" ? 16 : 20)} change={gap => change({ gap })}/>
        </>}
        {products && <>
          <Range label="Card corners" max={40} value={p.cardRadius ?? 12} change={cardRadius => change({ cardRadius })}/>
          <Swatch label="Card border" value={p.borderColor ?? "#e5e5ed"} change={borderColor => change({ borderColor })}/>
        </>}
        {type === "Divider" && <>
          <Options label="Line style" options={{ solid: "Solid", dashed: "Dashed", dotted: "Dotted" }}
            value={p.lineStyle ?? "solid"} change={lineStyle => change({ lineStyle })}/>
          <Range label="Line width" min={10} max={100} unit="%" value={p.lineWidth ?? 100} change={lineWidth => change({ lineWidth })}/>
          <Range label="Thickness" min={1} max={12} value={p.thickness ?? 1} change={thickness => change({ thickness })}/>
          <Swatch label="Line" value={p.color ?? "#e1e3ea"} change={color => change({ color })} />
        </>}
        {typography && <fieldset>
          <legend>Typography</legend>
          <Options label="Font" options={{ Arial: "Arial", Georgia: "Georgia", Verdana: "Verdana", Times: "Times New Roman", Courier: "Courier New" }}
            value={p.font ?? "Arial"} change={font => change({ font })} />
          <Range label="Font size" min={10} max={64} value={p.size ?? 16} change={size => change({ size })}/>
          <Range label="Line height" min={100} max={240} unit="%" value={p.lineHeight ?? (type === "Heading" ? 120 : products ? 135 : 155)}
            change={lineHeight => change({ lineHeight })}/>
          <Swatch label="Text" value={p.color ?? "#202133"} change={color => change({ color })} />
        </fieldset>}
        {type === "Spacer" ? <Range label="Height" max={320} value={p.height ?? p.padding ?? 24} change={height => change({ height })}/> : <>
          <Range label="Vertical padding" max={80} value={p.padding ?? 10} change={padding => change({ padding })}/>
          <Range label="Horizontal padding" max={80} value={p.paddingX ?? (products ? 0 : 16)} change={paddingX => change({ paddingX })}/>
        </>}
        <Swatch label="Background" value={p.background} change={background => change({ background })} />
        {p.background && <button className="ev-clear" onClick={() => change({ background: undefined })}>Clear background</button>}
      </>}
    </div>
  </>;
}
