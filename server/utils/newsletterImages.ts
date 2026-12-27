import { promoRatios, type PromoFormat } from "../../shared/aiPromo";
import { contentLanguageName, type ContentLanguage } from "../../shared/contentLanguages";
import { saveGeneratedImage, type ImageLibraryScope } from "../services/newsletterImageLibrary";
import sharp from "sharp";
import { R2_CONFIG } from "../config/r2";
import { newsletterAiProvider } from "./newsletterAiProvider";
import { logNewsletterLlmCall } from "./newsletterLlmLog";
import { renderPromotionAd, type Ad } from "./promotionAd";

export const promoImageModel = "meta/muse-image-2";
type Promo = { format?: PromoFormat; references: string[]; language: ContentLanguage; revision?: boolean };
export type ImageRequest = { slot: number; query: string; ad?: Ad; promo?: Promo };

// Decode uploads before passing them to the provider. Keep metadata and the
// original files out of both the public library and the email document.
export async function promoReference(buffer: Buffer) {
  const image = sharp(buffer, { limitInputPixels: 32_000_000 });
  const { format } = await image.metadata();
  if (!["jpeg", "png", "webp"].includes(format)) throw new Error("Invalid reference image");
  const jpeg = await image.rotate().resize(1536, 1536, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "white" }).jpeg({ quality: 90 }).toBuffer();
  return "data:image/jpeg;base64," + jpeg.toString("base64");
}

function promoPrompt(description: string, { references, language, format, revision }: Promo) {
  if (revision && format) return [
    `Edit the existing promotional graphic @Image1. Return one finished ${format} (${promoRatios[format]}) version.`,
    "Apply only the requested changes. Preserve the product, branding, colors, composition and all visible wording, prices, dates and codes unless explicitly asked to change them.",
    "If the aspect ratio changes, adapt the layout without cropping products or text. Never invent offers, claims or terms.",
    `Keep the original language unless asked to translate. Use ${contentLanguageName(language)} for new copy unless otherwise specified.`,
    `Requested changes: ${description}`,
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

  async function generate({ slot, query, ad, promo }: ImageRequest, owner: ImageLibraryScope) {
    const model = provider.modelId(promo ? promoImageModel : process.env.NEWSLETTER_IMAGE_MODEL?.trim() || promoImageModel);
    const startedAt = performance.now();
    let status = "Generation failed";
    let costUsd: number | undefined;
    try {
      signal?.throwIfAborted();
      if (!query || (!promo && query.length > 400)) {
        status = "Invalid image description";
        return;
      }
      const timeout = AbortSignal.timeout(120_000);
      const references = promo?.references;
      const editing = !!references?.length && provider.name === "Vercel AI Gateway";
      const response = await fetch(editing ? new URL("edits", provider.imagesUrl).href : provider.imagesUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        body: JSON.stringify({
          model, n: 1, response_format: "b64_json",
          ...(promo?.format && (provider.name === "OpenRouter"
            ? { aspect_ratio: promoRatios[promo.format] }
            : { size: { landscape: "1536x1024", portrait: "1024x1536", square: "1024x1024" }[promo.format] })),
          ...(references?.length && (editing
            ? { images: references.map(image_url => ({ image_url })) }
            : { input_references: references.map(url => ({ type: "image_url", image_url: { url } })) })),
          prompt: promo ? promoPrompt(query, promo) : [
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
      const scene = sharp(Buffer.from(encoded, "base64"), { limitInputPixels: 16_000_000 }).rotate();
      const jpeg = ad ? await renderPromotionAd(scene, ad)
        : await scene.resize({ width: 1280, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      signal?.throwIfAborted();
      const src = await saveGeneratedImage(owner, jpeg);
      status = "ok";
      return { slot, src, alt: promo ? "" : ad ? [ad.name, ad.price].filter(Boolean).join(" — ") : query };
    } catch (error) {
      signal?.throwIfAborted();
      if (error instanceof Error) status = error.name;
    } finally {
      logNewsletterLlmCall(promo?.revision ? "Promo Studio edit" : promo ? "AI Promo" : "Editor v3 image", {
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
  return { photos, photoIssue: photos.length !== requests.length };
}
