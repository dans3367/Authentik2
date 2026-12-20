import { documentSchema, insertBlock, template } from "@shared/newsletterV1";

// Keep the actual revised body. Rebuilding rows from computed styles loses
// nested layout, responsive dimensions, inline decorations and image crops.
export function toV1(html: string) {
  return documentSchema.parse(insertBlock(template("Blank"), "Design", { html }));
}
