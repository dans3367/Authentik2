import type { FormPromotion } from '../formSuccess';
import { renderPromotionEmailWrapper } from '../promotionTypeTheme';

// Rich text comes exclusively from the sanitized preview or submission API.
// Keep terms expandable in place, including inside the sandboxed form embed.
export function FormPromotionCard({ promotion, language }: { promotion: FormPromotion; language?: string }) {
  const es = language === 'es';
  const date = (value: string) => new Date(value).toLocaleDateString(es ? 'es' : 'en', { dateStyle: 'medium' });
  const { validFrom, validTo, maxUses, termsHtml } = promotion;
  const dates = validFrom && validTo ? `${date(validFrom)} – ${date(validTo)}`
    : validFrom ? `${es ? 'Desde' : 'From'} ${date(validFrom)}`
    : validTo ? `${es ? 'Hasta' : 'Until'} ${date(validTo)}` : '';
  const limit = maxUses == null ? '' : es
    ? `Hasta ${maxUses} ${maxUses === 1 ? 'uso' : 'usos'} en total`
    : `Up to ${maxUses} ${maxUses === 1 ? 'use' : 'uses'} in total`;
  const html = renderPromotionEmailWrapper({
    type: promotion.type,
    title: promotion.title,
    description: promotion.description,
    contentHtml: promotion.contentHtml,
    code: promotion.code,
    design: promotion.design && { ...promotion.design, language },
    footerNote: [dates, limit].filter(Boolean).join(' · '),
    inlineTerms: termsHtml ? { html: termsHtml, label: es ? 'Términos y condiciones' : 'Terms and Conditions' } : undefined,
  });
  return <div className="tf-promotion" dangerouslySetInnerHTML={{ __html: html }} />;
}
