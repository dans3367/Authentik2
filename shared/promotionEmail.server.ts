import { cleanNewsletterHtml } from './cleanNewsletterHtml';
import { readCodes } from './formPromotion.server';
import { readPromotionDesign } from './promotionTemplates';
import { renderPromotionEmailWrapper } from './promotionTypeTheme';

export interface EmailOffer {
  title: string;
  type: string;
  description: string | null;
  content: string;
  promotionalCodes: unknown;
  validTo: Date | null;
  metadata: string | null;
}

export function renderPromotion(offer: EmailOffer, termsUrl?: string | null): string {
  // Only a single shared code belongs in a message. Longer lists are private.
  const codes = readCodes(offer.promotionalCodes);
  return renderPromotionEmailWrapper({
    title: offer.title,
    type: offer.type,
    description: offer.description,
    contentHtml: cleanNewsletterHtml(offer.content),
    code: codes.length === 1 ? codes[0] : undefined,
    termsUrl,
    design: readPromotionDesign(offer.metadata),
    validTo: offer.validTo,
  });
}

/**
 * The offer in its chosen design, or undefined for a classic offer. Form and
 * birthday emails had their own plain layout before designs existed, and
 * classic offers keep it.
 */
export function renderDesignedPromotion(offer: EmailOffer | null | undefined, termsUrl?: string | null): string | undefined {
  if (!offer || readPromotionDesign(offer.metadata).template === 'classic') return undefined;
  return renderPromotion(offer, termsUrl);
}
