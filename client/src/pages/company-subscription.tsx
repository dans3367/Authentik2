import { useEffect, useRef, useState } from "react";
import { Check, CreditCard, Loader2, Star } from "lucide-react";
import { Link, useSearchParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { SubscriptionPlan, UserSubscriptionResponse } from "@shared/schema";
import { useTranslation } from "react-i18next";
import { includedShops } from "@shared/planFeatures";
import { SubscriptionRenewal } from "@/components/SubscriptionRenewal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/usePermissions";
import { cn } from "@/lib/utils";
import { useDowngradeDialog } from "@/components/DowngradeDialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";

interface SubscriptionManagementProps {
  subscription: UserSubscriptionResponse['subscription'];
  plans: SubscriptionPlan[];
  onUpgrade: (planId: string, billingCycle: 'monthly' | 'yearly') => void;
  isUpgrading: boolean;
  isCheckingDowngrade?: boolean;
}

const SubscriptionManagement = ({ subscription, plans, onUpgrade, isUpgrading, isCheckingDowngrade }: SubscriptionManagementProps) => {
  const { t } = useTranslation();
  const { permissions } = usePermissions();
  const canManage = permissions['billing.manage_subscription'] === true;
  const [params] = useSearchParams();
  const selectedPlan = params.get('plan');
  const selectedCard = useRef<HTMLDivElement>(null);
  useEffect(() => {
    selectedCard.current?.focus({ preventScroll: true });
    selectedCard.current?.scrollIntoView({ block: 'center' });
  }, [selectedPlan]);

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>(
    subscription?.isYearly ? 'yearly' : 'monthly'
  );

  if (!subscription) return null;

  const currentPlan = subscription.plan;
  const isTrialing = subscription.status === 'trialing' && !!subscription.trialEnd;
  const trialEndsAt = subscription.trialEnd ? new Date(subscription.trialEnd) : null;
  const daysLeft = trialEndsAt ? Math.ceil((trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;

  if (!currentPlan) {
    return (
      <div className="text-center">
        <h2 className="text-xl font-bold mb-4">{t('profile.subscription.loading')}</h2>
      </div>
    );
  }

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <div className="space-y-8">
      {/* Current Subscription Status */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 p-6 rounded-lg border border-blue-200 dark:border-blue-700">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-xl font-bold text-blue-900 dark:text-blue-100">{currentPlan.displayName}</h3>
            <p className="text-blue-700 dark:text-blue-300">{currentPlan.description}</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-blue-900 dark:text-blue-100">
              ${subscription.isYearly ? currentPlan.yearlyPrice : currentPlan.price}
            </div>
            <div className="text-sm text-blue-700 dark:text-blue-300">
              {t(subscription.isYearly ? 'profile.subscription.perYear' : 'profile.subscription.perMonth')}
            </div>
          </div>
        </div>

        {isTrialing && daysLeft !== null && daysLeft > 0 && (
          <div className="bg-yellow-100 dark:bg-yellow-900/50 border border-yellow-300 dark:border-yellow-700 rounded-md p-3 mb-4">
            <p className="text-yellow-800 dark:text-yellow-200 text-sm">
              <strong>{t('profile.subscription.trialActive')}:</strong> {daysLeft} {t('profile.subscription.daysRemaining')} {formatDate(trialEndsAt!)}
            </p>
          </div>
        )}

        {canManage && <SubscriptionRenewal subscription={subscription} />}
      </div>

      {/* Upgrade Options */}
      <div>
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-semibold">{t('profile.subscription.availablePlans')}</h3>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-gray-600 dark:text-gray-400">{t('profile.subscription.billingCycle')}:</span>
            <Tabs value={billingCycle} onValueChange={(value) => setBillingCycle(value as 'monthly' | 'yearly')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="monthly">{t('profile.subscription.monthly')}</TabsTrigger>
                <TabsTrigger value="yearly">
                  {t('profile.subscription.yearly')}
                  <Badge variant="secondary" className="ml-2">{t('profile.subscription.save20')}</Badge>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {plans?.map((plan) => {
            const isCurrent = plan.id === currentPlan.id && (Number(plan.price) === 0 ||
              Boolean(subscription.isYearly) === (billingCycle === 'yearly'));
            const trial = subscription.trialEligible && Number(plan.price) > 0 && plan.trialDays;
            const isSelected = plan.id === selectedPlan;
            const isUpgrade = parseFloat(plan.price) > parseFloat(currentPlan.price);
            const isDowngrade = parseFloat(plan.price) < parseFloat(currentPlan.price);

            return (
              <Card
                key={plan.id}
                ref={isSelected ? selectedCard : undefined}
                tabIndex={isSelected ? -1 : undefined}
                className={cn(
                  'relative',
                  isSelected && 'outline outline-2 outline-offset-4 outline-primary',
                  plan.isPopular && 'border-primary shadow-lg',
                  isCurrent && 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-600'
                )}
              >
                {plan.isPopular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    <Badge className="bg-primary text-primary-foreground px-3 py-1">
                      <Star className="w-3 h-3 mr-1" />
                      {t('profile.subscription.mostPopular')}
                    </Badge>
                  </div>
                )}

                <CardHeader className="text-center pb-4">
                  <CardTitle className="text-xl">{plan.displayName}</CardTitle>
                  <CardDescription className="text-sm">{plan.description}</CardDescription>

                  <div className="py-4">
                    <div className="text-3xl font-bold">
                      ${billingCycle === 'yearly' ? plan.yearlyPrice : plan.price}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {t(billingCycle === 'yearly' ? 'profile.subscription.perYear' : 'profile.subscription.perMonth')}
                    </div>
                    {billingCycle === 'yearly' && plan.yearlyPrice && (
                      <div className="text-xs text-green-600 mt-1">
                        {t('profile.subscription.savePerYear', { amount: ((parseFloat(plan.price) * 12) - parseFloat(plan.yearlyPrice)).toFixed(2) })}
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <Button
                    variant={isCurrent ? "outline" : "default"}
                    className="w-full"
                    disabled={isCurrent || isUpgrading || isCheckingDowngrade || !canManage}
                    onClick={() => onUpgrade(plan.id, billingCycle)}
                  >
                    {isUpgrading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t('profile.subscription.processing')}
                      </>
                    ) : isDowngrade && isCheckingDowngrade ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t('profile.subscription.checking', 'Checking...')}
                      </>
                    ) : isCurrent ? (
                      t('profile.subscription.currentPlanButton')
                    ) : trial ? (
                      `Start ${trial}-day free trial`
                    ) : plan.id === currentPlan.id ? (
                      `Switch to ${billingCycle}`
                    ) : isUpgrade ? (
                      t('profile.subscription.upgrade')
                    ) : (
                      t('profile.subscription.downgrade')
                    )}
                  </Button>

                  <ul className="space-y-2">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-center text-sm">
                        <Check className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 pt-4 border-t text-xs text-muted-foreground">
                    <div className="space-y-1">
                      {plan.maxUsers && <div>{t('profile.subscription.maxUsers', { count: plan.maxUsers })}</div>}
                      {plan.maxShops !== null && <div>{t('profile.subscription.maxShops', { count: includedShops(plan.maxShops) ?? 1 })}</div>}
                      {plan.maxProjects && <div>{t('profile.subscription.maxProjects', { count: plan.maxProjects })}</div>}
                      {plan.storageLimit && <div>{t('profile.subscription.storageLimit', { size: plan.storageLimit })}</div>}
                      <div className="capitalize">{t('profile.subscription.supportLevel', { level: plan.supportLevel })}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <div className="text-center text-sm text-muted-foreground">
        <p>{t('profile.subscription.needHelp')} <a href="mailto:support@example.com" className="text-primary hover:underline">{t('profile.subscription.contactSupport')}</a></p>
      </div>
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
    mutationFn: async ({ planId, billingCycle }: { planId: string; billingCycle: 'monthly' | 'yearly' }) => {
      const response = await apiRequest('POST', '/api/subscription/upgrade-subscription', { planId, billingCycle });
      return response.json();
    },
    onSuccess: (data: any) => {
      if (data.requiresPayment && data.checkoutUrl) {
        // Redirect to Stripe Checkout hosted page
        window.location.href = data.checkoutUrl;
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
    const currentPrice = currentPlanData ? parseFloat(currentPlanData.price) : 0;
    const targetPrice = targetPlan ? parseFloat(targetPlan.price) : 0;
    const isDowngrade = targetPrice < currentPrice ||
      (targetPlan?.featureSet === 'light' && currentPlanData?.featureSet === 'full');

    if (isDowngrade) {
      requestDowngrade({ planId, billingCycle });
    } else {
      if (userSubscription?.subscription?.canManageRenewal && targetPlan &&
          !window.confirm(`Switch to ${targetPlan.displayName} at $${billingCycle === 'yearly' ? targetPlan.yearlyPrice : targetPlan.price} per ${billingCycle === 'yearly' ? 'year' : 'month'}? ${userSubscription.subscription.status === 'trialing' ? 'Your trial end date stays the same.' : 'Prorated charges may apply immediately.'}`)) return;
      upgradeSubscriptionMutation.mutate({ planId, billingCycle });
    }
  };

  return (
    <>
      <Card className="bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-gray-900 dark:text-gray-50">
            {t('profile.subscription.title')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Show loading state */}
          {subscriptionLoading || plansLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
              <span className="ml-4">{t('profile.subscription.loading')}</span>
            </div>
          ) : plansError || subscriptionError ? (
            <div className="text-center py-8">
              <p className="text-red-600 dark:text-red-400 mb-4">
                {t('profile.subscription.loadError')}
              </p>
              <Button onClick={() => subscriptionError ? refetchSubscription() : refetchPlans()} variant="outline">
                {t('profile.subscription.retry')}
              </Button>
            </div>
          ) : userSubscription?.subscription ? (
            /* Show subscription management for existing subscribers */
            <SubscriptionManagement
              subscription={userSubscription.subscription}
              plans={plans || []}
              onUpgrade={handleUpgrade}
              isUpgrading={upgradeSubscriptionMutation.isPending}
              isCheckingDowngrade={isCheckingDowngrade}
            />
          ) : (
            /* No subscription — link to plan selection page */
            <div className="text-center py-12 space-y-4">
              <CreditCard className="mx-auto h-12 w-12 text-muted-foreground" />
              <h3 className="text-xl font-semibold">{t('profile.subscription.chooseYourPlan')}</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                You don't have an active subscription yet. Choose a plan to get started.
              </p>
              <Link href="/select-plan">
                <Button size="lg">
                  <CreditCard className="mr-2 h-4 w-4" />
                  Choose a Plan
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
      {downgradeDialog}
    </>
  );
}
