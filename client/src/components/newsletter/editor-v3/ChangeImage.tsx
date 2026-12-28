import { v3DocumentSchema } from "@shared/newsletterV3";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NewsletterImagePicker, type NewsletterImage } from "../NewsletterImagePicker";
import { GeneratedImages, type Placement } from "./GeneratedImages";
import type { ImageTarget } from "./HtmlLetter";

interface Props {
  target: ImageTarget | { html: string };
  shopId?: string;
  generated?: boolean;
  onClose: () => void;
  onReplace: (html: string) => void;
}

export function ChangeImage({ target, shopId, generated, onClose, onReplace }: Props) {
  function pick({ src, alt }: NewsletterImage, placement: Placement = "top") {
    if (!src.startsWith("https://")) return "Choose another image.";
    // Work on the draft, so frame-only controls never make it into the email.
    const template = document.createElement("template");
    template.innerHTML = target.html;
    let image: HTMLImageElement;
    if ("index" in target) {
      // Match by position because several images can share one URL.
      image = template.content.querySelectorAll("img")[target.index];
      if (!image || image.getAttribute("src") !== target.src) return "Choose the image to replace again.";
    } else {
      image = document.createElement("img");
      image.setAttribute("style", "display:block;width:100%;height:auto");
      if (placement === "top") template.content.prepend(image);
      else template.content.append(image);
    }
    image.setAttribute("src", src);
    image.setAttribute("alt", alt);
    const html = template.innerHTML;
    if (!v3DocumentSchema.shape.html.safeParse(html).success) {
      return "This draft is too long for the image. Shorten it and try again.";
    }
    onReplace(html);
  }

  if ("index" in target) return <NewsletterImagePicker src={target.src} shopId={shopId} generated={generated}
    onClose={onClose} onPick={pick}/>;

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[90dvh] max-w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
      <DialogHeader className="px-5 pt-5 pr-12 text-left">
        <DialogTitle>Generated images</DialogTitle>
        <DialogDescription>Create an image with AI or choose a previous one to add to this email.</DialogDescription>
      </DialogHeader>
      <GeneratedImages insert key={shopId} shopId={shopId} onPick={pick}/>
    </DialogContent>
  </Dialog>;
}
