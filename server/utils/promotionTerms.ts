import type { CardOffer } from '@shared/cardEmail';
import { readCodes } from '@shared/formPromotion.server';
import type { Promotion } from '@shared/schema';
import { renderDesignedPromotion, type EmailOffer } from '@shared/promotionEmail.server';
import { replaceEmailPlaceholders, type EmailContactInfo } from './emailPlaceholders';

export function getPromotionTermsUrl(tenantSlug: string, promotionId: string): string {
  const baseUrl = process.env.APP_URL || 'http://localhost:5002';
  return `${baseUrl}/p/${encodeURIComponent(tenantSlug)}/${encodeURIComponent(promotionId)}/terms`;
}

export function hasPromotionTerms(promotion: Pick<Promotion, 'termsContent'> | null | undefined): boolean {
  const raw = promotion?.termsContent;
  if (!raw) return false;
  const stripped = raw.replace(/<[^>]*>/g, '').trim();
  return stripped.length > 0;
}

export function promotionTermsUrl(promotion: Pick<Promotion, 'id' | 'termsContent'>, tenantSlug?: string | null): string | null {
  return tenantSlug && hasPromotionTerms(promotion) ? getPromotionTermsUrl(tenantSlug, promotion.id) : null;
}

type SavedOffer = EmailOffer & Pick<Promotion, 'id' | 'termsContent'>;

export function birthdayCardOffer(promotion: SavedOffer | null | undefined, tenantSlug?: string | null): CardOffer | undefined {
  if (!promotion) return;
  const { title, description, type, content, metadata, validTo } = promotion;
  const codes = readCodes(promotion.promotionalCodes);
  return {
    title, description, type, content, metadata, validTo,
    code: codes.length === 1 ? codes[0] : undefined,
    termsUrl: promotionTermsUrl(promotion, tenantSlug),
  };
}

/** A personalized offer in its chosen design, or undefined when it is classic. */
export function designedPromotionEmail(
  promotion: SavedOffer | null | undefined,
  tenantSlug: string | null | undefined,
  contact: EmailContactInfo,
  companyName: string,
): string | undefined {
  const html = promotion && renderDesignedPromotion(promotion, promotionTermsUrl(promotion, tenantSlug));
  return html ? replaceEmailPlaceholders(html, contact, companyName) : undefined;
}

/**
 * Append a "Terms and Conditions" link (pointing to the tenant blog terms page) to
 * the end of the promotion's HTML content. Safe no-op when the promotion has no
 * terms configured.
 */
export function appendPromotionTermsLink(
  html: string,
  promotion: Pick<Promotion, 'id' | 'termsContent'> | null | undefined,
  tenantSlug: string,
  linkColor: string = '#3B82F6',
): string {
  if (!promotion?.id || !hasPromotionTerms(promotion) || !tenantSlug) return html;
  const url = getPromotionTermsUrl(tenantSlug, promotion.id);
  const safeColor = /^#[0-9a-f]{3,8}$/i.test(linkColor) ? linkColor : '#3B82F6';
  const block = `<div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;text-align:center;font-size:12px;line-height:1.5;color:#6b7280;">
      <a href="${url}" style="color:${safeColor};text-decoration:underline;">Terms and Conditions</a>
    </div>`;
  return `${html}${block}`;
}
