import { stockPhoto } from "./stockPhoto";
import { z } from "zod";
import { R2_CONFIG } from "../../config/r2";
import { photoSearchCache } from "./photoSearchCache";

const hitSchema = z.object({
  id: z.number().int().positive(),
  user: z.string().trim().min(1).max(160),
  user_id: z.number().int().nonnegative(),
  tags: z.string().optional(),
  largeImageURL: z.string().url().regex(/^https:\/\/(?:pixabay\.com\/get\/|cdn\.pixabay\.com\/photo\/)/),
});
type Hit = z.infer<typeof hitSchema>;
const cachedSearch = photoSearchCache<Hit[]>(24 * 60 * 60_000);

export async function pixabayPhotoChoices(query: string, tenantId?: string) {
  const key = process.env.VITE_PIXABAY_KEY?.trim();
  if (!tenantId || !key || !R2_CONFIG.isConfigured || !process.env.R2_PUBLIC_URL) return;
  const hits = await cachedSearch(key, query, async () => {
    const params = new URLSearchParams({
      key, q: query, image_type: "photo", orientation: "horizontal", safesearch: "true", per_page: "12",
    });
    const response = await fetch(`https://pixabay.com/api/?${params}`, {
      redirect: "error", signal: AbortSignal.timeout(10_000),
    });
    // The URL contains the API key. Never log it or forward provider error bodies.
    if (!response.ok) throw new Error("Pixabay search unavailable");
    const data = z.object({ hits: z.array(z.unknown()) }).parse(await response.json());
    return data.hits.flatMap(value => {
      const hit = hitSchema.safeParse(value);
      return hit.success ? [hit.data] : [];
    });
  });

  return hits.map(hit => {
    return {
      provider: "pixabay" as const,
      ...stockPhoto(tenantId, "pixabay", String(hit.id), hit.largeImageURL),
      alt: hit.tags || query,
      attribution: {
        name: hit.user,
        profileUrl: `https://pixabay.com/users/${encodeURIComponent(hit.user)}-${hit.user_id}/`,
      },
    };
  });
}
