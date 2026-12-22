import { useEffect, useRef, useState, useMemo } from 'react';
import { useLocation } from 'wouter';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Calendar,
  CircleCheck,
  CirclePause,
  CirclePlay,
  Eye,
  FileText,
  Gift,
  Mail,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Target,
  Ticket,
  Trash2,
  TrendingUp,
  Users,
  Loader2,
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectItem } from "@/components/ui/select";
import { AudienceSummary, AudienceToolbar } from "@/components/Audience";
import { PromotionsShell } from "@/components/promotions/PromotionsShell";
import { DeviceSwitch } from "@/components/TaskyPage";
import { useToast } from '@/hooks/use-toast';
import { useRefreshCooldown } from '@/hooks/useRefreshCooldown';
import { wrapInEmailPreview } from '@/utils/email-preview-wrapper';
import { renderPromotionEmailWrapper } from '@shared/promotionTypeTheme';

type PromotionType = 'newsletter' | 'survey' | 'birthday' | 'announcement' | 'sale' | 'event';

interface Promotion {
  id: string;
  title: string;
  description: string;
  content: string;
  type: PromotionType;
  targetAudience: string;
  isActive: boolean;
  usageCount: number;
  maxUses?: number;
  validFrom?: string;
  validTo?: string;
  promotionalCodes?: string[];
  termsContent?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PromotionStats {
  totalPromotions?: number;
  activePromotions?: number;
  monthlyUsage?: number;
  totalReach?: number;
}

const promotionTypes: Record<PromotionType, typeof Mail> = {
  newsletter: Mail,
  survey: FileText,
  birthday: Gift,
  announcement: Megaphone,
  sale: TrendingUp,
  event: Calendar,
};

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

  const { data: promotionsData, isLoading, isFetching, error, refetch } = useQuery<{
    promotions?: Promotion[];
    tenantSlug?: string | null;
  }>({
    queryKey: ['/api/promotions'],
  });
  const { data: stats } = useQuery<PromotionStats>({
    queryKey: ['/api/promotion-stats'],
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
    });
    return wrapInEmailPreview(themedBody, {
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
  const filtered = promotions.filter((promotion) => {
    if (type !== 'all' && promotion.type !== type) return false;
    return (
      !term ||
      [promotion.title, promotion.description, audienceLabel(promotion.targetAudience)].some((value) =>
        value?.toLocaleLowerCase(i18n.language).includes(term),
      )
    );
  });
  const dateFormat = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });
  const formatDate = (value: string) => dateFormat.format(new Date(value));
  const total = stats?.totalPromotions ?? promotions.length;
  const active = stats?.activePromotions ?? promotions.filter((promotion) => promotion.isActive).length;

  const { refresh, coolingDown, cooldownTitle } = useRefreshCooldown("promotions", async () => {
    queryClient.invalidateQueries({ queryKey: ['/api/promotion-stats'] });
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
      <AudienceSummary
        items={[
          {
            icon: Target,
            label: t('promotionsPage.stats.totalPromotions'),
            value: stats || promotionsData ? total : undefined,
            hint: t('promotionsPage.stats.allPromotionalTemplates'),
            testId: 'promotions-stat-total',
          },
          {
            icon: CircleCheck,
            label: t('promotionsPage.stats.activePromotions'),
            value: stats || promotionsData ? active : undefined,
            share: total ? Math.round((active / total) * 100) : undefined,
            hint: t('promotionsPage.stats.currentlyInUse'),
            testId: 'promotions-stat-active',
          },
          {
            icon: Mail,
            label: t('promotionsPage.stats.monthlyUsage'),
            value: stats ? stats.monthlyUsage ?? 0 : undefined,
            hint: t('promotionsPage.stats.campaignsSent'),
            testId: 'promotions-stat-usage',
          },
          {
            icon: Users,
            label: t('promotionsPage.stats.totalReach'),
            value: stats ? stats.totalReach ?? 0 : undefined,
            hint: t('promotionsPage.stats.peopleReached'),
            testId: 'promotions-stat-reach',
          },
        ]}
      />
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
        {Object.keys(promotionTypes).map((value) => (
          <SelectItem key={value} value={value}>
            {t(`promotionsPage.types.${value}`)}
          </SelectItem>
        ))}
      </AudienceToolbar>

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
            }}
          >
            {t('promotionsPage.list.resetFilters')}
          </button>
        </div>
      ) : (
        <div className="ct-grid">
          {filtered.map((promotion) => {
            const Icon = promotionTypes[promotion.type] ?? Megaphone;
            const codes = promotion.promotionalCodes?.length ?? 0;
            const used = promotion.usageCount ?? 0;
            return (
              <article
                key={promotion.id}
                className="ct-entry"
                data-kind={promotion.type}
                aria-label={promotion.title}
                data-testid={`promotion-card-${promotion.id}`}
              >
                <div className="ct-entry-top">
                  <span className="ct-entry-badge">
                    <Icon size={15} />
                    {t(`promotionsPage.types.${promotion.type}`)}
                  </span>
                  <time dateTime={promotion.createdAt}>
                    {t('promotionsPage.list.created', { date: formatDate(promotion.createdAt) })}
                  </time>
                </div>
                <div className="pr-heading">
                  <h3 title={promotion.title}>{promotion.title}</h3>
                  <span className="pr-status" data-active={promotion.isActive}>
                    {promotion.isActive ? t('promotionsPage.status.active') : t('promotionsPage.status.inactive')}
                  </span>
                </div>
                {promotion.description && <p>{promotion.description}</p>}
                <div className="pr-meta">
                  {promotion.targetAudience && (
                    <span>
                      <Users size={14} />
                      {audienceLabel(promotion.targetAudience)}
                    </span>
                  )}
                  {codes > 0 && (
                    <span>
                      <Ticket size={14} />
                      {t('promotionsPage.list.codes', { count: codes })}
                    </span>
                  )}
                  {(promotion.validFrom || promotion.validTo) && (
                    <span>
                      <Calendar size={14} />
                      {promotion.validFrom && promotion.validTo
                        ? `${formatDate(promotion.validFrom)} – ${formatDate(promotion.validTo)}`
                        : promotion.validFrom
                          ? t('promotionsPage.list.from', { date: formatDate(promotion.validFrom) })
                          : t('promotionsPage.list.until', { date: formatDate(promotion.validTo!) })}
                    </span>
                  )}
                </div>
                <div className="ct-entry-footer">
                  <span className="ct-entry-count">
                    <strong>{used.toLocaleString(i18n.language)}</strong>
                    {promotion.maxUses
                      ? t('promotionsPage.list.usesOf', { max: promotion.maxUses.toLocaleString(i18n.language) })
                      : t('promotionsPage.list.uses', { count: used })}
                  </span>
                  <div className="ct-entry-tools">
                    <button
                      title={t('promotionsPage.actions.preview')}
                      aria-label={t('promotionsPage.actions.preview')}
                      onClick={() => setPreviewPromotion(promotion)}
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      title={promotion.isActive ? t('promotionsPage.actions.deactivate') : t('promotionsPage.actions.activate')}
                      aria-label={promotion.isActive ? t('promotionsPage.actions.deactivate') : t('promotionsPage.actions.activate')}
                      disabled={togglePromotionMutation.isPending}
                      onClick={() => togglePromotionMutation.mutate({ id: promotion.id, isActive: !promotion.isActive })}
                    >
                      {promotion.isActive ? <CirclePause size={16} /> : <CirclePlay size={16} />}
                    </button>
                    <button
                      className="ct-remove"
                      disabled={deletePromotionMutation.isPending}
                      title={t('promotionsPage.actions.delete')}
                      aria-label={t('promotionsPage.actions.delete')}
                      onClick={() => setDeleting(promotion)}
                    >
                      <Trash2 size={16} />
                    </button>
                    <button
                      className="nl-round"
                      title={t('promotionsPage.actions.edit')}
                      aria-label={t('promotionsPage.actions.edit')}
                      onClick={() => setLocation(`/promotions/${promotion.id}/edit`)}
                    >
                      <Pencil size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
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

          <DeviceSwitch value={previewDevice} onChange={setPreviewDevice} />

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
