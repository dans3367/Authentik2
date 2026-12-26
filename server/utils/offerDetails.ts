import type { Offer } from "../../shared/newsletterV3";

const entities: Record<string, string> = { lt: "<", gt: ">", quot: '"', "#39": "'", amp: "&" };

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
}

// Markup can split a name or price, so ignore any space between characters.
function pattern(value: string) {
  return [...normalize(value).replace(/\s+/g, "")]
    .map(char => char.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&")).join("\\s*");
}

/** Lists supplied names, prices and links that sanitized email HTML leaves out or changes. */
export function missingOfferDetails(offer: Offer, html: string, hasLink: (link: string) => boolean) {
  const text = normalize(html.replace(/<[^>]*>/g, " ").replace(/&(lt|gt|quot|#39|amp);/g, (_, name) => entities[name]));
  return offer.items.flatMap(({ name, price, link }) => {
    const missing: string[] = [];
    if (!new RegExp(pattern(name)).test(text)) missing.push(name);
    // "$5" is not in "$59" or "$5.50".
    if (price && !new RegExp(`(?<![\\d.,])${pattern(price)}(?!\\d|[.,]\\d)`).test(text)) missing.push(`${name}: ${price}`);
    if (link && !hasLink(link)) missing.push(`${name}: ${link}`);
    return missing;
  });
}
