import { z } from 'zod';
import { PhotoSearchError, type ImageCandidate, type StockImageProvider } from './index';
import { photoCatalog, photoSearchCache } from './photoSearchCache';

const catalog = photoCatalog();
const key = () => process.env.VITE_PIXABAY_KEY?.trim();
const source = z.string().url().regex(/^https:\/\/(?:pixabay\.com\/get\/|cdn\.pixabay\.com\/photo\/)/);
const hitSchema = z.object({
  id: z.number().int().positive().safe(),
  user: z.string().trim().min(1).max(160),
  user_id: z.number().int().nonnegative(),
  tags: z.string().optional(),
  largeImageURL: source,
  webformatURL: source.optional(),
});
const cached = photoSearchCache<{ results: ImageCandidate[]; totalPages: number }>(24 * 60 * 60_000);
let limitedKey: string | undefined;
let limitedUntil = 0;
function delay() {
  return limitedKey === key() ? Math.max(0, limitedUntil - Date.now()) : 0;
}

async function request(params: URLSearchParams) {
  const token = key();
  if (!token) throw new PhotoSearchError('configuration');
  return cached(token, params.toString(), async () => {
    if (delay()) throw new PhotoSearchError('rateLimited');
    params.set('key', token);
    // Never expose the API URL in an exception. It contains the secret.
    const response = await fetch('https://pixabay.com/api/?' + params, {
      redirect: 'error', signal: AbortSignal.timeout(10_000),
    }).catch(() => { throw new PhotoSearchError('unavailable'); });
    if (response.status === 429) {
      limitedKey = token;
      limitedUntil = Date.now() + (Number(response.headers.get('x-ratelimit-reset')) || 60) * 1000;
      throw new PhotoSearchError('rateLimited');
    }
    if (!response.ok) throw new PhotoSearchError([401, 403].includes(response.status) ? 'configuration' : 'unavailable');
    const data = z.object({ hits: z.array(z.unknown()), totalHits: z.number().optional() }).parse(await response.json());
    const results = data.hits.flatMap(input => {
      const hit = hitSchema.safeParse(input);
      if (!hit.success) return [];
      const { id, user, user_id, tags, largeImageURL, webformatURL } = hit.data;
      return [{
        provider: 'pixabay' as const, id: String(id), url: largeImageURL, thumbUrl: webformatURL ?? largeImageURL,
        alt: tags || params.get('q') || '',
        attribution: { name: user, profileUrl: `https://pixabay.com/users/${encodeURIComponent(user)}-${user_id}/` },
      }];
    });
    if (!params.has('id')) catalog.remember(token, results);
    return { results, totalPages: Math.ceil((data.totalHits ?? results.length) / Number(params.get('per_page') || 1)) };
  });
}

export const pixabayProvider: StockImageProvider = {
  name: 'pixabay', isConfigured: () => Boolean(key()), delay,
  search(query, page, perPage) {
    return request(new URLSearchParams({ q: query, image_type: 'photo', orientation: 'horizontal',
      safesearch: 'true', per_page: String(perPage), page: String(page) }));
  },
  async lookup(id) {
    const token = key();
    if (!token) throw new PhotoSearchError('configuration');
    return catalog.lookup(token, id, async () => {
      const { results } = await request(new URLSearchParams({ id, safesearch: 'true', image_type: 'photo' }));
      const photo = results.find(item => item.id === id);
      if (!photo) throw new PhotoSearchError('unavailable');
      return photo;
    });
  },
};
