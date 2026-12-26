import { saveGeneratedImage, type ImageLibraryScope } from "../services/newsletterImageLibrary";
import sharp from "sharp";
import { R2_CONFIG } from "../config/r2";
import { newsletterAiProvider } from "./newsletterAiProvider";
import { logNewsletterLlmCall } from "./newsletterLlmLog";

type ImageRequest = { slot: number; query: string };
type GeneratedImage = { slot: number; src: string; alt: string };

// The V3 editor limits a new newsletter to three scenes. Resolve them independently
// so a failed generation doesn't discard the copy or the other images.
export async function generateNewsletterImages(requests: ImageRequest[], scope: ImageLibraryScope | undefined, apiKey: string,
  { direction, signal, onResult }: {
    direction?: string;
    signal?: AbortSignal;
    onResult?: (slot: number, photo?: GeneratedImage) => void;
  }) {
  const provider = newsletterAiProvider();
  const model = provider.modelId(process.env.NEWSLETTER_IMAGE_MODEL?.trim() || "meta/muse-image-2");
  if (!scope || !R2_CONFIG.isConfigured || !process.env.R2_PUBLIC_URL) {
    console.warn("[Editor v3] AI images require a tenant and public R2 storage");
    return { photos: [], photoIssue: true };
  }

  async function generate({ slot, query }: ImageRequest, owner: ImageLibraryScope) {
    const startedAt = performance.now();
    let status = "Generation failed";
    let costUsd: number | undefined;
    try {
      signal?.throwIfAborted();
      if (!query || query.length > 400) {
        status = "Invalid image description";
        return;
      }
      const timeout = AbortSignal.timeout(120_000);
      const response = await fetch(provider.imagesUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        body: JSON.stringify({
          model, n: 1, response_format: "b64_json",
          prompt: [
            "Create a single landscape editorial image for a newsletter. No text, logos or watermarks.",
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
      const jpeg = await sharp(Buffer.from(encoded, "base64"), { limitInputPixels: 16_000_000 })
        .rotate().resize({ width: 1280, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      signal?.throwIfAborted();
      const src = await saveGeneratedImage(owner, jpeg);
      status = "ok";
      return { slot, src, alt: query };
    } catch (error) {
      signal?.throwIfAborted();
      if (error instanceof Error) status = error.name;
    } finally {
      logNewsletterLlmCall("Editor v3 image", {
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
