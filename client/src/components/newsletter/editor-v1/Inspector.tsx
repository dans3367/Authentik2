import { AlignLeft, AlignCenter, AlignRight, ArrowDown, ArrowUp, Copy, Trash2, Upload } from "lucide-react";
import { blockLabel, editableProps, type Block, type GridProduct, type Props } from "@shared/newsletterV1";

function Swatch({ label, value, change }: { label: string; value?: string; change: (color: string) => void }) {
  return <label className="ev-swatch">{label}
    <span><input aria-label={label} type="color" value={value || "#ffffff"} onChange={e => change(e.target.value)} />
      {value?.toUpperCase() || "None"}</span>
  </label>;
}

export function Inspector({ children, block, index, count, total, slot, change, move, duplicate, remove, chooseImage, cardIndex, selectCard, changeProduct }: {
  children?: React.ReactNode;
  total: number; slot?: HTMLElement | null;
  cardIndex: number; selectCard: (i: number) => void; changeProduct: (patch: GridProduct) => void;
  block: Block; index: number; count: number; change: (props: Props) => void;
  move: (index: number) => void; duplicate: () => void; remove: () => void; chooseImage: () => void;
}) {
  const { type, props: p } = block;
  const products = p.products;
  const item = products?.[cardIndex] ?? p;
  const typography = !["Spacer", "Divider", "Image"].includes(type);
  function input(key: "src" | "alt" | "href", label: string) {
    const invalid = !editableProps.shape[key].safeParse(item[key]).success;
    return <label className="ev-field">{label}
      <input type={key === "alt" ? "text" : "url"} value={item[key] ?? ""} aria-invalid={invalid}
        placeholder={key === "alt" ? "Describe this image" : "https://"}
        onChange={e => (products ? changeProduct : change)({ [key]: e.target.value })} />
      {invalid && <small role="alert">{key === "alt" ? "Use up to 500 characters." : "Use a full http or https URL."}</small>}
    </label>;
  }
  function range(key: "padding" | "size", label: string, min: number, max: number) {
    const value = p[key] ?? min;
    return <label className="ev-range"><span>{label}<output>{value}px</output></span>
      <input type="range" min={min} max={max} value={value} onChange={e => change({ [key]: +e.target.value })} />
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
        {products && <div className="ev-product-picker">
          <span>Product</span>
          <div className="ev-buttons" role="group" aria-label="Select product">
            {products.map((product, i) => <button key={i} aria-label={"Product " + (i + 1)} title={product.text}
              aria-pressed={cardIndex === i} onClick={() => selectCard(i)}>{i + 1}</button>)}
          </div>
        </div>}
        {(type === "Image" || type === "Product" || products) && <>
          <button className="ev-upload" onClick={chooseImage}><Upload size={15} />Upload image</button>
          {input("src", "Image URL")}{input("alt", "Alt text")}
      </>}
      {["Image", "Button", "Product", "ProductGrid"].includes(type) && input("href", type === "Button" ? "Button URL" : "Link URL")}
      {typography && <>
        <div>Alignment
          <div className="ev-buttons">
            {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([align, Icon]) =>
              <button key={align} aria-label={"Align " + align} aria-pressed={(p.align || "left") === align}
                onClick={() => change({ align })}><Icon /></button>)}
          </div>
        </div>
        {range("size", "Font size", 10, 64)}
      </>}
      {range("padding", type === "Spacer" ? "Height" : "Vertical padding", 0, 80)}
      {(typography || type === "Divider") && <Swatch label={type === "Divider" ? "Line" : "Text"} value={p.color ?? "#202133"} change={color => change({ color })} />}
      {type === "Button" && <Swatch label="Button" value={p.fill} change={fill => change({ fill })} />}
      <Swatch label="Background" value={p.background} change={background => change({ background })} />
      {p.background && <button className="ev-clear" onClick={() => change({ background: undefined })}>Clear background</button>}
      </>}
    </div>
  </>;
}
