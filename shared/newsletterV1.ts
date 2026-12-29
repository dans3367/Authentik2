import { z } from "zod";
import { DEFAULT_PROMOTION_TEMPLATE, PROMOTION_TEMPLATES } from "./promotionTemplates";
import { nanoid } from "nanoid";
import { socialLinksSchema, socialUrl } from "./socialLinks";

export const productThemes = [
  "market", "pulse", "roast", "habitat", "postcard", "sundae", "sprout", "nook",
  "muse", "stack", "spritz", "summit", "ribbon", "crumb",
  "fret", "maker", "harvest", "still", "encore", "fetch", "chapter", "brickyard",
  "canvas", "detour", "shutter", "tide", "blueprint",
  "petal", "bistro", "launch", "rally", "primer",
  "savanna", "lantern", "station", "lodge", "gather",
  "vow", "glow", "smile", "ledger", "cinema", "brew", "confetti", "aloft",
  "garage", "clipper", "creamery", "archive", "metro", "girder", "airwave",
  "cellar", "masa", "facet", "drift", "workshop", "guide", "quasar", "relay", "canopy", "stride",
  "patch", "console", "sonata", "alpine", "octopus", "gazette", "counsel", "steep", "doorstep", "wreath",
  "balance", "slice", "malt", "atlas", "nourish", "vinyl", "cocoa", "colosseum", "whiskers", "hotline",
  "iron", "rialto", "skein", "latch", "flask", "syntax", "pasture", "freestyle", "thesis", "frost",
  "range", "cadence", "reef", "gambit", "fairway", "lavender", "baseline", "beam", "clay", "facade",
  "skyrocket", "pigment", "sakura", "snowfall", "bonsoir", "homebase", "squeeze", "circle", "forum", "arctic",
  "umami", "lounge", "tempo", "boulder", "highway", "stables", "aurora", "crossing", "linen", "spark",
  "fountain", "vanitas", "pagi", "seedbed", "dunk", "brunch", "hush", "wingtip", "shelf", "haven",
] as const;
export type ProductTheme = typeof productThemes[number];
export function isProductTheme(theme?: string): theme is ProductTheme {
  return productThemes.some(name => name === theme);
}
// These put the photo above the details, so they have no image side or column.
export function isStackedProduct(theme?: ProductTheme) {
  return isGridProduct(theme) || theme === "sundae" || theme === "crumb" || theme === "fret" || theme === "still"
    || theme === "shutter" || theme === "bistro" || theme === "savanna" || theme === "lodge"
    || theme === "vow" || theme === "cinema" || theme === "garage" || theme === "girder"
    || theme === "quasar" || theme === "alpine" || theme === "steep"
    || theme === "balance" || theme === "rialto" || theme === "pasture"
    || theme === "beam" || theme === "facade" || theme === "aurora" || theme === "fountain";
}
export function isGridProduct(theme?: ProductTheme) {
  return theme === "market" || theme === "muse" || theme === "ribbon" || theme === "brickyard" || theme === "canvas" || theme === "launch"
    || theme === "lantern" || theme === "brew" || theme === "confetti" || theme === "archive"
    || theme === "facet" || theme === "workshop" || theme === "guide" || theme === "patch" || theme === "console" || theme === "doorstep"
    || theme === "latch" || theme === "flask" || theme === "frost"
    || theme === "clay" || theme === "homebase" || theme === "arctic"
    || theme === "linen" || theme === "pagi";
}

export const blockTypes = ["Heading", "Text", "Button", "Image", "AiPromo", "Columns", "Product", "ProductGrid", "Offer", "SocialLinks", "Divider", "Spacer"] as const;
// An imported layout can be edited, moved and duplicated, but is never
// inserted by the block palette or by a structured AI edit.
export type BlockType = typeof blockTypes[number] | "Design";
export function blockLabel(type: BlockType) {
  if (type === "AiPromo") return "AI Promo";
  if (type === "SocialLinks") return "Social Links";
  return type === "ProductGrid" ? "Product Grid" : type;
}

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const id = z.string().regex(/^b_[\w-]{1,48}$/);
const url = z.string().max(2048).url().regex(/^https?:\/\//i).or(z.literal(""));
const text = z.string().max(20000);
export const linkUrl = z.string().max(2048).url().regex(/^(?:https?:\/\/|mailto:|tel:)\S+$/i);
const linkMark = z.object({
  type: z.literal("link"),
  attrs: z.object({
    href: linkUrl,
  }),
});
const richText = z.object({
  type: z.literal("doc"),
  content: z.array(z.object({
    type: z.literal("paragraph"),
    content: z.array(z.object({
      type: z.enum(["text", "hardBreak"]),
      text: text.optional(),
      marks: z.array(z.object({ type: z.enum(["bold", "italic", "underline", "strike"]) }).or(linkMark)).max(5).optional(),
    })).optional(),
  })),
});

// Only the properties below can reach email components. Never accept arbitrary
// styles, HTML, nesting, bindings or json-render directives from an AI response.
const integer = (max: number, min = 0) => z.number().int().min(min).max(max).optional();
const product = z.object({
  imageWidth: integer(100, 10),
  imageRadius: integer(100),
  imageRatio: z.enum(["auto", "1/1", "4/3", "16/9", "3/4"]).optional(),
  imageFit: z.enum(["contain", "cover"]).optional(),
  text: text.optional(), detail: text.optional(), price: z.string().max(120).optional(),
  src: url.optional(), alt: z.string().max(500).optional(), href: linkUrl.or(z.literal("")).optional(),
});
export const fonts = {
  Arial: "Arial, Helvetica, sans-serif",
  Georgia: "Georgia, serif",
  Verdana: "Verdana, sans-serif",
  Times: '"Times New Roman", Times, serif',
  Courier: '"Courier New", monospace',
};
export const editableProps = product.extend({
  socialLinks: socialLinksSchema.optional(),
  socialDisplay: z.enum(["icons", "both", "labels"]).optional(),
  iconSize: integer(48, 20),
  products: z.array(product).length(3).optional(),
  align: z.enum(["left", "center", "right"]).optional(),
  color: color.optional(), background: color.optional(), fill: color.optional(),
  size: z.number().int().min(10).max(64).optional(),
  padding: integer(80), paddingX: integer(80), height: integer(320),
  font: z.enum(["Arial", "Georgia", "Verdana", "Times", "Courier"]).optional(),
  lineHeight: integer(240, 100),
  level: z.enum(["h1", "h2", "h3", "h4"]).optional(),
  list: z.enum(["ul", "ol"]).optional(),
  caption: z.string().max(500).optional(),
  buttonRadius: integer(80), buttonX: integer(64), buttonY: integer(48), fullWidth: z.boolean().optional(),
  columnWidth: integer(75, 25), gap: integer(48),
  imageSide: z.enum(["left", "right"]).optional(),
  cardRadius: integer(40), borderColor: color.optional(),
  lineStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
  thickness: integer(12, 1), lineWidth: integer(100, 10),
});
export const photoCreditSchema = z.object({
  name: z.string().trim().min(1).max(160),
  profileUrl: z.string().max(2048).url().regex(/^https:\/\/(?:www\.pexels\.com\/@[^/?#\s]+\/?|pixabay\.com\/users\/[^/?#\s]+-\d+\/)$/),
});
const card = product.extend({ photoCredit: photoCreditSchema.optional() });
export type GridProduct = z.infer<typeof card>;
// Store only the public copy returned when an offer is used. Its content is
// sanitized again by safeV1Document on save and before every email render.
export const offerSchema = z.object({
  type: z.string(),
  title: z.string().trim().min(1),
  description: z.string().nullish(),
  contentHtml: z.string().max(128_000),
  code: z.string().optional(),
  termsUrl: z.string().url().regex(/^https?:\/\/[^\s"'<>]+$/i).nullish(),
  validTo: z.string().datetime().optional(),
  design: z.object({
    template: z.enum(PROMOTION_TEMPLATES),
    language: z.string().optional(),
    timeZone: z.string().optional(),
  }),
});
export type NewsletterOffer = z.infer<typeof offerSchema>;
const props = editableProps.extend({
  productTheme: z.enum(productThemes).optional(),
  productAction: z.string().max(60).optional(),
  templateColors: z.object({ accent: color, background: color, text: color }).optional(),
  offer: offerSchema.optional(),
  offerStyle: z.enum(PROMOTION_TEMPLATES).optional(),
  offerCode: z.string().max(120).optional(),
  products: z.array(card).length(3).optional(),
  html: z.string().trim().min(1).max(64_000).optional(),
  rich: richText.optional(), photoCredit: photoCreditSchema.optional(),
});
const block = z.object({ type: z.enum([...blockTypes, "Design"]), props }).refine(
  b => (b.type === "Design") === !!b.props.html, "Only an imported design can contain HTML",
).refine(
  b => b.type === "Offer" || !(b.props.offer || b.props.offerStyle || b.props.offerCode),
  "Only an Offer block can contain an offer",
).refine(
  b => (b.type === "ProductGrid") === !!b.props.products,
  "A product grid must contain exactly three products",
).refine(
  b => (b.type === "SocialLinks") === !!b.props.socialLinks,
  "Only a Social Links block can contain social links",
);
export type Block = z.infer<typeof block>;
export type Props = Block["props"];

// The order array owns top-level blocks. Empty slots in a Design own native
// blocks in the same elements map, so their props follow all the usual rules.
export const designSlot = /<div data-v1-block="(b_[\w-]{1,48})"><\/div>/g;
export function designKeys(html = "") {
  return Array.from(html.matchAll(designSlot), match => match[1]);
}

export const documentSchema = z.object({
  editor: z.literal("v1"),
  // Both manual editors share the block document and rendering pipeline.
  manualVersion: z.literal("v2").optional(),
  order: z.array(id).max(100),
  elements: z.record(id, block),
}).refine(({ order, elements }) => {
  const children = order.flatMap(key => designKeys(elements[key]?.props.html));
  const keys = [...order, ...children];
  return keys.length <= 100 && new Set(keys).size === keys.length &&
    keys.length === Object.keys(elements).length && keys.every(key => Object.hasOwn(elements, key)) &&
    children.every(key => elements[key].type !== "Design");
}, "Invalid block order");
export type NewsletterV1 = z.infer<typeof documentSchema>;

export const defaults: Record<BlockType, Props> = {
  Design: {},
  Heading: { text: "Your headline", size: 32, color: "#202133", padding: 12 },
  Text: { text: "Write your story here.", size: 16, color: "#47495c", padding: 10 },
  Button: { text: "Learn more", href: "", color: "#ffffff", fill: "#6644ca", padding: 16, size: 15, align: "center" },
  Image: { src: "", alt: "", padding: 10 },
  AiPromo: { src: "", alt: "", padding: 10, paddingX: 0, align: "center" },
  Columns: { text: "First column", detail: "Second column", padding: 14, size: 16 },
  Product: { text: "Product name", detail: "Describe your product.", price: "$29", src: "", href: "", padding: 18, size: 20 },
  ProductGrid: {
    products: ["$29", "$39", "$49"].map((price, i) => ({ text: "Product " + (i + 1), detail: "Short description", price })),
    padding: 16, size: 15, color: "#202133", align: "left",
  },
  Offer: { padding: 0 },
  Divider: { color: "#e1e3ea", padding: 16 },
  SocialLinks: { socialLinks: [], socialDisplay: "icons", iconSize: 32, align: "center", padding: 14, size: 14 },
  Spacer: { padding: 24 },
};

export function insertBlock(doc: NewsletterV1, type: BlockType, values: Props = {}, index = doc.order.length): NewsletterV1 {
  const key = "b_" + nanoid(12);
  const order = [...doc.order];
  order.splice(index, 0, key);
  const elements = { ...doc.elements, [key]: { type, props: { ...defaults[type], ...values } } };
  if (type === "Design" && values.html) {
    elements[key].props.html = values.html.replace(designSlot, (slot, id) =>
      slot.replace(id, copyDesignChild(elements, id)));
  }
  return { ...doc, order, elements };
}

// Duplicating a design or one of its sections gives each child its own identity.
export function copyDesignChild(elements: NewsletterV1["elements"], key: string) {
  const copy = "b_" + nanoid(12);
  elements[copy] = elements[key];
  return copy;
}

// A new source must not inherit the previous photographer or description.
function mergePhoto<T extends GridProduct>(current: T, patch: T): T {
  const next = { ...current, ...patch };
  if (patch.src !== undefined && patch.src !== current.src) {
    if (!patch.photoCredit) delete next.photoCredit;
    if (patch.alt === undefined) delete next.alt;
  }
  return next;
}

export function updateBlock(doc: NewsletterV1, key: string, changes: Props): NewsletterV1 {
  const current = doc.elements[key];
  if (!current) return doc;
  const next = mergePhoto(current.props, changes);
  // AI can update a single card with a positional patch such as [{}, { price: "$25" }, {}].
  if (changes.products && current.props.products) {
    next.products = changes.products.map((item, i) => mergePhoto(current.props.products![i] ?? {}, item));
  }
  if (changes.text !== undefined && changes.text !== current.props.text && !changes.rich) delete next.rich;
  return { ...doc, elements: { ...doc.elements, [key]: { ...current, props: next } } };
}

export function removeBlock(doc: NewsletterV1, key: string): NewsletterV1 {
  const elements = { ...doc.elements };
  for (const child of designKeys(elements[key]?.props.html)) delete elements[child];
  if (!doc.order.includes(key)) {
    for (const parent of doc.order) {
      const html = elements[parent].props.html;
      if (html && designKeys(html).includes(key)) {
        const remaining = html.replace(designSlot, (slot, id) => id === key ? "" : slot);
        if (!remaining.trim()) return removeBlock(doc, parent);
        elements[parent] = { ...elements[parent], props: { ...elements[parent].props, html: remaining } };
        break;
      }
    }
  }
  delete elements[key];
  return { ...doc, order: doc.order.filter(k => k !== key), elements };
}

export function moveBlock(doc: NewsletterV1, key: string, index: number): NewsletterV1 {
  if (!doc.order.includes(key) || index < 0 || index >= doc.order.length || doc.order[index] === key) return doc;
  const order = doc.order.filter(k => k !== key);
  order.splice(index, 0, key);
  return { ...doc, order };
}

export function template(kind: "Blank" | "Letter" | "Showcase" = "Letter"): NewsletterV1 {
  let doc: NewsletterV1 = { editor: "v1", order: [], elements: {} };
  function add(type: BlockType, values: Props) { doc = insertBlock(doc, type, values); }
  if (kind === "Blank") return doc;
  const shop = kind === "Showcase";
  add("Heading", { text: shop ? "JUST IN" : "THE MONTHLY EDIT", size: 12, align: "center", color: "#6845c6", padding: 16 });
  add("Heading", { text: shop ? "Meet our new arrivals" : "A note from our team", size: 36, align: "center", padding: 8 });
  add("Text", { text: shop ? "Explore our latest picks, chosen just for you." : "Thanks for being here. This month, we’re sharing what we’ve been working on and a look at what’s next.", align: "center" });
  if (shop) add("Product", { background: "#f5f2ff" });
  add("Button", { text: shop ? "Shop the collection" : "Read the story" });
  add("Divider", {});
  add("Text", { text: "Have a question? Reply to this email. We’d love to hear from you.", size: 14, color: "#696b7e", align: "center" });
  return doc;
}

export function offerStyle(p: Props) {
  return p.offerStyle ?? p.offer?.design.template ?? DEFAULT_PROMOTION_TEMPLATE;
}

export function missingContent(doc: NewsletterV1) {
  return missingPreviewContent(doc) ?? missingDestination(doc);
}

// Test emails can show unfinished links. All other content checks still apply.
export function missingPreviewContent(doc: NewsletterV1) {
  for (const { type, props } of Object.values(doc.elements)) {
    if (type === "AiPromo" && !props.src) return "Generate an image for each AI Promo block or remove the unused block.";
    if (type === "Offer" && !props.offer && !props.text?.trim()) {
      return "Choose an offer template or add an offer headline in Properties.";
    }
    if (type === "SocialLinks" && (!props.socialLinks?.length || props.socialLinks.some(link => !socialUrl.safeParse(link.href).success))) {
      return "Add a URL for each social profile or remove the unused platform or block.";
    }
  }
  if (!Object.values(doc.elements).some(({ type, props }) => {
    if (type === "Offer") return !!props.offer || !!props.text?.trim();
    if (type === "SocialLinks") return !!props.socialLinks?.length;
    if (type === "Design") return /<img\b/i.test(props.html!) || !!props.html!.replace(/<[^>]*>/g, "").trim();
    if (type === "ProductGrid") return props.products?.some(item => item.text?.trim());
    return type === "Image" || type === "AiPromo" ? props.src : props.text?.trim() || props.detail?.trim();
  })) return "Add content before sending.";
  for (const { type, props } of Object.values(doc.elements)) {
    if (type === "Product" && props.productTheme && !props.text?.trim()) return "Give each product a name.";
    if (type === "ProductGrid" && props.products?.some(item => !item.text?.trim())) return "Give all three products a name.";
    if (type === "Button" && !props.text?.trim()) return "Add a label to each button.";
    if (type === "Image" && !props.src) return "Choose an image for each image block.";
  }
}

export function missingDestination(doc: NewsletterV1) {
  for (const { type, props } of Object.values(doc.elements)) {
    // A template's buttons have no destination until the author sets one.
    // Saving a draft strips empty href attributes but keeps the editable anchor.
    if (type === "Design" && props.html?.match(/<a\b[^>]*>/gi)?.some(tag =>
      !/\shref=["'](?:https?:\/\/|mailto:|tel:)[^"'\s]+["']/i.test(tag))) {
      return "Set a Link URL for each link and button in the design, or remove it.";
    }
    if (type === "Button" && !props.href) {
      const label = props.text?.trim() ?? "";
      const name = label.length > 60 ? label.slice(0, 60) + "…" : label;
      return `“${name}” has no destination. Select the button and set Button URL in Properties.`;
    }
  }
}
