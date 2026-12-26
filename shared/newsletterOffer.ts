import { offerStyle, type Props } from "./newsletterV1";
import { renderPromotionEmailWrapper } from "./promotionTypeTheme";

// Both the sandboxed canvas and the email use this renderer. Only saved
// offers carry rich HTML. One-off copy always starts as plain text.
export function renderNewsletterOffer(p: Props) {
  const template = offerStyle(p);
  const message = (p.detail ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
  const content = p.offer ?? {
    type: "newsletter",
    title: p.text ?? "",
    description: template === "coupon" ? p.detail : undefined,
    contentHtml: template === "coupon" ? "" : message,
    code: p.offerCode,
  };
  return renderPromotionEmailWrapper({
    ...content,
    design: { ...p.offer?.design, template },
  }, p.templateColors);
}
