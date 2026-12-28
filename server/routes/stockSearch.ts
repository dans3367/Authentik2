import type { Request, Response } from 'express'
import { searchStockPhotos, PhotoSearchError } from '../services/imageProviders/photoSearch'

// Only the server contacts the search APIs with the provider keys.
export async function searchStockImages(req: Request, res: Response) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : ''
  if (!q) return res.status(400).json({ success: false, message: 'Search term is required' })
  try {
    const page = Math.max(1, Math.min(1000, Number.parseInt(String(req.query.page ?? '1'), 10) || 1))
    const { results, totalPages } = await searchStockPhotos(q, page)
    res.json({ success: true, results, page, totalPages })
  } catch (error) {
    if (error instanceof PhotoSearchError && error.reason === 'rateLimited') {
      return res.status(429).json({ success: false, message: 'Photo search is busy. Please try again later.' })
    }
    if (error instanceof PhotoSearchError && error.reason === 'configuration') return res.status(503).json({ success: false, message: 'Photo search is not configured' })
    res.status(502).json({ success: false, message: 'Photo search failed' })
  }
}
