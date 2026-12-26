import { nanoid } from "nanoid";
import { documentSchema, type Block, type GridProduct, type NewsletterV1, type Props } from "@shared/newsletterV1";
import { productStyle } from "@shared/promotionProducts";

function invalidProducts(): never {
  throw new Error("AI lost track of a product. Your draft is unchanged. Try the edit again.");
}

function field(root: Element, name: string) {
  const matches = root.querySelectorAll(`[data-product-field="${name}"]`);
  if (matches.length > 1) invalidProducts();
  const el = matches[0];
  if (!el) return;
  for (const br of el.querySelectorAll("br")) br.replaceWith("\n");
  return el.textContent?.trim() ?? "";
}

function readProduct(root: Element, previous: GridProduct): GridProduct {
  const text = field(root, "name");
  if (text === undefined || (!text && previous.text)) invalidProducts();
  const image = root.querySelector("img");
  const src = image?.getAttribute("src");
  const href = root.querySelector("a[href]")?.getAttribute("href");
  const item = { ...previous, text };
  for (const key of ["detail", "price"] as const) {
    const value = field(root, key);
    if (value !== undefined) item[key] = value;
  }
  if (href) item.href = href;
  if (src) {
    if (src !== previous.src) {
      delete item.photoCredit;
      delete item.alt;
    }
    item.src = src;
    if (image?.hasAttribute("alt")) item.alt = image.getAttribute("alt")!;
  }
  return item;
}

// Only the detached HTML crosses the model boundary. Keep the original block
// IDs, crop settings, theme and attribution locally, regardless of card order.
export function restorePromotionHtml(original: NewsletterV1, html: string, design: Props = {}) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  const remaining = new Map(Object.entries(original.elements).filter(([, block]) =>
    block.type === "Product" || block.type === "ProductGrid"));
  const elements: Record<string, Block> = {};
  const fresh = root.firstElementChild?.getAttribute("data-new-email") === "true";
  root.firstElementChild?.removeAttribute("data-new-email");
  for (const removed of root.querySelectorAll("[data-remove-product]")) {
    if (!remaining.delete(removed.getAttribute("data-remove-product")!)) invalidProducts();
    removed.remove();
  }
  const cards = root.querySelectorAll("[data-product]");
  for (const [index, card] of cards.entries()) {
    if (card.querySelector("[data-product]")) invalidProducts();
    const marker = card.getAttribute("data-product")!;
    const existing = remaining.get(marker);
    if (!existing && marker !== "new") invalidProducts();
    remaining.delete(marker);
    const id = existing ? marker : "b_" + nanoid(12);
    if (existing?.type === "ProductGrid") {
      const items = card.querySelectorAll("[data-product-item]");
      if (items.length !== 3) invalidProducts();
      const seen = new Set<string>();
      const products = [...items].map(el => {
        const i = el.getAttribute("data-product-item")!;
        if (!/^[012]$/.test(i) || seen.has(i)) invalidProducts();
        seen.add(i);
        return readProduct(el, existing.props.products![Number(i)]);
      });
      elements[id] = { type: "ProductGrid", props: { ...existing.props, products } };
    } else {
      const base = existing?.props ?? (design.productTheme
        ? productStyle(design.productTheme, index, design.templateColors) : {});
      const props: Props = readProduct(card, base);
      const action = field(card, "action");
      if (action !== undefined) props.productAction = action;
      elements[id] = { type: "Product", props };
    }
    const slot = document.createElement("div");
    slot.dataset.v1Block = id;
    card.replaceWith(slot);
  }
  if ((!fresh && remaining.size) || root.querySelector("[data-product-field],[data-product-item],[data-new-email]")) {
    invalidProducts();
  }
  const key = "b_" + nanoid(12);
  elements[key] = { type: "Design", props: {
    productTheme: design.productTheme, templateColors: design.templateColors, html: template.innerHTML,
  } };
  return documentSchema.parse({ editor: "v1", order: [key], elements });
}
