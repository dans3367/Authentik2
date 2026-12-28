import { useEffect, useLayoutEffect, useRef } from "react";

interface Props {
  html: string;
  previewTitle?: string;
  onReady?: (body: HTMLElement, trackEdit: (html: string) => void) => void;
}

// V3 and imported v1 designs share the exact same CSS context and sandbox.
export function NewsletterFrame({ html, onReady, previewTitle }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const displayed = useRef("");
  useEffect(() => () => observer.current?.disconnect(), []);
  useLayoutEffect(() => {
    // Don't replace the active editing document (and caret) on each keystroke.
    if (html === displayed.current || !frame.current) return;
    displayed.current = html;
    frame.current.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: ${window.location.origin}/images/replace-stock-photo.svg ${window.location.origin}/images/newsletter-artwork/ ${window.location.origin}/images/newsletter-themes/ ${window.location.origin}/images/promotion-themes/ ${window.location.origin}/images/social/; style-src 'unsafe-inline'">
      <body style="display:flow-root;margin:0;overflow-wrap:anywhere;font:16px/1.5 Arial,sans-serif">${html}</body>`;
  }, [html]);

  return <iframe
    ref={frame}
    title={previewTitle ?? "Newsletter body"}
    tabIndex={previewTitle ? -1 : undefined}
    sandbox="allow-same-origin"
    referrerPolicy="no-referrer"
    className="block w-full border-0"
    onLoad={({ currentTarget }) => {
      observer.current?.disconnect();
      const body = currentTarget.contentDocument?.body;
      if (!body || body.ownerDocument.URL !== "about:srcdoc") return;
      onReady?.(body, value => { displayed.current = value; });
      observer.current = new ResizeObserver(() => {
        currentTarget.style.height = Math.ceil(body.getBoundingClientRect().height) + "px";
      });
      observer.current.observe(body);
    }}
  />;
}
