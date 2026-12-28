import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CircleCheck, Folder, HardDrive, Headphones, Loader2, Sparkles, Star, Store, Users } from "lucide-react";
import { Link, useSearchParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { SubscriptionPlan, UserSubscriptionResponse } from "@shared/schema";
import { useTranslation } from "react-i18next";
import { includedShops, isDowngrade } from "@shared/planFeatures";
import { SubscriptionRenewal } from "@/components/SubscriptionRenewal";
import { BillingIllustration } from "@/components/tasky-illustrations";
import { usePermissions } from "@/hooks/usePermissions";
import { useDowngradeDialog } from "@/components/DowngradeDialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import "./subscribe.css";
import "./company-subscription.css";

function formatPrice(price: string | number) {
  return Number(price).toFixed(2).replace(/\.00$/, "");
}

function PlanLimits({ plan }: { plan: SubscriptionPlan }) {
  const { t } = useTranslation();
  const shops = includedShops(plan.maxShops);
  const unlimited = t("profile.subscription.unlimited");
  return (
    <ul className="cp-limits">
      <li>
        <Users aria-hidden />
        {plan.maxUsers ?? unlimited} {t("profile.subscription.users", { count: plan.maxUsers ?? undefined })}
      </li>
      <li>
        <Store aria-hidden />
        {shops ?? unlimited} {t("profile.subscription.shops", { count: shops ?? undefined })}
      </li>
      <li>
        <HardDrive aria-hidden />
        {plan.storageLimit == null ? unlimited : `${plan.storageLimit} GB`} {t("profile.subscription.storage")}
      </li>
      {plan.supportLevel && (
        <li>
          <Headphones aria-hidden />
          <span>{t(`profile.subscription.supportTypes.${plan.supportLevel}`, { defaultValue: plan.supportLevel })}</span>
        </li>
      )}
      {plan.maxProjects != null && (
        <li><Folder aria-hidden />{t("profile.subscription.maxProjects", { count: plan.maxProjects })}</li>
      )}
    </ul>
  );
}

function ImageStorageUsage({ subscriptionId, planId }: { subscriptionId: string; planId: string }) {
  const { t, i18n } = useTranslation();
  const { data, isError } = useQuery<{ usedBytes: number; limitBytes: number | null }>({
    queryKey: ["/api/subscription/image-storage", subscriptionId, planId],
    queryFn: async () => (await apiRequest("GET", "/api/subscription/image-storage")).json(),
    retry: 1,
    staleTime: 0,
    refetchOnMount: "always",
  });
  if (!data) return isError ? <p>{t("profile.subscription.storageUnavailable")}</p> : null;
  const { usedBytes, limitBytes } = data;
  const scale = usedBytes >= 1e9 ? 1e9 : usedBytes >= 1e6 ? 1e6 : usedBytes >= 1e3 ? 1e3 : 1;
  const used = (usedBytes / scale).toLocaleString(i18n.language, { maximumFractionDigits: 2 });
  const unit = scale === 1e9 ? "GB" : scale === 1e6 ? "MB" : scale === 1e3 ? "KB" : "B";
  const label = t("profile.subscription.imageStorage");
  const full = limitBytes !== null && usedBytes >= limitBytes;
  return (
    <div className="grid gap-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-semibold"><HardDrive size={16} aria-hidden />{label}</span>
        <span>{used} {unit} / {limitBytes === null ? t("profile.subscription.unlimited") : `${limitBytes / 1e9} GB`}</span>
      </div>
      {limitBytes !== null && limitBytes > 0 && (
        <progress aria-label={label} className="w-full h-2" max={limitBytes} value={Math.min(usedBytes, limitBytes)} />
      )}
      {full && <p role="status">{t("profile.subscription.storageFull")}</p>}
    </div>
  );
}

interface SubscriptionManagementProps {
  subscription: UserSubscriptionResponse['subscription'];
  plans: SubscriptionPlan[];
  onUpgrade: (planId: string, billingCycle: 'monthly' | 'yearly') => void;
  isUpgrading: boolean;
  isCheckingDowngrade?: boolean;
}

const SubscriptionManagement = ({ subscription, plans, onUpgrade, isUpgrading, isCheckingDowngrade }: SubscriptionManagementProps) => {
  const { t, i18n } = useTranslation();
  const { permissions } = usePermissions();
  const canManage = permissions['billing.manage_subscription'] === true;
  const [params] = useSearchParams();
  const selectedPlan = params.get('plan');
  const selectedCard = useRef<HTMLElement>(null);
  useEffect(() => {
    selectedCard.current?.focus({ preventScroll: true });
    selectedCard.current?.scrollIntoView({ block: 'center' });
  }, [selectedPlan]);

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>(
    subscription?.isYearly ? 'yearly' : 'monthly'
  );

  if (!subscription) return null;

  const currentPlan = subscription.plan;
  const yearly = billingCycle === "yearly";
  const trialEnd = subscription.status === "trialing" && subscription.trialEnd
    ? new Date(subscription.trialEnd) : null;
  const daysLeft = trialEnd ? Math.ceil((trialEnd.getTime() - Date.now()) / 86_400_000) : 0;

  if (!currentPlan) {
    return <div className="sb-state" role="status">{t("profile.subscription.loading")}</div>;
  }

  const currentPrice = subscription.isYearly ? currentPlan.yearlyPrice : currentPlan.price;

  return (
    <div className="cp-billing">
      <section className="cp-current" aria-label={t("profile.subscription.currentPlanButton")}>
        <div className="cp-current-head">
          <BillingIllustration />
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2>{currentPlan.displayName}</h2>
              <span className="sb-badge cp-current-badge">
                <CircleCheck size={14} aria-hidden />
                {t("profile.subscription.currentPlanButton")}
              </span>
            </div>
            <p>{currentPlan.description}</p>
          </div>
          <div className="sb-plan-price">
            {currentPrice != null && (
              <>
                <strong>${formatPrice(currentPrice)}</strong>
                <span>{t(subscription.isYearly ? "profile.subscription.perYear" : "profile.subscription.perMonth")}</span>
              </>
            )}
          </div>
        </div>
        <ImageStorageUsage subscriptionId={subscription.id} planId={currentPlan.id} />
        {trialEnd && daysLeft > 0 && (
          <div className="sb-note">
            <Sparkles size={18} aria-hidden />
            <p>
              <strong>{t("profile.subscription.trialActive")}</strong>
              {" · "}{t("profile.subscription.trialRemaining", {
                count: daysLeft, date: trialEnd.toLocaleDateString(i18n.language, { dateStyle: "long" }),
              })}
            </p>
          </div>
        )}
        {canManage && (subscription.canManageRenewal || subscription.scheduledChange) && (
          <div className="sb-renewal"><SubscriptionRenewal subscription={subscription} /></div>
        )}
      </section>

      <section aria-labelledby="cp-compare-plans">
        <div className="sb-change-head">
          <h2 id="cp-compare-plans">{t("profile.subscription.availablePlans")}</h2>
          <div className="sb-cycle" role="group" aria-label={t("profile.subscription.billingCycle")}>
            <button type="button" aria-pressed={!yearly} onClick={() => setBillingCycle("monthly")}>
              {t("profile.subscription.monthly")}
            </button>
            <button type="button" aria-pressed={yearly} onClick={() => setBillingCycle("yearly")}>
              {t("profile.subscription.yearly")}
              <span>{t("profile.subscription.save20")}</span>
            </button>
          </div>
        </div>

        <div className="sb-plans">
          {plans.map(plan => {
            const samePlan = plan.id === currentPlan.id;
            const monthly = Number(plan.price);
            const isCurrent = samePlan && (monthly === 0 || Boolean(subscription.isYearly) === yearly);
            const scheduled = subscription.scheduledChange;
            const isScheduled = scheduled?.planId === plan.id && (monthly === 0 || scheduled.isYearly === yearly);
            const trial = subscription.trialEligible && monthly > 0 && plan.trialDays;
            const isSelected = plan.id === selectedPlan;
            const downgrade = isDowngrade(currentPlan, plan);
            const unavailable = yearly && monthly > 0 && plan.yearlyPrice == null;
            const price = yearly && plan.yearlyPrice != null ? Number(plan.yearlyPrice) : monthly;
            const savings = yearly && !unavailable ? monthly * 12 - price : 0;
            const name = plan.displayName.replace(/ Plan$/, "");
            const busy = isUpgrading || (downgrade && isCheckingDowngrade);

            return (
              <article
                key={plan.id}
                ref={isSelected ? selectedCard : undefined}
                tabIndex={isSelected ? -1 : undefined}
                aria-label={plan.displayName}
                className="sb-plan"
                data-plan={plan.name}
                data-selected={isCurrent || undefined}
                data-highlighted={isSelected || undefined}
              >
                <div className="sb-plan-top">
                  <div className="sb-plan-heading">
                    <h3>{name}</h3>
                    {plan.isPopular && (
                      <span className="sb-badge">
                        <Star size={13} fill="#ffdc64" aria-hidden />
                        {t("profile.subscription.mostPopular")}
                      </span>
                    )}
                  </div>
                  <div className="cp-rate">
                    <div>
                      <div className="sb-plan-price">
                        <strong>${formatPrice(price)}</strong>
                        <span>{t(yearly && !unavailable ? "profile.subscription.perYear" : "profile.subscription.perMonth")}</span>
                      </div>
                      {savings > 0 && <p>{t("profile.subscription.savePerYear", { amount: formatPrice(savings) })}</p>}
                    </div>
                    {["Free", "Light", "Basic", "Plus", "Pro"].includes(plan.name) && (
                      <img src={`/images/plan-${plan.name.toLowerCase()}.svg`} alt="" />
                    )}
                  </div>
                </div>
                <p className="cp-description">{plan.description}</p>
                <button
                  type="button"
                  aria-current={isCurrent || undefined}
                  className={`nl-btn sb-plan-action${plan.isPopular && !isCurrent ? " nl-primary" : ""}`}
                  disabled={isCurrent || !!scheduled || !!subscription.cancelAtPeriodEnd || unavailable || isUpgrading || isCheckingDowngrade || !canManage}
                  onClick={() => onUpgrade(plan.id, billingCycle)}
                >
                  {isCurrent ? (
                    <><CircleCheck size={17} aria-hidden />{t("profile.subscription.currentPlanButton")}</>
                  ) : isScheduled ? (
                    t('profile.subscription.scheduled')
                  ) : unavailable ? (
                    t("profile.subscription.monthlyOnly")
                  ) : busy ? (
                    <><Loader2 className="animate-spin" size={16} aria-hidden />{t(isUpgrading ? "profile.subscription.processing" : "profile.subscription.checking")}</>
                  ) : trial ? (
                    t("profile.subscription.startTrial", { count: trial })
                  ) : samePlan ? (
                    t(yearly ? "profile.subscription.switchYearly" : "profile.subscription.switchMonthly")
                  ) : (
                    <>
                      {t(downgrade ? "profile.subscription.downgrade" : "profile.subscription.upgrade", { plan: name })}
                      <ArrowRight size={16} aria-hidden />
                    </>
                  )}
                </button>
                <ul className="cp-features">
                  {plan.features.map(feature => (
                    <li key={feature}>
                      <span className="sb-included"><Check size={13} strokeWidth={3} aria-hidden /></span>
                      {feature}
                    </li>
                  ))}
                </ul>
                <PlanLimits plan={plan} />
              </article>
            );
          })}
        </div>
      </section>

      <p className="sb-help">
        {t("profile.subscription.needHelp")}{" "}
        <a href="mailto:support@zendwise.com">{t("profile.subscription.contactSupport")}</a>
      </p>
    </div>
  );
};

export function CompanySubscription() {
  const { t } = useTranslation();
  const { toast } = useToast();

  // Check if user already has a subscription
  const { data: userSubscription, isLoading: subscriptionLoading, error: subscriptionError, refetch: refetchSubscription } = useQuery<UserSubscriptionResponse>({
    queryKey: ['/api/subscription/my-subscription'],
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 60 * 1000, // 1 minute
  });

  // Fetch subscription plans
  const { data: plans, isLoading: plansLoading, error: plansError, refetch: refetchPlans } = useQuery<SubscriptionPlan[]>({
    queryKey: ['/api/subscription/plans'],
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 3,
  });

  // Upgrade subscription mutation — uses Stripe Checkout redirect
  const upgradeSubscriptionMutation = useMutation({
    mutationFn: async (change: { planId: string; billingCycle: 'monthly' | 'yearly'; expectedEnd?: string }) => {
      const response = await apiRequest('POST', '/api/subscription/upgrade-subscription', change);
      return response.json();
    },
    onSuccess: (data: any) => {
      if (data.requiresPayment && data.checkoutUrl) {
        // Redirect to Stripe Checkout hosted page
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.scheduled) {
        toast({ title: t('profile.subscription.changeScheduled') });
        queryClient.invalidateQueries({ queryKey: ['/api/subscription/my-subscription'] });
        return;
      }
      toast({
        title: t('profile.subscription.subscriptionUpdated'),
        description: t('profile.subscription.subscriptionUpdatedDescription'),
      });
      // Limits, users and shops all change with the plan. Shops may no longer be
      // readable at all, so drop them rather than keep showing the old list.
      queryClient.resetQueries({ queryKey: ['/api/shops'] });
      queryClient.invalidateQueries();
    },
    onError: (error: any) => {
      toast({
        title: t('profile.subscription.updateError'),
        description: error.message || t('profile.subscription.updateErrorDescription'),
        variant: "destructive",
      });
    }
  }, queryClient);

  const { requestDowngrade, isChecking: isCheckingDowngrade, dialog: downgradeDialog } =
    useDowngradeDialog(change => upgradeSubscriptionMutation.mutate(change));

  const handleUpgrade = (planId: string, billingCycle: 'monthly' | 'yearly') => {
    // Determine if this is a downgrade
    const targetPlan = plans?.find((p: SubscriptionPlan) => p.id === planId);
    const currentPlanData = userSubscription?.subscription?.plan;
    if (currentPlanData && targetPlan && isDowngrade(currentPlanData, targetPlan)) {
      requestDowngrade({ planId, billingCycle });
    } else {
      if (userSubscription?.subscription?.canManageRenewal && targetPlan &&
          !window.confirm(`Switch to ${targetPlan.displayName} at $${billingCycle === 'yearly' ? targetPlan.yearlyPrice : targetPlan.price} per ${billingCycle === 'yearly' ? 'year' : 'month'}? ${userSubscription.subscription.status === 'trialing' ? 'Your trial end date stays the same.' : 'Prorated charges may apply immediately.'}`)) return;
      upgradeSubscriptionMutation.mutate({ planId, billingCycle });
    }
  };

  return (
    <>
      {subscriptionLoading || plansLoading ? (
        <div className="sb-state" role="status">
          <Loader2 size={28} className="animate-spin" aria-hidden />
          {t("profile.subscription.loading")}
        </div>
      ) : plansError || subscriptionError ? (
        <div className="sb-state" role="alert">
          <p>{t("profile.subscription.loadError")}</p>
          <button className="nl-btn" onClick={() => subscriptionError ? refetchSubscription() : refetchPlans()}>
            {t("profile.subscription.retry")}
          </button>
        </div>
      ) : userSubscription?.subscription ? (
        <SubscriptionManagement
          subscription={userSubscription.subscription}
          plans={plans || []}
          onUpgrade={handleUpgrade}
          isUpgrading={upgradeSubscriptionMutation.isPending}
          isCheckingDowngrade={isCheckingDowngrade}
        />
      ) : (
        <div className="sb-state">
          <div className="w-20"><BillingIllustration /></div>
          <h2 className="text-xl font-extrabold">{t("profile.subscription.noSubscription")}</h2>
          <Link href="/select-plan" className="nl-btn nl-primary">
            {t("profile.subscription.chooseYourPlan")} <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      )}
      {downgradeDialog}
    </>
  );
}
