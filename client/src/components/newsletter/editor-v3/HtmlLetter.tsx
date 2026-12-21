import { useRef } from "react";
import type { DraftV3 } from "@shared/newsletterV3";
import { NewsletterFrame } from "../NewsletterFrame";

export interface ImageTarget {
  html: string;
  index: number;
  src: string;
}

interface Props {
  draft: DraftV3;
  disabled?: boolean;
  onImage?: (target: ImageTarget) => void;
}

export function HtmlLetter(props: Props) {
  const { draft, onImage } = props;
  const latest = useRef(props);
  latest.current = props;

  function enableImages(body: HTMLElement) {
    const images = body.querySelectorAll("img");
    if (!images.length) return;
    const doc = body.ownerDocument;
    const style = doc.createElement("style");
    style.textContent = `
      img { cursor: pointer }
      img:hover, img:focus-visible { outline: 3px solid #9473f0; outline-offset: -3px }
      .change-image {
        position: fixed; pointer-events: none; transform: translate(-50%, -50%);
        padding: 7px 13px; border-radius: 20px; background: #271c40ed; color: white;
        font: 600 13px/1.4 system-ui, sans-serif; white-space: nowrap; box-shadow: 0 2px 8px #0002;
      }
    `;
    doc.head.append(style);
    const hint = doc.createElement("span");
    hint.className = "change-image";
    hint.textContent = "Change image";
    hint.setAttribute("aria-hidden", "true");
    hint.hidden = true;
    body.append(hint);
    images.forEach((image, index) => {
      image.tabIndex = 0;
      image.setAttribute("role", "button");
      image.setAttribute("aria-haspopup", "dialog");
      image.setAttribute("aria-label", "Change image " + (image.alt || index + 1));
      function showHint() {
        const box = image.getBoundingClientRect();
        if (latest.current.disabled || box.width < 135 || box.height < 44) return;
        hint.style.left = box.left + box.width / 2 + "px";
        hint.style.top = box.top + box.height / 2 + "px";
        hint.hidden = false;
      }
      const hideHint = () => { hint.hidden = true; };
      image.addEventListener("mouseenter", showHint);
      image.addEventListener("mouseleave", hideHint);
      image.addEventListener("focus", showHint);
      image.addEventListener("blur", hideHint);
      function open(event: Event) {
        event.preventDefault();
        hideHint();
        if (latest.current.disabled || latest.current.draft.html !== draft.html) return;
        latest.current.onImage?.({ html: draft.html, index, src: image.getAttribute("src") ?? "" });
      }
      image.addEventListener("click", open);
      image.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") open(event);
      });
    });
  }

  return <article className="nv-paper" aria-label="Newsletter draft">
    <div className="nv-envelope"><span>Subject</span><strong>{draft.subject}</strong></div>
    <NewsletterFrame html={draft.html} onReady={onImage ? enableImages : undefined}/>
  </article>;
}
