import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Ticket, X } from 'lucide-react';
import { PromotionPicker } from '@/components/promotions/PromotionPicker';
import { usePermissions } from '@/hooks/usePermissions';
import { apiRequest } from '@/lib/queryClient';
import type { FormPromotionPreview } from '@shared/formSuccess';
import { FormPromotionCard } from '@shared/form-themes/promotion';

export function useSuccessPromotion(id?: string) {
  return useQuery<FormPromotionPreview>({
    queryKey: ['/api/promotions', 'formPreview', id],
    enabled: !!id,
    retry: false,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const url = '/api/promotions/' + encodeURIComponent(id!) + '?formPreview=true';
      return (await apiRequest('GET', url, undefined, { signal })).json();
    },
  });
}

interface Props {
  id?: string;
  language?: string;
  onChange: (id?: string) => void;
}

export function SuccessPromotion({ id, language, onChange }: Props) {
  const { t } = useTranslation();
  const { hasPermission } = usePermissions();
  const canLink = hasPermission('promotions.view') && hasPermission('promotions.manage');
  const { data, isLoading } = useSuccessPromotion(hasPermission('promotions.view') ? id : undefined);
  if (!canLink && !id) return null;
  return (
    <div className="fw-message fw-promotion">
      <h3 className="fw-heading">
        <span className="fw-icon"><Ticket size={20} aria-hidden /></span>
        {t('formBuilder.properties.successPromotion')}
      </h3>
      <p>{t('formBuilder.properties.successPromotionHint')}</p>
      <div className="fw-message-body">
        {id && (
          <div className="fw-choice">
            <div className="min-w-0 flex-1">
              {data ? (
                <>
                  <p className="truncate">{data.promotion.title}</p>
                  <p>
                    {t('formBuilder.properties.offerStatus.' + data.status)}
                    {' · '}{t('promotionsPage.list.used', {
                      count: data.usageCount,
                      max: data.promotion.maxUses == null ? '' : '/' + data.promotion.maxUses,
                    })}
                  </p>
                  {data.privateCodes && <p>{t('formBuilder.properties.privateCodes')}</p>}
                </>
              ) : <p>{t(isLoading ? 'common.loading' : 'formBuilder.properties.offerMissing')}</p>}
            </div>
            <button type="button" onClick={() => onChange()} aria-label={t('formBuilder.properties.removeOffer')}>
              <X size={16} />
            </button>
          </div>
        )}
        {canLink && <PromotionPicker
          onLink={onChange}
          addLabel={t(id ? 'formBuilder.properties.changePromotion' : 'promotionsPage.builder.add')}
          className="inline-flex items-center justify-center gap-2"
        />}
        {data && (
          <details>
            <summary className="cursor-pointer text-sm font-semibold">{t('formBuilder.properties.promotionPreview')}</summary>
            <FormPromotionCard promotion={data.promotion} language={language} />
          </details>
        )}
      </div>
    </div>
  );
}
