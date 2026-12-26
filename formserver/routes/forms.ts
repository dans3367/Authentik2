import { workerSender } from '../../shared/mail/workerSender.js';
import { formPromotions, publicFormData } from '../../shared/formPromotion.server.js';
import { renderDesignedPromotion } from '../../shared/promotionEmail.server.js';
import express, { Request, Response, NextFunction } from 'express';
import { db } from '../database.js';
import { forms, formResponses, emailContacts, promotions, masterEmailDesign, blogDesign, companies, unsubscribeTokens } from '../schema.js';
import { eq, and, sql, isNull, or, lte, gte } from 'drizzle-orm';
import { z } from 'zod';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { verifyTurnstileToken } from '../utils/turnstile.js';
import { sendVerifiedEmail } from '../../shared/resendDelivery.js';
import { customerEmailSender } from '../../shared/customerEmailSender.js';

const router = express.Router();

// ─── Email Design Wrapper ────────────────────────────────────────────────────

function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return c;
    }
  });
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch { return false; }
}

async function wrapInEmailDesign(tenantId: string, bodyContent: string, businessName: string): Promise<string> {
  try {
    // Fetch the tenant's email design
    const design = await db.select()
      .from(masterEmailDesign)
      .where(eq(masterEmailDesign.tenantId, tenantId))
      .limit(1);

    const companyName = design[0]?.companyName || businessName;
    const d = design[0];
    const primaryColor = d?.primaryColor || '#3B82F6';
    const fontFamily = d?.fontFamily || 'Arial, sans-serif';
    const headerMode = d?.headerMode || 'logo';
    const logoUrl = d?.logoUrl || null;
    const logoSize = d?.logoSize || 'medium';
    const logoAlignment = d?.logoAlignment || 'center';
    const bannerUrl = d?.bannerUrl || null;
    const showCompanyName = (d?.showCompanyName ?? 'true') === 'true';
    const headerText = d?.headerText || null;
    const footerText = d?.footerText || (companyName ? `&copy; ${new Date().getFullYear()} ${escapeHtml(companyName)}. All rights reserved.` : '');

    // Social links
    let socialLinksHtml = '';
    if (d?.socialLinks) {
      try {
        const parsed = JSON.parse(d.socialLinks);
        const linkStyle = "color: #64748b; text-decoration: none; margin: 0 10px; font-weight: 500;";
        const links: string[] = [];
        if (parsed.facebook && isValidHttpUrl(parsed.facebook)) links.push(`<a href="${escapeHtml(parsed.facebook)}" style="${linkStyle}">Facebook</a>`);
        if (parsed.twitter && isValidHttpUrl(parsed.twitter)) links.push(`<a href="${escapeHtml(parsed.twitter)}" style="${linkStyle}">Twitter</a>`);
        if (parsed.instagram && isValidHttpUrl(parsed.instagram)) links.push(`<a href="${escapeHtml(parsed.instagram)}" style="${linkStyle}">Instagram</a>`);
        if (parsed.linkedin && isValidHttpUrl(parsed.linkedin)) links.push(`<a href="${escapeHtml(parsed.linkedin)}" style="${linkStyle}">LinkedIn</a>`);
        if (links.length > 0) socialLinksHtml = `<div style="margin-bottom: 24px;">${links.join(' | ')}</div>`;
      } catch { /* ignore */ }
    }

    const safeCompanyName = escapeHtml(companyName);
    const safeHeaderText = headerText ? escapeHtml(headerText) : null;
    const useBanner = headerMode === 'banner' && bannerUrl && isValidHttpUrl(bannerUrl);

    // Logo
    const logoSizeMap: Record<string, string> = { small: '64px', medium: '96px', large: '128px', xlarge: '160px' };
    const logoHeight = logoSizeMap[logoSize] || '96px';
    const logoML = logoAlignment === 'center' ? 'auto' : logoAlignment === 'right' ? 'auto' : '0';
    const logoMR = logoAlignment === 'center' ? 'auto' : logoAlignment === 'right' ? '0' : 'auto';
    const logoSection = logoUrl && isValidHttpUrl(logoUrl)
      ? `<img src="${escapeHtml(logoUrl)}" alt="${safeCompanyName}" style="display: block; height: ${logoHeight}; width: auto; margin: 0 ${logoMR} 20px ${logoML}; object-fit: contain;" />`
      : (safeCompanyName && showCompanyName)
        ? `<div style="height: 48px; width: 48px; background-color: rgba(255,255,255,0.2); border-radius: 50%; margin: 0 ${logoMR} 16px ${logoML}; line-height: 48px; font-size: 20px; font-weight: bold; color: #ffffff; text-align: center;">${escapeHtml(companyName.charAt(0))}</div>`
        : '';

    return `<!DOCTYPE html>
<html>
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
  <body style="font-family: ${fontFamily}; margin: 0; padding: 0; background-color: #f7fafc; -webkit-font-smoothing: antialiased;">
    <div style="max-width: 600px; margin: 0 auto; background: white;">
      ${useBanner ? `
      <img src="${escapeHtml(bannerUrl!)}" alt="${safeCompanyName}" style="display: block; width: 100%; height: auto; border: 0;" />
      ${(safeCompanyName && showCompanyName) || safeHeaderText ? `
      <div style="padding: 16px 24px; text-align: center; background-color: ${primaryColor}; color: #ffffff;">
        ${safeCompanyName && showCompanyName ? `<h1 style="margin: 0 0 4px 0; font-size: 24px; font-weight: bold; color: #ffffff;">${safeCompanyName}</h1>` : ''}
        ${safeHeaderText ? `<p style="margin: 0 auto; font-size: 16px; opacity: 0.95; max-width: 400px; line-height: 1.5; color: #ffffff;">${safeHeaderText}</p>` : ''}
      </div>` : ''}
      ` : `
      <div style="padding: 40px 24px; text-align: ${logoAlignment}; background-color: ${primaryColor}; color: #ffffff;">
        ${logoSection}
        ${safeCompanyName && showCompanyName ? `<h1 style="margin: 0 0 10px 0; font-size: 24px; font-weight: bold; color: #ffffff;">${safeCompanyName}</h1>` : ''}
        ${safeHeaderText ? `<p style="margin: 0 ${logoMR} 0 ${logoML}; font-size: 16px; opacity: 0.95; max-width: 400px; line-height: 1.5; color: #ffffff;">${safeHeaderText}</p>` : ''}
      </div>
      `}
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
        <tr><td style="padding: 0; font-size: 16px; line-height: 1.625; color: #334155;">${bodyContent}</td></tr>
      </table>
      <div style="background-color: #f8fafc; padding: 32px; text-align: center; border-top: 1px solid #e2e8f0; color: #64748b;">
        ${socialLinksHtml}
        ${footerText ? `<p style="margin: 0 0 16px 0; font-size: 12px; line-height: 1.5; color: #64748b;">${footerText}</p>` : ''}
        ${safeCompanyName && showCompanyName ? `<div style="font-size: 12px; color: #94a3b8;"><p style="margin: 0;">Sent via ${safeCompanyName}</p></div>` : ''}
      </div>
    </div>
  </body>
</html>`;
  } catch (err) {
    console.error('[Promotion] Failed to wrap email in design:', err);
    return bodyContent; // Fallback: send unwrapped
  }
}

function submissionOffers(form: { formData: string; tenantId: string }) {
  return formPromotions(form, async (id, tenantId) => {
    // Match the main server's atomic promotionAvailable check.
    const now = new Date();
    const [offer] = await db.update(promotions)
      .set({ usageCount: sql`coalesce(${promotions.usageCount}, 0) + 1`, updatedAt: now })
      .where(and(
        eq(promotions.id, id), eq(promotions.tenantId, tenantId), eq(promotions.isActive, true),
        or(isNull(promotions.validFrom), lte(promotions.validFrom, now)),
        or(isNull(promotions.validTo), gte(promotions.validTo, now)),
        or(isNull(promotions.maxUses), sql`coalesce(${promotions.usageCount}, 0) < ${promotions.maxUses}`),
      )).returning();
    return offer;
  }, async (id, tenantId) => {
    await db.update(promotions)
      .set({ usageCount: sql`greatest(${promotions.usageCount} - 1, 0)`, updatedAt: new Date() })
      .where(and(eq(promotions.id, id), eq(promotions.tenantId, tenantId)));
  });
}

async function sendPromotionEmail(
  promotion: typeof promotions.$inferSelect,
  formRecord: { tenantId: string },
  recipientEmail: string,
  responseId: string,
) {
  // Wrap promotion content in the tenant's branded email design
  const [company] = await db.select({ name: companies.name })
    .from(companies)
    .where(and(eq(companies.tenantId, formRecord.tenantId), eq(companies.isActive, true)))
    .limit(1);
  const sender = customerEmailSender('offer', company?.name || 'Zendwise');
  let wrappedContent = await wrapInEmailDesign(formRecord.tenantId, renderDesignedPromotion(promotion) ?? promotion.content, sender.name);

  // Generate unsubscribe token for the contact
  let unsubscribeUrl: string | undefined;
  try {
    const contactRows = await db.select({ id: emailContacts.id })
      .from(emailContacts)
      .where(and(eq(emailContacts.tenantId, formRecord.tenantId), eq(emailContacts.email, recipientEmail)))
      .limit(1);
    if (contactRows.length > 0) {
      const contactId = contactRows[0].id;
      let tokenRows = await db.select({ token: unsubscribeTokens.token })
        .from(unsubscribeTokens)
        .where(and(
          eq(unsubscribeTokens.tenantId, formRecord.tenantId),
          eq(unsubscribeTokens.contactId, contactId),
          isNull(unsubscribeTokens.usedAt)
        ))
        .limit(1);
      if (tokenRows.length === 0) {
        const token = crypto.randomBytes(24).toString('base64url');
        tokenRows = await db.insert(unsubscribeTokens).values({
          tenantId: formRecord.tenantId,
          contactId,
          token,
        }).returning({ token: unsubscribeTokens.token });
      }
      if (tokenRows[0]?.token) {
        const baseUrl = process.env.APP_URL || 'http://localhost:5002';
        unsubscribeUrl = `${baseUrl}/api/email/unsubscribe?token=${encodeURIComponent(tokenRows[0].token)}&type=marketing`;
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

  const emailHeaders: Record<string, string> = {};
  if (unsubscribeUrl) {
    emailHeaders['List-Unsubscribe'] = `<${unsubscribeUrl}>`;
    emailHeaders['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }
  const { error } = await sendVerifiedEmail({
    from: sender.from,
    to: [recipientEmail],
    subject: promotion.title,
    html: wrappedContent,
    headers: emailHeaders,
  }, `form-promotion/${responseId}`, await workerSender(formRecord.tenantId));
  if (error) throw new Error(error.message);
}

// ─── Constants ────────────────────────────────────────────────────────────────
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_RESPONSE_DATA_BYTES = 512 * 1024; // 512 KB
const MIN_SUBMIT_TIME_MS = 2000; // Minimum 2 seconds between form load and submit

// ─── Rate limiter for form submissions ───────────────────────────────────────
const submitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 60 minutes
  max: 3, // limit each IP to 3 submissions per window
  message: { error: 'Too many form submissions from this IP, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── Middleware: validate :id is a UUID ───────────────────────────────────────
function validateUuidParam(req: Request, res: Response, next: NextFunction) {
  const { id } = req.params;
  if (!id || !UUID_REGEX.test(id)) {
    return res.status(400).json({ error: 'Invalid form ID format' });
  }
  next();
}

// Schema for form response submission (includes bot protection fields)
const formResponseSchema = z.object({
  responseData: z.record(z.unknown()).refine(
    (val) => JSON.stringify(val).length <= MAX_RESPONSE_DATA_BYTES,
    { message: `Response data must not exceed ${MAX_RESPONSE_DATA_BYTES / 1024} KB` }
  ),
  _hp_email: z.string().optional(), // Honeypot field — must be empty
  _ft: z.number().optional(), // Form load timestamp for timing check
  _turnstile_token: z.string().optional(), // Cloudflare Turnstile CAPTCHA token
});

// GET /api/forms/:id - Get a specific form by UUID
router.get('/:id', validateUuidParam, async (req, res) => {
  try {
    const formId = req.params.id;

    // Get form data, only if it's active
    const form = await db.select({
      id: forms.id,
      title: forms.title,
      description: forms.description,
      category: forms.category,
      formData: forms.formData,
      theme: forms.theme,
      logoUrl: sql<string | null>`case when ${masterEmailDesign.id} is null then ${blogDesign.logoUrl} else ${masterEmailDesign.logoUrl} end`,
      darkLogoUrl: blogDesign.darkLogoUrl,
      companyName: sql<string | null>`coalesce(nullif(${masterEmailDesign.companyName}, ''), ${companies.name})`,
    })
      .from(forms)
      .leftJoin(masterEmailDesign, eq(masterEmailDesign.tenantId, forms.tenantId))
      .leftJoin(blogDesign, eq(blogDesign.tenantId, forms.tenantId))
      .leftJoin(companies, eq(companies.tenantId, forms.tenantId))
      .where(and(eq(forms.id, formId), eq(forms.isActive, true)))
      .limit(1);

    if (form.length === 0) {
      return res.status(404).json({ error: 'Form not found or inactive' });
    }

    const formRecord = form[0];

    // Parse the form data JSON
    let parsedFormData;
    try {
      parsedFormData = publicFormData(formRecord.formData);
    } catch (error) {
      return res.status(500).json({ error: 'Invalid form data format' });
    }

    res.json({
      id: formRecord.id,
      title: formRecord.title,
      description: formRecord.description,
      category: formRecord.category || 'intake',
      formData: parsedFormData,
      logoUrl: formRecord.logoUrl,
      darkLogoUrl: formRecord.darkLogoUrl,
      companyName: formRecord.companyName,
      theme: formRecord.theme || 'modern',
      turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || null
    });

  } catch (error) {
    console.error('Error fetching form:', error instanceof Error ? error.message : 'Unknown error');
    res.status(500).json({ error: 'Failed to fetch form' });
  }
});

// POST /api/forms/:id/submit - Submit a form response
router.post('/:id/submit', submitLimiter, validateUuidParam, async (req, res) => {
  try {
    const formId = req.params.id;

    // Validate request body
    const validation = formResponseSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid request body',
        details: validation.error.errors
      });
    }

    const { responseData, _hp_email, _ft, _turnstile_token } = validation.data;

    // ─── Bot Protection ────────────────────────────────────────────────
    // 1. Honeypot check: if the hidden field has a value, it's a bot
    if (_hp_email && _hp_email.length > 0) {
      // Silently accept to not reveal detection to bots
      console.warn(`[Bot Protection] Honeypot triggered for form ${formId} from IP ${req.ip}`);
      return res.status(201).json({
        success: true,
        responseId: 'blocked',
        message: 'Form response submitted successfully'
      });
    }

    // 2. Timing check: reject submissions that happen too fast
    if (_ft) {
      const elapsed = Date.now() - _ft;
      if (elapsed < MIN_SUBMIT_TIME_MS) {
        console.warn(`[Bot Protection] Timing check failed for form ${formId} from IP ${req.ip} (${elapsed}ms)`);
        return res.status(201).json({
          success: true,
          responseId: 'blocked',
          message: 'Form response submitted successfully'
        });
      }
    }

    // 3. Server-side suspicion scoring — require Turnstile if suspicious
    if (process.env.TURNSTILE_SECRET_KEY) {
      let suspicionScore = 0;
      const signals: string[] = [];

      if (_ft) {
        const elapsed = Date.now() - _ft;
        if (elapsed < 4000) { suspicionScore += 30; signals.push(`fast-timing:${elapsed}ms`); }
      }

      const ua = req.get('User-Agent') || '';
      if (!ua || /bot|crawl|spider|curl|wget|python|httpx|axios|node-fetch|go-http/i.test(ua)) {
        suspicionScore += 40; signals.push('suspicious-ua');
      }

      if (!req.get('Accept-Language')) { suspicionScore += 10; signals.push('no-accept-language'); }
      if (!req.get('Referer') && !req.get('Origin')) { suspicionScore += 10; signals.push('no-referer-origin'); }
      if (!_ft) { suspicionScore += 20; signals.push('no-timestamp'); }

      if (suspicionScore >= 50) {
        if (!_turnstile_token) {
          console.warn(`[Bot Protection] Suspicion score ${suspicionScore} for form ${formId} from IP ${req.ip} — requiring CAPTCHA [${signals.join(', ')}]`);
          return res.status(449).json({
            requireCaptcha: true,
            message: 'Additional verification required',
          });
        }

        const verification = await verifyTurnstileToken(_turnstile_token, req.ip);
        if (!verification.success) {
          console.warn(`[Bot Protection] Turnstile verification failed for form ${formId} from IP ${req.ip}`);
          // Tokens expire and are single use, so let a real visitor try again.
          return res.status(449).json({
            requireCaptcha: true,
            message: 'Verification failed, please try again',
          });
        }
      }
    }

    // Verify the form exists and is active
    const form = await db.select({
      id: forms.id,
      tenantId: forms.tenantId,
      category: forms.category,
      formData: forms.formData,
    })
      .from(forms)
      .where(and(eq(forms.id, formId), eq(forms.isActive, true)))
      .limit(1);

    if (form.length === 0) {
      return res.status(404).json({ error: 'Form not found or inactive' });
    }

    const formRecord = form[0];

    // Get client IP and user agent for tracking
    const clientIp = req.ip || req.connection.remoteAddress || 'unknown';
    const userAgent = req.get('User-Agent') || 'unknown';

    // Insert form response
    const newResponse = await db.insert(formResponses).values({
      tenantId: formRecord.tenantId,
      formId: formId,
      responseData: JSON.stringify(responseData),
      ipAddress: clientIp,
      userAgent: userAgent
    }).returning({ id: formResponses.id });

    // Update response count
    await db.update(forms)
      .set({
        responseCount: sql`${forms.responseCount} + 1`,
        updatedAt: new Date()
      })
      .where(eq(forms.id, formId));

    const offers = submissionOffers(formRecord);
    // Send promotion email if enabled for this email-signup form (non-blocking, new emails only)
    if (formRecord.category === 'email-signup') {
      const submittedEmail = Object.values(responseData).find(
        (val) => typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val as string)
      ) as string | undefined;
      if (submittedEmail) {
        // Only send promotion if this email doesn't already exist in contacts
        const existingEmail = await db.select({ id: emailContacts.id })
          .from(emailContacts)
          .where(and(
            eq(emailContacts.tenantId, formRecord.tenantId),
            eq(emailContacts.email, submittedEmail)
          ))
          .limit(1);
        if (existingEmail.length === 0) {
          void offers.email(offer => sendPromotionEmail(offer, formRecord, submittedEmail, newResponse[0].id));
        }
      }
    }

    res.status(201).json({
      success: true,
      responseId: newResponse[0].id,
      promotion: await offers.screen(),
      message: 'Form response submitted successfully'
    });

  } catch (error) {
    console.error('Error submitting form response:', error instanceof Error ? error.message : 'Unknown error');
    res.status(500).json({ error: 'Failed to submit form response' });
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
router.get('/google-client-id', googleClientIdLimiter, (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return res.json({ clientId: null });
  }
  res.json({ clientId });
});

// ─── Rate limiter for Google Sign-In submissions ─────────────────────────────
const googleSignInLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 60 minutes
  max: 5, // limit each IP to 5 Google sign-in attempts per window
  message: { error: 'Too many sign-in attempts from this IP, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Schema for Google Sign-In request
const googleSignInSchema = z.object({
  credential: z.string().min(1, 'Google credential is required'),
  formId: z.string().regex(UUID_REGEX, 'Invalid form ID format'),
});

// ─── Google Sign-In: Verify token and add email to newsletter ────────────────
router.post('/google-signin', googleSignInLimiter, async (req, res) => {
  try {
    const validation = googleSignInSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid request',
        details: validation.error.errors,
      });
    }

    const { credential, formId } = validation.data;

    // Verify the Google ID token by fetching Google's tokeninfo endpoint
    const tokenInfoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );

    if (!tokenInfoRes.ok) {
      return res.status(401).json({ error: 'Invalid Google credential' });
    }

    const tokenInfo = await tokenInfoRes.json() as {
      email?: string;
      email_verified?: string;
      given_name?: string;
      family_name?: string;
      name?: string;
      aud?: string;
    };

    // Verify the audience matches our client ID
    const expectedClientId = process.env.GOOGLE_CLIENT_ID;
    if (!expectedClientId) {
      return res.status(500).json({ error: 'Google Sign-In is not configured' });
    }
    if (tokenInfo.aud !== expectedClientId) {
      return res.status(401).json({ error: 'Token audience mismatch' });
    }

    if (!tokenInfo.email) {
      return res.status(400).json({ error: 'No email found in Google account' });
    }

    if (tokenInfo.email_verified !== 'true') {
      return res.status(400).json({ error: 'Google email is not verified' });
    }

    // Look up the form to get the tenantId
    const form = await db.select({
      id: forms.id,
      tenantId: forms.tenantId,
      category: forms.category,
      formData: forms.formData,
    })
      .from(forms)
      .where(and(eq(forms.id, formId), eq(forms.isActive, true)))
      .limit(1);

    if (form.length === 0) {
      return res.status(404).json({ error: 'Form not found or inactive' });
    }

    const formRecord = form[0];

    // Check if contact already exists for this tenant
    const existingContact = await db.select({ id: emailContacts.id, email: emailContacts.email })
      .from(emailContacts)
      .where(
        and(
          eq(emailContacts.tenantId, formRecord.tenantId),
          eq(emailContacts.email, tokenInfo.email)
        )
      )
      .limit(1);

    const clientIp = req.ip || req.connection?.remoteAddress || 'unknown';
    const userAgent = req.get('User-Agent') || 'unknown';

    if (existingContact.length > 0) {
      // Contact already exists — update last activity
      await db.update(emailContacts)
        .set({ lastActivity: new Date(), updatedAt: new Date() })
        .where(eq(emailContacts.id, existingContact[0].id));

      return res.status(200).json({
        success: true,
        email: tokenInfo.email,
        firstName: tokenInfo.given_name || null,
        lastName: tokenInfo.family_name || null,
        message: 'Email already subscribed',
        alreadySubscribed: true,
      });
    }

    // Create new email contact for the newsletter
    const newContact = await db.insert(emailContacts).values({
      tenantId: formRecord.tenantId,
      email: tokenInfo.email,
      firstName: tokenInfo.given_name || null,
      lastName: tokenInfo.family_name || null,
      status: 'active',
      consentGiven: true,
      consentDate: new Date(),
      consentMethod: 'google_signin',
      consentIpAddress: clientIp,
      consentUserAgent: userAgent,
      prefNewsletters: true,
      prefMarketing: false,
    }).returning({ id: emailContacts.id });

    // Also record as a form response for tracking
    const responseData = JSON.stringify({
      email: tokenInfo.email,
      firstName: tokenInfo.given_name || '',
      lastName: tokenInfo.family_name || '',
      source: 'google_signin',
    });

    const [response] = await db.insert(formResponses).values({
      tenantId: formRecord.tenantId,
      formId,
      responseData,
      ipAddress: clientIp,
      userAgent,
    }).returning({ id: formResponses.id });

    // Update form response count
    await db.update(forms)
      .set({
        responseCount: sql`${forms.responseCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(forms.id, formId));

    const offers = submissionOffers(formRecord);
    const email = tokenInfo.email;
    void offers.email(offer => sendPromotionEmail(offer, formRecord, email, response.id));

    res.status(201).json({
      success: true,
      email: tokenInfo.email,
      firstName: tokenInfo.given_name || null,
      lastName: tokenInfo.family_name || null,
      contactId: newContact[0].id,
      message: 'Successfully subscribed via Google Sign-In',
      alreadySubscribed: false,
      promotion: await offers.screen(),
    });

  } catch (error) {
    console.error('Google Sign-In error:', error instanceof Error ? error.message : 'Unknown error');
    res.status(500).json({ error: 'Failed to process Google sign-in' });
  }
});

export { router as formRouter };
