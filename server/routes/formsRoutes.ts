import { parseAppearance } from '@shared/form-themes/appearance';
import { formPromotions, publicFormData } from '../../shared/formPromotion.server.js';
import { companyBranding } from '../services/companyLogos';
import { starterStatus } from '../workers/InitialSetupWorker';
import { startDrafts } from './starterDrafts';
import { Router, Request, Response, NextFunction } from 'express';
import { db } from '../db';
import { promotionAvailable, storage } from '../storage';
import { sql, eq, and, gte, max } from 'drizzle-orm';
import { forms, formEmbedSettings, formResponses, emailContacts, promotions, unsubscribeTokens, templates, tenants } from '@shared/schema';
import crypto from 'crypto';
import { EmailService } from '../emailService';
import { customerEmailSender } from '@shared/customerEmailSender';
import { authenticateToken, requireRole, requireTenant, requirePermission, requestPermissions, type AuthRequest } from '../middleware/auth-middleware';
import { sanitizeString } from '../utils/sanitization';
import { summarizeAnswers, type ResponseField, type ResponseSummary } from '@shared/formResponses';
import { customSuccessMessage } from '../../shared/formSuccess';
import { wrapNewsletterContent } from '../utils/newsletterEmailWrapper';
import { replaceEmailPlaceholders } from '../utils/emailPlaceholders';
import { appendPromotionTermsLink, designedPromotionEmail } from '../utils/promotionTerms';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { verifyTurnstileToken } from '../utils/turnstile';
import { getDefaultShopId, resolveShopId } from '../utils/defaultShop';
import { isPhotoStyle, parseHeaderFrame, parsePhotoIcon, parseStickers } from '@shared/form-themes';
import { FormHeaderError, formHeaderKey, planFormHeader, prepareFormImage } from '../lib/formHeader';
import { deleteFromR2 } from '../config/r2';
import { formGenerationSchema } from '@shared/aiForm';
import { editorContext } from '../services/editorContext';
import { aiGatewayApiKey } from '../utils/aiGateway';
import { generateFormDraft } from '../utils/aiForm';
import type { ShopFilteredRequest } from '../middleware/shop-filter';
import { parseEmbedOrigins } from '@shared/formEmbed';
import { allowFormFrame, serveEmbedScript } from '../lib/formEmbed';
import { searchUnsplashPhotos } from './unsplashSearch';

export const formsRoutes = Router();

const emailService = new EmailService();

// Expose only the logo choices and company name to the public form and preview.
async function getFormBranding(tenantId: string) {
  try {
    return await companyBranding(tenantId);
  } catch {
    // Branding is optional. A lookup failure must not block a response.
    return { logoUrl: null, darkLogoUrl: null, companyName: null };
  }
}

function submissionOffers(form: { formData: string; tenantId: string }) {
  return formPromotions(form, (id, tenantId) => storage.incrementPromotionUsage(id, tenantId), async (id, tenantId) => {
    await db.update(promotions)
      .set({ usageCount: sql`greatest(${promotions.usageCount} - 1, 0)`, updatedAt: new Date() })
      .where(and(eq(promotions.id, id), eq(promotions.tenantId, tenantId)));
  });
}

async function sendPromotionEmail(
  promotion: typeof promotions.$inferSelect,
  form: { tenantId: string },
  recipientEmail: string,
  firstName?: string | null,
  lastName?: string | null,
) {
  // Fetch company name for placeholder replacement
  const companyName = (await getFormBranding(form.tenantId)).companyName || '';
  const contactInfo = { firstName, lastName, email: recipientEmail };

  // Replace placeholders in promotion content before wrapping
  const resolvedContent = replaceEmailPlaceholders(promotion.content, contactInfo, companyName);
  const resolvedTitle = replaceEmailPlaceholders(promotion.title, contactInfo, companyName);

  // Append "Terms and Conditions" link pointing to the blog-style terms page if configured
  const tenant = await db.query.tenants.findFirst({
    where: eq(tenants.id, form.tenantId),
    columns: { slug: true },
  });
  const contentWithTerms = designedPromotionEmail(promotion, tenant?.slug, contactInfo, companyName)
    ?? (tenant?.slug ? appendPromotionTermsLink(resolvedContent, promotion, tenant.slug) : resolvedContent);

  // Wrap promotion content in the tenant's branded email design
  let wrappedContent = await wrapNewsletterContent(form.tenantId, contentWithTerms);

  // Generate unsubscribe token for the contact
  let unsubscribeUrl: string | undefined;
  try {
    const contact = await db.query.emailContacts.findFirst({
      where: and(eq(emailContacts.tenantId, form.tenantId), eq(emailContacts.email, recipientEmail)),
      columns: { id: true },
    });
    if (contact) {
      let tokenRow = await db.query.unsubscribeTokens.findFirst({
        where: and(
          eq(unsubscribeTokens.tenantId, form.tenantId),
          eq(unsubscribeTokens.contactId, contact.id),
          sql`${unsubscribeTokens.usedAt} IS NULL`
        ),
      });
      if (!tokenRow) {
        const token = crypto.randomBytes(24).toString('base64url');
        const created = await db.insert(unsubscribeTokens).values({
          tenantId: form.tenantId,
          contactId: contact.id,
          token,
        }).returning();
        tokenRow = created[0];
      }
      if (tokenRow?.token) {
        const baseUrl = process.env.APP_URL || 'http://localhost:5002';
        unsubscribeUrl = `${baseUrl}/api/email/unsubscribe?token=${encodeURIComponent(tokenRow.token)}&type=marketing`;
        // Inject unsubscribe footer before closing </div></body>
        const unsubscribeBlock = `<div style="padding: 16px 24px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center;">
          <p style="margin: 0; font-size: 12px; color: #94a3b8;">
            Don't want to receive these emails? <a href="${unsubscribeUrl}" style="color: #64748b; text-decoration: underline;">Unsubscribe</a>
          </p>
        </div>`;
        wrappedContent = wrappedContent.replace(/(<\/div>\s*<\/body>)/i, `${unsubscribeBlock}$1`);
      }
    }
  } catch (tokenErr) {
    console.warn('[Promotion] Failed to generate unsubscribe token:', tokenErr);
  }

  // Send the promotion email
  await emailService.sendCustomEmail(
    recipientEmail,
    resolvedTitle,
    wrappedContent,
    {
      tenantId: form.tenantId,
      from: customerEmailSender('offer', companyName).from,
      text: promotion.description ? replaceEmailPlaceholders(promotion.description, contactInfo, companyName) : undefined,
      headers: unsubscribeUrl ? {
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      } : undefined,
    }
  );
}

// ─── Helper: Send template-based email on any form submission ────────────────
async function sendTemplateEmailIfEnabled(
  form: any,
  recipientEmail: string,
  firstName?: string | null,
  lastName?: string | null,
) {
  try {
    let formData: any;
    try {
      formData = typeof form.formData === 'string' ? JSON.parse(form.formData) : form.formData;
    } catch {
      return;
    }

    const settings = formData?.settings;
    if (!settings?.templateEmailEnabled || !settings?.templateId) return;

    // Fetch the template
    const template = await db.query.templates.findFirst({
      where: sql`${templates.id} = ${settings.templateId} AND ${templates.tenantId} = ${form.tenantId} AND ${templates.isActive} = true`,
    });

    if (!template) {
      console.warn(`[TemplateEmail] Template ${settings.templateId} not found or inactive for form ${form.id}`);
      return;
    }

    // Fetch company name for placeholder replacement
    const companyName = (await getFormBranding(form.tenantId)).companyName || '';
    const contactInfo = { firstName, lastName, email: recipientEmail };

    // Replace all placeholders in body and subject line
    const resolvedBody = replaceEmailPlaceholders(template.body || '', contactInfo, companyName);
    const resolvedSubject = replaceEmailPlaceholders(template.subjectLine, contactInfo, companyName);

    // Wrap in the tenant's branded email design
    const wrappedBody = await wrapNewsletterContent(form.tenantId, resolvedBody);

    // Build unsubscribe link if the contact exists
    let unsubscribeUrl: string | undefined;
    try {
      const contact = await db.query.emailContacts.findFirst({
        where: and(eq(emailContacts.tenantId, form.tenantId), eq(emailContacts.email, recipientEmail)),
        columns: { id: true },
      });
      if (contact) {
        let tokenRow = await db.query.unsubscribeTokens.findFirst({
          where: and(
            eq(unsubscribeTokens.tenantId, form.tenantId),
            eq(unsubscribeTokens.contactId, contact.id),
            sql`${unsubscribeTokens.usedAt} IS NULL`,
          ),
        });
        if (!tokenRow) {
          const token = crypto.randomBytes(24).toString('base64url');
          const created = await db.insert(unsubscribeTokens).values({
            tenantId: form.tenantId,
            contactId: contact.id,
            token,
          }).returning();
          tokenRow = created[0];
        }
        if (tokenRow?.token) {
          const baseUrl = process.env.APP_URL || 'http://localhost:5002';
          unsubscribeUrl = `${baseUrl}/api/email/unsubscribe?token=${encodeURIComponent(tokenRow.token)}&type=marketing`;
        }
      }
    } catch (tokenErr) {
      console.warn('[TemplateEmail] Failed to generate unsubscribe token:', tokenErr);
    }

    let finalBody = wrappedBody;
    if (unsubscribeUrl) {
      const footer = `<div style="padding:16px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
        <p style="margin:0;font-size:12px;color:#94a3b8;">Don't want to receive these emails? <a href="${unsubscribeUrl}" style="color:#64748b;text-decoration:underline;">Unsubscribe</a></p>
      </div>`;
      finalBody = finalBody.replace(/(<\/div>\s*<\/body>)/i, `${footer}$1`);
    }

    await emailService.sendCustomEmail(
      recipientEmail,
      resolvedSubject,
      finalBody,
      {
        tenantId: form.tenantId,
        text: template.preview ? replaceEmailPlaceholders(template.preview, contactInfo, companyName) : undefined,
        headers: unsubscribeUrl ? {
          'List-Unsubscribe': `<${unsubscribeUrl}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        } : undefined,
      },
    );

    // Increment template usage count
    await db.update(templates)
      .set({ usageCount: sql`${templates.usageCount} + 1`, lastUsed: new Date(), updatedAt: new Date() })
      .where(and(eq(templates.id, template.id), eq(templates.tenantId, form.tenantId)));

    console.log(`[TemplateEmail] Sent template "${template.name}" to ${recipientEmail} for form ${form.id}`);
  } catch (error) {
    console.error('[TemplateEmail] Failed to send template email:', error);
  }
}

// ─── Constants ───────────────────────────────────────────────────────────────
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_CATEGORIES = ['intake', 'survey', 'email-signup'] as const;
const MAX_PAGE_LIMIT = 100;
const MAX_RESPONSE_DATA_BYTES = 512 * 1024; // 512 KB per submission
const MIN_SUBMIT_TIME_MS = 2000; // Minimum 2 seconds between form load and submit

// ─── Rate limiter for public submission endpoint ──────────────────────────────
const publicSubmitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 60 minutes
  max: 3,
  message: { message: 'Too many form submissions from this IP, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── Zod schema for public form submission (includes bot protection fields) ──
const publicSubmitSchema = z.object({
  data: z.record(z.unknown()).refine(
    (val) => JSON.stringify(val).length <= MAX_RESPONSE_DATA_BYTES,
    { message: `Response data must not exceed ${MAX_RESPONSE_DATA_BYTES / 1024} KB` }
  ),
  _hp_email: z.string().optional(), // Honeypot field — must be empty
  _ft: z.number().optional(), // Form load timestamp for timing check
  _turnstile_token: z.string().optional(), // Cloudflare Turnstile CAPTCHA token
});

// ─── Middleware: validate :id is a UUID ───────────────────────────────────────
function validateUuidParam(req: Request, res: Response, next: NextFunction) {
  const { id } = req.params;
  if (!id || !UUID_REGEX.test(id)) {
    return res.status(400).json({ message: 'Invalid form ID format' });
  }
  next();
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function parsePagination(page: unknown, limit: unknown) {
  const p = Math.max(1, parseInt(String(page ?? 1), 10) || 1);
  const l = Math.min(MAX_PAGE_LIMIT, Math.max(1, parseInt(String(limit ?? 50), 10) || 50));
  return { page: p, limit: l, offset: (p - 1) * l };
}

function sanitizeFormData(formData: unknown): string | null {
  if (!formData) return null;
  // Ensure it is valid JSON; reject if not
  try {
    const parsed = typeof formData === 'string' ? JSON.parse(formData) : formData;
    // Recursively sanitize all string leaf values
    const sanitize = (obj: unknown): unknown => {
      if (typeof obj === 'string') return sanitizeString(obj) ?? '';
      if (Array.isArray(obj)) return obj.map(sanitize);
      if (obj !== null && typeof obj === 'object') {
        return Object.fromEntries(
          Object.entries(obj).map(([key, value]) => {
            // Preserve paragraphs only in the respondent's success message.
            if (obj === parsed?.settings && key === 'successMessage') {
              return [key, customSuccessMessage(value)];
            }
            return [key, sanitize(value)];
          })
        );
      }
      return obj;
    };
    return JSON.stringify(sanitize(parsed));
  } catch {
    return null;
  }
}

// A form keeps a live reference. Allow re-saving an unchanged link even
// when its promotion has since expired or been deleted.
async function validateSuccessPromotion(req: AuthRequest, data: string, formId?: string) {
  const id = JSON.parse(data)?.settings?.successPromotionId;
  if (id == null || id === '') return;
  if (typeof id !== 'string' || !UUID_REGEX.test(id)) return { status: 400, message: 'Invalid offer ID.' };
  const tenantId = req.user!.tenantId;
  if (formId) {
    const previous = await db.query.forms.findFirst({
      columns: { formData: true }, where: and(eq(forms.id, formId), eq(forms.tenantId, tenantId)),
    });
    if (previous && JSON.parse(previous.formData)?.settings?.successPromotionId === id) return;
  }
  const permissions = await requestPermissions(req);
  if (!permissions['promotions.view'] || !permissions['promotions.manage']) {
    return { status: 403, message: 'You do not have permission to use offers.' };
  }
  const offer = await db.query.promotions.findFirst({
    columns: { id: true },
    where: and(eq(promotions.id, id), eq(promotions.tenantId, tenantId), promotionAvailable(new Date(), true)),
  });
  if (!offer) return { status: 400, message: 'Choose an available offer or remove it from the success message.' };
}

function sanitizeTheme(theme: unknown): string | null {
  if (!theme) return null;
  if (theme === 'modern' || (typeof theme === 'string' && isPhotoStyle(theme))) return JSON.stringify({ id: theme });
  try {
    const parsed = typeof theme === 'string' ? JSON.parse(theme) : theme;
    if (typeof parsed !== 'object' || parsed === null) return null;
    // Only keep safe known keys
    const safe: Record<string, unknown> = {};
    if (typeof parsed.id === 'string') safe.id = sanitizeString(parsed.id) ?? '';
    if (typeof parsed.name === 'string') safe.name = sanitizeString(parsed.name) ?? '';
    if (parsed.customColors !== undefined) safe.customColors = parseAppearance(parsed.customColors) ?? null;
    const stickers = parseStickers(parsed);
    if (stickers.length) safe.stickers = stickers;
    if (safe.id === 'modern') safe.headerFrame = parseHeaderFrame(parsed.headerFrame);
    if (typeof safe.id === 'string' && isPhotoStyle(safe.id)) {
      safe.backgroundFrame = parseHeaderFrame(parsed.backgroundFrame);
      safe.icon = parsePhotoIcon(safe.id, parsed.icon);
    }
    return JSON.stringify(safe);
  } catch {
    return null;
  }
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// Get all forms for the user's company
formsRoutes.get("/", authenticateToken, requireTenant, requirePermission('forms.view'), async (req: any, res) => {
  try {
    const { page: rawPage, limit: rawLimit, search, published, category } = req.query;
    const { page, limit, offset } = parsePagination(rawPage, rawLimit);

    const starters = page === 1 ? await starterStatus(req.user.tenantId, "form", req.shopId) : null;
    let whereClause = sql`${forms.tenantId} = ${req.user.tenantId}`;

    // Shop-level filtering when a specific shop is selected
    if (req.shopId) {
      whereClause = sql`${whereClause} AND ${forms.shopId} = ${req.shopId}`;
    }

    if (search) {
      const sanitizedSearch = sanitizeString(search as string);
      whereClause = sql`${whereClause} AND (
        ${forms.title} ILIKE ${`%${sanitizedSearch}%`} OR
        ${forms.description} ILIKE ${`%${sanitizedSearch}%`}
      )`;
    }

    if (published !== undefined) {
      whereClause = sql`${whereClause} AND ${forms.isActive} = ${published === 'true'}`;
    }

    if (category) {
      const sanitizedCategory = sanitizeString(category as string);
      whereClause = sql`${whereClause} AND ${forms.category} = ${sanitizedCategory}`;
    }

    const formsList = await db.query.forms.findMany({
      where: whereClause,
      orderBy: sql`${forms.updatedAt} DESC`,
      limit,
      offset,
    });

    const totalCount = await db.select({
      count: sql<number>`count(*)`,
    }).from(forms).where(whereClause);

    res.json({
      forms: formsList,
      starters,
      pagination: {
        page,
        limit,
        total: totalCount[0].count,
        pages: Math.ceil(totalCount[0].count / limit),
      },
    });
  } catch (error) {
    console.error('Get forms error:', error);
    res.status(500).json({ message: 'Failed to get forms' });
  }
});

formsRoutes.get('/unsplash/search', authenticateToken, requireTenant,
  requirePermission(['forms.create', 'forms.edit']), searchUnsplashPhotos);

formsRoutes.get('/branding', authenticateToken, requireTenant,
  requirePermission(['forms.view', 'forms.create', 'forms.edit']), async (req: any, res) => {
    res.json(await getFormBranding(req.user.tenantId));
  });

// Get specific form
formsRoutes.get("/:id", authenticateToken, requireTenant, requirePermission('forms.view'), validateUuidParam, async (req: any, res) => {
  try {
    const { id } = req.params;

    const form = await db.query.forms.findFirst({
      where: sql`${forms.id} = ${id} AND ${forms.tenantId} = ${req.user.tenantId}`,
    });

    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }

    res.json(form);
  } catch (error) {
    console.error('Get form error:', error);
    res.status(500).json({ message: 'Failed to get form' });
  }
});

// Share the per-user limit between the wizard and the starter batch.
const generateFormLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  keyGenerator: (req: ShopFilteredRequest) => req.user!.id,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Please wait a minute before generating another form.' },
});

formsRoutes.post('/ai/starters', authenticateToken, requireTenant, requirePermission('forms.create'),
  generateFormLimiter, startDrafts("form"));

formsRoutes.post('/generate', authenticateToken, requireTenant, requirePermission('forms.create'),
  generateFormLimiter, async (req: ShopFilteredRequest, res) => {
    const input = formGenerationSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ message: 'Invalid form request.' });
    if (!aiGatewayApiKey()) return res.status(503).json({ message: 'AI form generation is unavailable.' });
    try {
      const context = await editorContext(req.user!.tenantId, req.shopId);
      if (!context) return res.status(400).json({ message: 'Check the selected shop.' });
      const draft = await generateFormDraft(input.data, context.language);
      res.json({ draft, language: context.language });
    } catch (error) {
      // Provider errors can contain the user's prompt and generated content.
      console.error('Form generation failed', error instanceof Error ? error.name : 'Unknown error');
      res.status(502).json({ message: 'Could not generate a form. Please try again.' });
    }
  });

// Create new form
formsRoutes.post("/", authenticateToken, requireTenant, requirePermission('forms.create'), async (req: any, res) => {
  try {
    const { title, description, formData, theme, category, shopId: bodyShopId } = req.body;

    if (!title || !formData) {
      return res.status(400).json({ message: 'Title and formData are required' });
    }

    // Validate category against allowed values
    const safeCategory = ALLOWED_CATEGORIES.includes(category) ? category : 'intake';

    const sanitizedTitle = sanitizeString(title) ?? title.trim();
    const sanitizedDescription = description ? sanitizeString(description) : null;
    const sanitizedFormData = sanitizeFormData(formData);
    const sanitizedTheme = sanitizeTheme(theme) ?? JSON.stringify({ id: 'modern' });

    if (!sanitizedFormData) {
      return res.status(400).json({ message: 'Invalid formData: must be valid JSON' });
    }

    const invalid = await validateSuccessPromotion(req, sanitizedFormData);
    if (invalid) return res.status(invalid.status).json({ message: invalid.message });

    // Resolve shopId from body, header or tenant default
    const formShopId = await resolveShopId(bodyShopId || req.shopId, req.user.tenantId);

    const image = await prepareFormImage(req.body, sanitizedTheme);
    const id = crypto.randomUUID();
    const header = planFormHeader(req.user.tenantId, id, null, sanitizedTheme, image);
    const values = {
      id,
      title: sanitizedTitle,
      description: sanitizedDescription,
      category: safeCategory,
      formData: sanitizedFormData,
      theme: header.theme,
      tenantId: req.user.tenantId,
      shopId: formShopId,
      userId: req.user.id,
      isActive: true,
    };

    let uploaded = false;
    const newForm = await db.transaction(async tx => {
      const [created] = await tx.insert(forms).values(values).returning();
      await header.apply();
      uploaded = !!image;
      return created;
    }).catch(async error => {
      // A failed commit after the upload must not leave an abandoned header.
      if (uploaded) {
        await deleteFromR2(formHeaderKey(req.user.tenantId, id))
          .catch(err => console.error('Form header cleanup failed:', err));
      }
      throw error;
    });

    res.status(201).json(newForm);
  } catch (error) {
    if (error instanceof FormHeaderError) return res.status(error.status).json({ message: error.message });
    console.error('Create form error:', error);
    res.status(500).json({ message: 'Failed to create form' });
  }
});

// Update form
formsRoutes.put("/:id", authenticateToken, requireTenant, requirePermission('forms.edit'), validateUuidParam, async (req: any, res) => {
  try {
    const { id } = req.params;
    const { title, description, formData, schema, settings, theme, published, category } = req.body;

    const updateData: any = {
      updatedAt: new Date(),
    };

    if (title !== undefined) {
      updateData.title = sanitizeString(title);
    }

    if (description !== undefined) {
      updateData.description = description ? sanitizeString(description) : null;
    }

    if (formData !== undefined) {
      const sanitizedFormData = sanitizeFormData(formData);
      if (!sanitizedFormData) {
        return res.status(400).json({ message: 'Invalid formData: must be valid JSON' });
      }
      const invalid = await validateSuccessPromotion(req, sanitizedFormData, id);
      if (invalid) return res.status(invalid.status).json({ message: invalid.message });
      updateData.formData = sanitizedFormData;
    }

    if (schema !== undefined) {
      updateData.schema = JSON.stringify(schema);
    }

    if (settings !== undefined) {
      updateData.settings = settings ? JSON.stringify(settings) : null;
    }

    if (theme !== undefined) {
      updateData.theme = sanitizeTheme(theme);
      if (theme != null && !updateData.theme) {
        return res.status(400).json({ message: 'Invalid form style.' });
      }
    }

    if (typeof published === 'boolean') {
      updateData.isActive = published;
    }

    if (category !== undefined) {
      updateData.category = ALLOWED_CATEGORIES.includes(category) ? category : undefined;
    }

    const where = sql`${forms.id} = ${id} AND ${forms.tenantId} = ${req.user.tenantId}`;
    if ((req.body.headerImage !== undefined || req.body.backgroundImage !== undefined) && theme === undefined) {
      return res.status(400).json({ message: 'A form style is required to change the image.' });
    }
    if (req.body.headerImage != null || req.body.backgroundImage != null) {
      // Check ownership before downloading from Unsplash or decoding a photo.
      const [owned] = await db.select({ id: forms.id }).from(forms).where(where);
      if (!owned) return res.status(404).json({ message: 'Form not found' });
    }
    const image = await prepareFormImage(req.body, updateData.theme);
    const updatedForm = await db.transaction(async tx => {
      // Serialize competing saves and deletes for the same R2 key.
      const [current] = await tx.select({ theme: forms.theme }).from(forms).where(where).for('update');
      if (!current) return;
      const header = theme === undefined ? undefined
        : planFormHeader(req.user.tenantId, id, current.theme, updateData.theme, image);
      if (header) updateData.theme = header.theme;
      const [updated] = await tx.update(forms).set(updateData).where(where).returning();
      await header?.apply();
      return updated;
    });

    if (!updatedForm) return res.status(404).json({ message: 'Form not found' });
    res.json(updatedForm);
  } catch (error) {
    if (error instanceof FormHeaderError) return res.status(error.status).json({ message: error.message });
    console.error('Update form error:', error);
    res.status(500).json({ message: 'Failed to update form' });
  }
});

// Delete form
formsRoutes.delete("/:id", authenticateToken, requireTenant, requirePermission('forms.delete'), validateUuidParam, async (req: any, res) => {
  try {
    const { id } = req.params;

    const deleted = await db.transaction(async tx => {
      const [form] = await tx.delete(forms)
        .where(sql`${forms.id} = ${id} AND ${forms.tenantId} = ${req.user.tenantId}`)
        .returning({ id: forms.id, theme: forms.theme });
      if (form) await planFormHeader(req.user.tenantId, form.id, form.theme, null, null).apply();
      return form;
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Form not found' });
    }

    res.json({ message: 'Form deleted successfully' });
  } catch (error) {
    console.error('Delete form error:', error);
    res.status(500).json({ message: 'Failed to delete form' });
  }
});

/** Responses to one form, narrowed by the optional search text and start time. */
function responseFilter(req: any) {
  const { search, from } = req.query;
  const term = typeof search === 'string' ? search.trim().slice(0, 200) : '';
  const since = typeof from === 'string' && from ? new Date(from) : undefined;
  if (since && Number.isNaN(since.getTime())) return null;

  const pattern = `%${term.replace(/[\\%_]/g, '\\$&')}%`;
  const data = formResponses.responseData;
  // Search the answers, not the field IDs stored beside them. Postgres cannot decode
  // NUL or lone surrogate escapes, which anyone can submit, so match those rows as raw text.
  const matches = sql`case when ${data} like '{%' and ${data} !~* '\\\\u(0000|d[89a-f])'
    then (select string_agg(value, ' ') from json_each_text(${data}::json)) ilike ${pattern}
    else ${data} ilike ${pattern} end`;
  return and(
    eq(formResponses.formId, req.params.id),
    eq(formResponses.tenantId, req.user.tenantId),
    since && gte(formResponses.submittedAt, since),
    term ? matches : undefined,
  );
}

const newestResponses = sql`${formResponses.submittedAt} desc, ${formResponses.id}`;
// The question breakdown reads at most this many of the newest matching responses.
const MAX_SUMMARY_RESPONSES = 5000;

// Get form responses
formsRoutes.get("/:id/responses", authenticateToken, requireTenant, requirePermission('forms.view'), validateUuidParam, async (req: any, res) => {
  try {
    const { id } = req.params;
    const { page: rawPage, limit: rawLimit } = req.query;
    const { page, limit, offset } = parsePagination(rawPage, rawLimit);
    const where = responseFilter(req);
    if (!where) return res.status(400).json({ message: 'Invalid start date' });

    // Check if form exists and belongs to user's company
    const form = await db.query.forms.findFirst({
      columns: { id: true },
      where: sql`${forms.id} = ${id} AND ${forms.tenantId} = ${req.user.tenantId}`,
    });

    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }

    const [responses, [{ total }]] = await Promise.all([
      db.select().from(formResponses).where(where)
        .orderBy(req.query.sort === 'oldest' ? sql`${formResponses.submittedAt}, ${formResponses.id}` : newestResponses)
        .limit(limit).offset(offset),
      db.select({ total: sql<number>`count(*)::int` }).from(formResponses).where(where),
    ]);

    res.json({
      responses,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Get form responses error:', error);
    res.status(500).json({ message: 'Failed to get form responses' });
  }
});

// Totals, daily counts and a breakdown of the answers to each question
formsRoutes.get("/:id/responses/summary", authenticateToken, requireTenant, requirePermission('forms.view'), validateUuidParam, async (req: any, res) => {
  try {
    const { id } = req.params;
    const where = responseFilter(req);
    if (!where) return res.status(400).json({ message: 'Invalid start date' });
    const timeZone = typeof req.query.timeZone === 'string' ? req.query.timeZone : 'UTC';
    try {
      new Intl.DateTimeFormat('en', { timeZone });
    } catch {
      return res.status(400).json({ message: 'Invalid time zone' });
    }

    const form = await db.query.forms.findFirst({
      columns: { formData: true },
      where: and(eq(forms.id, id), eq(forms.tenantId, req.user.tenantId)),
    });
    if (!form) return res.status(404).json({ message: 'Form not found' });

    let fields: ResponseField[] = [];
    try {
      const { elements } = JSON.parse(form.formData);
      if (Array.isArray(elements)) fields = elements;
    } catch {
      // A malformed form still has totals worth showing.
    }

    const day = sql`(${formResponses.submittedAt} at time zone 'UTC' at time zone ${timeZone}::text)::date`;
    const today = sql`(now() at time zone ${timeZone}::text)::date`;
    const [[overview], days] = await Promise.all([
      db.select({
        total: sql<number>`count(*)::int`,
        today: sql<number>`(count(*) filter (where ${day} = ${today}))::int`,
        week: sql<number>`(count(*) filter (where ${day} > ${today} - 7))::int`,
        latest: max(formResponses.submittedAt),
      }).from(formResponses)
        .where(and(eq(formResponses.formId, id), eq(formResponses.tenantId, req.user.tenantId))),
      db.select({ date: sql<string>`${day}::text`, count: sql<number>`count(*)::int` })
        .from(formResponses).where(where).groupBy(sql`1`).orderBy(sql`1`),
    ]);

    const summary = summarizeAnswers(fields);
    const batch = 250;
    for (let offset = 0; offset < MAX_SUMMARY_RESPONSES; offset += batch) {
      const rows = await db.select({ data: formResponses.responseData }).from(formResponses)
        .where(where).orderBy(newestResponses).limit(batch).offset(offset);
      rows.forEach(row => summary.add(row.data));
      if (rows.length < batch) break;
    }

    const result: ResponseSummary = {
      overview: { ...overview, latest: overview.latest?.toISOString() ?? null },
      matching: days.reduce((sum, { count }) => sum + count, 0),
      days,
      ...summary.result(),
    };
    res.json(result);
  } catch (error) {
    console.error('Get form response summary error:', error);
    res.status(500).json({ message: 'Failed to summarize form responses' });
  }
});

// Delete one response
formsRoutes.delete("/:id/responses/:responseId", authenticateToken, requireTenant, requirePermission('forms.delete'), validateUuidParam, async (req: any, res) => {
  try {
    const { id, responseId } = req.params;
    if (!UUID_REGEX.test(responseId)) return res.status(400).json({ message: 'Invalid response ID format' });

    const deleted = await db.transaction(async tx => {
      const [response] = await tx.delete(formResponses).where(and(
        eq(formResponses.id, responseId),
        eq(formResponses.formId, id),
        eq(formResponses.tenantId, req.user.tenantId),
      )).returning({ id: formResponses.id });
      if (response) {
        await tx.update(forms).set({ responseCount: sql`greatest(${forms.responseCount} - 1, 0)` })
          .where(and(eq(forms.id, id), eq(forms.tenantId, req.user.tenantId)));
      }
      return response;
    });

    if (!deleted) return res.status(404).json({ message: 'Response not found' });
    res.json({ message: 'Response deleted successfully' });
  } catch (error) {
    console.error('Delete form response error:', error);
    res.status(500).json({ message: 'Failed to delete response' });
  }
});

// Get form statistics
formsRoutes.get("/:id/stats", authenticateToken, requireTenant, requirePermission('forms.view'), validateUuidParam, async (req: any, res) => {
  try {
    const { id } = req.params;

    // Check if form exists and belongs to user's company
    const form = await db.query.forms.findFirst({
      where: sql`${forms.id} = ${id} AND ${forms.tenantId} = ${req.user.tenantId}`,
    });

    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }

    const stats = await db.select({
      totalResponses: sql<number>`count(*)`,
      responsesToday: sql<number>`count(*) filter (where submitted_at >= current_date)`,
      responsesThisWeek: sql<number>`count(*) filter (where submitted_at >= current_date - interval '7 days')`,
      responsesThisMonth: sql<number>`count(*) filter (where submitted_at >= current_date - interval '30 days')`,
    }).from(formResponses).where(sql`${formResponses.formId} = ${id}`);

    res.json(stats[0]);
  } catch (error) {
    console.error('Get form stats error:', error);
    res.status(500).json({ message: 'Failed to get form statistics' });
  }
});

// ─── Rate limiter for Google Client ID endpoint ──────────────────────────────
const googleClientIdLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── Google Sign-In: Serve client ID to frontend ─────────────────────────────
// NOTE: These must be defined BEFORE /public/:id to avoid matching as a UUID param
formsRoutes.get("/public/google-client-id", googleClientIdLimiter, (req: any, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return res.json({ clientId: null });
  }
  res.json({ clientId });
});

// ─── Rate limiter for Google Sign-In submissions ─────────────────────────────
const googleSignInLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { message: 'Too many sign-in attempts from this IP, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Schema for Google Sign-In request
const googleSignInSchema = z.object({
  credential: z.string().min(1, 'Google credential is required'),
  formId: z.string().regex(UUID_REGEX, 'Invalid form ID format'),
});

// ─── Google Sign-In: Verify token and add email to newsletter ────────────────
formsRoutes.post("/public/google-signin", googleSignInLimiter, async (req: any, res) => {
  try {
    const validation = googleSignInSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        message: 'Invalid request',
        details: validation.error.errors,
      });
    }

    const { credential, formId } = validation.data;

    // Verify the Google ID token via Google's tokeninfo endpoint
    const tokenInfoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );

    if (!tokenInfoRes.ok) {
      return res.status(401).json({ message: 'Invalid Google credential' });
    }

    const tokenInfo = await tokenInfoRes.json() as {
      email?: string;
      email_verified?: string;
      given_name?: string;
      family_name?: string;
      name?: string;
      aud?: string;
    };

    // Verify audience matches our client ID
    const expectedClientId = process.env.GOOGLE_CLIENT_ID;
    if (!expectedClientId) {
      return res.status(500).json({ message: 'Google Sign-In is not configured' });
    }
    if (tokenInfo.aud !== expectedClientId) {
      return res.status(401).json({ message: 'Token audience mismatch' });
    }

    if (!tokenInfo.email) {
      return res.status(400).json({ message: 'No email found in Google account' });
    }

    if (tokenInfo.email_verified !== 'true') {
      return res.status(400).json({ message: 'Google email is not verified' });
    }

    // Look up the form to get the tenantId
    const form = await db.query.forms.findFirst({
      where: sql`${forms.id} = ${formId} AND ${forms.isActive} = true`,
    });

    if (!form) {
      return res.status(404).json({ message: 'Form not found or inactive' });
    }

    // Check if contact already exists for this tenant
    const existingContact = await db.query.emailContacts.findFirst({
      where: sql`${emailContacts.tenantId} = ${form.tenantId} AND ${emailContacts.email} = ${tokenInfo.email}`,
    });

    const clientIp = req.ip || 'unknown';
    const userAgent = req.get('User-Agent') || 'unknown';

    if (existingContact) {
      // Contact already exists — update last activity
      await db.update(emailContacts)
        .set({ lastActivity: new Date(), updatedAt: new Date() })
        .where(sql`${emailContacts.id} = ${existingContact.id} AND ${emailContacts.tenantId} = ${form.tenantId}`);

      return res.status(200).json({
        success: true,
        email: tokenInfo.email,
        firstName: tokenInfo.given_name || null,
        lastName: tokenInfo.family_name || null,
        message: 'Email already subscribed',
        alreadySubscribed: true,
      });
    }

    // Create new email contact, form response, and update count in a transaction
    const formShopId = form.shopId || await getDefaultShopId(form.tenantId);
    const newContact = await db.transaction(async (tx: any) => {
      const [contact] = await tx.insert(emailContacts).values({
        tenantId: form.tenantId,
        shopId: formShopId,
        email: tokenInfo.email,
        firstName: tokenInfo.given_name || null,
        lastName: tokenInfo.family_name || null,
        status: 'active',
        consentGiven: true,
        consentDate: new Date(),
        consentMethod: 'google_signin',
        consentIpAddress: clientIp,
        consentUserAgent: userAgent,
        prefTransactional: true,
        prefMarketing: true,
        prefCustomerEngagement: true,
        prefNewsletters: true,
        prefSurveysForms: true,
      }).returning();

      await tx.insert(formResponses).values({
        tenantId: form.tenantId,
        shopId: formShopId,
        formId,
        responseData: JSON.stringify({
          email: tokenInfo.email,
          firstName: tokenInfo.given_name || '',
          lastName: tokenInfo.family_name || '',
          source: 'google_signin',
        }),
        submittedAt: new Date(),
        ipAddress: clientIp,
        userAgent,
      });

      await tx.update(forms)
        .set({
          responseCount: sql`${forms.responseCount} + 1`,
          updatedAt: new Date(),
        })
        .where(sql`${forms.id} = ${formId} AND ${forms.tenantId} = ${form.tenantId}`);

      return contact;
    });

    const offers = submissionOffers(form);
    const email = tokenInfo.email;
    void offers.email(offer => sendPromotionEmail(offer, form, email, tokenInfo.given_name, tokenInfo.family_name));

    res.status(201).json({
      success: true,
      email: tokenInfo.email,
      firstName: tokenInfo.given_name || null,
      lastName: tokenInfo.family_name || null,
      contactId: newContact.id,
      message: 'Successfully subscribed via Google Sign-In',
      alreadySubscribed: false,
      promotion: await offers.screen(),
    });

  } catch (error) {
    console.error('Google Sign-In error:', error);
    res.status(500).json({ message: 'Failed to process Google sign-in' });
  }
});

// Public form access (no authentication required)
formsRoutes.get("/public/:id", validateUuidParam, async (req: any, res) => {
  try {
    const { id } = req.params;

    const form = await db.query.forms.findFirst({
      where: sql`${forms.id} = ${id} AND ${forms.isActive} = true`,
    });

    if (!form || await storage.isLightTenant(form.tenantId)) {
      return res.status(404).json({ message: 'Form not found or not active' });
    }

    // Return only the necessary data for public access
    res.json({
      id: form.id,
      title: form.title,
      description: form.description,
      category: form.category,
      formData: form.formData ? publicFormData(form.formData) : null,
      theme: form.theme || 'modern',
      ...await getFormBranding(form.tenantId),
      turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || null,
    });
  } catch (error) {
    console.error('Get public form error:', error);
    res.status(500).json({ message: 'Failed to get form' });
  }
});

// Submit form response (public endpoint)
formsRoutes.post("/public/:id/submit", publicSubmitLimiter, validateUuidParam, async (req: any, res) => {
  try {
    const { id } = req.params;

    // Validate and bound the request body with Zod
    const parsed = publicSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid submission data', details: parsed.error.errors });
    }

    const { data, _hp_email, _ft, _turnstile_token } = parsed.data;

    // ─── Bot Protection ────────────────────────────────────────────────
    // 1. Honeypot check: if the hidden field has a value, it's a bot
    if (_hp_email && _hp_email.length > 0) {
      console.warn(`[Bot Protection] Honeypot triggered for form ${id} from IP ${req.ip}`);
      return res.status(201).json({
        message: 'Form submitted successfully',
        responseId: 'blocked',
      });
    }

    // 2. Timing check: reject submissions that happen too fast
    if (_ft) {
      const elapsed = Date.now() - _ft;
      if (elapsed < MIN_SUBMIT_TIME_MS) {
        console.warn(`[Bot Protection] Timing check failed for form ${id} from IP ${req.ip} (${elapsed}ms)`);
        return res.status(201).json({
          message: 'Form submitted successfully',
          responseId: 'blocked',
        });
      }
    }

    // 3. Server-side suspicion scoring — require Turnstile if suspicious
    if (process.env.TURNSTILE_SECRET_KEY) {
      let suspicionScore = 0;
      const signals: string[] = [];

      // Near-threshold timing (passed 2s check but still fast)
      if (_ft) {
        const elapsed = Date.now() - _ft;
        if (elapsed < 4000) { suspicionScore += 30; signals.push(`fast-timing:${elapsed}ms`); }
      }

      // Missing or bot-like User-Agent
      const ua = req.get('User-Agent') || '';
      if (!ua || /bot|crawl|spider|curl|wget|python|httpx|axios|node-fetch|go-http/i.test(ua)) {
        suspicionScore += 40; signals.push('suspicious-ua');
      }

      // Missing typical browser headers
      if (!req.get('Accept-Language')) { suspicionScore += 10; signals.push('no-accept-language'); }
      if (!req.get('Referer') && !req.get('Origin')) { suspicionScore += 10; signals.push('no-referer-origin'); }

      // No form load timestamp at all (bots often skip this)
      if (!_ft) { suspicionScore += 20; signals.push('no-timestamp'); }

      if (suspicionScore >= 50) {
        if (!_turnstile_token) {
          console.warn(`[Bot Protection] Suspicion score ${suspicionScore} for form ${id} from IP ${req.ip} — requiring CAPTCHA [${signals.join(', ')}]`);
          return res.status(449).json({
            requireCaptcha: true,
            message: 'Additional verification required',
          });
        }

        // Verify the provided Turnstile token
        const verification = await verifyTurnstileToken(_turnstile_token, req.ip);
        if (!verification.success) {
          console.warn(`[Bot Protection] Turnstile verification failed for form ${id} from IP ${req.ip}`);
          // Tokens expire and are single use, so let a real visitor try again.
          return res.status(449).json({
            requireCaptcha: true,
            message: 'Verification failed, please try again',
          });
        }
      }
    }

    // Check if form exists and is active
    const form = await db.query.forms.findFirst({
      where: sql`${forms.id} = ${id} AND ${forms.isActive} = true`,
    });

    if (!form || await storage.isLightTenant(form.tenantId)) {
      return res.status(404).json({ message: 'Form not found or not active' });
    }

    // For email-signup forms, validate that a valid email address is provided in the submission data
    if (form.category === 'email-signup') {
      const submittedData = typeof data === 'object' ? data : {};
      const submittedEmail = Object.values(submittedData).find(
        (val) => typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)
      ) as string | undefined;

      if (!submittedEmail) {
        return res.status(400).json({ message: 'A valid email address is required for subscription' });
      }
    }

    // Resolve shop from form or tenant default
    const publicFormShopId = form.shopId || await getDefaultShopId(form.tenantId);

    // Create form response
    const newResponse = await db.insert(formResponses).values({
      tenantId: form.tenantId,
      shopId: publicFormShopId,
      formId: id,
      responseData: JSON.stringify(data),
      submittedAt: new Date(),
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    }).returning();

    // Update response count
    await db.update(forms)
      .set({
        responseCount: sql`${forms.responseCount} + 1`,
        updatedAt: new Date()
      })
      .where(sql`${forms.id} = ${id} AND ${forms.tenantId} = ${form.tenantId}`);

    const offers = submissionOffers(form);
    // Extract email from submission data for template/promotion emails
    const submittedData = typeof data === 'object' ? data : {};
    const submittedEmail = Object.values(submittedData).find(
      (val) => typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)
    ) as string | undefined;

    // Derive first/last name from submission data if available
    const submittedFirstName = (() => {
      const entries = Object.entries(submittedData);
      const firstNameEntry = entries.find(([k]) => /first.?name/i.test(k));
      return typeof firstNameEntry?.[1] === 'string' ? firstNameEntry[1] : null;
    })();

    const submittedLastName = (() => {
      const entries = Object.entries(submittedData);
      const lastNameEntry = entries.find(([k]) => /last.?name/i.test(k));
      return typeof lastNameEntry?.[1] === 'string' ? lastNameEntry[1] : null;
    })();

    if (submittedEmail) {
      // Send template-based confirmation email (all form categories)
      sendTemplateEmailIfEnabled(form, submittedEmail, submittedFirstName, submittedLastName);

      // For email-signup forms, add new subscribers to the email contacts list
      if (form.category === 'email-signup') {
        const existingContact = await db.query.emailContacts.findFirst({
          where: sql`${emailContacts.tenantId} = ${form.tenantId} AND ${emailContacts.email} = ${submittedEmail}`,
        });

        if (existingContact) {
          // Contact already exists — update last activity
          await db.update(emailContacts)
            .set({ lastActivity: new Date(), updatedAt: new Date() })
            .where(sql`${emailContacts.id} = ${existingContact.id} AND ${emailContacts.tenantId} = ${form.tenantId}`);
        } else {
          // Create new email contact — default to 'Preferred Customer' for email-only signups
          const contactFirstName = submittedFirstName || 'Preferred';
          const contactLastName = submittedLastName || 'Customer';
          const clientIp = req.ip || 'unknown';
          const userAgent = req.get('User-Agent') || 'unknown';

          await db.insert(emailContacts).values({
            tenantId: form.tenantId,
            shopId: publicFormShopId,
            email: submittedEmail,
            firstName: contactFirstName,
            lastName: contactLastName,
            status: 'active',
            consentGiven: true,
            consentDate: new Date(),
            consentMethod: 'form_submission',
            consentIpAddress: clientIp,
            consentUserAgent: userAgent,
            prefTransactional: true,
            prefMarketing: true,
            prefCustomerEngagement: true,
            prefNewsletters: true,
            prefSurveysForms: true,
          });

          // Send promotion email for new subscribers only
          void offers.email(offer => sendPromotionEmail(offer, form, submittedEmail, contactFirstName, contactLastName));
        }
      }
    }

    res.status(201).json({
      message: 'Form submitted successfully',
      responseId: newResponse[0].id,
      promotion: await offers.screen(),
    });
  } catch (error) {
    console.error('Submit form error:', error);
    res.status(500).json({ message: 'Failed to submit form' });
  }
});

formsRoutes.get(['/js/embed-v1.js', '/js/authentik-forms.js'], serveEmbedScript);

formsRoutes.get('/embed/websites', authenticateToken, requireTenant, requirePermission('forms.view'),
  async (req: AuthRequest, res) => {
    try {
      const settings = await db.query.formEmbedSettings.findFirst({
        columns: { origins: true },
        where: eq(formEmbedSettings.tenantId, req.user!.tenantId),
      });
      res.json({ origins: settings?.origins ?? [] });
    } catch (error) {
      console.error('Read form embed error:', error);
      res.status(500).json({ message: 'Failed to load form embedding' });
    }
  });

formsRoutes.put('/embed/websites', authenticateToken, requireTenant, requirePermission('forms.edit'),
  async (req: AuthRequest, res) => {
    const origins = parseEmbedOrigins(req.body?.origins);
    if (!origins) return res.status(400).json({ message: 'Invalid website list' });

    try {
      await db.insert(formEmbedSettings)
        .values({ tenantId: req.user!.tenantId, origins })
        .onConflictDoUpdate({ target: formEmbedSettings.tenantId, set: { origins } });
      res.json({ origins });
    } catch (error) {
      console.error('Update form embed error:', error);
      res.status(500).json({ message: 'Failed to update form embedding' });
    }
  });

// Only the dedicated public frame document may override Helmet's framing policy.
export const formFrame = [validateUuidParam, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [form] = await db.select({ tenantId: forms.tenantId, origins: formEmbedSettings.origins })
      .from(forms)
      .innerJoin(formEmbedSettings, eq(formEmbedSettings.tenantId, forms.tenantId))
      .where(and(eq(forms.id, req.params.id), eq(forms.isActive, true)));
    if (!form || await storage.isLightTenant(form.tenantId) || !allowFormFrame(res, form.origins)) {
      return res.status(404).send('Form unavailable');
    }
    res.locals.formEmbed = true;
    next();
  } catch (error) {
    next(error);
  }
}];

// Form embed example page
formsRoutes.get("/embed-example", (req: any, res) => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Form Embed Example</title>
    </head>
    <body>
      <h1>Form Embed Example</h1>
      <p>This is an example of how to embed forms.</p>
    </body>
    </html>
  `;

  res.setHeader('Content-Type', 'text/html');
  res.send(html);
});

// Simple form example page
formsRoutes.get("/simple-example", (req: any, res) => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Simple Form Example</title>
    </head>
    <body>
      <h1>Simple Form Example</h1>
      <p>This is a simple form example.</p>
    </body>
    </html>
  `;

  res.setHeader('Content-Type', 'text/html');
  res.send(html);
});
