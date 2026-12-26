import { useRef } from "react";
import { v3DocumentSchema, type DraftV3 } from "@shared/newsletterV3";
import { NewsletterFrame } from "../NewsletterFrame";
import { editText } from "./editText";
import { ImagePreview, type ImagePreviewState } from "./ImagePreview";

export interface ImageTarget {
  html: string;
  index: number;
  src: string;
}

interface Props {
  draft: DraftV3;
  imagePreview?: ImagePreviewState;
  disabled?: boolean;
  onImage?: (target: ImageTarget) => void;
  onText?: (patch: Partial<DraftV3>, group: symbol) => void;
  onError?: (message: string) => void;
}

export function HtmlLetter(props: Props) {
  const { draft, onImage, onText, disabled } = props;
  const latest = useRef(props);
  const typing = useRef(Symbol());
  latest.current = props;

  function changeSubject(subject: string) {
    const manualEdits = draft.manualEdits ?? [];
    onText?.({ subject, manualEdits: manualEdits.includes("subject") ? manualEdits : [...manualEdits, "subject"] }, typing.current);
  }

  function ready(body: HTMLElement, trackEdit: (html: string) => void) {
    let displayed = draft.html;
    const canEdit = () => !latest.current.disabled && latest.current.draft.html === displayed;
    if (onText) {
      body.addEventListener("focusin", () => { typing.current = Symbol(); });
      editText(body, draft.manualEdits, canEdit, (html, fields) => {
        if (!v3DocumentSchema.shape.html.safeParse(html).success) {
          latest.current.onError?.("This edit would make the newsletter too long. Try a shorter version.");
          return false;
        }
        displayed = html;
        trackEdit(html);
        const subjectEdited = latest.current.draft.manualEdits?.includes("subject");
        latest.current.onText?.({ html, manualEdits: subjectEdited ? ["subject", ...fields] : fields }, typing.current);
        return true;
      });
    }
    if (!onImage) return;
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
        if (!canEdit()) return;
        latest.current.onImage?.({ html: displayed, index, src: image.getAttribute("src") ?? "" });
      }
      image.addEventListener("click", open);
      image.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") open(event);
      });
    });
  }

  return <article className="nv-paper" aria-label="Newsletter draft">
    <div className="nv-envelope">
      <span>Subject</span>
      {onText ? <textarea className="nv-subject" aria-label="Email subject line" rows={1} maxLength={160}
        disabled={disabled} value={draft.subject} placeholder={draft.title}
        onFocus={() => { typing.current = Symbol(); }}
        onBlur={() => {
          if (!draft.subject.trim()) changeSubject(draft.title);
        }}
        onChange={event => changeSubject(event.target.value.replace(/[\r\n]+/g, " "))}
        onKeyDown={event => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}/> : <strong>{draft.subject}</strong>}
    </div>
    {props.imagePreview ? <ImagePreview {...props.imagePreview}/>
      : <NewsletterFrame html={draft.html} onReady={onImage || onText ? ready : undefined}/>}
  </article>;
}
