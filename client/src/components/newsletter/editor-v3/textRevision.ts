import { v3DocumentSchema, type DraftV3, type EditedField } from "@shared/newsletterV3";
import { textRuns } from "./editText";

function parse(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  return { template, runs: textRuns(template.content) };
}

function conflict(): never {
  throw Object.assign(new Error("Conflicting text revision"), {
    data: { message: "Couldn’t preserve your text edits. Your draft is unchanged. Try a more specific request." },
  });
}

function sameField(a: Text, b: Text) {
  return a.parentElement?.tagName === b.parentElement?.tagName &&
    a.parentElement?.closest("a")?.getAttribute("href") === b.parentElement?.closest("a")?.getAttribute("href");
}

export function prepareRevision(draft: DraftV3) {
  const { manualEdits = [], ...current } = draft;
  const before = manualEdits.some(id => typeof id === "number") ? parse(current.html).runs : [];
  const manualText = manualEdits.map(field => ({
    field, text: field === "subject" ? current.subject : before[field]?.data ?? conflict(),
  }));

  function apply(result: DraftV3, requestedRewrites: EditedField[] = []): DraftV3 {
    const rewritten = new Set(requestedRewrites);
    const keep = manualEdits.filter(field => !rewritten.has(field));
    if (!keep.length) return result;
    const edited: EditedField[] = [];
    let { subject, html } = result;
    if (keep.includes("subject")) {
      subject = current.subject;
      edited.push("subject");
    }
    const body = keep.filter(field => field !== "subject");
    if (body.length) {
      const { template, runs } = parse(html);
      const used = new Set<number>();
      const sameLayout = before.length === runs.length && before.every((node, i) => sameField(node, runs[i]));
      let restored = false;
      for (const field of body) {
        const text = before[field].data;
        // Follow exact copy through layout changes. Repair accidental rewrites
        // only in a matching slot, never insert a missing paragraph by guesswork.
        let index = field;
        if (runs[field]?.data !== text) {
          // A repeated label elsewhere (e.g. a second "Shop now" link) is
          // not evidence that this particular field moved.
          const repeated = before.some((node, i) => i !== field && node.data === text);
          index = repeated ? -1 : runs.findIndex(node => node.data === text);
        }
        if (index < 0) {
          if (!sameLayout) conflict();
          index = field;
          runs[index].data = text;
          restored = true;
        }
        if (used.has(index)) conflict();
        used.add(index);
        edited.push(index);
      }
      if (restored) html = template.innerHTML;
      if (!v3DocumentSchema.shape.html.safeParse(html).success) conflict();
    }
    return { ...result, subject, html, manualEdits: edited };
  }

  return { request: { current, manualText: manualText.length ? manualText : undefined }, apply };
}
