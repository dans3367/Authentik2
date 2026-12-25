import { cleanNewsletterHtml } from './cleanNewsletterHtml';
import type { FormPromotion, FormPromotionPreview } from './formSuccess';
import { promotionStatus } from './promotionStatus';
import { readPromotionDesign } from './promotionTemplates';

interface Template {
  id: string;
  title: string;
  type: string;
  description: string | null;
  content: string;
  termsContent: string | null;
  promotionalCodes: string | null;
  isActive: boolean | null;
  usageCount: number | null;
  maxUses: number | null;
  validFrom: Date | null;
  validTo: Date | null;
  metadata?: string | null;
}

export function readCodes(raw: unknown): string[] {
  try {
    // The storage getter decodes JSON, while UPDATE RETURNING gives us text.
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed.filter(code => typeof code === 'string') : [];
  } catch {
    return [];
  }
}

function publicOffer(template: Template, codes: string[]): FormPromotion {
  const terms = template.termsContent && cleanNewsletterHtml(template.termsContent);
  const { template: layout, accent } = readPromotionDesign(template.metadata);
  return {
    title: template.title,
    type: template.type,
    description: template.description,
    contentHtml: cleanNewsletterHtml(template.content),
    termsHtml: terms && terms.replace(/<[^>]*>/g, '').trim() ? terms : undefined,
    code: codes.length === 1 ? codes[0] : undefined,
    validFrom: template.validFrom?.toISOString(),
    validTo: template.validTo?.toISOString(),
    maxUses: template.maxUses,
    ...(layout !== 'classic' && { design: { template: layout, accent } }),
  };
}

export function previewFormPromotion(template: Template, now = new Date()): FormPromotionPreview {
  const codes = readCodes(template.promotionalCodes);
  const usageCount = template.usageCount ?? 0;
  const status = promotionStatus(template, now);
  return { promotion: publicOffer(template, codes), status, usageCount, privateCodes: codes.length > 1 };
}

// Public form loads need the message and fields, never the template reference.
export function publicFormData(raw: string) {
  const data = JSON.parse(raw);
  if (data?.settings) delete data.settings.successPromotionId;
  return data;
}

// One instance per recorded response. A signup can show and email the same
// offer, in which case both channels share the same atomic claim.
export function formPromotions<T extends Template>(
  form: { tenantId: string; formData: string },
  claim: (id: string, tenantId: string) => Promise<T | undefined>,
  release: (id: string, tenantId: string) => Promise<void>,
) {
  let settings;
  try {
    settings = JSON.parse(form.formData)?.settings;
  } catch {
    // A malformed setting must never invalidate an already recorded response.
  }
  const screenId = settings?.successPromotionId;
  const emailId = settings?.promotionEnabled && settings.promotionId;
  const claims = new Map<string, Promise<T | undefined>>();
  function get(id: unknown) {
    if (typeof id !== 'string' || !id) return;
    if (!claims.has(id)) {
      claims.set(id, claim(id, form.tenantId).catch(error => {
        console.error('[Forms] Could not claim promotion', error);
        return undefined;
      }));
    }
    return claims.get(id);
  }
  return {
    async email(send: (offer: T) => Promise<void>) {
      const template = await get(emailId);
      if (!template) return;
      try {
        await send(template);
      } catch (error) {
        console.error('[Forms] Could not send promotion', error);
        // A failed email-only delivery shouldn't consume a use.
        if (screenId !== emailId) {
          await release(template.id, form.tenantId).catch(err => console.error('[Forms] Could not release promotion', err));
        }
      }
    },
    async screen() {
      const template = await get(screenId);
      if (!template) return;
      try {
        return publicOffer(template, readCodes(template.promotionalCodes));
      } catch (error) {
        console.error('[Forms] Could not render promotion', error);
      }
    },
  };
}
