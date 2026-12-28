import { stockPhoto } from "./stockPhoto";
import { photoSearchCache } from './photoSearchCache';
import type { ImageCandidate, StockImageProvider } from './index';

interface UnsplashPhoto {
  id: string;
  alt_description: string | null;
  description: string | null;
  urls: { raw: string; regular: string; small: string; thumb: string };
  links: { download_location: string };
  user: { name: string; links: { html: string } };
}

interface UnsplashSearchResponse {
  results: UnsplashPhoto[];
  total: number;
  total_pages: number;
}

function accessKey(): string | undefined {
  return process.env.UNSPLASH_ACCESS_KEY?.trim();
}

export class UnsplashSearchError extends Error {
  constructor(readonly reason: 'rateLimited' | 'configuration' | 'unavailable', status?: number) {
    super(`Unsplash search failed: ${status ?? reason}`);
  }
}

function headers(key: string) {
  return { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' };
}

function candidate(photo: UnsplashPhoto, query: string): ImageCandidate {
  return {
    provider: 'unsplash',
    id: photo.id,
    url: photo.urls.regular,
    thumbUrl: photo.urls.small,
    alt: photo.alt_description || photo.description || query,
    attribution: {
      name: photo.user.name,
      profileUrl: photo.user.links.html,
    },
  };
}

async function searchPhotos(query: string, options: { page?: number; perPage?: number } = {}) {
  const key = accessKey();
  if (!key) return { results: [] as UnsplashPhoto[], totalPages: 0 };

  const params = new URLSearchParams({
    query,
    page: String(Math.max(1, Math.min(options.page ?? 1, 100))),
    per_page: String(Math.max(1, Math.min(options.perPage ?? 12, 30))),
    orientation: 'landscape',
    content_filter: 'high',
  });

  const response = await fetch(`https://api.unsplash.com/search/photos?${params.toString()}`, {
    headers: headers(key),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const limited = response.status === 429 ||
      (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0');
    throw new UnsplashSearchError(limited ? 'rateLimited' :
      response.status === 401 || response.status === 403 ? 'configuration' : 'unavailable', response.status);
  }

  const data = (await response.json()) as UnsplashSearchResponse;
  return { results: data.results, totalPages: data.total_pages };
}

export async function searchUnsplash(query: string, options: { page?: number; perPage?: number } = {}) {
  const { results, totalPages } = await searchPhotos(query, options);
  return { results: results.map(photo => candidate(photo, query)), totalPages };
}

const newsletterSearch = photoSearchCache<UnsplashPhoto[]>(60 * 60_000);
let limitedKey: string | undefined;
let limitedUntil = 0;

export function newsletterSearchDelay() {
  return limitedKey === accessKey() ? Math.max(0, limitedUntil - Date.now()) : 0;
}

export async function newsletterPhotoChoices(query: string, tenantId?: string) {
  const key = accessKey();
  if (!key) throw new UnsplashSearchError('configuration');
  const results = await newsletterSearch(key, query, async () => {
    if (newsletterSearchDelay()) throw new UnsplashSearchError('rateLimited');
    try {
      return (await searchPhotos(query, { perPage: 12 })).results;
    } catch (error) {
      if (error instanceof UnsplashSearchError && error.reason === 'rateLimited') {
        limitedKey = key;
        limitedUntil = Date.now() + 60_000;
      }
      throw error;
    }
  });
  return results.flatMap(photo => {
    const item = candidate(photo, query);
    if (!item.attribution.profileUrl?.startsWith('https://unsplash.com/@')) return [];
    if (!item.url.startsWith('https://images.unsplash.com/') || !/^[\w-]{1,64}$/.test(photo.id)) return [];
    const copy = tenantId ? stockPhoto(tenantId, 'unsplash', photo.id, item.url) : undefined;
    const profileUrl = new URL(item.attribution.profileUrl);
    profileUrl.searchParams.set('utm_source', 'authentik');
    profileUrl.searchParams.set('utm_medium', 'referral');
    return [{
      ...item,
      attribution: { ...item.attribution, profileUrl: profileUrl.href },
      url: copy?.url ?? item.url,
      async prepare() {
        await copy?.prepare();
        registerDownload(photo.links?.download_location);
      },
    }];
  });
}

function registerDownload(location: string) {
  const key = accessKey();
  if (!key || !location?.startsWith("https://api.unsplash.com/")) return;
  fetch(location, { headers: headers(key), redirect: "error", signal: AbortSignal.timeout(10_000) }).catch(() => {});
}

async function lookupPhoto(id: string) {
  const key = accessKey();
  if (!key) throw new Error('Unsplash is not configured');
  if (!/^[\w-]{1,64}$/.test(id)) throw new Error('Invalid photo id');

  const meta = await fetch(`https://api.unsplash.com/photos/${encodeURIComponent(id)}`, {
    headers: headers(key),
    signal: AbortSignal.timeout(10_000),
  });
  if (!meta.ok) throw new Error(`Unsplash photo lookup failed: ${meta.status}`);
  return await meta.json() as UnsplashPhoto;
}

// Newsletter drafts use the hosted image, just like AI-selected photos.
export async function selectNewsletterPhoto(id: string, tenantId: string) {
  const photo = await lookupPhoto(id);
  if (!photo.urls.regular.startsWith("https://images.unsplash.com/")) throw new Error("Unexpected Unsplash image host");
  const copy = stockPhoto(tenantId, 'unsplash', id, photo.urls.regular);
  await copy.prepare();
  registerDownload(photo.links.download_location);
  return { ...candidate(photo, ""), url: copy.url };
}

const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

/**
 * Download one photo by its Unsplash id, at the given width, as a JPEG.
 * Only the id comes from the client: the image address is read from the
 * Unsplash API, so a request can never make the server fetch another host.
 * Registers the download with Unsplash, as its API guidelines require.
 */
export async function downloadUnsplashPhoto(id: string, width: number) {
  const photo = await lookupPhoto(id);
  const src = new URL(photo.urls.raw);
  if (src.protocol !== 'https:' || src.hostname !== 'images.unsplash.com') {
    throw new Error('Unexpected Unsplash image host');
  }
  src.searchParams.set('w', String(width));
  src.searchParams.set('fm', 'jpg');
  src.searchParams.set('q', '90');
  src.searchParams.set('fit', 'max');

  const image = await fetch(src, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
  if (!image.ok || !image.headers.get('content-type')?.startsWith('image/')) {
    throw new Error(`Unsplash image download failed: ${image.status}`);
  }
  if (Number(image.headers.get('content-length') || 0) > MAX_PHOTO_BYTES) {
    throw new Error('Unsplash image is too large');
  }
  const buffer = Buffer.from(await image.arrayBuffer());
  if (buffer.length > MAX_PHOTO_BYTES) throw new Error('Unsplash image is too large');

  // Best effort: a failed download ping must not block the user's selection.
  registerDownload(photo.links.download_location);

  return { buffer, photo: candidate(photo, '') };
}

export const unsplashProvider: StockImageProvider = {
  name: 'unsplash',

  isConfigured() {
    return Boolean(accessKey());
  },

  async search(query: string, count: number): Promise<ImageCandidate[]> {
    const { results } = await searchUnsplash(query, { perPage: count });
    return results.slice(0, count);
  },
};
