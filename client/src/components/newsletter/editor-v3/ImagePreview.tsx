import { useLayoutEffect, useRef } from "react";
import { NewsletterFrame } from "../NewsletterFrame";

type SlotResult = { src?: string; loaded: () => void };
export type ImagePreviewState = { layout: string; results: Record<number, SlotResult> };

// Keep one frame while images arrive out of order. The loading UI lives only
// in this preview, separate from the clean snapshot used by Save and Cancel.
export function ImagePreview({ layout, results }: ImagePreviewState) {
  const slots = useRef(new Map<number, { image: HTMLImageElement; placeholder: HTMLElement }>());

  function revealImages() {
    for (const [slot, { image, placeholder }] of slots.current) {
      if (!Object.hasOwn(results, slot)) continue;
      slots.current.delete(slot);
      const { src, loaded } = results[slot];
      if (!src) {
        placeholder.remove();
        loaded();
        continue;
      }
      image.onload = () => { placeholder.replaceWith(image); loaded(); };
      image.onerror = () => { placeholder.remove(); loaded(); };
      image.src = src;
    }
  }
  useLayoutEffect(revealImages, [results]);

  function ready(body: HTMLElement) {
    const doc = body.ownerDocument;
    const style = doc.createElement("style");
    style.textContent = `
      .creating-image {
        display: flex; align-items: center; justify-content: center; gap: 10px;
        box-sizing: border-box; width: 100%; aspect-ratio: 3 / 2; overflow: hidden;
        background: linear-gradient(110deg, #ede6fe 20%, #fff7ef 45%, #e6e9fe 70%);
        background-size: 220% 100%; color: #57349a; font: 600 14px/1.4 system-ui, sans-serif;
        letter-spacing: normal; text-transform: none; text-align: center;
      }
      .creating-image::before {
        content: ""; width: 14px; height: 14px; border: 2px solid #7652bf40;
        border-top-color: #6542bf; border-radius: 50%; flex-shrink: 0;
      }
      @media (prefers-reduced-motion: no-preference) {
        .creating-image { animation: wash 3s ease-in-out infinite alternate }
        .creating-image::before { animation: spin .9s linear infinite }
      }
      @keyframes wash { to { background-position: 100% 0 } }
      @keyframes spin { to { transform: rotate(1turn) } }
    `;
    doc.head.append(style);
    slots.current.clear();
    for (const image of body.querySelectorAll<HTMLImageElement>("img[data-pending-image]")) {
      const placeholder = doc.createElement("span");
      placeholder.className = "creating-image";
      placeholder.setAttribute("role", "status");
      placeholder.textContent = "Creating image…";
      for (const key of ["width", "maxWidth", "borderRadius", "aspectRatio", "margin"] as const) {
        if (image.style[key]) placeholder.style[key] = image.style[key];
      }
      slots.current.set(Number(image.dataset.pendingImage), { image, placeholder });
      image.removeAttribute("data-pending-image");
      image.replaceWith(placeholder);
    }
    revealImages();
  }

  return <NewsletterFrame html={layout} onReady={ready}/>;
}
