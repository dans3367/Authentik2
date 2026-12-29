import { ImageQuotaError } from '../services/imageStorage';
import { Router } from 'express'
import { nanoid } from 'nanoid'
import sharp from 'sharp'
import { authenticateToken, requirePermission, requireTenant } from '../middleware/auth-middleware'
import { selectNewsletterPhoto, stockPhotoId } from '../services/imageProviders/photoSearch'
import { searchStockImages } from './stockSearch'
import { avatarUpload } from '../middleware/upload'
import { uploadToR2 } from '../config/r2'
import { deleteGeneratedImage, downloadGeneratedImage, imageLibraryScope, listGeneratedImages } from '../services/newsletterImageLibrary'
import type { ShopFilteredRequest } from '../middleware/shop-filter'

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export const newsletterImageRoutes = Router()

const choosePhoto = [authenticateToken, requireTenant, requirePermission('newsletters.create')]
newsletterImageRoutes.get('/generated', ...choosePhoto, async (req: ShopFilteredRequest, res) => {
  const cursor = req.query.cursor
  if (cursor !== undefined && (typeof cursor !== 'string' || !cursor || cursor.length > 4096)) {
    return res.status(400).json({ message: 'Invalid image history page.' })
  }
  try {
    const page = await listGeneratedImages(imageLibraryScope(req), cursor)
    res.set('Cache-Control', 'private, no-store').json(page)
  } catch {
    res.status(503).json({ message: 'Could not load generated images.' })
  }
})

newsletterImageRoutes.delete('/generated/:name', ...choosePhoto, async (req: ShopFilteredRequest, res) => {
  try {
    const deleted = await deleteGeneratedImage(imageLibraryScope(req), req.params.name)
    res.sendStatus(deleted ? 204 : 404)
  } catch {
    res.status(503).json({ message: 'Could not delete the image.' })
  }
})

newsletterImageRoutes.get('/generated/:name/download', ...choosePhoto, async (req: ShopFilteredRequest, res) => {
  try {
    const image = await downloadGeneratedImage(imageLibraryScope(req), req.params.name)
    if (!image) return res.sendStatus(404)
    res.set('Cache-Control', 'private, no-store').attachment('promo.' + image.extension).type(image.contentType).send(image.data)
  } catch (error) {
    if (error instanceof Error && error.name === 'NoSuchKey') return res.sendStatus(404)
    res.status(503).json({ message: 'Could not download the image.' })
  }
})

newsletterImageRoutes.get('/stock/search', ...choosePhoto, searchStockImages)
newsletterImageRoutes.post('/stock', ...choosePhoto, async (req: ShopFilteredRequest, res) => {
  const id = req.body?.photoId
  if (typeof id !== 'string' || !stockPhotoId.test(id)) {
    return res.status(400).json({ message: 'Choose a stock photo.' })
  }
  try {
    const { url, alt, attribution } = await selectNewsletterPhoto(id, req.user!.tenantId)
    res.json({ url, attribution, alt: alt.trim().slice(0, 500) })
  } catch (error) {
    if (error instanceof ImageQuotaError) return error.respond(res);
    res.status(502).json({ message: 'Could not load this photo. Try another image.' })
  }
})

// Upload inline image for newsletter rich-text content
newsletterImageRoutes.post(
  '/upload',
  authenticateToken,
  requireTenant,
  requirePermission('newsletters.create'),
  avatarUpload,
  async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded' })
      }

      const file = req.file
      const fileExtension = MIME_TO_EXT[file.mimetype] || 'jpg'
      const fileName = `${nanoid()}.${fileExtension}`
      const fullKey = `newsletter-images/${req.user.tenantId}/${fileName}`

      const imageUrl = await uploadToR2(req.user.tenantId, fullKey, file.buffer, file.mimetype)

      res.json({ success: true, url: imageUrl })
    } catch (error) {
      if (error instanceof ImageQuotaError) return error.respond(res);
      console.error('[Newsletter Image Upload] Error:', error)
      res.status(500).json({ success: false, message: 'Failed to upload image' })
    }
  },
)

// 2x the largest UI size (X-Large = 160px) for crisp rendering on retina displays
const LOGO_TARGET_HEIGHT = 320

// Upload and resize a logo image for email headers
newsletterImageRoutes.post(
  '/upload-logo',
  authenticateToken,
  requireTenant,
  requirePermission(['emails.manage_design', 'newsletters.create']),
  avatarUpload,
  async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded' })
      }

      const file = req.file

      // Resize to Large height (128px), preserving aspect ratio, output as PNG for transparency support
      const resizedBuffer = await sharp(file.buffer)
        .resize({ height: LOGO_TARGET_HEIGHT, withoutEnlargement: true })
        .png({ quality: 90 })
        .toBuffer()

      const fileName = `${nanoid()}.png`
      const fullKey = `newsletter-logos/${req.user.tenantId}/${fileName}`

      const imageUrl = await uploadToR2(req.user.tenantId, fullKey, resizedBuffer, 'image/png')

      res.json({ success: true, url: imageUrl })
    } catch (error) {
      if (error instanceof ImageQuotaError) return error.respond(res);
      console.error('[Newsletter Logo Upload] Error:', error)
      res.status(500).json({ success: false, message: 'Failed to upload logo' })
    }
  },
)
