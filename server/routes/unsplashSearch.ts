import type { Request, Response } from 'express'
import { searchUnsplash, unsplashProvider } from '../services/imageProviders/unsplashProvider'

// Search Unsplash for cover photos. The access key stays on the server.
export async function searchUnsplashPhotos(req: Request, res: Response) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : ''
  if (!q) return res.status(400).json({ success: false, message: 'Search term is required' })
  if (!unsplashProvider.isConfigured()) {
    return res.status(503).json({ success: false, message: 'Unsplash is not configured' })
  }
  try {
    const page = Number.parseInt(String(req.query.page ?? '1'), 10) || 1
    const { results, totalPages } = await searchUnsplash(q, { page, perPage: 18 })
    res.json({ success: true, results, page, totalPages })
  } catch (error) {
    console.error('📸 [Unsplash] Search failed:', error)
    res.status(502).json({ success: false, message: 'Unsplash search failed' })
  }
}
