import { documentSchema, insertBlock, updateBlock, type NewsletterV1 } from "@shared/newsletterV1";
import { promotionCopyResult, type PromotionCopyRequest } from "@shared/promotionRevision";
import { textRuns } from "../editor-v3/editText";
import { insertAt, placement, slotSelector } from "./designLayout";

type Field = PromotionCopyRequest["fields"][number];
type Change = (text: string) => void;
type Location = { anchor?: HTMLElement; parent?: string; active?: boolean; endKey?: string };
type Target = { replace?: Change; before: Change; after: Change };
const products = '[role="group"][aria-label="Products"]';

// Map the editor selection to the inert snapshot, ignoring temporary wrappers
// added by enableText around bare text in mixed layouts.
function selectedNode(root: DocumentFragment, element: HTMLElement) {
  const body = element.ownerDocument.body;
  const nodes = [...body.querySelectorAll("*:not([data-v1-text])")];
  const index = nodes.indexOf(element.hasAttribute("data-v1-text") ? element.parentElement! : element);
  return root.querySelectorAll("*")[index];
}

// Work on detached templates. A failed or stale revision must not modify the
// live iframe, the original document, or an entry in the undo stack.
export function preparePromotionRevision(original: NewsletterV1, selected: string, selection?: HTMLElement) {
  let next = original;
  const fields: Field[] = [];
  const targets: Target[] = [];
  const designs = new Map<string, HTMLTemplateElement>();
  const changed = new Set<string>();

  function field(key: string, role: string, text: string, replace?: Change,
    { anchor, parent, active, endKey = key }: Location = {}) {
    function insert(side: "before" | "after", value: string) {
      if (anchor && parent) {
        const position = placement(anchor, side === "after");
        const paragraph = document.createElement("p");
        paragraph.style.cssText = "margin:0;padding:12px 0;font:16px/1.5 Arial,sans-serif;color:inherit;white-space:pre-line";
        if (position.anchor.matches("tr")) paragraph.style.padding = "16px 6%";
        if (position.anchor.parentElement?.matches(products)) paragraph.style.gridColumn = "1 / -1";
        paragraph.textContent = value;
        insertAt(position, paragraph);
        changed.add(parent);
      } else {
        const adjacent = side === "after" ? endKey : key;
        const { color, background, align, font } = original.elements[adjacent].props;
        next = insertBlock(next, "Text", { text: value, color, background, align, font },
          next.order.indexOf(adjacent) + Number(side === "after"));
      }
    }
    const isSelected = active || (key === selected && original.elements[key].type !== "Design");
    fields.push({ role, text, selected: isSelected || undefined, insertOnly: !replace || undefined });
    targets.push({ replace, before: value => insert("before", value), after: value => insert("after", value) });
  }

  function native(key: string, slot?: HTMLElement, parent?: string) {
    const { type, props } = original.elements[key];
    const location = { anchor: slot, parent };
    if (type === "ProductGrid") field(key, "product grid", "", undefined, location);
    if (type === "Image" || type === "AiPromo" || type === "Divider" || type === "Offer" || type === "SocialLinks") {
      field(key, type, props.alt ?? props.offer?.title ?? "", undefined, location);
    }
    if (type === "Offer") return;
    if (props.rich) {
      // Keep inline formatting and link marks when revising a rich paragraph.
      const rich = structuredClone(props.rich);
      for (const paragraph of rich.content) for (const part of paragraph.content ?? []) {
        if (part.type !== "text" || !part.text) continue;
        field(key, "Text", part.text, text => {
          part.text = text;
          const plain = rich.content.map(p => p.content?.map(run => run.text ?? "\n").join("")).join("\n");
          next = updateBlock(next, key, { rich, text: plain });
        }, location);
      }
      return;
    }
    for (const name of ["text", "detail", "price", "caption", "productAction"] as const) {
      if (!props[name]) continue;
      field(key, type + " " + name, props[name], value => {
        next = updateBlock(next, key, { [name]: value });
      }, location);
    }
    props.products?.forEach((item, i, products) => {
      for (const name of ["text", "detail", "price"] as const) {
        if (!item[name]) continue;
        field(key, "Product " + (i + 1) + " " + name, item[name], value => {
          next = updateBlock(next, key, { products: products.map((_, j) => j === i ? { [name]: value } : {}) });
        }, location);
      }
    });
  }

  for (const [index, key] of original.order.entries()) {
    const { type, props } = original.elements[key];
    if (!props.html) {
      // Consecutive standalone products have no enclosing HTML group.
      if (type === "Product" && original.elements[original.order[index - 1]]?.type !== "Product") {
        let end = index;
        while (original.elements[original.order[end + 1]]?.type === "Product") end++;
        field(key, "product grid", "", undefined, { endKey: original.order[end] });
      }
      native(key);
      continue;
    }
    const template = document.createElement("template");
    template.innerHTML = props.html;
    designs.set(key, template);
    const root = template.content;
    const chosen = key === selected && selection ? selectedNode(root, selection) : undefined;
    const heading = root.querySelector("h1");
    const header = root.querySelector("header") ?? heading?.closest("tr,section") ?? heading?.closest("div");
    const productRow = root.querySelector(products)?.closest("tr");
    const rows = productRow?.parentElement?.children;
    const footer = root.querySelector("footer") ?? (rows && [...rows].find(row =>
      row !== header && row !== productRow && row.querySelector("a"))) ?? productRow?.parentElement?.lastElementChild;
    // Walk the actual layout, expanding native product slots in place. A
    // section is an insertion boundary, separate from any text inside it.
    const runs = new Set(textRuns(root));
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        if (el.matches(slotSelector)) {
          native(el.dataset.v1Block!, el, key);
          continue;
        }
        const role = el === header ? "header section" : el.matches(products) ? "product grid"
          : el === footer && !el.querySelector(products) ? "footer section"
          : el.matches("img") ? "image" : el.matches("section,article,tr") && !el.querySelector(products) ? "section" : undefined;
        if (role) field(key, role, el.getAttribute("alt") ?? "", undefined, { anchor: el, parent: key, active: el === chosen });
        continue;
      }
      const run = node as Text;
      if (!runs.has(run)) continue;
      const anchor = run.parentElement?.closest<HTMLElement>("h1,h2,h3,h4,h5,h6,p,li,a,div,td,th") ?? run.parentElement;
      if (!anchor) continue;
      const role = run.parentElement?.closest("a") ? "link label" : anchor.localName;
      field(key, role, run.data, text => {
        run.data = text;
        changed.add(key);
      }, { anchor, parent: key, active: chosen?.contains(run) });
    }
  }

  function apply(result: unknown) {
    const parsed = promotionCopyResult.safeParse(result);
    if (!parsed.success) throw new Error("The response wasn’t a text edit. Your email is unchanged.");
    const { edits } = parsed.data;
    if (!edits.length) throw new Error("No changes were made. Describe what to change and where it should go.");
    // A request for new copy should never silently rewrite existing fields too.
    if (edits.some(e => e.action !== "replace") && edits.some(e => e.action === "replace")) {
      throw new Error("Ask for additions and rewrites separately. Your email is unchanged.");
    }
    // Repeated insertions after one anchor stack in reverse DOM order.
    const ordered = [...edits.filter(e => e.action !== "after"), ...edits.filter(e => e.action === "after").reverse()];
    for (const { field, action, text } of ordered) {
      const change = targets[field]?.[action];
      if (!change) throw new Error("Couldn’t locate that text. Your email is unchanged.");
      change(text);
    }
    for (const key of changed) next = updateBlock(next, key, { html: designs.get(key)!.innerHTML });
    return documentSchema.parse(next);
  }
  return { fields, apply };
}
