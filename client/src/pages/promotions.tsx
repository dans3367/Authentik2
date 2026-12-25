import { useEffect, useRef, useState, useMemo } from 'react';
import { useLocation } from 'wouter';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CalendarClock,
  CircleCheck,
  Hourglass,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectItem } from "@/components/ui/select";
import { AudienceSummary, AudienceToolbar } from "@/components/Audience";
import { PromotionCard, type Promotion } from "@/components/promotions/PromotionCard";
import { PromotionsShell } from "@/components/promotions/PromotionsShell";
import { DeviceSwitch } from "@/components/TaskyPage";
import { useToast } from '@/hooks/use-toast';
import { useRefreshCooldown } from '@/hooks/useRefreshCooldown';
import { wrapInEmailPreview } from '@/utils/email-preview-wrapper';
import { renderPromotionEmailWrapper } from '@shared/promotionTypeTheme';
import { readPromotionDesign } from '@shared/promotionTemplates';
import { promotionStatus, type PromotionStatus } from '@shared/promotionStatus';
import { withSampleCustomer } from '@/components/promotions/PromotionStylePicker';

const promotionTypes = ['newsletter', 'survey', 'birthday', 'announcement', 'sale', 'event'];

const statusTabs = {
  all: [],
  active: ['active'],
  scheduled: ['scheduled'],
  ended: ['expired', 'exhausted'],
  inactive: ['inactive'],
} satisfies Record<string, PromotionStatus[]>;
type StatusTab = keyof typeof statusTabs;

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Shows the email at its full height, so only the stage around it scrolls. */
function EmailFrame({ html, title }: { html: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const observer = useRef<ResizeObserver | null>(null);
  useEffect(() => () => observer.current?.disconnect(), []);

  const fit = () => {
    observer.current?.disconnect();
    const root = frame.current?.contentDocument?.documentElement;
    const body = frame.current?.contentDocument?.body;
    if (!root || !body) return;
    // The preview document is height: 100%; let it take its content's height instead.
    root.style.height = body.style.height = 'auto';
    // Also refits when images load or the device width changes.
    observer.current = new ResizeObserver(() => {
      if (frame.current) frame.current.style.height = `${root.offsetHeight}px`;
    });
    observer.current.observe(root);
  };

  return (
    <iframe
      ref={frame}
      srcDoc={html}
      title={title}
      onLoad={fit}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
    />
  );
}

export default function PromotionsPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [previewPromotion, setPreviewPromotion] = useState<Promotion | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [deleting, setDeleting] = useState<Promotion | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [tab, setTab] = useState<StatusTab>('all');

  const { data: promotionsData, isLoading, isFetching, error, refetch } = useQuery<{
    promotions?: Promotion[];
    tenantSlug?: string | null;
  }>({
    // The tabs, search and totals cover the whole library, not only its first page.
    queryKey: ['/api/promotions', 'library'],
    queryFn: async ({ signal }) => (await apiRequest('GET', '/api/promotions?limit=1000', undefined, { signal })).json(),
  });

  // Fetch global email design for preview
  const { data: emailDesign } = useQuery<{
    companyName?: string;
    headerMode?: string;
    logoUrl?: string;
    logoSize?: string;
    logoAlignment?: string;
    bannerUrl?: string;
    showCompanyName?: string;
    primaryColor?: string;
    fontFamily?: string;
    headerText?: string;
    footerText?: string;
    socialLinks?: { facebook?: string; twitter?: string; instagram?: string; linkedin?: string } | string;
  }>({
    queryKey: ["/api/master-email-design"],
    queryFn: async () => {
      const response = await fetch('/api/master-email-design', { credentials: 'include' });
      if (!response.ok) throw new Error('Failed to fetch email design');
      return response.json();
    },
  });

  const parsedSocialLinks = useMemo(() => {
    const raw = emailDesign?.socialLinks;
    if (!raw) return undefined;
    if (typeof raw === 'string') {
      try { return JSON.parse(raw); } catch { return undefined; }
    }
    return raw;
  }, [emailDesign]);

  const tenantSlug = promotionsData?.tenantSlug ?? null;

  const wrappedPreviewHtml = useMemo(() => {
    if (!previewPromotion) return '';
    const termsUrl = tenantSlug && previewPromotion.termsContent?.trim()
      ? `${window.location.origin}/p/${encodeURIComponent(tenantSlug)}/${encodeURIComponent(previewPromotion.id)}/terms`
      : null;
    const themedBody = renderPromotionEmailWrapper({
      type: previewPromotion.type,
      title: previewPromotion.title || '',
      description: previewPromotion.description || '',
      contentHtml: previewPromotion.content || '',
      termsUrl,
      code: previewPromotion.promotionalCodes?.length === 1 ? previewPromotion.promotionalCodes[0] : undefined,
      design: readPromotionDesign(previewPromotion.metadata),
      validTo: previewPromotion.validTo,
    });
    return wrapInEmailPreview(withSampleCustomer(themedBody), {
      companyName: emailDesign?.companyName || '',
      headerMode: emailDesign?.headerMode,
      primaryColor: emailDesign?.primaryColor,
      logoUrl: emailDesign?.logoUrl,
      logoSize: emailDesign?.logoSize,
      logoAlignment: emailDesign?.logoAlignment,
      bannerUrl: emailDesign?.bannerUrl,
      showCompanyName: emailDesign?.showCompanyName,
      headerText: emailDesign?.headerText,
      footerText: emailDesign?.footerText,
      fontFamily: emailDesign?.fontFamily,
      socialLinks: parsedSocialLinks,
    });
  }, [previewPromotion, emailDesign, parsedSocialLinks, tenantSlug]);

  const deletePromotionMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest('DELETE', `/api/promotions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/promotions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/promotion-stats'] });
      toast({
        title: t('promotionsPage.toasts.success'),
        description: t('promotionsPage.toasts.promotionDeleted'),
      });
    },
    onError: (error: any) => {
      toast({
        title: t('promotionsPage.toasts.error'),
        description: error.message || t('promotionsPage.toasts.deleteError'),
        variant: "destructive",
      });
    },
  });

  const togglePromotionMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return apiRequest('PATCH', `/api/promotions/${id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/promotions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/promotion-stats'] });
      toast({
        title: t('promotionsPage.toasts.success'),
        description: t('promotionsPage.toasts.statusUpdated'),
      });
    },
    onError: (error: any) => {
      toast({
        title: t('promotionsPage.toasts.error'),
        description: error.message || t('promotionsPage.toasts.statusError'),
        variant: "destructive",
      });
    },
  });

  const promotions = promotionsData?.promotions ?? [];
  const audienceLabel = (audience: string) =>
    audience && t(`promotionsPage.createPage.targetOptions.${audience}`, { defaultValue: audience });
  const term = search.trim().toLocaleLowerCase(i18n.language);
  const now = new Date();
  const offers = promotions.map((promotion) => ({ promotion, status: promotionStatus(promotion, now) }));
  const matching = offers.filter(({ promotion }) => {
    if (type !== 'all' && promotion.type !== type) return false;
    return (
      !term ||
      [promotion.title, promotion.description, audienceLabel(promotion.targetAudience), ...(promotion.promotionalCodes ?? [])]
        .some((value) => value?.toLocaleLowerCase(i18n.language).includes(term))
    );
  });
  const inTab = (key: StatusTab) =>
    key === 'all' ? matching : matching.filter(({ status }) => (statusTabs[key] as PromotionStatus[]).includes(status));
  const filtered = inTab(tab);
  const active = offers.filter(({ status }) => status === 'active');
  const endingSoon = active.filter(({ promotion }) => promotion.validTo && +new Date(promotion.validTo) - +now <= WEEK);

  const { refresh, coolingDown, cooldownTitle } = useRefreshCooldown("promotions", async () => {
    const result = await refetch();
    if (result.isSuccess) {
      toast({
        title: t('promotionsPage.list.refreshed', {
          time: new Date(result.dataUpdatedAt).toLocaleTimeString(i18n.language),
        }),
      });
    }
  });

  const createButton = (
    <button className="nl-btn nl-primary" onClick={() => setLocation('/promotions/create')}>
      <Plus size={18} />
      {t('promotionsPage.createPromotion')}
    </button>
  );

  return (
    <PromotionsShell
      title={t('promotionsPage.title')}
      intro={t('promotionsPage.subtitle')}
      actions={
        <>
          <button
            className="nl-btn"
            disabled={isFetching || coolingDown}
            title={cooldownTitle}
            onClick={refresh}
          >
            <RefreshCw size={16} className={isFetching ? 'animate-spin' : ''} />
            {t('promotionsPage.list.refresh')}
          </button>
          {createButton}
        </>
      }
    >
      {(isLoading || promotions.length > 0) && (
        <AudienceSummary
          items={[
            {
              icon: CircleCheck,
              label: t('promotionsPage.stats.activePromotions'),
              value: promotionsData && active.length,
              share: promotions.length ? Math.round((active.length / promotions.length) * 100) : undefined,
              hint: t('promotionsPage.stats.activeHint'),
              testId: 'promotions-stat-active',
            },
            {
              icon: Hourglass,
              label: t('promotionsPage.stats.endingSoon'),
              value: promotionsData && endingSoon.length,
              hint: t('promotionsPage.stats.endingSoonHint'),
              testId: 'promotions-stat-ending',
            },
            {
              icon: CalendarClock,
              label: t('promotionsPage.status.scheduled'),
              value: promotionsData && offers.filter(({ status }) => status === 'scheduled').length,
              hint: t('promotionsPage.stats.scheduledHint'),
              testId: 'promotions-stat-scheduled',
            },
            {
              icon: Send,
              label: t('promotionsPage.stats.timesUsed'),
              value: promotionsData && promotions.reduce((sum, promotion) => sum + (promotion.usageCount ?? 0), 0),
              hint: t('promotionsPage.stats.timesUsedHint'),
              testId: 'promotions-stat-usage',
            },
          ]}
        />
      )}
      <AudienceToolbar
        title={t('promotionsPage.list.title')}
        count={promotionsData && filtered.length}
        search={search}
        onSearch={setSearch}
        placeholder={t('promotionsPage.list.search')}
        filterLabel={t('promotionsPage.list.filter')}
        filter={type}
        onFilter={setType}
      >
        <SelectItem value="all">{t('promotionsPage.list.allTypes')}</SelectItem>
        {promotionTypes.map((value) => (
          <SelectItem key={value} value={value}>
            {t(`promotionsPage.types.${value}`)}
          </SelectItem>
        ))}
      </AudienceToolbar>
      {promotions.length > 0 && (
        <div className="nl-filters pr-tabs" role="group" aria-label={t('promotionsPage.list.status')}>
          {(Object.keys(statusTabs) as StatusTab[]).map((key) => (
            <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
              {t(`promotionsPage.${key === 'all' || key === 'ended' ? 'list' : 'status'}.${key}`)}
              <span>{inTab(key).length.toLocaleString(i18n.language)}</span>
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="ct-empty" role="status">
          <Loader2 className="animate-spin" />
          {t('common.loading')}
        </div>
      ) : error ? (
        <div className="ct-empty" role="alert">
          <AlertTriangle />
          <h2>{t('promotionsPage.toasts.loadError')}</h2>
          <button className="nl-btn" onClick={refresh} disabled={isFetching || coolingDown} title={cooldownTitle}>
            <RefreshCw size={16} />
            {t('promotionsPage.list.refresh')}
          </button>
        </div>
      ) : !promotions.length ? (
        <div className="ct-empty">
          <Megaphone size={34} />
          <h2>{t('promotionsPage.list.noPromotions')}</h2>
          <p>{t('promotionsPage.list.noPromotionsDescription')}</p>
          {createButton}
        </div>
      ) : !filtered.length ? (
        <div className="ct-empty" role="status">
          <Search size={30} />
          <h2>{t('promotionsPage.list.noResults')}</h2>
          <button
            className="nl-btn"
            onClick={() => {
              setSearch('');
              setType('all');
              setTab('all');
            }}
          >
            {t('promotionsPage.list.resetFilters')}
          </button>
        </div>
      ) : (
        <div className="ct-grid">
          {filtered.map(({ promotion, status }) => (
            <PromotionCard
              key={promotion.id}
              promotion={promotion}
              status={status}
              busy={togglePromotionMutation.isPending || deletePromotionMutation.isPending}
              onPreview={() => setPreviewPromotion(promotion)}
              onEdit={() => setLocation(`/promotions/${promotion.id}/edit`)}
              onToggle={() => togglePromotionMutation.mutate({ id: promotion.id, isActive: !promotion.isActive })}
              onDelete={() => setDeleting(promotion)}
            />
          ))}
        </div>
      )}

      {deleting && (
        <AlertDialog open onOpenChange={(open) => !open && setDeleting(null)}>
          <AlertDialogContent className="tasky-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle>{t('promotionsPage.confirmDelete.title')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('promotionsPage.confirmDelete.description', { title: deleting.title })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('promotionsPage.confirmDelete.cancel')}</AlertDialogCancel>
              <AlertDialogAction
                className="bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700"
                onClick={() => deletePromotionMutation.mutate(deleting.id)}
              >
                {t('promotionsPage.confirmDelete.delete')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {/* Promotion Email Preview Dialog */}
      <Dialog open={!!previewPromotion} onOpenChange={(open) => !open && setPreviewPromotion(null)}>
        <DialogContent className="tasky-dialog pr-preview">
          <DialogHeader className="text-left">
            <DialogTitle>{t('promotionsPage.preview.title')}</DialogTitle>
            <DialogDescription>{t('promotionsPage.preview.description')}</DialogDescription>
          </DialogHeader>

          <div className="pr-preview-bar">
            <DeviceSwitch value={previewDevice} onChange={setPreviewDevice} />
            <button
              type="button"
              className="pr-edit"
              onClick={() => previewPromotion && setLocation(`/promotions/${previewPromotion.id}/edit`)}
            >
              <Pencil size={14} />
              {t('promotionsPage.actions.edit')}
            </button>
          </div>

          <div className="pr-stage">
            <div className="pr-mail" data-device={previewDevice}>
              <dl>
                <div>
                  <dt>{t('promotionsPage.preview.promotion')}</dt>
                  <dd>{previewPromotion?.title}</dd>
                </div>
                <div>
                  <dt>{t('promotionsPage.preview.type')}</dt>
                  <dd>{previewPromotion && t(`promotionsPage.types.${previewPromotion.type}`)}</dd>
                </div>
                {previewPromotion?.description && (
                  <div>
                    <dt>{t('promotionsPage.preview.descriptionLabel')}</dt>
                    <dd>{previewPromotion.description}</dd>
                  </div>
                )}
              </dl>
              <EmailFrame html={wrappedPreviewHtml} title={t('promotionsPage.preview.title')} />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </PromotionsShell>
  );
}
