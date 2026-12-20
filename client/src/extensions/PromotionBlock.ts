import { Node } from "@tiptap/core";
import { promotionStyle, promotionType } from "@shared/promotionTypeTheme";

// Preserve the offer as an editable section in TipTap and rebuild its inline
// email styles from a known theme when saving or reopening a draft.
export const PromotionBlock = Node.create({
  name: "promotionBlock",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      theme: {
        default: "newsletter",
        parseHTML: (element) => promotionType(element.getAttribute("data-promotion-type")),
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-promotion-type]" }];
  },
  renderHTML({ node }) {
    const type = promotionType(node.attrs.theme);
    return ["div", { "data-promotion-type": type, style: promotionStyle(type) }, 0];
  },
});
