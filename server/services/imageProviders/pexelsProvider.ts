import { z } from 'zod';
import { PhotoSearchError, type ImageCandidate, type StockImageProvider } from './index';
import { photoCatalog, photoSearchCache } from './photoSearchCache';

const catalog = photoCatalog();
const key = () => process.env.VITE_PEXELS_KEY?.trim();

const photoSchema = z.object({
  id: z.number().int().positive().safe(),
  alt: z.string().nullish(),
  photographer: z.string().trim().min(1).max(160),
  photographer_url: z.string().url().regex(/^https:\/\/www\.pexels\.com\/@[^/?#\s]+\/?$/),
  src: z.object({
    large2x: z.string().url().startsWith('https://images.pexels.com/photos/'),
    medium: z.string().url().startsWith('https://images.pexels.com/photos/'),
  }),
});

function candidate(photo: z.infer<typeof photoSchema>, query: string): ImageCandidate {
  return {
    provider: 'pexels', id: String(photo.id), url: photo.src.large2x, thumbUrl: photo.src.medium,
    alt: photo.alt?.trim() || query,
    attribution: { name: photo.photographer, profileUrl: photo.photographer_url },
  };
}

let limitedKey: string | undefined;
let limitedUntil = 0;
function delay() {
  return limitedKey === key() ? Math.max(0, limitedUntil - Date.now()) : 0;
}

async function request(path: string, token: string) {
  if (delay()) throw new PhotoSearchError('rateLimited');
  const response = await fetch('https://api.pexels.com/v1/' + path, {
    headers: { Authorization: token }, redirect: 'error', signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 429) {
    limitedKey = token;
    const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
    limitedUntil = reset > Date.now() ? reset : Date.now() + 60_000;
    throw new PhotoSearchError('rateLimited');
  }
  if (!response.ok) throw new PhotoSearchError([401, 403].includes(response.status) ? 'configuration' : 'unavailable');
  return response.json();
}

const cachedSearch = photoSearchCache<{ results: ImageCandidate[]; totalPages: number }>(24 * 60 * 60_000);

async function search(query: string, page: number, perPage: number) {
  const token = key();
  if (!token) throw new PhotoSearchError('configuration');
  const params = new URLSearchParams({ query, page: String(page),
    per_page: String(perPage), orientation: 'landscape' });
  return cachedSearch(token, params.toString(), async () => {
    const data = z.object({ photos: z.array(z.unknown()), total_results: z.number().int().nonnegative() })
      .parse(await request('search?' + params, token));
    const results = data.photos.flatMap(input => {
      const parsed = photoSchema.safeParse(input);
      return parsed.success ? [candidate(parsed.data, query)] : [];
    });
    catalog.remember(token, results);
    return { results, totalPages: Math.ceil(data.total_results / perPage) };
  });
}

// Only an ID crosses the trust boundary. Never fetch a browser-supplied URL.
async function lookup(id: string) {
  const token = key();
  if (!token) throw new PhotoSearchError('configuration');
  return catalog.lookup(token, id, async () => {
    const photo = candidate(photoSchema.parse(await request('photos/' + id, token)), '');
    if (photo.id !== id) throw new Error('Unexpected Pexels photo');
    return photo;
  });
}

export const pexelsProvider: StockImageProvider = {
  name: 'pexels', isConfigured: () => Boolean(key()), delay, lookup,
  search,
};
