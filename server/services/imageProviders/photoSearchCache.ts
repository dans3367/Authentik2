import type { ImageCandidate } from './index';

// Share in-flight queries and public results, never a user's photo selections.
// Changing credentials invalidates the cache. Failures can be retried.
export function photoSearchCache<T>(ttlMs: number) {
  const entries = new Map<string, { expires: number; results: Promise<T> }>();
  let activeKey: string | undefined;
  return (key: string, query: string, search: () => Promise<T>) => {
    if (activeKey !== key) {
      entries.clear();
      activeKey = key;
    }
    const term = query.toLowerCase().trim().replace(/\s+/g, ' ');
    const cached = entries.get(term);
    if (cached && cached.expires > Date.now()) return cached.results;
    if (entries.size >= 200) entries.delete(entries.keys().next().value!);
    const results = search();
    entries.set(term, { expires: Date.now() + ttlMs, results });
    results.catch(() => {
      if (entries.get(term)?.results === results) entries.delete(term);
    });
    return results;
  };
}

// Index validated metadata by ID so a selection can still be downloaded
// after the last search used up the API quota. Never cache image bytes here.
export function photoCatalog() {
  const byId = photoSearchCache<ImageCandidate>(24 * 60 * 60_000);
  return {
    remember(token: string, photos: ImageCandidate[]) {
      for (const photo of photos) void byId(token, photo.id, async () => photo);
    },
    lookup: byId,
  };
}
