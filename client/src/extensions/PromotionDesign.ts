import { Node } from "@tiptap/core";
import { promotionType } from "@shared/promotionTypeTheme";
import { promotionTemplate, promotionTemplateStyle } from "@shared/promotionTemplates";
import { sanitizeHtmlForPreview } from "@/utils/sanitize-html";
import "./promotion-design.css";

// The newer designs rely on nested tables and panels that TipTap would flatten
// into plain paragraphs. Keep the whole offer as one block that can be moved or
// deleted; its text is edited in Offers.
export const PromotionDesignBlock = Node.create({
  name: "promotionDesign",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      theme: { default: "newsletter" },
      template: { default: "boutique" },
      html: { default: "" },
    };
  },
  parseHTML() {
    return [{
      tag: "div[data-promotion-template]",
      // Read before the editable classic block, which shares the type attribute.
      priority: 100,
      getAttrs: (element) => ({
        theme: promotionType(element.getAttribute("data-promotion-type")),
        template: promotionTemplate(element.getAttribute("data-promotion-template")),
        html: sanitizeHtmlForPreview(element.innerHTML),
      }),
    }];
  },
  renderHTML({ node }) {
    const dom = document.createElement("div");
    dom.setAttribute("data-promotion-type", promotionType(node.attrs.theme));
    dom.setAttribute("data-promotion-template", promotionTemplate(node.attrs.template));
    dom.setAttribute("style", promotionTemplateStyle);
    dom.innerHTML = sanitizeHtmlForPreview(node.attrs.html);
    return dom;
  },
  renderText({ node }) {
    const { body } = new DOMParser().parseFromString(node.attrs.html, "text/html");
    return Array.from(body.querySelectorAll("h2, p, li"), (el) => el.textContent?.trim()).filter(Boolean).join("\n");
  },
});
