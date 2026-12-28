export type Provider = 'pexels' | 'pixabay';

export interface ImageCandidate {
  provider: Provider;
  id: string;
  url: string;
  thumbUrl: string;
  alt: string;
  attribution: { name: string; profileUrl: string };
}

export interface StockImageProvider {
  name: Provider;
  isConfigured(): boolean;
  delay(): number;
  search(query: string, page: number, perPage: number): Promise<{ results: ImageCandidate[]; totalPages: number }>;
  lookup(id: string): Promise<ImageCandidate>;
}

export class PhotoSearchError extends Error {
  constructor(readonly reason: 'rateLimited' | 'configuration' | 'unavailable') {
    super(`Photo search failed: ${reason}`);
  }
}
