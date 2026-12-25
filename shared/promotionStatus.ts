export type PromotionStatus = 'active' | 'inactive' | 'scheduled' | 'expired' | 'exhausted';

/** Whether an offer can be used right now, and if not, why. */
export function promotionStatus(offer: {
  isActive?: boolean | null;
  usageCount?: number | null;
  maxUses?: number | null;
  validFrom?: Date | string | null;
  validTo?: Date | string | null;
}, now = new Date()): PromotionStatus {
  return !offer.isActive ? 'inactive'
    : offer.validTo && new Date(offer.validTo) < now ? 'expired'
    : offer.maxUses != null && (offer.usageCount ?? 0) >= offer.maxUses ? 'exhausted'
    : offer.validFrom && new Date(offer.validFrom) > now ? 'scheduled' : 'active';
}
