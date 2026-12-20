// Only accept bare domains as whole tokens, never inside an email or path.
const token = /(?:^|[\s<("'“‘\[])([a-z0-9][^\s<>"'”’]*)/giu;
const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?::\d+)?(?:[/?#]\S*)?$/i;
const trailingPunctuation = /[.,!?:;)\]]+$/;

export class NewsletterDestinationError extends Error {
  constructor() {
    super("Unknown newsletter destination");
  }
}

function webUrl(value: string) {
  const href = domain.test(value) ? "https://" + value : value;
  if (!/^https?:\/\/[^/\\\s]/i.test(href)) return;
  try {
    const url = new URL(href);
    if (!url.username && !url.password) return url;
  } catch {
    // Invalid URLs are never approved.
  }
}

export function newsletterLinks(prompt: string) {
  const approved = new Map<string, string>();
  const aliases = new Map<string, string>();
  const webLinks: string[] = [];

  function add(href: string) {
    if (/^(mailto:|tel:)\S+$/i.test(href)) approved.set(href, href);
    else if (/^https?:\/\//i.test(href)) {
      const url = webUrl(href);
      if (url) approved.set(url.href, href);
    }
  }

  for (const raw of prompt.match(/(?:https?:\/\/|mailto:|tel:)[^\s<>"'”’]+/gi) ?? []) {
    add(raw);
    add(raw.replace(trailingPunctuation, ""));
  }
  for (const [, raw] of prompt.matchAll(token)) {
    const value = raw.replace(trailingPunctuation, "");
    if (!domain.test(value)) continue;
    const url = webUrl(value);
    if (!url) continue;
    const href = "https://" + value;
    approved.set(url.href, href);
    webLinks.push(href);
    // Models sometimes insert www. Always restore the author's actual host.
    if (!url.hostname.startsWith("www.")) {
      url.hostname = "www." + url.hostname;
      aliases.set(url.href, href);
    }
  }

  function resolve(value: string) {
    const key = webUrl(value)?.href ?? value;
    const href = approved.get(key) ?? aliases.get(key);
    if (!href) throw new NewsletterDestinationError();
    return href;
  }

  return { add, resolve, webLinks: webLinks.length ? webLinks : undefined };
}
