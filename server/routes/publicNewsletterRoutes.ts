import { blogSubdomainSchema } from '@shared/blogAddress';
import { Router, type RequestHandler } from 'express';
import { db } from '../db';
import { sql, eq, and, desc, isNotNull } from 'drizzle-orm';
import { newsletters, tenants } from '@shared/schema';
import rateLimit from 'express-rate-limit';
import { sanitizeEmailHtml } from './email/emailUtils';
import { authenticateToken, requireTenant, requirePermission } from '../middleware/auth-middleware';
import { getBrandingForTenant } from '../utils/tenantBranding';

export const publicNewsletterRoutes = Router();

const publicNewsletterRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' },
});

publicNewsletterRoutes.use(publicNewsletterRateLimiter);

/**
 * GET /api/public/newsletters/preview/:tenantSlug/:newsletterId
 * Preview route — requires authentication and tenant membership to prevent
 * unauthorized access to draft/unpublished newsletters.
 */
publicNewsletterRoutes.get('/preview/:tenantSlug/:newsletterId', authenticateToken, requireTenant, requirePermission('newsletters.view'), async (req: any, res) => {
  try {
    const { tenantSlug, newsletterId } = req.params;

    const tenant = await db.query.tenants.findFirst({
      where: and(eq(tenants.slug, tenantSlug), eq(tenants.isActive, true)),
    });

    if (!tenant) {
      return res.status(404).json({ message: 'Publication not found' });
    }

    if (tenant.id !== req.user.tenantId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const newsletter = await db.query.newsletters.findFirst({
      where: and(
        eq(newsletters.id, newsletterId),
        eq(newsletters.tenantId, tenant.id),
        sql`${newsletters.deletedAt} IS NULL`,
      ),
    });

    if (!newsletter) {
      return res.status(404).json({ message: 'Newsletter not found' });
    }

    const branding = await getBrandingForTenant(tenant.id, tenant.name);

    const sanitizedContent = newsletter.content ? sanitizeEmailHtml(newsletter.content) : '';

    res.json({
      tenant: {
        name: tenant.name,
        slug: tenant.slug,
      },
      branding,
      newsletter: {
        id: newsletter.id,
        title: newsletter.title,
        subject: newsletter.subject,
        content: sanitizedContent,
        webSlug: newsletter.webSlug,
        publishedAt: newsletter.publishedAt,
        createdAt: newsletter.createdAt,
        preview: true,
      },
    });
  } catch (error) {
    console.error('[Public Newsletter] Error fetching preview newsletter:', error);
    res.status(500).json({ message: 'Failed to load newsletter preview' });
  }
});

// Hostnames and legacy slugs are independent namespaces. Never fall back to
// the (often email-derived) slug when a blog name has not been claimed.
function findPublication(params: Record<string, string>) {
  const { blogName, tenantSlug } = params;
  if (blogName !== undefined && !blogSubdomainSchema.safeParse(blogName).success) return;
  return db.query.tenants.findFirst({
    columns: { id: true, name: true, slug: true },
    where: and(eq(tenants.isActive, true), blogName === undefined
      ? eq(tenants.slug, tenantSlug) : eq(tenants.blogSubdomain, blogName)),
  });
}

function publishedFor(tenantId: string) {
  return and(
    eq(newsletters.tenantId, tenantId),
    eq(newsletters.publishToBlog, true),
    eq(newsletters.status, "sent"),
    isNotNull(newsletters.webSlug),
    sql`${newsletters.publishedAt} <= now()`,
    sql`${newsletters.deletedAt} IS NULL`,
  );
}

/**
 * GET /api/public/newsletters/:tenantSlug
 * Returns the tenant branding info + list of published newsletters for the blog page.
 */
const archive: RequestHandler = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 12));
    const offset = (page - 1) * limit;

    const tenant = await findPublication(req.params);

    if (!tenant) {
      return res.status(404).json({ message: 'Publication not found' });
    }

    const branding = await getBrandingForTenant(tenant.id, tenant.name);

    // Fetch published newsletters (only those with publishedAt set, not soft-deleted)
    const publishedNewsletters = await db
      .select({
        id: newsletters.id,
        title: newsletters.title,
        subject: newsletters.subject,
        webSlug: newsletters.webSlug,
        publishedAt: newsletters.publishedAt,
        createdAt: newsletters.createdAt,
      })
      .from(newsletters)
      .where(publishedFor(tenant.id))
      .orderBy(desc(newsletters.publishedAt))
      .limit(limit)
      .offset(offset);

    // Get total count for pagination
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(newsletters)
      .where(publishedFor(tenant.id));

    res.json({
      tenant: {
        name: tenant.name,
        slug: req.params.blogName ?? tenant.slug,
      },
      branding,
      newsletters: publishedNewsletters,
      pagination: {
        page,
        limit,
        total: count,
        totalPages: Math.ceil(count / limit),
      },
    });
  } catch (error) {
    console.error('[Public Newsletter] Error fetching tenant newsletters:', error);
    res.status(500).json({ message: 'Failed to load newsletters' });
  }
};

/**
 * GET /api/public/newsletters/:tenantSlug/:webSlug
 * Returns a single published newsletter with full HTML content for web viewing.
 */
const issue: RequestHandler = async (req, res) => {
  try {
    const { webSlug } = req.params;

    const tenant = await findPublication(req.params);

    if (!tenant) {
      return res.status(404).json({ message: 'Publication not found' });
    }

    // Fetch the specific newsletter
    const newsletter = await db.query.newsletters.findFirst({
      where: and(publishedFor(tenant.id), eq(newsletters.webSlug, webSlug)),
    });

    if (!newsletter) {
      return res.status(404).json({ message: 'Newsletter not found' });
    }

    const branding = await getBrandingForTenant(tenant.id, tenant.name);

    const sanitizedContent = newsletter.content ? sanitizeEmailHtml(newsletter.content) : '';

    res.json({
      tenant: {
        name: tenant.name,
        slug: req.params.blogName ?? tenant.slug,
      },
      branding,
      newsletter: {
        id: newsletter.id,
        title: newsletter.title,
        subject: newsletter.subject,
        content: sanitizedContent,
        webSlug: newsletter.webSlug,
        publishedAt: newsletter.publishedAt,
        createdAt: newsletter.createdAt,
      },
    });
  } catch (error) {
    console.error('[Public Newsletter] Error fetching newsletter:', error);
    res.status(500).json({ message: 'Failed to load newsletter' });
  }
};

publicNewsletterRoutes.get("/:tenantSlug", archive);
publicNewsletterRoutes.get("/:tenantSlug/:webSlug", issue);

// This router is the entire API surface used by the wildcard Worker.
export const publicBlogRoutes = Router();
publicBlogRoutes.use(publicNewsletterRateLimiter);
publicBlogRoutes.get("/:blogName", archive);
publicBlogRoutes.get("/:blogName/:webSlug", issue);
