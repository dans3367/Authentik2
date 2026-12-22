import { useMemo, useState, type ReactNode } from "react";
import { Mail } from "lucide-react";

// An inert template keeps the rest of the email (including tracking pixels) off the page.
function leadImage(content: string) {
  if (!content) return;
  const template = document.createElement("template");
  template.innerHTML = content;
  for (const image of Array.from(template.content.querySelectorAll<HTMLImageElement>("img[src]"))) {
    const src = image.getAttribute("src")?.trim();
    if (!src || !/^(https?:\/\/|\/(?!\/))/i.test(src)) continue;
    if ([image.width, image.height].some((size) => size > 0 && size < 8)) continue;
    if (/\/track(ing)?\/|\/pixel[./?]/i.test(src)) continue;
    return src;
  }
}

/** The newsletter's first real image, or `children` (an envelope by default) when it has none. */
export function NewsletterCover({
  content,
  size,
  children,
}: {
  content: string;
  size: number;
  children?: ReactNode;
}) {
  const image = useMemo(() => leadImage(content), [content]);
  const [failed, setFailed] = useState<string>();
  return image && image !== failed ? (
    <img alt="" loading="lazy" referrerPolicy="no-referrer" src={image} onError={() => setFailed(image)} />
  ) : (
    <>{children ?? <Mail size={size} strokeWidth={1.45} />}</>
  );
}
