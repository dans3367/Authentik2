/**
 * Birthday Test Service
 * 
 * Extracted from routes.ts to improve testability and separation of concerns.
 * Handles sending test birthday cards via Trigger.dev + Resend.
 */

import { cardEmailText } from '@shared/cardEmail';
import { birthdayTestAddress } from '@shared/birthdayTest';
import { birthdayCardSender, customerEmailSender } from '@shared/customerEmailSender';
import { getCustomerEmailBusiness } from '../utils/emailBranding';
import { birthdayRecipient, prepareBirthdayTheme } from '../utils/birthdayCardEmail';
import { birthdayCardSubject } from '../utils/emailPlaceholders';
import { db } from '../db';
import { type Promotion, birthdaySettings, emailActivity, emailContacts, tenants, unsubscribeTokens } from '@shared/schema';
import { eq, and, sql } from 'drizzle-orm';
import crypto from 'crypto';
import { tasks } from '@trigger.dev/sdk/v3';
import { renderBirthdayTemplate, sanitizeEmailHtml } from '../routes/email';
import { wrapNewsletterContent } from '../utils/newsletterEmailWrapper';
import { appendPromotionTermsLink, designedPromotionEmail } from '../utils/promotionTerms';

async function resolveTenantSlug(tenantId: string): Promise<string> {
  const row = await db.query.tenants.findFirst({
    where: eq(tenants.id, tenantId),
    columns: { slug: true },
  });
  return row?.slug || '';
}

export interface BirthdayTestRequest {
    userEmail: string;
    userFirstName?: string;
    userLastName?: string;
    emailTemplate?: string;
    customMessage?: string;
    customThemeData?: any;
    senderName?: string;
    promotionId?: string;
    splitPromotionalEmail?: boolean;
}

export interface BirthdayTestResult {
    success: boolean;
    message?: string;
    error?: string;
    errorCode?: 'opted_out' | 'validation_error';
    runId?: string;
    promoRunId?: string;
    recipient?: string;
    split?: boolean;
}

/**
 * Fetches or creates an unsubscribe token for a contact
 */
async function getOrCreateUnsubscribeToken(
    tenantId: string,
    contactEmail: string
): Promise<{ token?: string; isOptedOut: boolean; contactId?: string; firstName?: string | null; lastName?: string | null }> {
    try {
        const contact = await db.query.emailContacts.findFirst({
            where: and(sql`lower(${emailContacts.email}) = ${contactEmail.toLowerCase()}`, eq(emailContacts.tenantId, tenantId)),
            columns: { id: true, firstName: true, lastName: true, prefCustomerEngagement: true },
        });

        if (contact && contact.prefCustomerEngagement === false) {
            return { isOptedOut: true, contactId: contact.id };
        }

        if (!contact) {
            console.log(`⚠️ [Birthday Test] No contact found for ${contactEmail}, skipping unsubscribe token`);
            return { isOptedOut: false };
        }

        // Look for existing unused token
        let existingToken = await db.query.unsubscribeTokens.findFirst({
            where: and(
                eq(unsubscribeTokens.tenantId, tenantId),
                eq(unsubscribeTokens.contactId, contact.id),
                sql`${unsubscribeTokens.usedAt} IS NULL`
            ),
        });

        if (!existingToken) {
            const token = crypto.randomBytes(24).toString('base64url');
            const created = await db.insert(unsubscribeTokens).values({
                tenantId,
                contactId: contact.id,
                token,
            }).returning();
            existingToken = created[0];
        }

        console.log(`🔗 [Birthday Test] Generated unsubscribe token for ${contactEmail}`);
        return { token: existingToken?.token, isOptedOut: false, contactId: contact.id, firstName: contact.firstName, lastName: contact.lastName };
    } catch (error) {
        console.warn(`⚠️ [Birthday Test] Error generating unsubscribe token:`, error);
        return { isOptedOut: false };
    }
}

/**
 * Sends test birthday email(s) - either combined or split flow
 */
export async function sendBirthdayTestEmail(
    tenantId: string,
    userId: string,
    request: BirthdayTestRequest
): Promise<BirthdayTestResult> {
    const { userFirstName, userLastName, emailTemplate, customMessage, customThemeData, splitPromotionalEmail } = request;
    const address = birthdayTestAddress.safeParse(request.userEmail);
    if (!address.success) {
        return { success: false, error: 'Enter a valid email address', errorCode: 'validation_error' };
    }
    const userEmail = address.data;

    console.log('🎂 [Birthday Test] Sending test birthday card to:', userEmail, 'for tenant:', tenantId);

    // Fetch birthday settings for this tenant
    const settings = await db.query.birthdaySettings.findFirst({
        where: eq(birthdaySettings.tenantId, tenantId),
        with: { promotion: true },
    });

    // Fetch company info for branding
    const company = await getCustomerEmailBusiness(tenantId);

    const resolvedTemplate = emailTemplate || settings?.emailTemplate || 'default';
    const resolvedMessage = customMessage || settings?.customMessage || undefined;
    const companyName = company.name;

    const { token: unsubscribeToken, isOptedOut, contactId, firstName, lastName } = await getOrCreateUnsubscribeToken(tenantId, userEmail);
    const recipient = birthdayRecipient({ firstName: userFirstName, lastName: userLastName }, { firstName, lastName });
    const subject = birthdayCardSubject(recipient.firstName);

    if (isOptedOut) {
        console.log(`🚫 [Birthday Test] Contact ${userEmail} has opted out of Customer Engagement emails`);
        return {
            success: false,
            error: 'This contact has opted out of Customer Engagement emails. The birthday card was not sent.',
            errorCode: 'opted_out',
        };
    }

    // Build unsubscribe URL for List-Unsubscribe header
    const baseUrl = process.env.APP_URL || 'http://localhost:5002';
    const unsubscribeUrl = unsubscribeToken
        ? `${baseUrl}/api/email/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}&type=customer_engagement`
        : undefined;

    const resolvedCustomThemeData = await prepareBirthdayTheme(
        tenantId, resolvedTemplate, customThemeData || settings?.customThemeData,
    );

    // Determine if we should split the email
    const shouldSplit = (splitPromotionalEmail ?? settings?.splitPromotionalEmail) && settings?.promotion;

    console.log(`📧 [Birthday Test] Split email enabled: ${splitPromotionalEmail ?? settings?.splitPromotionalEmail}, Has promotion: ${!!settings?.promotion}, Will split: ${!!shouldSplit}`);

    if (shouldSplit && settings?.promotion) {
        return await sendSplitBirthdayEmails(tenantId, userId, {
            userEmail,
            subject,
            recipient,
            resolvedTemplate,
            resolvedMessage,
            resolvedCustomThemeData,
            companyName,
            companyPhone: company?.phone ?? undefined,
            companyAddress: company?.address ?? undefined,
            unsubscribeToken,
            unsubscribeUrl,
            contactId,
            promotion: settings.promotion,
        });
    } else {
        return await sendCombinedBirthdayEmail(tenantId, userId, {
            userEmail,
            subject,
            recipient,
            resolvedTemplate,
            resolvedMessage,
            resolvedCustomThemeData,
            companyName,
            companyPhone: company?.phone ?? undefined,
            companyAddress: company?.address ?? undefined,
            unsubscribeToken,
            unsubscribeUrl,
            contactId,
            promotion: settings?.promotion,
        });
    }
}

interface EmailSendParams {
    userEmail: string;
    subject: string;
    recipient: ReturnType<typeof birthdayRecipient>;
    resolvedTemplate: string;
    resolvedMessage?: string;
    resolvedCustomThemeData: any;
    companyName: string;
    companyPhone?: string;
    companyAddress?: string;
    unsubscribeToken?: string;
    unsubscribeUrl?: string;
    contactId?: string;
    promotion?: Promotion | null;
}

/**
 * Send birthday card and promotion as separate emails (split flow)
 */
async function sendSplitBirthdayEmails(
    tenantId: string,
    userId: string,
    params: EmailSendParams
): Promise<BirthdayTestResult> {
    const { userEmail, recipient, resolvedTemplate, resolvedMessage, resolvedCustomThemeData, companyName, unsubscribeToken, unsubscribeUrl, contactId, promotion } = params;

    console.log(`✅ [Birthday Test SPLIT FLOW] Sending birthday and promo as SEPARATE emails to ${userEmail}`);

    // Email 1: Birthday card WITHOUT promotion
    const htmlBirthday = renderBirthdayTemplate(resolvedTemplate, {
        ...recipient,
        message: resolvedMessage,
        brandName: companyName,
        email: userEmail,
        phone: params.companyPhone,
        address: params.companyAddress,
        customThemeData: resolvedCustomThemeData,
        senderName: companyName,
        // NO promotion fields - intentionally omitted for split flow
        unsubscribeToken,
    });

    const birthdaySubject = params.subject;
    const greeting = birthdayCardSender(companyName);
    const birthdayHandle = await tasks.trigger('send-email', {
        tenantId,
        to: userEmail,
        subject: birthdaySubject,
        html: htmlBirthday,
        text: cardEmailText(htmlBirthday),
        from: greeting.from,
        headers: unsubscribeUrl ? {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        } : undefined,
        metadata: {
            type: 'birthday-card-test',
            tenantId,
            userId,
            test: true,
            split: true,
        },
    });

    console.log(`✅ [Birthday Test SPLIT FLOW] Email 1/2: Birthday card queued, runId: ${birthdayHandle.id}`);

    // Email 2: Promotional email queued with 20s delay
    // Sanitize promotion fields to prevent XSS/HTML injection
    const safePromoTitle = sanitizeEmailHtml(promotion?.title || 'Special Birthday Offer!');
    const safePromoDescription = promotion?.description ? sanitizeEmailHtml(promotion.description) : '';
    const rawPromoContent = sanitizeEmailHtml(promotion?.content || '');
    const tenantSlug = await resolveTenantSlug(tenantId);
    const safePromoContent = appendPromotionTermsLink(rawPromoContent, promotion || null, tenantSlug);

    const promoSubject = sanitizeEmailHtml(promotion?.title || 'Special Birthday Offer! (Test)');
    const designed = designedPromotionEmail(promotion, tenantSlug, recipient, companyName);
    const htmlPromo = designed ? designed + preferencesLink(unsubscribeUrl) : buildPromotionalEmailHtml(safePromoTitle, safePromoDescription, safePromoContent, unsubscribeUrl);

    const wrappedPromoHtml = await wrapNewsletterContent(tenantId, htmlPromo);

    const promoHandle = await tasks.trigger('send-email', {
        tenantId,
        to: userEmail,
        subject: `${promoSubject}`,
        html: wrappedPromoHtml,
        from: customerEmailSender('offer', companyName).from,
        headers: unsubscribeUrl ? {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        } : undefined,
        metadata: {
            type: 'birthday-promotion-test',
            tenantId,
            userId,
            test: true,
            split: true,
        },
    }, {
        delay: '20s',
    });

    console.log(`✅ [Birthday Test SPLIT FLOW] Email 2/2: Promotional email queued (20s delay), runId: ${promoHandle.id}`);

    // Log birthday card test to activity timeline
    if (contactId) {
        try {
            await db.insert(emailActivity).values({
                tenantId,
                contactId,
                activityType: 'queued',
                activityData: JSON.stringify({ type: 'birthday-card', test: true, split: true, runId: birthdayHandle.id, promoRunId: promoHandle.id, subject: birthdaySubject, recipient: userEmail, from: greeting.from }),
                occurredAt: new Date(),
            });
            console.log(`📝 [Birthday Test SPLIT FLOW] Logged birthday card activity for ${userEmail}`);
        } catch (logError) {
            console.error(`⚠️ [Birthday Test SPLIT FLOW] Failed to log birthday card activity:`, logError);
        }
    }

    return {
        success: true,
        message: 'Test birthday card queued. The promotion is scheduled to follow in 20 seconds.',
        runId: birthdayHandle.id,
        promoRunId: promoHandle.id,
        recipient: userEmail,
        split: true,
    };
}

/**
 * Send single combined birthday email with promotion embedded
 */
async function sendCombinedBirthdayEmail(
    tenantId: string,
    userId: string,
    params: EmailSendParams
): Promise<BirthdayTestResult> {
    const { userEmail, recipient, resolvedTemplate, resolvedMessage, resolvedCustomThemeData, companyName, unsubscribeToken, unsubscribeUrl, contactId, promotion } = params;

    const tenantSlug = await resolveTenantSlug(tenantId);
    const combinedPromoContent = promotion?.content
        ? appendPromotionTermsLink(promotion.content, promotion, tenantSlug)
        : promotion?.content;

    const htmlContent = renderBirthdayTemplate(resolvedTemplate, {
        ...recipient,
        message: resolvedMessage,
        brandName: companyName,
        email: userEmail,
        phone: params.companyPhone,
        address: params.companyAddress,
        customThemeData: resolvedCustomThemeData,
        senderName: companyName,
        promotionContent: combinedPromoContent,
        promotionTitle: promotion?.title,
        promotionDescription: promotion?.description ?? undefined,
        unsubscribeToken,
    });

    const subject = params.subject;

    const sender = birthdayCardSender(companyName, combinedPromoContent);
    const handle = await tasks.trigger('send-email', {
        tenantId,
        to: userEmail,
        subject,
        html: htmlContent,
        text: cardEmailText(htmlContent),
        from: sender.from,
        headers: unsubscribeUrl ? {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        } : undefined,
        metadata: {
            type: 'birthday-card-test',
            tenantId,
            userId,
            test: true,
        },
    });

    console.log(`✅ [Birthday Test] Triggered send-email task, runId: ${handle.id}`);

    // Log birthday card test to activity timeline
    if (contactId) {
        try {
            await db.insert(emailActivity).values({
                tenantId,
                contactId,
                activityType: 'queued',
                activityData: JSON.stringify({ type: 'birthday-card', test: true, runId: handle.id, subject, recipient: userEmail, from: sender.from }),
                occurredAt: new Date(),
            });
            console.log(`📝 [Birthday Test] Logged birthday card activity for ${userEmail}`);
        } catch (logError) {
            console.error(`⚠️ [Birthday Test] Failed to log birthday card activity:`, logError);
        }
    }

    return {
        success: true,
        message: 'Test birthday card queued',
        runId: handle.id,
        recipient: userEmail,
    };
}

function preferencesLink(unsubscribeUrl?: string): string {
    return unsubscribeUrl ? `<p style="margin: 8px 0 0 0; font-size: 0.8rem; color: #a0aec0; text-align: center;">
            <a href="${unsubscribeUrl}" style="color: #667eea; text-decoration: none;">Manage preferences</a>
          </p>` : '';
}

/**
 * Build HTML for promotional email (used in split flow)
 */
function buildPromotionalEmailHtml(
    title: string,
    description: string,
    content: string,
    unsubscribeUrl?: string
): string {
    return `
    <html>
      <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
        <div style="max-width: 600px; margin: 20px auto; padding: 32px 24px; background: linear-gradient(135deg, #f7fafc 0%, #edf2f7 100%); border-radius: 8px;">
          <h2 style="font-size: 1.5rem; font-weight: bold; margin: 0 0 16px 0; color: #2d3748;">${title}</h2>
          ${description ? `<p style="margin: 0 0 20px 0; color: #4a5568; font-size: 1rem; line-height: 1.5;">${description}</p>` : ''}
          <div style="color: #2d3748; font-size: 1rem; line-height: 1.6;">${content}</div>
          <hr style="margin: 32px 0 16px 0; border: none; border-top: 1px solid #e2e8f0;">
          <p style="margin: 0; font-size: 0.85rem; color: #a0aec0; text-align: center;">
            This is a special birthday promotion for valued subscribers.
          </p>
          ${preferencesLink(unsubscribeUrl)}
        </div>
      </body>
    </html>
  `;
}
