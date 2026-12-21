import { includedShops } from "@shared/planFeatures";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { Check, Loader2, ArrowRight, LogOut, Sparkles, Users, Store, Mail, HardDrive, FileText, ExternalLink, CreditCard, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useReduxAuth, useReduxLogout } from "@/hooks/useReduxAuth";
import {
  writeCachedFlag,
  clearCachedFlag,
  onboardingCacheKey,
  subscriptionCacheKey,
} from "@/lib/protectedFlagCache";
import logo from "@assets/logo.png";
import "@/components/newsletter/newsletter.css";
import "@/components/tasky-forms.css";
import "./select-plan.css";

interface SubscriptionPlan {
  id: string;
  name: string;
  displayName: string;
  description: string;
  price: string;
  yearlyPrice: string | null;
  stripePriceId: string;
  stripeYearlyPriceId: string | null;
  features: string[];
  maxUsers: number | null;
  maxShops: number | null;
  monthlyEmailLimit: number | null;
  storageLimit: number | null;
  supportLevel: string;
  trialDays: number;
  isPopular: boolean;
  isActive: boolean;
}

export default function SelectPlanPage() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState<{ planId: string; billingCycle: "monthly" | "yearly" } | null>(null);
  const [showAgreements, setShowAgreements] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const { toast } = useToast();
  const { user, isAuthenticated, isInitialized } = useReduxAuth();
  const { logout } = useReduxLogout();

  // Parse search params
  const searchParams = new URLSearchParams(searchString);
  const isSuccess = searchParams.get("success") === "true";
  const sessionId = searchParams.get("session_id");
  const isCanceled = searchParams.get("canceled") === "true";

  const { data: plans, isLoading: plansLoading } = useQuery<SubscriptionPlan[]>({
    queryKey: ["/api/subscription/plans"],
    staleTime: 5 * 60 * 1000,
  });

  const { data: subCheck, isLoading: subCheckLoading } = useQuery<{ hasSubscription: boolean; accessUntil?: string; trialEligible: boolean; status: string | null }>({
    queryKey: ["/api/subscription/check-subscription"],
    enabled: isAuthenticated && isInitialized,
    staleTime: 10 * 1000,
  });

  const paymentRecovery = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/subscription/create-portal-session", {})).json(),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: () => toast({ title: "Ask the workspace owner to check billing or try again later.", variant: "destructive" }),
  });

  const checkoutMutation = useMutation({
    mutationFn: async (data: { planId: string; billingCycle: "monthly" | "yearly" }) => {
      const response = await apiRequest("POST", "/api/subscription/setup-checkout", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.checkoutUrl) window.location.href = data.checkoutUrl;
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to start checkout", variant: "destructive" });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async (data: { sessionId: string }) => {
      const response = await apiRequest("POST", "/api/subscription/confirm-checkout", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        if (user?.id) {
          // Use the shared TTL-wrapped writer so ProtectedRoute's cache
          // accepts this entry without re-checking the server immediately.
          // Clear onboarding so the post-payment onboarding flow runs.
          writeCachedFlag(subscriptionCacheKey(user.id));
          clearCachedFlag(onboardingCacheKey(user.id));
        }
        toast({ title: "Welcome!", description: "Your subscription is active. Let's set up your account..." });
        setTimeout(() => { window.location.href = "/onboarding"; }, 1000);
      }
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to confirm subscription", variant: "destructive" });
    },
  });

  useEffect(() => {
    if (isInitialized && isAuthenticated && isSuccess && sessionId && !confirmMutation.isPending && !confirmMutation.isSuccess) {
      confirmMutation.mutate({ sessionId });
    }
  }, [isSuccess, sessionId, isInitialized, isAuthenticated]);

  useEffect(() => {
    if (isCanceled) {
      toast({ title: "Checkout Canceled", description: "You can select a plan whenever you're ready." });
      setLocation("/select-plan", { replace: true });
    }
  }, [isCanceled]);

  useEffect(() => {
    if (subCheck?.hasSubscription && !isSuccess) {
      if (user?.id) writeCachedFlag(subscriptionCacheKey(user.id), subCheck.accessUntil);
      window.location.href = "/dashboard";
    }
  }, [subCheck, isSuccess]);

  // Signed out: go to sign-in (from an effect, not during render).
  const signedOut = isInitialized && !isAuthenticated;
  useEffect(() => {
    if (signedOut) setLocation("/auth");
  }, [signedOut]);

  if (signedOut) return null;

  const handleSelectPlan = (planId: string) => {
    setPendingCheckout({ planId, billingCycle });
    setAgreed(false);
    setShowAgreements(true);
  };

  const closeAgreements = () => {
    setShowAgreements(false);
    setPendingCheckout(null);
  };

  const handleAgreementsConfirm = () => {
    if (!agreed || !pendingCheckout) return;
    setSelectedPlanId(pendingCheckout.planId);
    setShowAgreements(false);
    checkoutMutation.mutate(pendingCheckout);
  };

  const selected = plans?.find(plan => plan.id === pendingCheckout?.planId);
  const showTrial = (plan: SubscriptionPlan) => subCheck?.trialEligible && Number(plan.price) > 0 && plan.trialDays > 0;

  if (isSuccess && sessionId && confirmMutation.isError) {
    return (
      <StateShell onLogout={logout} tone="peach" icon={<RefreshCw className="h-7 w-7" />} title="We couldn’t confirm checkout" text="Retry confirmation before starting another checkout.">
        <button type="button" className="nl-btn nl-primary" onClick={() => confirmMutation.mutate({ sessionId })} disabled={confirmMutation.isPending} data-testid="button-retry-confirmation">
          {confirmMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Retry confirmation
        </button>
        <a className="sp-state-link" href="/select-plan">Check subscription status</a>
      </StateShell>
    );
  }

  if (isSuccess && sessionId) {
    return (
      <StateShell tone="green" icon={<Sparkles className="h-7 w-7 sp-pulse" />} title="Activating your subscription..." text="Please wait while we set everything up.">
        <Loader2 className="h-5 w-5 animate-spin sp-state-spinner" aria-label="Activating" />
      </StateShell>
    );
  }

  if (subCheck?.status === 'past_due' || subCheck?.status === 'unpaid') {
    return (
      <StateShell onLogout={logout} tone="yellow" icon={<CreditCard className="h-7 w-7" />} title="Your payment needs attention" text="Update the card on file or pay an open invoice to restore access.">
        <button type="button" className="nl-btn nl-primary" disabled={paymentRecovery.isPending} onClick={() => paymentRecovery.mutate()} data-testid="button-open-billing">
          {paymentRecovery.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
          Open Stripe billing
        </button>
      </StateShell>
    );
  }

  if (!plansLoading && !subCheckLoading && isAuthenticated && (!plans?.length || !subCheck)) {
    return (
      <StateShell onLogout={logout} tone="blue" icon={<RefreshCw className="h-7 w-7" />} title="Plans unavailable" text="We couldn’t load the plans just now.">
        <button type="button" className="nl-btn nl-primary" onClick={() => window.location.reload()} data-testid="button-retry-plans">
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      </StateShell>
    );
  }

  if (plansLoading || subCheckLoading || !isInitialized) {
    return (
      <main className="newsletter-shell sp-shell">
        <div className="sp-loading" role="status">
          <Loader2 className="h-5 w-5 animate-spin" />
          <p>Loading plans...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="newsletter-shell sp-shell">
      <SpHeader onLogout={logout} />

      <div className="sp-body nl-width">
        {/* Hero */}
        <div className="sp-hero">
          <span className="sp-kicker"><Sparkles className="h-3.5 w-3.5" />Select a plan</span>
          <h1>Simple pricing, <mark>powerful tools</mark></h1>
          <p>
            {subCheck?.trialEligible ? "Try any plan free for 7 days. Cancel before the trial ends to avoid a charge." : "Choose a plan to continue."} All plans require a card.
          </p>
        </div>

        {/* Billing cycle */}
        <div className="sp-cycle" role="group" aria-label="Billing cycle">
          <button type="button" aria-pressed={billingCycle === "monthly"} onClick={() => setBillingCycle("monthly")} data-testid="button-billing-monthly">Monthly</button>
          <button type="button" aria-pressed={billingCycle === "yearly"} onClick={() => setBillingCycle("yearly")} data-testid="button-billing-yearly">
            Yearly
            <span className="sp-save">-20%</span>
          </button>
        </div>

        {/* Plans */}
        <ul className="sp-plans">
          {plans?.map((plan) => {
            const isFree = parseFloat(plan.price) === 0;
            const monthlyEquivalent = billingCycle === "yearly" && plan.yearlyPrice
              ? (parseFloat(plan.yearlyPrice) / 12).toFixed(2) : null;
            const isProcessing = checkoutMutation.isPending && selectedPlanId === plan.id;
            const displayPrice = billingCycle === "yearly" && monthlyEquivalent ? monthlyEquivalent : plan.price;
            const isPopular = plan.isPopular;

            return (
              <li key={plan.id} className="sp-plan" data-popular={isPopular || undefined} data-free={isFree || undefined} data-testid={`plan-${plan.name}`}>
                {isPopular && <span className="sp-popular"><Sparkles className="h-3 w-3" />Most Popular</span>}

                <div className="sp-plan-head">
                  <h2>{plan.displayName}</h2>
                  <p>{plan.description}</p>
                </div>

                <div className="sp-price">
                  <div>
                    <strong>${displayPrice}</strong>
                    <span>/ month</span>
                  </div>
                  {billingCycle === "yearly" && plan.yearlyPrice && !isFree ? (
                    <p className="sp-price-note is-save">${plan.yearlyPrice}/yr — save 20%</p>
                  ) : isFree ? (
                    <p className="sp-price-note">Card required for verification</p>
                  ) : (
                    <p className="sp-price-note">Billed monthly, cancel anytime</p>
                  )}
                </div>

                <button
                  type="button"
                  className={`nl-btn sp-cta${isPopular ? " nl-primary" : ""}`}
                  onClick={() => handleSelectPlan(plan.id)}
                  disabled={checkoutMutation.isPending}
                  aria-busy={isProcessing || undefined}
                  data-testid={`button-select-${plan.name}`}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Redirecting...
                    </>
                  ) : isFree ? (
                    <>
                      Get Started Free
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      {showTrial(plan) ? `Start ${plan.trialDays}-day free trial` : `Get ${plan.displayName}`}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                <ul className="sp-features">
                  {plan.features.map((feature, fi) => (
                    <li key={fi}>
                      <span className="sp-tick"><Check className="h-3 w-3" strokeWidth={3} /></span>
                      {feature}
                    </li>
                  ))}
                </ul>

                <div className="sp-limits">
                  {plan.maxUsers !== null && (
                    <LimitBadge icon={<Users className="h-3 w-3" />} label={`${plan.maxUsers} user${plan.maxUsers !== 1 ? 's' : ''}`} />
                  )}
                  {plan.maxShops !== null && (
                    <LimitBadge icon={<Store className="h-3 w-3" />} label={`${includedShops(plan.maxShops)} shop${plan.maxShops > 1 ? 's' : ''}`} />
                  )}
                  {plan.monthlyEmailLimit !== null && (
                    <LimitBadge icon={<Mail className="h-3 w-3" />} label={`${plan.monthlyEmailLimit.toLocaleString()}/mo`} />
                  )}
                  {plan.storageLimit !== null && (
                    <LimitBadge icon={<HardDrive className="h-3 w-3" />} label={`${plan.storageLimit}GB`} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <footer className="sp-footer">
          <p>All plans include SSL encryption and secure data handling.</p>
          <p>Questions? <a href="mailto:support@zendwise.com">Contact support</a></p>
        </footer>
      </div>

      {/* Agreement before checkout */}
      <Dialog open={showAgreements} onOpenChange={(open) => { if (!open) closeAgreements(); }}>
        <DialogContent className="tasky-dialog sp-agree" data-testid="dialog-service-agreement">
          <DialogHeader className="sp-agree-head">
            <span className="sp-agree-icon" aria-hidden><FileText className="h-4 w-4" /></span>
            <div>
              <DialogTitle>Service Agreement</DialogTitle>
              <DialogDescription>
                {selected && Number(selected.price) === 0 ? 'Free plan · Card verification only' : selected && <>
                  {selected.displayName} · {showTrial(selected) && `$0 today, ${selected.trialDays} days free, then `}
                  ${billingCycle === 'yearly' ? selected.yearlyPrice : selected.price}/{billingCycle === 'yearly' ? 'year' : 'month'} until canceled.
                </>}
              </DialogDescription>
            </div>
          </DialogHeader>

          <p className="sp-agree-text">
            By proceeding to checkout, you agree to comply with all applicable communications laws
            — including <strong>CAN-SPAM</strong>, <strong>CASL</strong>, <strong>GDPR</strong>, and <strong>TCPA</strong> — and accept full responsibility
            for all communications sent through the platform on behalf of your business.
          </p>

          <div className="sp-agree-doc">
            <div>
              <p>Communications Service Agreement</p>
              <span>CAN-SPAM · CASL · GDPR · TCPA · CCPA</span>
            </div>
            <a href="/communications-service-agreement" target="_blank" rel="noopener noreferrer" className="nl-btn">
              Read
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <label className="sp-agree-check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} data-testid="checkbox-agree" />
            <span>
              I have read and agree to the{' '}
              <a href="/communications-service-agreement" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                Communications Service Agreement
              </a>
              , and I accept full legal responsibility for all communications sent through the platform on behalf of my business.
            </span>
          </label>

          <div className="sp-agree-actions">
            <button type="button" className="nl-btn" onClick={closeAgreements}>Cancel</button>
            <button type="button" className="nl-btn nl-primary" onClick={handleAgreementsConfirm} disabled={!agreed} data-testid="button-agree-checkout">
              I Agree &amp; Continue to Checkout
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}

/** Brand and log out, across the top of the page and its states. */
function SpHeader({ onLogout }: { onLogout?: () => void }) {
  return (
    <header className="sp-header nl-width">
      <span className="nl-brand">
        <span aria-hidden style={{ maskImage: `url(${logo})`, WebkitMaskImage: `url(${logo})` }} />
        Authentik
      </span>
      {onLogout && (
        <button type="button" className="nl-btn sp-logout" onClick={onLogout} data-testid="button-logout">
          <LogOut className="h-4 w-4" />
          Log out
        </button>
      )}
    </header>
  );
}

/** A single-message state (confirming, payment issue, error), centered on a panel. */
function StateShell({ onLogout, tone, icon, title, text, children }: {
  onLogout?: () => void;
  tone: "blue" | "green" | "peach" | "yellow";
  icon: React.ReactNode;
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="newsletter-shell sp-shell">
      <SpHeader onLogout={onLogout} />
      <section className="sp-state" data-tone={tone}>
        <span className="sp-state-icon">{icon}</span>
        <h1>{title}</h1>
        <p>{text}</p>
        {children && <div className="sp-state-actions">{children}</div>}
      </section>
    </main>
  );
}

function LimitBadge({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="sp-limit">
      {icon}
      {label}
    </span>
  );
}
