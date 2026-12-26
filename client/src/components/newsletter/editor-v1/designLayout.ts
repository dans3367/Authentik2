import { copyDesignChild, designKeys, removeBlock, updateBlock, type NewsletterV1 } from "@shared/newsletterV1";

export const slotSelector = "div[data-v1-block]";
const containers = "body,td,th,div,section,article,header,footer,main,aside,center,blockquote,li,figure,figcaption,nav";
const blocks = "table,div,p,img,ul,ol,h1,h2,h3,h4,h5,h6,section,article,header,footer,main,aside,center,blockquote,figure,hr,pre";

// Preserve inline formatting within a single editing host. In mixed layouts
// isolate bare text so Backspace can't merge cells or delete a nearby image.
export function enableText(body: HTMLElement) {
  for (const el of [body, ...body.querySelectorAll<HTMLElement>("*")]) {
    if (el.parentElement?.isContentEditable || el.matches(slotSelector)) continue;
    if (!el.matches("body,td,th") && !el.querySelector(blocks) &&
        (el.textContent?.trim() || el.matches("p,h1,h2,h3,h4,h5,h6,a,li"))) {
      el.contentEditable = "true";
      continue;
    }
    for (const node of [...el.childNodes]) {
      if (node.nodeType !== 3 || !node.textContent?.trim()) continue;
      const span = body.ownerDocument.createElement("span");
      span.dataset.v1Text = "";
      node.before(span);
      span.append(node);
      span.contentEditable = "true";
    }
  }
}

export function designHtml(body: HTMLElement) {
  const copy = body.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("[contenteditable], [data-editing]").forEach(el => {
    el.removeAttribute("contenteditable");
    el.removeAttribute("data-editing");
  });
  copy.querySelectorAll(slotSelector).forEach(el => el.removeAttribute("style"));
  copy.querySelectorAll("[data-v1-text]").forEach(el => {
    el.removeAttribute("data-v1-text");
    if (!el.attributes.length && el.parentElement !== copy) el.replaceWith(...el.childNodes);
  });
  return copy.innerHTML.trim() || "<p><br></p>";
}

export interface Placement {
  anchor: HTMLElement;
  side: "before" | "after" | "prepend" | "append";
}

// Lift inline targets to a legal flow boundary, keeping the block in the
// chosen column and outside links, paragraphs and table structure.
export function placement(element: HTMLElement, below = true): Placement {
  if (element.matches("tr")) return { anchor: element, side: below ? "after" : "before" };
  let anchor = element;
  while (anchor.parentElement && !anchor.matches("body,td,th") &&
      (!anchor.parentElement.matches(containers) || anchor.parentElement.closest("a,[contenteditable]"))) {
    anchor = anchor.parentElement;
  }
  if (anchor.matches("body,td,th")) return { anchor, side: below ? "append" : "prepend" };
  return { anchor, side: below ? "after" : "before" };
}

export function pointPlacement(body: HTMLElement, x: number, y: number) {
  let target = body.ownerDocument.elementFromPoint(x, y) as HTMLElement | null;
  if (!target || !body.contains(target)) return;
  // In padding and gaps, choose the nearest visible child rather than
  // treating the entire enclosing layout as the drop target.
  if (target.matches(containers) && !target.isContentEditable) {
    let distance = Infinity;
    for (const child of target.children) {
      const r = child.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const d = Math.hypot(Math.max(r.left - x, x - r.right, 0), Math.max(r.top - y, y - r.bottom, 0));
      if (d < distance) {
        distance = d;
        target = child as HTMLElement;
      }
    }
  }
  const row = target.closest("tr");
  if (row) {
    const r = row.getBoundingClientRect();
    if (Math.min(y - r.top, r.bottom - y) < 5) target = row;
  }
  const { anchor } = placement(target);
  const rect = anchor.getBoundingClientRect();
  const below = y > rect.top + rect.height / 2;
  const position = placement(anchor, below);
  return { ...position, left: rect.left, width: rect.width, top: below ? rect.bottom : rect.top };
}

// Structural edits use a detached copy. Committing one snapshot keeps the
// iframe, the native blocks and undo history in sync even if an edit is rejected.
function cloneAt(element: HTMLElement) {
  const body = element.ownerDocument.body;
  const copy = body.cloneNode(true) as HTMLElement;
  const node = element === body ? copy : copy.querySelectorAll<HTMLElement>("*")[
    [...body.querySelectorAll("*")].indexOf(element)
  ];
  return { copy, node };
}

// Text insertions and manual block placements share the same table boundaries.
export function insertAt({ anchor: node, side }: Placement, content: HTMLElement) {
  if (node.matches("tr")) {
    const row = node.ownerDocument.createElement("tr");
    const cell = row.insertCell();
    cell.colSpan = [...(node as HTMLTableRowElement).cells].reduce((sum, td) => sum + td.colSpan, 0) || 1;
    cell.append(content);
    node[side](row);
  } else node[side](content);
}

export function placeInDesign(doc: NewsletterV1, parent: string, key: string, { anchor, side }: Placement) {
  const { copy, node } = cloneAt(anchor);
  const slot = copy.ownerDocument.createElement("div");
  slot.dataset.v1Block = key;
  insertAt({ anchor: node, side }, slot);
  // Moving within the same design may use the old slot itself as the anchor.
  for (const previous of copy.querySelectorAll<HTMLElement>(slotSelector)) {
    if (previous !== slot && previous.dataset.v1Block === key) previous.remove();
  }
  const next = doc.order.includes(key) || designKeys(doc.elements[parent].props.html).includes(key)
    ? { ...doc, order: doc.order.filter(k => k !== key) }
    : removeBlock(doc, key);
  return updateBlock({ ...next, elements: { ...next.elements, [key]: doc.elements[key] } }, parent, { html: designHtml(copy) });
}

export type PartAction = "up" | "down" | "duplicate" | "delete";

export function editPart(doc: NewsletterV1, parent: string, element: HTMLElement, action: PartAction) {
  const { copy, node } = cloneAt(element);
  const elements = { ...doc.elements };
  if (action === "up") node.previousElementSibling?.before(node);
  if (action === "down") node.nextElementSibling?.after(node);
  if (action === "delete") {
    for (const child of node.querySelectorAll<HTMLElement>(slotSelector)) delete elements[child.dataset.v1Block!];
    if (node.dataset.v1Block) delete elements[node.dataset.v1Block];
    node.remove();
  }
  if (action === "duplicate") {
    const duplicate = node.cloneNode(true) as HTMLElement;
    for (const child of duplicate.querySelectorAll<HTMLElement>(slotSelector)) {
      child.dataset.v1Block = copyDesignChild(elements, child.dataset.v1Block!);
    }
    node.after(duplicate);
  }
  return updateBlock({ ...doc, elements }, parent, { html: designHtml(copy) });
}
