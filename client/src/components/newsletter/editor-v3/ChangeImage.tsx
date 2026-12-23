import { v3DocumentSchema } from "@shared/newsletterV3";
import { NewsletterImagePicker } from "../NewsletterImagePicker";
import type { ImageTarget } from "./HtmlLetter";

interface Props {
  target: ImageTarget;
  onClose: () => void;
  onReplace: (html: string) => void;
}

// Start from the draft, so frame-only controls never make it into the email.
// Match by position because several images can share one URL.
function replaceImage(target: ImageTarget, url: string, alt: string) {
  const template = document.createElement("template");
  template.innerHTML = target.html;
  const image = template.content.querySelectorAll("img")[target.index];
  if (!image || image.getAttribute("src") !== target.src || !url.startsWith("https://")) return;
  image.setAttribute("src", url);
  image.setAttribute("alt", alt);
  return template.innerHTML;
}

export function ChangeImage({ target, onClose, onReplace }: Props) {
  return <NewsletterImagePicker src={target.src} onClose={onClose} onPick={({ src, alt }) => {
    const html = replaceImage(target, src, alt);
    if (!html) throw new Error("Invalid image");
    if (!v3DocumentSchema.shape.html.safeParse(html).success) {
      return "This draft is too long for the replacement. Shorten it and try again.";
    }
    onReplace(html);
  }}/>;
}
