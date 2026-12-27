import { useEffect, useRef } from "react";
import { CalendarCheck, Plus, ShoppingBag, X } from "lucide-react";
import { offerItemLimit, offerSchema, type Offer } from "@shared/newsletterV3";
import "./offerItems.css";

const fields = ["name", "price", "details", "link"] as const;
type Item = Record<typeof fields[number], string> & { id: number };
export type OfferDraft = { kind: Offer["kind"]; items: Item[] };

const blank = (id: number): Item => ({ id, name: "", price: "", details: "", link: "" });
export const emptyOffer: OfferDraft = { kind: "product", items: [blank(0)] };

export const filledItems = (draft: OfferDraft) => draft.items.filter(item => fields.some(field => item[field].trim()));

/** Validates the rows in use. Untouched rows are ignored. */
export function readOffer(draft: OfferDraft): { offer?: Offer; problem?: string } {
  const items = filledItems(draft);
  if (!items.length) return {};
  if (items.some(item => !item.name.trim())) return { problem: `Add a name for each ${draft.kind}, or remove the ones you don’t need.` };
  const result = offerSchema.safeParse({
    kind: draft.kind,
    items: items.map(item => Object.fromEntries(fields.map(field => [field, item[field].trim() || undefined]))),
  });
  if (result.success) return { offer: result.data };
  const [, index, field] = result.error.issues[0].path;
  return { problem: `Check the ${String(field)} for “${items[Number(index)].name.trim()}”.` };
}

const hints = {
  product: { name: "Ceramic mug", price: "$24", details: "hand-glazed, holds 12 oz", link: "shop.com/mug" },
  ad: { name: "Nike running shoes", price: "$119", details: "volt green, road running", link: "shop.com/shoes" },
  service: { name: "Deep tissue massage", price: "$90", details: "60 minutes, includes hot towels", link: "studio.com/book" },
};
const labels = { name: "name", price: "price", details: "details", link: "link" };
const limits = { name: 120, price: 60, details: 300, link: 500 };

export function OfferItems({ value, onChange, disabled, ads }: {
  value: OfferDraft; onChange: (value: OfferDraft) => void; disabled: boolean; ads?: boolean;
}) {
  const { kind, items } = value;
  const list = useRef<HTMLOListElement>(null);
  const added = useRef(false);
  const service = kind === "service";
  const example = hints[ads && !service ? "ad" : kind];
  const noun = service ? "Service" : "Product";
  const full = items.length >= offerItemLimit;

  useEffect(() => {
    if (!added.current) return;
    added.current = false;
    list.current?.querySelector<HTMLInputElement>("li:last-child input")?.focus();
  }, [items.length]);

  function add() {
    if (full) return;
    added.current = true;
    onChange({ kind, items: [...items, blank(Math.max(...items.map(item => item.id)) + 1)] });
  }

  function remove(id: number) {
    const rest = items.filter(item => item.id !== id);
    onChange({ kind, items: rest.length ? rest : [blank(id + 1)] });
  }

  return <fieldset className="nv-offer" disabled={disabled}>
    <legend className="sr-only">Products or services to feature</legend>
    <div className="nv-offer-kind" role="group" aria-label="What are you featuring?">
      <button type="button" aria-pressed={!service} onClick={() => onChange({ kind: "product", items })}><ShoppingBag size={15}/>Products</button>
      <button type="button" aria-pressed={service} onClick={() => onChange({ kind: "service", items })}><CalendarCheck size={15}/>Services</button>
    </div>
    <ol ref={list}>
      {items.map((item, index) => <li key={item.id}>
        {fields.map(field => <input key={field} type="text" data-field={field} value={item[field]} maxLength={limits[field]}
          inputMode={field === "link" ? "url" : undefined} autoComplete="off"
          aria-label={`${noun} ${index + 1} ${labels[field]}`}
          placeholder={`${field === "name" ? noun + " name" : labels[field][0].toUpperCase() + labels[field].slice(1)}${index ? "" : ", like " + example[field]}`}
          onChange={event => onChange({ kind, items: items.map(other => other === item ? { ...item, [field]: event.target.value } : other) })}
          onKeyDown={event => {
            // Enter moves on to the next item. The studio handles Cmd or Ctrl + Enter.
            if (event.key !== "Enter" || event.metaKey || event.ctrlKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (index === items.length - 1 && item.name.trim()) add();
          }}/>)}
        <button type="button" className="nv-offer-remove" aria-label={`Remove ${noun.toLowerCase()} ${index + 1}`}
          hidden={items.length === 1 && !filledItems(value).length} onClick={() => remove(item.id)}><X size={16}/></button>
      </li>)}
    </ol>
    <button type="button" className="nv-offer-add" disabled={full} onClick={add}>
      <Plus size={15}/>{full ? `Up to ${offerItemLimit} ${kind}s per email` : `Add ${service ? "a service" : "a product"}`}
    </button>
  </fieldset>;
}
