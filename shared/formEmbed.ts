// Only exact HTTPS origins are safe to interpolate into frame-ancestors.
// Reject paths, wildcard hosts, userinfo and CSP punctuation before URL parsing.
export function parseStoredEmbedOrigins(values: unknown): string[] | null {
  if (!Array.isArray(values)) return null;
  const origins = new Set<string>();
  for (const value of values) {
    if (typeof value !== 'string' || value.length > 270 ||
        !/^https:\/\/[a-z0-9.-]+(?::\d{1,5})?\/?$/i.test(value)) return null;
    try {
      const url = new URL(value);
      if (url.port === '0' || url.hostname.length > 253 ||
          url.hostname.split('.').some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
      origins.add(url.origin);
    } catch {
      return null;
    }
  }
  return [...origins];
}

// Merging previously approved lists can produce more than ten sites.
// Keep those embeds working, but enforce the existing limit on every save.
export function parseEmbedOrigins(values: unknown): string[] | null {
  return Array.isArray(values) && values.length <= 10 ? parseStoredEmbedOrigins(values) : null;
}
