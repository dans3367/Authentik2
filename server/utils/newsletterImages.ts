import { ImageQuotaError } from '../services/imageStorage';
import { promoRatios, type PromoFormat } from "../../shared/aiPromo";
import { contentLanguageName, type ContentLanguage } from "../../shared/contentLanguages";
import { saveGeneratedImage, type ImageLibraryScope } from "../services/newsletterImageLibrary";
import sharp from "sharp";
import { R2_CONFIG, tenantImageUsage } from "../config/r2";
import { newsletterAiProvider } from "./newsletterAiProvider";
import { logNewsletterLlmCall } from "./newsletterLlmLog";
import type { PromoPlan } from "./promoEditPlan";
import { renderPromotionAd, type Ad } from "./promotionAd";

export const promoImageModel = "meta/muse-image-2";
// Temporary quality test. Set to false to restore the previous resize and JPEG settings.
const keepMuseOriginals = true;
type Promo = { format?: PromoFormat; references: string[]; language: ContentLanguage; revision?: boolean; plan?: PromoPlan };
/** `picture` is a regular image the author described, not a promo or a scene from a draft. */
export type ImageRequest = { slot: number; query: string; ad?: Ad; promo?: Promo; picture?: { format: PromoFormat } };

// Decode uploads before passing them to the provider. Keep metadata and the
// original files out of both the public library and the email document.
export async function promoReference(buffer: Buffer) {
  const image = sharp(buffer, { limitInputPixels: 32_000_000 });
  const { format, hasAlpha } = await image.metadata();
  if (!["jpeg", "png", "webp"].includes(format)) throw new Error("Invalid reference image");
  image.rotate().resize(1536, 1536, { fit: "inside", withoutEnlargement: true });
  // White logos on transparent backgrounds disappear when flattened onto white.
  if (hasAlpha) return "data:image/png;base64," + (await image.png().toBuffer()).toString("base64");
  const jpeg = await image.jpeg({ quality: 90 }).toBuffer();
  return "data:image/jpeg;base64," + jpeg.toString("base64");
}

// A full ad used as an image reference also supplies its layout. When the vision
// planner located the product, pass just that area to Muse for a fresh composition.
async function conceptReferences(original: Buffer, box: [number, number, number, number] | null) {
  if (!box || box.some(value => value < 0 || value > 1000)) return [];
  const image = sharp(original, { limitInputPixels: 16_000_000 });
  const { width, height } = await image.metadata();
  const [x1, y1, x2, y2] = box;
  const left = Math.floor(x1 * width / 1000);
  const top = Math.floor(y1 * height / 1000);
  const w = Math.ceil(x2 * width / 1000) - left;
  const h = Math.ceil(y2 * height / 1000) - top;
  if (w < 32 || h < 32 || w * h > width * height * .8) return [];
  const crop = await image.extract({ left, top, width: w, height: h }).jpeg({ quality: 92 }).toBuffer();
  return ["data:image/jpeg;base64," + crop.toString("base64")];
}

// Compare the visible design, independent of the filename, JPEG encoding and metadata.
// Keep small edits (e.g. a price change) even if most of the ad is identical.
async function unchangedPromo(original: Buffer, output: Buffer, redesign: boolean) {
  if (original.equals(output)) return true;
  const sample = (input: Buffer) => sharp(input, { limitInputPixels: 16_000_000 })
    .resize(96, 96, { fit: "fill" }).removeAlpha().toColourspace("srgb").raw().toBuffer();
  const [before, after] = await Promise.all([sample(original), sample(output)]);
  let different = 0;
  for (let i = 0; i < before.length; i += 3) {
    const delta = Math.max(Math.abs(before[i] - after[i]), Math.abs(before[i+1] - after[i+1]), Math.abs(before[i+2] - after[i+2]));
    if (delta > (redesign ? 15 : 4)) different++;
  }
  return redesign ? different < 96 * 96 * .04 : different === 0;
}

function promoPrompt(description: string, { references, language, format, revision, plan }: Promo, hasSource: boolean) {
  // The UI numbers only uploads. Muse numbers every input, including a source ad or product crop.
  const uploads = revision ? references.slice(1) : [];
  const guidance = uploads.length ? [
    "Author's uploads in order: " + uploads.map((_, i) => `reference ${i + 1} = @Image${i + (hasSource ? 2 : 1)}`).join(", ") + ".",
    "Use these references as directed. Match uploaded products and branding exactly. If a logo is supplied, use it as-is, including its lettering, proportions and colors. Never invent or redesign a logo. Follow the author’s request first, then prefer the uploads over conflicting details in the ad or design plan.",
  ] : [];

  if (plan?.scope === "concept" && format) return [
    `Design a brand new ${format} (${promoRatios[format]}) promotional graphic from scratch. Return one finished graphic.`,
    hasSource ? "Use @Image1 only for the exact product, logo and branding. Do not reuse the background, layout, product placement, shapes or lettering of @Image1." : "",
    `New design: ${plan.concept}`,
    ...guidance,
    "Keep the product recognizable and the wording, names, prices, dates and codes exact. Never invent offers, claims, terms or extra wording. Keep products and text fully inside the frame.",
    `Keep the original language unless asked to translate. Use ${contentLanguageName(language)} for new copy unless otherwise specified.`,
    `The author's request takes priority over the new design: ${description}`,
  ].join("\n");
  // Muse already stays close to its input. Only ask it to preserve the design for
  // narrow edits, or requests for a new concept come back nearly unchanged.
  if (revision && format) return [
    `Edit the promotional graphic @Image1. Return one finished ${format} (${promoRatios[format]}) version.`,
    ...guidance,
    ...(plan?.scope === "detail" ? [
      "Make the requested changes clearly visible and apply nothing else. Keep the rest of @Image1 exactly as it is, including the background, product, colors, layout and lettering. Add no new decoration.",
    ] : [
      "For a request about a specific detail, make that change clearly visible and leave the rest of @Image1 as it is.",
      "For a different idea, scene, style, mood or layout, do not retouch @Image1. Design a new composition with its own background, arrangement, lighting and typography. Use @Image1 only as a reference for the product, branding and offer.",
    ]),
    "Unless the request changes them, preserve the product, branding and the exact names, offer wording, prices, dates and codes. Never invent offers, claims or terms.",
    "If the aspect ratio changes, adapt the layout without cropping products or text.",
    `Keep the original language unless asked to translate. Use ${contentLanguageName(language)} for new copy unless otherwise specified.`,
    `Author's request: ${description}`,
  ].join("\n");
  return [
    format ? `Design a single finished ${format} (${promoRatios[format]}) promotional graphic.`
      : "Design a single finished landscape promotional graphic for an email.",
    "Make the featured product or offer the focal point.",
    references.length && `Use ${references.map((_, i) => "@Image" + (i + 1)).join(", ")} as visual references. Preserve product appearance, colors, packaging and branding.`,
    `Use short, legible lettering in ${contentLanguageName(language)} with generous margins. Preserve exact requested wording, names, prices, dates and codes. Never invent discounts, terms or claims. No watermarks or email mockups.`,
    `Author's brief: ${description}`,
  ].filter(Boolean).join("\n");
}

function picturePrompt(description: string, format: PromoFormat) {
  return [
    `Create a single ${format} (${promoRatios[format]}) image for a newsletter.`,
    "Make it a natural, realistic photograph unless the author asks for another style.",
    "This is a regular image, not an advertisement. Do not add text, prices, offers, buttons, logos, watermarks or borders unless the author asks for them.",
    "Keep the main subject fully inside the frame.",
    `Author's description: ${description}`,
  ].join("\n");
}

type GeneratedImage = { slot: number; src: string; alt: string };

// Resolve scenes independently so a failed generation doesn't discard the copy or other images.
export async function generateNewsletterImages(requests: ImageRequest[], scope: ImageLibraryScope | undefined, apiKey: string,
  { direction, signal, onResult }: {
    direction?: string;
    signal?: AbortSignal;
    onResult?: (slot: number, photo?: GeneratedImage) => void;
  }) {
  const provider = newsletterAiProvider();
  if (!scope || !R2_CONFIG.isConfigured || !process.env.R2_PUBLIC_URL) {
    console.warn("[Newsletter] AI images require a tenant and public R2 storage");
    return { photos: [], photoIssue: true };
  }

  // Avoid a paid generation when there is already no space. The upload
  // still reserves the exact encoded size, including across concurrent jobs.
  if (requests.length) {
    signal?.throwIfAborted();
    const { usedBytes, limitBytes } = await tenantImageUsage(scope.tenantId);
    if (limitBytes !== null && usedBytes >= limitBytes) throw new ImageQuotaError(usedBytes, limitBytes);
  }
  let unchanged = false;
  async function generate({ slot, query, ad, promo, picture }: ImageRequest, owner: ImageLibraryScope) {
    const format = promo?.format ?? picture?.format;
    const model = provider.modelId(promo || picture ? promoImageModel : process.env.NEWSLETTER_IMAGE_MODEL?.trim() || promoImageModel);
    const startedAt = performance.now();
    let status = "Generation failed";
    let costUsd: number | undefined;
    try {
      signal?.throwIfAborted();
      if (!query || (!promo && !picture && query.length > 400)) {
        status = "Invalid image description";
        return;
      }
      const original = promo?.revision && promo.references[0]
        ? Buffer.from(promo.references[0].split(",")[1], "base64") : undefined;
      // A redesign can replace or omit the saved ad, but never the author's uploads.
      const crop = original && promo?.plan?.scope === "concept" && promo.plan.productBox !== undefined
        ? await conceptReferences(original, promo.plan.productBox) : undefined;
      const hasSource = !!original && crop?.length !== 0;
      const references = crop && promo ? [...crop, ...promo.references.slice(1)] : promo?.references;
      signal?.throwIfAborted();
      const timeout = AbortSignal.timeout(120_000);
      const editing = !!references?.length && provider.name === "Vercel AI Gateway";
      const response = await fetch(editing ? new URL("edits", provider.imagesUrl).href : provider.imagesUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        body: JSON.stringify({
          model, n: 1, response_format: "b64_json",
          ...(format && (provider.name === "OpenRouter"
            ? { aspect_ratio: promoRatios[format] }
            : { size: { landscape: "1536x1024", portrait: "1024x1536", square: "1024x1024" }[format] })),
          ...(references?.length && (editing
            ? { images: references.map(image_url => ({ image_url })) }
            : { input_references: references.map(url => ({ type: "image_url", image_url: { url } })) })),
          prompt: promo ? promoPrompt(query, promo, hasSource) : picture ? picturePrompt(query, picture.format) : [
            ad
              ? `Create a single landscape 4:3 advertising campaign visual. Featured subject (literal name): ${JSON.stringify(ad.name)}.
Make the exact product type or service the hero. Match the supplied brand, color and details.
Use an arresting composition, purposeful lighting and an environment specific to how it is used.
Keep the subject fully visible in the upper two thirds, leaving the bottom third quiet for typesetting.
No lettering, prices, buttons, watermarks or additional products. The name and price will be added separately.`
              : "Create a single landscape editorial image for a newsletter. No text, logos or watermarks.",
            `Scene: ${query}`,
            direction && `Apply the author's visual direction to this scene. It takes priority over conflicting details in the scene description.\n${direction}`,
          ].filter(Boolean).join("\n"),
        }),
      });
      if (!response.ok) {
        status = `HTTP ${response.status}`;
        await response.body?.cancel();
        return;
      }
      const result = await response.json();
      costUsd = result.usage?.cost;
      const encoded = result.data?.[0]?.b64_json;
      if (typeof encoded !== "string" || encoded.length > 24 * 1024 * 1024) {
        status = "Invalid image response";
        return;
      }
      signal?.throwIfAborted();
      const output = Buffer.from(encoded, "base64");
      if (original && await unchangedPromo(original, output, promo?.plan?.scope === "concept")) {
        unchanged = true;
        status = "Unchanged promo";
        return;
      }
      const scene = sharp(output, { limitInputPixels: 16_000_000 });
      const preserve = keepMuseOriginals && (model === promoImageModel || model === "meta/muse-image-2.0");
      let image = output;
      let imageFormat: "jpeg" | "png" | "webp" = "jpeg";
      if (ad) {
        // Product ads still need the author's exact name and price overlaid.
        imageFormat = preserve ? "png" : "jpeg";
        image = await renderPromotionAd(scene.rotate(), ad, imageFormat);
      } else if (preserve) {
        const { format } = await scene.metadata();
        if (format !== "jpeg" && format !== "png" && format !== "webp") throw new Error("Invalid Muse image");
        imageFormat = format;
      } else {
        image = await scene.rotate().resize({ width: 1280, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      }
      signal?.throwIfAborted();
      const src = await saveGeneratedImage(owner, image, imageFormat);
      status = "ok";
      return { slot, src, alt: promo ? "" : ad ? [ad.name, ad.price].filter(Boolean).join(" — ") : query };
    } catch (error) {
      signal?.throwIfAborted();
      if (error instanceof Error) status = error.name;
      if (error instanceof ImageQuotaError) throw error;
    } finally {
      logNewsletterLlmCall(promo?.revision ? "Promo Studio edit" : promo ? "AI Promo" : picture ? "Generated image" : "Editor v3 image", {
        gateway: provider.name, model, status, costUsd, durationMs: Math.round(performance.now() - startedAt),
      });
    }
  }
  const results = await Promise.all(requests.map(async request => {
    const photo = await generate(request, scope);
    signal?.throwIfAborted();
    onResult?.(request.slot, photo);
    return photo;
  }));
  const photos = results.filter(photo => photo !== undefined);
  return { photos, photoIssue: photos.length !== requests.length, unchanged };
}
