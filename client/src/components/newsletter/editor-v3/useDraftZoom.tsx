import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Minus, Plus, Scan } from "lucide-react";

export function useDraftZoom(reader: RefObject<HTMLDivElement | null>, active: boolean) {
  const caption = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const [level, setLevel] = useState<number | "fit">(100);
  const [size, setSize] = useState({ height: 0, available: 0 });

  useLayoutEffect(() => {
    const viewport = reader.current;
    const header = caption.current;
    const area = canvas.current;
    const paper = area?.firstElementChild;
    if (!active || !viewport || !header || !area || !(paper instanceof HTMLElement)) return;
    // offsetHeight ignores the transform. Refit as images load, revisions
    // change the document, or the growing prompt takes up more room.
    const measure = () => {
      const bottom = parseFloat(getComputedStyle(viewport).paddingBottom);
      const available = viewport.clientHeight - area.offsetTop - bottom;
      setSize({ height: paper.offsetHeight, available });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(header);
    observer.observe(paper);
    return () => observer.disconnect();
  }, [active, reader]);

  const fit = size.height && size.available > 0 ? Math.min(1, size.available / size.height) : 1;
  const scale = level === "fit" ? fit : level / 100;
  const percent = Math.round(scale * 100);
  const scroll = useRef<number | null>(null);

  function change(next: number | "fit") {
    if (next === level) return;
    const viewport = reader.current;
    const area = canvas.current;
    if (viewport && area && viewport.scrollTop > 0) {
      // Keep the section being read centered when stepping through zoom levels.
      const center = viewport.clientHeight / 2 - area.offsetTop;
      scroll.current = next === "fit" ? 0 : (viewport.scrollTop + center) / scale * (next / 100) - center;
    }
    setLevel(next);
  }

  useLayoutEffect(() => {
    if (reader.current && scroll.current !== null) reader.current.scrollTop = scroll.current;
    scroll.current = null;
  }, [level, reader]);

  return {
    caption,
    canvas,
    style: { height: scale < 1 ? size.height * scale : undefined, "--nv-scale": scale },
    controls: <div className="nv-zoom" role="group" aria-label="Newsletter zoom">
      <button type="button" aria-label="Zoom out" title="Zoom out" disabled={scale <= 0.1}
        onClick={() => change(Math.max(10, percent - 10))}><Minus size={16}/></button>
      <button type="button" className="nv-zoom-percent" title="Reset zoom to 100%" aria-label="Reset zoom to 100%"
        onClick={() => change(100)}><span aria-live="polite">{percent}%</span></button>
      <button type="button" aria-label="Zoom in" title="Zoom in" disabled={scale >= 1}
        onClick={() => change(Math.min(100, percent + 10))}><Plus size={16}/></button>
      <button type="button" className="nv-zoom-fit" title="Fit whole design" aria-label="Fit whole design"
        aria-pressed={level === "fit"} onClick={() => change(level === "fit" ? 100 : "fit")}>
        <Scan size={15}/>Fit
      </button>
    </div>,
  };
}
