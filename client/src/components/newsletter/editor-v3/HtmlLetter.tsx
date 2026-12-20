import { useEffect, useRef } from "react";
import type { DraftV3 } from "@shared/newsletterV3";

export function HtmlLetter({ draft }: { draft: DraftV3 }) {
  const observer = useRef<ResizeObserver | null>(null);
  useEffect(() => () => observer.current?.disconnect(), []);

  // Only the parent can run scripts. Measure the body as images load so the
  // studio keeps its single scroll area and the email has its own CSS context.
  return <article className="nv-paper" aria-label="Newsletter draft">
    <div className="nv-envelope"><span>Subject</span><strong>{draft.subject}</strong></div>
    <iframe
      title="Newsletter body"
      sandbox="allow-same-origin"
      referrerPolicy="no-referrer"
      className="block w-full border-0"
      srcDoc={`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https:; style-src 'unsafe-inline'">
        <body style="display:flow-root;margin:0;overflow-wrap:anywhere;font:16px/1.5 Arial,sans-serif">${draft.html}</body>`}
      onLoad={({ currentTarget: frame }) => {
        observer.current?.disconnect();
        const body = frame.contentDocument?.body;
        if (!body) return;
        observer.current = new ResizeObserver(() => {
          frame.style.height = Math.ceil(body.getBoundingClientRect().height) + "px";
        });
        observer.current.observe(body);
      }}
    />
  </article>;
}
