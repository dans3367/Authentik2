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
  return process.env.UNSPLASH_ACCESS_KEY;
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
    throw new Error(`Unsplash search failed: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as UnsplashSearchResponse;
  return { results: data.results, totalPages: data.total_pages };
}

export async function searchUnsplash(query: string, options: { page?: number; perPage?: number } = {}) {
  const { results, totalPages } = await searchPhotos(query, options);
  return { results: results.map(photo => candidate(photo, query)), totalPages };
}

// Keep download locations server-side and register only photos actually selected.
export async function newsletterPhotoChoices(query: string) {
  const { results } = await searchPhotos(query, { perPage: 5 });
  return results.map(photo => ({
    ...candidate(photo, query),
    register: () => registerDownload(photo.links.download_location),
  }));
}

function registerDownload(location: string) {
  const key = accessKey();
  if (!key || !location?.startsWith("https://api.unsplash.com/")) return;
  fetch(location, { headers: headers(key), redirect: "error", signal: AbortSignal.timeout(10_000) }).catch(() => {});
}

const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

/**
 * Download one photo by its Unsplash id, at the given width, as a JPEG.
 * Only the id comes from the client: the image address is read from the
 * Unsplash API, so a request can never make the server fetch another host.
 * Registers the download with Unsplash, as its API guidelines require.
 */
export async function downloadUnsplashPhoto(id: string, width: number) {
  const key = accessKey();
  if (!key) throw new Error('Unsplash is not configured');
  if (!/^[\w-]{1,64}$/.test(id)) throw new Error('Invalid photo id');

  const meta = await fetch(`https://api.unsplash.com/photos/${encodeURIComponent(id)}`, {
    headers: headers(key),
    signal: AbortSignal.timeout(10_000),
  });
  if (!meta.ok) throw new Error(`Unsplash photo lookup failed: ${meta.status}`);
  const photo = (await meta.json()) as UnsplashPhoto;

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
