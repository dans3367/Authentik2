import { includedShops } from "@shared/planFeatures";
import { SubscriptionRenewal } from "@/components/SubscriptionRenewal";
import { useState, useEffect, type ReactNode } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import {
  ArrowRight, Cake, Calendar, ChartNoAxesCombined, Check, CircleCheck, CreditCard,
  Folder, HardDrive, Headphones, Loader2, Mail, Newspaper, Shield, Sparkles, Star, Store,
  UserCog, Users, type LucideIcon,
} from "lucide-react";
import { AudienceHeader } from "@/components/Audience";
import { useDowngradeDialog } from "@/components/DowngradeDialog";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { useRefreshCooldown } from "@/hooks/useRefreshCooldown";
import { clearCachedFlag, subscriptionCacheKey } from "@/lib/protectedFlagCache";
import type { SubscriptionPlan, UserSubscriptionResponse } from "@shared/schema";
import "./subscribe.css";

function SubscribeArt() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 72"
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g stroke="#17171d" transform="rotate(-8 48 38)">
        <rect x="12" y="16" width="70" height="44" rx="8" fill="#c7b2ff" />
        <path d="M12 28h70" strokeWidth="6" />
        <rect x="21" y="40" width="16" height="10" rx="2.5" fill="#ffdf72" />
        <path d="M46 46h12M64 46h8" />
      </g>
      <path stroke="currentColor" d="M8 9v11M2.5 14.5h11M86 6l2-6m4 13 6-3M5 60l6-3" />
      <path stroke="#17171d" d="m84 44 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#a8edbf" />
    </svg>
  );
}

// Page frame shared by the management view and the loading/empty states.
function SubscribeFrame({ children }: { children: ReactNode }) {
  return (
    <div className="nl-width nl-page subscribe-page">
      <AudienceHeader title="Subscription" illustration={<SubscribeArt />}>
        {null}
      </AudienceHeader>
      {children}
    </div>
  );
}

function SubscribeState({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <SubscribeFrame>
      <div className="sb-state">
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </SubscribeFrame>
  );
}

const planSummaries: Record<string, string> = {
  Light: "Birthdays and yearly contact",
  Basic: "For individuals",
  Free: "For individuals",
  Plus: "For growing teams",
  Pro: "For larger teams",
};

function PlanLimit({ icon: Icon, label, value }: {
  icon: LucideIcon;
  label: string;
  value: string | number | boolean | null;
}) {
  return (
    <div>
      <dt><Icon size={17} aria-hidden />{label}</dt>
      <dd>
        {value === true ? (
          <span className="sb-included">
            <Check size={14} strokeWidth={3} aria-hidden />
            <span className="sr-only">Included</span>
          </span>
        ) : value === false || value === 0 ? (
          <span className="sb-unavailable">
            <span aria-hidden>—</span>
            <span className="sr-only">Not included</span>
          </span>
        ) : value ?? "Unlimited"}
      </dd>
    </div>
  );
}

function PlanLimits({ plan, showProjects }: { plan: SubscriptionPlan; showProjects: boolean }) {
  const support = plan.supportLevel === "email" ? "Basic email"
    : plan.supportLevel === "priority" ? "Priority email"
    : plan.supportLevel === "dedicated" ? "Dedicated" : plan.supportLevel ?? false;

  const full = plan.featureSet !== "light";

  return (
    <dl className="sb-limits">
      <PlanLimit icon={Cake} label="Birthdays & yearly contact" value />
      <PlanLimit icon={Newspaper} label="Newsletters" value={full} />
      <PlanLimit icon={Sparkles} label="AI tools" value={full} />
      <PlanLimit icon={Users} label="Users" value={plan.maxUsers === 1 && !plan.allowUsersManagement ? "1 owner" : plan.maxUsers} />
      <PlanLimit icon={Store} label="Shops" value={includedShops(plan.maxShops)} />
      {showProjects && <PlanLimit icon={Folder} label="Projects" value={plan.maxProjects} />}
      <PlanLimit icon={Mail} label="Emails per month" value={plan.monthlyEmailLimit?.toLocaleString("en-US") ?? null} />
      <PlanLimit icon={HardDrive} label="Storage" value={plan.storageLimit == null ? null : `${plan.storageLimit} GB`} />
      <PlanLimit icon={Headphones} label="Support" value={support} />
      <PlanLimit icon={UserCog} label="User & role management" value={!!(plan.allowUsersManagement && plan.allowRolesManagement)} />
      <PlanLimit icon={ChartNoAxesCombined} label="Advanced analytics" value={plan.features.includes("Advanced analytics")} />
    </dl>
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
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>(
    subscription?.isYearly ? 'yearly' : 'monthly'
  );

  if (!subscription) return null;

  const currentPlan = subscription.plan;
  const isTrialing = subscription.status === 'trialing' && !!subscription.trialEnd;
  const trialEndsAt = subscription.trialEnd ? new Date(subscription.trialEnd) : null;
  const currentPeriodEnd = new Date(subscription.currentPeriodEnd);
  const daysLeft = trialEndsAt ? Math.ceil((trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;

  // Handle case where plan might not be loaded
  if (!currentPlan) {
    return (
      <SubscribeState>
        <Loader2 className="h-7 w-7 animate-spin" />
        <p>Loading subscription details...</p>
      </SubscribeState>
    );
  }

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const isFree = Number(currentPlan.price) === 0;
  const yearly = billingCycle === 'yearly';
  const showProjects = plans.some(plan => plan.maxProjects != null);
  const statusTone = isTrialing ? 'trial' : subscription.status === 'active' ? 'active' : 'alert';

  return (
    <SubscribeFrame>
      {/* Current plan */}
      <section className="sb-current" aria-label="Current plan">
        <div className="sb-current-head">
          <div>
            <span className="sb-eyebrow">Current plan</span>
            <h2>{currentPlan.displayName}</h2>
            {currentPlan.description && <p className="nl-caption">{currentPlan.description}</p>}
          </div>
          <div className="sb-price">
            <strong>${subscription.isYearly ? currentPlan.yearlyPrice : currentPlan.price}</strong>
            <span>per {subscription.isYearly ? 'year' : 'month'}</span>
          </div>
        </div>

        <div className="sb-stats">
          <div>
            <span className="ct-icon"><CreditCard size={20} /></span>
            <div>
              <h3>Status</h3>
              <span className={`sb-status sb-status-${statusTone}`}>
                {isTrialing ? `Trial · ${daysLeft} days left` : subscription.status}
              </span>
            </div>
          </div>
          <div>
            <span className="ct-icon"><Calendar size={20} /></span>
            <div>
              <h3>{isFree ? 'Plan' : subscription.cancelAtPeriodEnd ? 'Access ends' : isTrialing ? 'Trial ends' : 'Next billing'}</h3>
              <strong>{isFree ? 'Free · No recurring charge' : formatDate(isTrialing && trialEndsAt ? trialEndsAt : currentPeriodEnd)}</strong>
            </div>
          </div>
          <div>
            <span className="ct-icon"><Users size={20} /></span>
            <div>
              <h3>Seats</h3>
              <strong>{currentPlan.maxUsers ? `${currentPlan.maxUsers} users` : 'Unlimited users'}</strong>
            </div>
          </div>
        </div>

        {currentPlan.features.length > 0 && (
          <ul className="sb-chips">
            {currentPlan.features.slice(0, 4).map((feature, index) => (
              <li key={index}>
                <Check size={14} />
                {feature}
              </li>
            ))}
          </ul>
        )}

        {isTrialing && (
          <div className="sb-note">
            <Sparkles size={18} />
            <div>
              <h4>Free trial active</h4>
              <p>
                Your free trial ends on {formatDate(trialEndsAt!)}.
                {!subscription.cancelAtPeriodEnd && ' Cancel before then to avoid a charge.'}
              </p>
            </div>
          </div>
        )}
        <div className="sb-renewal">
          <SubscriptionRenewal subscription={subscription} />
        </div>
      </section>

      {/* Compare plans */}
      <section className="sb-change" aria-labelledby="sb-change-title">
        <div className="sb-change-head">
          <h2 id="sb-change-title">Compare plans</h2>
          <div className="sb-cycle" role="group" aria-label="Billing cycle">
            <button type="button" aria-pressed={billingCycle === 'monthly'} onClick={() => setBillingCycle('monthly')}>
              Monthly
            </button>
            <button type="button" aria-pressed={billingCycle === 'yearly'} onClick={() => setBillingCycle('yearly')}>
              Yearly
              <span>Save 20%</span>
            </button>
          </div>
        </div>

        <div className="sb-plans">
          {plans.map((plan) => {
            const samePlan = plan.id === currentPlan.id;
            const monthly = Number(plan.price);
            const isCurrent = samePlan && (monthly === 0 || Boolean(subscription.isYearly) === yearly);
            const trial = subscription.trialEligible && monthly > 0 && plan.trialDays;
            const isUpgrade = monthly > Number(currentPlan.price);
            const annual = yearly && plan.yearlyPrice != null ? Number(plan.yearlyPrice) : null;
            const yearlySaving = annual == null ? 0 : monthly * 12 - annual;
            const unavailable = yearly && monthly > 0 && annual == null;
            const price = annual == null ? monthly : annual / 12;
            const title = plan.displayName.replace(/ Plan$/, "");
            const summary = planSummaries[plan.name];

            return (
              <article
                key={plan.id}
                className="sb-plan"
                data-plan={plan.name}
                data-selected={samePlan || undefined}
              >
                <div className="sb-plan-top">
                  <div className="sb-plan-heading">
                    <h3>{title}</h3>
                    {isCurrent ? (
                      <span className="sb-badge sb-badge-current"><Check size={14} strokeWidth={3} />Current plan</span>
                    ) : plan.isPopular ? (
                      <span className="sb-badge"><Star size={13} fill="#ffdc64" />Most popular</span>
                    ) : yearlySaving > 0 ? (
                      <span className="sb-badge">Save ${yearlySaving.toFixed(2)}/year</span>
                    ) : null}
                  </div>
                  <div className="sb-plan-price">
                    <strong>${Number.isInteger(price) ? price : price.toFixed(2)}</strong>
                    <span>/ month</span>
                  </div>
                  <p>
                    {unavailable ? "Monthly billing only" : annual != null && annual > 0
                      ? `$${annual.toFixed(2)} billed yearly`
                      : summary ?? plan.description}
                  </p>
                  {summary && <img src={`/images/plan-${plan.name.toLowerCase()}.svg`} alt="" />}
                </div>

                <PlanLimits plan={plan} showProjects={showProjects} />

                <button
                  type="button"
                  aria-current={isCurrent || undefined}
                  className={`nl-btn sb-plan-action${!isCurrent && (isUpgrade || samePlan) ? ' nl-primary' : ''}`}
                  onClick={() => onUpgrade(plan.id, billingCycle)}
                  disabled={isCurrent || unavailable || isUpgrading || isCheckingDowngrade}
                >
                  {isCurrent ? (
                    <><CircleCheck size={18} />Current plan</>
                  ) : unavailable ? (
                    "Unavailable yearly"
                  ) : isUpgrading ? (
                    <><Loader2 className="h-4 w-4 animate-spin" />Redirecting to checkout...</>
                  ) : !isUpgrade && isCheckingDowngrade ? (
                    <><Loader2 className="h-4 w-4 animate-spin" />Checking...</>
                  ) : trial ? (
                    `Start ${trial}-day free trial`
                  ) : (
                    <>Switch to {samePlan ? billingCycle : title}<ArrowRight size={17} /></>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <p className="sb-help">
        Need help choosing? <a href="mailto:support@zendwise.com">Contact our support team</a>
      </p>
    </SubscribeFrame>
  );
};

export default function Subscribe() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const { toast } = useToast();
  const { user, isLoading: authLoading, isAuthenticated, isInitialized } = useReduxAuth();

  // Parse URL params for Stripe Checkout return
  const searchParams = new URLSearchParams(searchString);
  const checkoutSuccess = searchParams.get('session_id');
  const checkoutCanceled = searchParams.get('canceled') === 'true';

  // Check if user already has a subscription - moved before conditional returns
  const { data: userSubscription, isLoading: subscriptionLoading } = useQuery<UserSubscriptionResponse>({
    queryKey: ['/api/subscription/my-subscription'],
    enabled: isInitialized && !!user && !authLoading && user?.role === 'Owner',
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

  const { refresh, coolingDown, cooldownTitle } = useRefreshCooldown("subscription-plans", refetchPlans);

  // Stripe Checkout redirect mutation — used for both new signups and upgrades
  // Server creates a Stripe Checkout Session and returns the URL to redirect to
  const upgradeSubscriptionMutation = useMutation({
    mutationFn: async (data: { planId: string; billingCycle: 'monthly' | 'yearly' }) => {
      const response = await apiRequest("POST", "/api/subscription/upgrade-subscription", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.requiresPayment && data.checkoutUrl) {
        // Redirect to Stripe Checkout hosted page
        window.location.href = data.checkoutUrl;
        return;
      }

      // Plan change that doesn't require payment (e.g. downgrade)
      toast({
        title: "Plan Updated!",
        description: "Your subscription has been successfully updated.",
      });
      window.location.reload();
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update subscription",
        variant: "destructive",
      });
    },
  });

  // Confirm upgrade checkout mutation (called after Stripe redirect back)
  const confirmUpgradeMutation = useMutation({
    mutationFn: async (data: { sessionId: string }) => {
      const response = await apiRequest("POST", "/api/subscription/confirm-checkout", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "Plan Upgraded!",
          description: "Your subscription has been updated successfully.",
        });
        // Clear subscription cache so ProtectedRoute re-checks against the
        // server (the plan changed; the cached `active` flag is now stale).
        if (user?.id) clearCachedFlag(subscriptionCacheKey(user.id));
        // Reload to show updated subscription data
        setTimeout(() => {
          window.location.href = '/subscribe';
        }, 1000);
      }
    },
    onError: (error: any) => {
      toast({
        title: "Confirmation Issue",
        description: "We couldn’t verify this checkout. Refresh to retry confirmation.",
        variant: "destructive",
      });
    },
  });

  // Handle return from Stripe Checkout (upgrade flow)
  useEffect(() => {
    if (isInitialized && isAuthenticated && checkoutSuccess && !confirmUpgradeMutation.isPending && !confirmUpgradeMutation.isSuccess) {
      confirmUpgradeMutation.mutate({ sessionId: checkoutSuccess });
    }
  }, [checkoutSuccess, isInitialized, isAuthenticated]);

  useEffect(() => {
    if (checkoutCanceled) {
      toast({
        title: "Checkout Canceled",
        description: "Your subscription was not changed.",
      });
      setLocation('/subscribe', { replace: true });
    }
  }, [checkoutCanceled]);

  // Redirect to plan selection when user has no subscription
  useEffect(() => {
    if (!subscriptionLoading && userSubscription && !userSubscription.subscription) {
      setLocation('/select-plan');
    }
  }, [userSubscription, subscriptionLoading]);

  const { requestDowngrade, isChecking: isCheckingDowngrade, dialog: downgradeDialog } = useDowngradeDialog(change => {
    setSelectedPlanId(change.planId);
    upgradeSubscriptionMutation.mutate(change);
  });

  const handleUpgrade = (planId: string, billingCycle: 'monthly' | 'yearly') => {
    const target = plans?.find(plan => plan.id === planId);
    const current = userSubscription?.subscription?.plan;
    if (target && (Number(target.price) < Number(current?.price ?? 0) ||
        (target.featureSet === 'light' && current?.featureSet === 'full'))) {
      requestDowngrade({ planId, billingCycle });
      return;
    }
    if (target && userSubscription?.subscription?.canManageRenewal &&
      !window.confirm(`Switch to ${target.displayName} at $${billingCycle === 'yearly' ? target.yearlyPrice : target.price} per ${billingCycle === 'yearly' ? 'year' : 'month'}? ${userSubscription.subscription.status === 'trialing' ? 'Your trial end date stays the same.' : 'Prorated charges may apply immediately.'}`)) return;
    setSelectedPlanId(planId);
    upgradeSubscriptionMutation.mutate({ planId, billingCycle });
  };

  // Redirect unauthenticated users immediately
  if (isInitialized && !isAuthenticated) {
    setLocation('/auth');
    return null;
  }

  // Show loading while authentication is being determined
  if (!isInitialized || authLoading) {
    return (
      <SubscribeState>
        <Loader2 className="h-7 w-7 animate-spin" />
        <p>Authenticating...</p>
      </SubscribeState>
    );
  }

  // Check if user has Owner role - only Owners can access subscription management
  if (user && user.role !== "Owner") {
    return (
      <SubscribeState title="Access restricted">
        <span className="ct-icon"><Shield size={22} /></span>
        <p>
          Only organization owners can access subscription management.
          Please contact your organization owner to manage subscription plans.
        </p>
        <button type="button" className="nl-btn" onClick={() => setLocation('/dashboard')}>
          Return to Dashboard
        </button>
      </SubscribeState>
    );
  }

  // Show loading state while data is loading
  if (plansLoading || subscriptionLoading) {
    return (
      <SubscribeState>
        <Loader2 className="h-7 w-7 animate-spin" />
        <p>Loading subscription plans...</p>
      </SubscribeState>
    );
  }

  // Handle plans error state
  if (plansError) {
    return (
      <SubscribeState title="Unable to load plans">
        <p>We're having trouble loading subscription plans. Please try again.</p>
        <button type="button" className="nl-btn" onClick={() => refetchPlans()}>
          Retry
        </button>
      </SubscribeState>
    );
  }

  if (!plansLoading && (!plans || plans.length === 0)) {
    return (
      <SubscribeState title="No plans available">
        <p>Subscription plans are currently not available. Please check back later.</p>
        <button type="button" className="nl-btn" onClick={refresh} disabled={coolingDown} title={cooldownTitle}>
          Refresh
        </button>
      </SubscribeState>
    );
  }

  // If user has an existing subscription, show subscription management
  if (userSubscription?.subscription && plans) {
    return (
      <>
        <SubscriptionManagement
          subscription={userSubscription.subscription}
          plans={plans}
          onUpgrade={handleUpgrade}
          isUpgrading={upgradeSubscriptionMutation.isPending}
          isCheckingDowngrade={isCheckingDowngrade}
        />
        {downgradeDialog}
      </>
    );
  }

  // No subscription — redirect handled by useEffect above
  return null;
}
