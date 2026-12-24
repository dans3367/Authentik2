import { previewFormPromotion, readCodes } from '../../shared/formPromotion.server';
import { Router } from 'express';
import { db } from '../db';
import { eq, sql } from 'drizzle-orm';
import { authenticateToken, requireTenant, requirePermission } from '../middleware/auth-middleware';
import {
  promotions,
  tenants,
  createPromotionSchema,
  updatePromotionSchema
} from '@shared/schema';
import { sanitizeString } from '../utils/sanitization';
import { renderPromotionEmailWrapper } from '@shared/promotionTypeTheme';
import { getPromotionTermsUrl, hasPromotionTerms } from '../utils/promotionTerms';
import { cleanNewsletterHtml } from '../utils/newsletterHtml';
import { promotionAvailable, storage } from '../storage';

export const promotionRoutes = Router();

async function getTenantSlug(tenantId: string): Promise<string | null> {
  const row = await db.query.tenants.findFirst({
    where: eq(tenants.id, tenantId),
    columns: { slug: true },
  });
  return row?.slug ?? null;
}

// Get all promotions
promotionRoutes.get("/", authenticateToken, requireTenant, requirePermission('promotions.view'), async (req: any, res) => {
  try {
    const { page = 1, limit = 50, search, type, isActive } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = sql`${promotions.tenantId} = ${req.user.tenantId}`;

    if (search) {
      const sanitizedSearch = sanitizeString(search as string);
      whereClause = sql`${whereClause} AND (
        ${promotions.title} ILIKE ${`%${sanitizedSearch}%`} OR
        ${promotions.description} ILIKE ${`%${sanitizedSearch}%`}
      )`;
    }

    if (type) {
      whereClause = sql`${whereClause} AND ${promotions.type} = ${type}`;
    }

    if (isActive !== undefined) {
      whereClause = sql`${whereClause} AND ${promotions.isActive} = ${isActive === 'true'}`;
    }

    const available = req.query.available === 'true';
    const includeScheduled = req.query.includeScheduled === 'true';
    if (available) whereClause = sql`${whereClause} AND ${promotionAvailable(new Date(), includeScheduled)}`;

    const tenantPromotions = await db.query.promotions.findMany({
      where: whereClause,
      orderBy: sql`${promotions.createdAt} DESC`,
      limit: Number(limit),
      offset,
    });

    const totalCount = await db.select({
      count: sql<number>`count(*)`,
    }).from(promotions).where(whereClause);

    const tenantSlug = await getTenantSlug(req.user.tenantId);

    res.json({
      promotions: tenantPromotions.map(promotion => available
        ? { id: promotion.id, title: promotion.title, type: promotion.type,
            validFrom: includeScheduled ? promotion.validFrom : undefined,
            remaining: promotion.maxUses === null ? null : promotion.maxUses - (promotion.usageCount ?? 0) }
        : { ...promotion, promotionalCodes: readCodes(promotion.promotionalCodes) }),
      tenantSlug,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: totalCount[0].count,
        pages: Math.ceil(totalCount[0].count / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get promotions error:', error);
    res.status(500).json({ message: 'Failed to get offers' });
  }
});

// Get promotion stats
promotionRoutes.get("/stats", authenticateToken, requireTenant, requirePermission('promotions.view'), async (req: any, res) => {
  try {
    const stats = await storage.getPromotionStats(req.user.tenantId);
    res.json(stats);
  } catch (error) {
    console.error('Get promotion stats error:', error);
    res.status(500).json({ message: 'Failed to get offer statistics' });
  }
});

// Get specific promotion
promotionRoutes.get("/:id", authenticateToken, requireTenant, requirePermission('promotions.view'), async (req: any, res) => {
  try {
    const { id } = req.params;

    const promotion = await storage.getPromotion(id, req.user.tenantId);

    if (!promotion) {
      return res.status(404).json({ message: 'Offer not found' });
    }

    if (req.query.formPreview === 'true') return res.json(previewFormPromotion(promotion));

    const tenantSlug = await getTenantSlug(req.user.tenantId);
    res.json({ ...promotion, tenantSlug });
  } catch (error) {
    console.error('Get promotion error:', error);
    res.status(500).json({ message: 'Failed to get offer' });
  }
});

// Create promotion
promotionRoutes.post("/", authenticateToken, requireTenant, requirePermission('promotions.create'), async (req: any, res) => {
  try {
    const validatedData = createPromotionSchema.parse(req.body);

    const promotion = await storage.createPromotion(
      validatedData,
      req.user.id,
      req.user.tenantId
    );

    res.status(201).json({
      message: 'Offer created successfully',
      promotion,
    });
  } catch (error: any) {
    console.error('Create promotion error:', error);
    
    if (error.name === 'ZodError') {
      return res.status(400).json({
        message: 'Invalid input data',
        errors: error.errors,
      });
    }

    res.status(500).json({ message: 'Failed to create offer' });
  }
});

// Update promotion
promotionRoutes.patch("/:id", authenticateToken, requireTenant, requirePermission('promotions.manage'), async (req: any, res) => {
  try {
    const { id } = req.params;
    const validatedData = updatePromotionSchema.parse(req.body);

    const existingPromotion = await storage.getPromotion(id, req.user.tenantId);
    if (!existingPromotion) {
      return res.status(404).json({ message: 'Offer not found' });
    }

    const start = validatedData.validFrom === undefined ? existingPromotion.validFrom : validatedData.validFrom;
    const end = validatedData.validTo === undefined ? existingPromotion.validTo : validatedData.validTo;
    if (start && end && start > end) {
      return res.status(400).json({ message: 'End date must be on or after the start date' });
    }

    const updatedPromotion = await storage.updatePromotion(
      id,
      validatedData,
      req.user.tenantId
    );

    if (!updatedPromotion) {
      return res.status(404).json({ message: 'Offer not found' });
    }

    res.json({
      message: 'Offer updated successfully',
      promotion: updatedPromotion,
    });
  } catch (error: any) {
    console.error('Update promotion error:', error);
    
    if (error.name === 'ZodError') {
      return res.status(400).json({
        message: 'Invalid input data',
        errors: error.errors,
      });
    }

    res.status(500).json({ message: 'Failed to update offer' });
  }
});

// Delete promotion
promotionRoutes.delete("/:id", authenticateToken, requireTenant, requirePermission('promotions.manage'), async (req: any, res) => {
  try {
    const { id } = req.params;

    const existingPromotion = await storage.getPromotion(id, req.user.tenantId);
    if (!existingPromotion) {
      return res.status(404).json({ message: 'Offer not found' });
    }

    await storage.deletePromotion(id, req.user.tenantId);

    res.json({ message: 'Offer deleted successfully' });
  } catch (error) {
    console.error('Delete promotion error:', error);
    res.status(500).json({ message: 'Failed to delete offer' });
  }
});

// Increment promotion usage (called when promotion is used in campaigns)
promotionRoutes.post("/:id/use", authenticateToken, requireTenant, requirePermission('promotions.manage'), async (req: any, res) => {
  try {
    const { id } = req.params;

    const tenantSlug = await getTenantSlug(req.user.tenantId);
    const offer = await storage.incrementPromotionUsage(id, req.user.tenantId);
    if (!offer) return res.status(409).json({ message: 'Offer is no longer available' });

    // Only a single shared code belongs in a public message.
    const codes = readCodes(offer.promotionalCodes);
    const html = renderPromotionEmailWrapper({
      title: offer.title, type: offer.type, description: offer.description,
      contentHtml: cleanNewsletterHtml(offer.content),
      code: codes.length === 1 ? codes[0] : undefined,
      termsUrl: tenantSlug && hasPromotionTerms(offer) ? getPromotionTermsUrl(tenantSlug, id) : null,
    });
    res.json({ message: 'Offer usage recorded', promotion: { title: offer.title, html } });
  } catch (error) {
    console.error('Increment promotion usage error:', error);
    res.status(500).json({ message: 'Failed to record offer usage' });
  }
});
