import { nanoid } from "nanoid";
import { documentSchema, template, type NewsletterV1 } from "@shared/newsletterV1";

// Drafts from the retired Notion-like and Classic editors only have body HTML.
// Open it as an editable design. Throws if the draft can't be kept intact.
export function legacyToV1(html: string): NewsletterV1 {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  if (!body.textContent?.trim() && !body.querySelector("img")) return template("Blank");

  const elements: NewsletterV1["elements"] = {};
  // Saving a design removes images from other sites. Native Image blocks accept
  // any URL, so give those images their own block instead of losing them.
  for (const img of body.querySelectorAll("img")) {
    const src = img.getAttribute("src") ?? "";
    if (src.startsWith("https://images.unsplash.com/")) continue;
    const id = "b_" + nanoid(12);
    const link = img.closest("a");
    const align = img.parentElement?.style.textAlign;
    elements[id] = {
      type: "Image",
      props: {
        src,
        alt: img.alt,
        padding: 0,
        ...(link && { href: link.getAttribute("href") ?? "" }),
        ...((align === "left" || align === "center" || align === "right") && { align }),
      },
    };
    const slot = body.ownerDocument.createElement("div");
    slot.setAttribute("data-v1-block", id);
    const linkedImageOnly = link && link.querySelectorAll("img").length === 1 && !link.textContent?.trim();
    (linkedImageOnly ? link : img).replaceWith(slot);
  }

  const content = body.innerHTML.trim();
  const id = "b_" + nanoid(12);
  // The server only accepts a design that starts with an element.
  elements[id] = { type: "Design", props: { html: /^<[a-z]/i.test(content) ? content : `<div>${content}</div>` } };
  return documentSchema.parse({ editor: "v1", order: [id], elements });
}
