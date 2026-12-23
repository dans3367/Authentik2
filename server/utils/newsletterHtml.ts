import sanitizeHtml from "sanitize-html";
import { trustedArtwork } from "../../shared/newsletterArtwork";
import { v3DocumentSchema } from "../../shared/newsletterV3";
import { R2_CONFIG } from "../config/r2";

// Preserve inline email styling, including gradients, without allowing external
// CSS resources, escaped identifiers, or positioning over the surrounding page.
const cssValue = /^(?![\s\S]*(?:url|image(?:-set)?|expression|element|paint|var)\s*\(|[\s\S]*\/\*)[a-z0-9\s#%.,'"()+*/-]+$/i;
const properties = `
  color background background-color background-image background-size background-position background-repeat
  font font-family font-size font-style font-weight font-variant line-height letter-spacing word-spacing
  text-align text-decoration text-transform text-indent text-shadow text-wrap white-space overflow-wrap word-break
  vertical-align direction list-style list-style-type list-style-position
  width min-width max-width height min-height max-height aspect-ratio object-fit object-position
  padding padding-top padding-right padding-bottom padding-left margin margin-top margin-right margin-bottom margin-left
  border border-width border-color border-style border-radius border-top border-right border-bottom border-left
  border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius
  border-collapse border-spacing table-layout box-sizing box-shadow overflow opacity
  display flex flex-wrap flex-direction flex-grow flex-shrink flex-basis justify-content align-items align-self
  gap column-gap row-gap grid-template-columns grid-template-rows grid-column grid-row float clear
`.trim().split(/\s+/);

const emailOptions: sanitizeHtml.IOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, "center", "img", "strike", "font"],
  allowedAttributes: {
    "*": ["style", "align", "valign", "dir", "lang", "role", "title", "aria-label", "aria-hidden", "width", "height", "bgcolor"],
    table: ["border", "cellpadding", "cellspacing"],
    td: ["colspan", "rowspan"], th: ["colspan", "rowspan", "scope"],
    a: ["href", "target", "rel"], img: ["src", "alt", "border"],
    ol: ["start", "type", "reversed"], li: ["value"], font: ["color", "size", "face"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  // onOpenTag checks every image. HTTP only covers theme artwork in development.
  allowedSchemesByTag: { img: ["https", "http"] },
  allowProtocolRelative: false,
  allowedStyles: { "*": Object.fromEntries(properties.map(name => [name, [cssValue]])) },
  nonTextTags: ["script", "style", "textarea", "option", "noscript", "iframe", "object", "svg", "math", "head"],
  nestingLimit: 60,
  exclusiveFilter: frame => frame.tag === "img" && !frame.attribs.src,
};

export function cleanNewsletterHtml(html: string, visit?: sanitizeHtml.IOptions["onOpenTag"], allowSlots = false) {
  const hosted = (process.env.R2_PUBLIC_URL || (R2_CONFIG.isConfigured ? R2_CONFIG.publicUrl : "")).replace(/\/$/, "");
  return sanitizeHtml(html, {
    ...emailOptions,
    allowedAttributes: allowSlots ? { ...emailOptions.allowedAttributes, div: ["data-v1-block"] } : emailOptions.allowedAttributes,
    onOpenTag(tag, attrs) {
      const artwork = tag === "img" ? trustedArtwork(attrs.src) : undefined;
      if (artwork) attrs.src = artwork;
      visit?.(tag, attrs);
      if (tag === "a") {
        if (!/^(?:https?:\/\/|mailto:|tel:)\S+$/i.test(attrs.href)) delete attrs.href;
        attrs.target = "_blank";
        attrs.rel = "noopener noreferrer";
      }
      // The delivery pipeline fetches external images. Keep the same stock
      // origins used by v2 and allow assets already hosted by the app.
      if (tag === "img" && !artwork) {
        if (!attrs.src?.startsWith("https://images.unsplash.com/") &&
            !(hosted && attrs.src?.startsWith(hosted + "/"))) delete attrs.src;
      }
    },
  }).trim();
}

export const newsletterBody = v3DocumentSchema.shape.html.refine(html =>
  /^<[a-z]/i.test(html) && !!html.replace(/<[^>]*>/g, "").trim(), "Missing newsletter body");

// Revalidate even when an API caller bypasses the AI and posts a document directly.
export const safeV3Document = v3DocumentSchema.extend({
  html: v3DocumentSchema.shape.html.transform(html => cleanNewsletterHtml(html)).pipe(newsletterBody),
});
