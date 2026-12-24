export const defaultSuccessMessage = 'Thank you for your submission. Your response has been recorded.';

export function customSuccessMessage(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n?/g, '\n').replace(/[\x00-\x09\x0B-\x1F\x7F]/g, '').trim();
}

// Only these fields may travel to a respondent. In particular, the original
// code list, usage count and internal promotion metadata stay on the server.
export interface FormPromotion {
  title: string;
  type: string;
  description: string | null;
  contentHtml: string;
  termsHtml?: string;
  code?: string;
  validFrom?: string;
  validTo?: string;
  maxUses: number | null;
}

export interface FormPromotionPreview {
  promotion: FormPromotion;
  status: 'active' | 'inactive' | 'scheduled' | 'expired' | 'exhausted';
  usageCount: number;
  privateCodes: boolean;
}
