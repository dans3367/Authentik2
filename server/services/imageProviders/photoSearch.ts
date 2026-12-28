import { PhotoSearchError, type ImageCandidate } from './index';
import { pexelsProvider } from './pexelsProvider';
import { pixabayProvider } from './pixabayProvider';
import { downloadPhoto, stockPhoto } from './stockPhoto';

export { PhotoSearchError };
const providers = [pexelsProvider, pixabayProvider];
export const photosConfigured = () => providers.some(p => p.isConfigured());
export const stockPhotoId = /^(pexels|pixabay):([1-9]\d{0,14})$/;

export function newsletterSearchDelay() {
  const delays = providers.map(p => p.delay()).filter(ms => ms > 0);
  return delays.length ? Math.min(...delays) : 0;
}

// Interleave by rank. Each provider owns its page, cache and rate-limit
// window, so one can continue when the other is unavailable or out of photos.
async function combined(query: string, page: number, count: number) {
  const active = providers.filter(p => p.isConfigured());
  if (!active.length) throw new PhotoSearchError('configuration');
  const perPage = Math.ceil(count / active.length);
  const responses = await Promise.allSettled(active.map(p => p.search(query.trim().replace(/\s+/g, ' '), page, perPage)));
  const pages = responses.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  const results: ImageCandidate[] = [];
  for (let i = 0; i < perPage; i++) {
    for (const { results: photos } of pages) if (photos[i]) results.push(photos[i]);
  }
  if (!results.length && responses.some(r => r.status === 'rejected')) {
    if (newsletterSearchDelay()) throw new PhotoSearchError('rateLimited');
    if (responses.every(r => r.status === 'rejected' && r.reason instanceof PhotoSearchError && r.reason.reason === 'configuration')) {
      throw new PhotoSearchError('configuration');
    }
    throw new PhotoSearchError('unavailable');
  }
  return { results, totalPages: Math.max(0, ...pages.map(p => p.totalPages)) };
}

export async function searchStockPhotos(query: string, page = 1) {
  const { results, totalPages } = await combined(query, page, 18);
  return { totalPages, results: results.map(photo => ({ ...photo, id: `${photo.provider}:${photo.id}` })) };
}

async function lookup(selection: string) {
  const match = stockPhotoId.exec(selection);
  const provider = providers.find(p => p.name === match?.[1]);
  if (!match || !provider) throw new Error('Invalid photo id');
  return provider.lookup(match[2]);
}

export async function downloadStockPhoto(selection: string) {
  const photo = await lookup(selection);
  return { buffer: await downloadPhoto(photo), photo };
}

export async function selectNewsletterPhoto(selection: string, tenantId: string) {
  const photo = await lookup(selection);
  const copy = stockPhoto(tenantId, photo);
  await copy.prepare();
  return { url: copy.url, alt: photo.alt, attribution: photo.attribution };
}

export async function newsletterPhotoChoices(query: string, tenantId?: string) {
  if (!tenantId) throw new PhotoSearchError('configuration');
  const { results } = await combined(query, 1, 12);
  return results.map(photo => ({ ...photo, ...stockPhoto(tenantId, photo) }));
}
