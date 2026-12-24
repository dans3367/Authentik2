import type { EditedField } from "@shared/newsletterV3";

export function textRuns(root: HTMLElement | DocumentFragment) {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const runs: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.textContent?.trim()) runs.push(node as Text);
  }
  // Keep spaces between styled runs outside the selection when replacing a field.
  return runs.map(node => {
    if (!node.previousSibling && !node.nextSibling) return node;
    const start = node.length - node.data.trimStart().length;
    const run = start ? node.splitText(start) : node;
    const length = run.data.trimEnd().length;
    if (length < run.length) run.splitText(length);
    return run;
  });
}

// Edit one run of text at a time, so selecting all in a heading or a link
// cannot remove the surrounding markup, nearby images or other fields.
export function editText(body: HTMLElement, edits: EditedField[] = [], canEdit: () => boolean,
  save: (html: string, edited: number[]) => boolean) {
  const doc = body.ownerDocument;
  // Keep the source inert and free of editor controls. Only text nodes change.
  const source = doc.implementation.createHTMLDocument().importNode(body, true);
  const originals = textRuns(source);
  const edited = new Set(edits.flatMap(field => field === "subject" ? [] : [originals[field]]));
  const fields = new Map<HTMLElement, Text>();
  for (const [index, node] of textRuns(body).entries()) {
    let field = node.parentElement!;
    if (field === body || field.childNodes.length > 1 || field.matches("td, th")) {
      field = doc.createElement("span");
      node.before(field);
      field.append(node);
    }
    field.contentEditable = "plaintext-only";
    fields.set(field, originals[index]);
  }

  const style = doc.createElement("style");
  style.textContent = `
    [contenteditable] { cursor: text }
    [contenteditable]:hover { outline: 1px dashed #9473f0; outline-offset: 1px }
    [contenteditable]:focus { outline: 2px solid #9473f0; outline-offset: 1px }
    [contenteditable]:empty::before { content: "\\200b" }
  `;
  doc.head.append(style);
  body.addEventListener("click", event => {
    if ((event.target as Element).closest("a")) event.preventDefault();
  });
  body.addEventListener("drop", event => event.preventDefault());
  body.addEventListener("beforeinput", event => {
    if (!canEdit()) event.preventDefault();
  });
  body.addEventListener("keydown", event => {
    const field = event.target as HTMLElement;
    if (!fields.has(field) || event.isComposing) return;
    if (event.key === "Enter" || event.key === "Escape") {
      event.preventDefault();
      field.blur();
    }
  });
  body.addEventListener("input", event => {
    const field = event.target as HTMLElement;
    const original = fields.get(field);
    if (!original) return;
    if (!canEdit()) {
      field.textContent = original.data;
      return;
    }
    const previous = original.data;
    original.data = field.textContent ?? "";
    // Clearing a field shifts the indexes of the remaining non-empty runs.
    const positions = originals.filter(run => run.data.trim()).flatMap((run, index) =>
      run === original || edited.has(run) ? [index] : []);
    if (save(source.innerHTML, positions)) {
      edited.add(original);
    } else {
      original.data = previous;
      field.textContent = previous;
    }
  });
}
