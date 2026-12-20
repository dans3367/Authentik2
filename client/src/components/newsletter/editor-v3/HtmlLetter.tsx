import type { DraftV3 } from "@shared/newsletterV3";
import { NewsletterFrame } from "../NewsletterFrame";

export function HtmlLetter({ draft }: { draft: DraftV3 }) {
  return <article className="nv-paper" aria-label="Newsletter draft">
    <div className="nv-envelope"><span>Subject</span><strong>{draft.subject}</strong></div>
    <NewsletterFrame html={draft.html}/>
  </article>;
}
