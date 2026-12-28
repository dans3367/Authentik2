import sanitizeHtml from "sanitize-html";
import { newsletterAssetUrl, trustedArtwork } from "./newsletterArtwork";
import { platforms, socialIcon } from "./socialLinks";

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

const commonAttributes = ["style", "align", "valign", "dir", "lang", "role", "title", "aria-label", "aria-hidden", "width", "height", "bgcolor"];

const emailOptions: sanitizeHtml.IOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, "center", "img", "strike", "font"],
  allowedAttributes: {
    "*": commonAttributes,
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

export function cleanNewsletterHtml(html: string, visit?: sanitizeHtml.IOptions["onOpenTag"],
  editorAttributes: boolean | "products" | "imagePreview" = false, resolveLink?: (href: string) => string | undefined) {
  const configured = process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_ACCOUNT_ID;
  const bucket = process.env.R2_BUCKET_NAME || "authentik-avatars";
  const hosted = (process.env.R2_PUBLIC_URL || (configured ? `https://${bucket}.r2.cloudflarestorage.com` : "")).replace(/\/$/, "");
  const legacy = process.env.R2_LEGACY_PUBLIC_URL?.trim().replace(/\/+$/, "");
  return sanitizeHtml(html, {
    ...emailOptions,
    // Only AI output supplies a resolver. Preserve editable placeholders on
    // ordinary saves, but turn unsupported AI buttons into plain content.
    transformTags: resolveLink ? {
      a(tagName, attribs) {
        if (attribs.href) return { tagName, attribs };
        const fields = Object.entries(attribs).filter(([name]) => name.startsWith("data-product"));
        return { tagName: "span", attribs: Object.fromEntries(fields) };
      },
    } : undefined,
    ...(editorAttributes === "imagePreview" && {
      exclusiveFilter: frame => frame.tag === "img" && !frame.attribs.src && !frame.attribs["data-pending-image"],
    }),
    allowedAttributes: editorAttributes === "imagePreview" ? {
      ...emailOptions.allowedAttributes, img: ["src", "alt", "border", "data-pending-image"],
    } : editorAttributes === "products" ? {
      ...emailOptions.allowedAttributes,
      "*": [...commonAttributes, "data-product", "data-product-field",
        "data-product-item", "data-remove-product", "data-new-email"],
    } : editorAttributes ? { ...emailOptions.allowedAttributes, div: ["data-v1-block"] } : emailOptions.allowedAttributes,
    onOpenTag(tag, attrs) {
      // Rendered manual blocks can return as editable HTML. Preserve the
      // application's own social icons through that round trip.
      if (tag === "img" && hosted && legacy && attrs.src?.startsWith(legacy + "/")) {
        attrs.src = hosted + attrs.src.slice(legacy.length);
      }
      const artwork = tag === "img" ? trustedArtwork(attrs.src) : undefined;
      const social = tag === "img" && attrs.src?.includes("/images/social/") &&
        platforms.some(platform => attrs.src === newsletterAssetUrl(socialIcon(platform)));
      if (artwork) attrs.src = artwork;
      visit?.(tag, attrs);
      if (tag === "a") {
        if (resolveLink && attrs.href) attrs.href = resolveLink(attrs.href) ?? "";
        if (!/^(?:https?:\/\/|mailto:|tel:)\S+$/i.test(attrs.href)) delete attrs.href;
        attrs.target = "_blank";
        attrs.rel = "noopener noreferrer";
      }
      // The delivery pipeline fetches external images. Keep the same stock
      // origins used by v2 and allow assets already hosted by the app.
      if (tag === "img" && !artwork && !social) {
        if (!attrs.src?.startsWith("https://images.unsplash.com/") &&
            !(hosted && attrs.src?.startsWith(hosted + "/"))) delete attrs.src;
      }
    },
  }).trim();
}
