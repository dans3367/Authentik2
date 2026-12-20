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
