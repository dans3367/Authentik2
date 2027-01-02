import { Redirect, Switch, Route, useLocation } from "wouter";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { store, persistor } from "@/store";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useCompanyProfile } from "@/hooks/useCompanyProfile";
import { ScheduleLanguage } from "@/i18n/ScheduleLanguage";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { AppLayout } from "@/components/AppLayout";
import { LightPlanGate } from "@/components/LightPlanGate";
import { AppErrorPage } from "@/components/AppErrorPage";
import { PendingDeletionPage } from "@/components/PendingDeletionPage";
import { useDeletionStatus } from "@/hooks/useAuth";
import { setGlobalNavigate } from "@/lib/authErrorHandler";
import { lazy, Suspense, useEffect, useState, Component, ReactNode, type ErrorInfo } from "react";
import { useAuthErrorHandler, setGlobalAuthErrorHandler } from "@/hooks/useAuthErrorHandler";
import { ThemeProvider } from "@/contexts/ThemeContext";
import {
  readCachedFlag,
  writeCachedFlag,
  onboardingCacheKey as onboardingCacheKeyFor,
  subscriptionCacheKey as subscriptionCacheKeyFor,
} from "@/lib/protectedFlagCache";
import { FullPageSkeleton, ContentSkeleton } from "@/components/PageSkeletons";

// Lazy load components for code splitting
const AuthPage = lazy(() => import("@/pages/auth"));
const Dashboard = lazy(() => import("@/pages/dashboard"));
const LiveActivity = lazy(() => import("@/pages/live-activity"));
const NewsletterPage = lazy(() => import("@/pages/newsletter"));
const NewsletterCreatePage = lazy(() => import("@/pages/newsletter/create"));
const NewsletterViewPage = lazy(() => import("@/pages/newsletter/view"));
const ProfilePage = lazy(() => import("@/pages/profile"));
const SessionsPage = lazy(() => import("@/pages/sessions"));
const UsersPage = lazy(() => import("@/pages/users"));
const TableExamplePage = lazy(() => import("@/pages/table-example"));
const CompanyPage = lazy(() => import("@/pages/company"));
const ShopsPage = lazy(() => import("@/pages/shops"));
const NewShopPage = lazy(() => import("@/pages/shops/new"));
const ShopDetailsPage = lazy(() => import("@/pages/shops/$id"));
const EditShopPage = lazy(() => import("@/pages/shops/$id.edit"));
const ShopTagsPage = lazy(() => import("@/pages/shop-tags"));
const FormsPage = lazy(() => import("@/pages/forms"));
const FormsAddPage = lazy(() => import("@/pages/forms/add"));
const FormsEditPage = lazy(() => import("@/pages/forms/edit"));
const Subscribe = lazy(() => import("@/pages/subscribe"));
const ResetPasswordPage = lazy(() => import("@/pages/reset-password"));
const VerifyEmailPage = lazy(() => import("@/pages/verify-email"));
const PendingVerificationPage = lazy(() => import("@/pages/pending-verification"));
const NotFound = lazy(() => import("@/pages/not-found"));

const EmailApprovalsPage = lazy(() => import("@/pages/email-approvals"));
const EmailContactsPage = lazy(() => import("@/pages/email-contacts"));

const ViewEmailContactPage = lazy(() => import("@/pages/email-contacts/view"));
const ScheduleEmailContactPage = lazy(() => import("@/pages/email-contacts/schedule"));
const ScheduledTimelineContactPage = lazy(() => import("@/pages/email-contacts/scheduled"));
const EditEmailContactPage = lazy(() => import("@/pages/email-contacts/edit"));
const CustomerViewPage = lazy(() => import("@/pages/email-contacts/customer"));
const EmailAnalyticsPage = lazy(() => import("@/pages/email-analytics"));
const BirthdaysPage = lazy(() => import("@/pages/birthdays"));
const ECardsPage = lazy(() => import("@/pages/e-cards"));
const CardsPage = lazy(() => import("@/pages/cards"));
const LoyaltyRequests = lazy(() => import("@/pages/loyalty-requests"));
const LoyaltyPage = lazy(() => import("@/pages/loyalty"));
const PublicLoyaltyPage = lazy(() => import("@/pages/public-loyalty"));
const AppointmentsPage = lazy(() => import("@/pages/appointments"));
const ConfirmAppointmentPage = lazy(() => import("@/pages/confirm-appointment"));
const PromoStudio = lazy(() => import("@/pages/promotions/generate"));
const PromotionsPage = lazy(() => import("@/pages/promotions"));
const EmailComposePage = lazy(() => import("@/pages/email-compose"));
const CreatePromotionPage = lazy(() => import("@/pages/promotions/create"));
const EditPromotionPage = lazy(() => import("@/pages/promotions/edit"));
const TemplatesPage = lazy(() => import("@/pages/templates"));
const CreateTemplatePage = lazy(() => import("@/pages/templates/create"));

const UpdateProfilePage = lazy(() => import("@/pages/update-profile"));
const SegmentationPage = lazy(() => import("@/pages/segmentation"));
const AnalyticsPage = lazy(() => import("@/pages/analytics"));
const ManagementPage = lazy(() => import("@/pages/management"));
const OnboardingPage = lazy(() => import("@/pages/onboarding"));
const SelectPlanPage = lazy(() => import("@/pages/select-plan"));
const PrivacySecurityPage = lazy(() => import("@/pages/privacy-security"));
const TermsOfServicePage = lazy(() => import("@/pages/terms-of-service"));
const AcceptableUsePage = lazy(() => import("@/pages/acceptable-use"));
const DataProcessingPage = lazy(() => import("@/pages/data-processing"));
const CookiePolicyPage = lazy(() => import("@/pages/cookie-policy"));
const LegalAgreementsPage = lazy(() => import("@/pages/legal-agreements"));
const CommunicationsServiceAgreementPage = lazy(() => import("@/pages/communications-service-agreement"));
const PublicFormPage = lazy(() => import("@/pages/public-form"));
const PublicNewsletterHub = lazy(() => import("@/pages/public-newsletter"));
const PublicNewsletterView = lazy(() => import("@/pages/public-newsletter-view"));
const PublicPromotionTerms = lazy(() => import("@/pages/public-promotion-terms"));
const PublicBookingPage = lazy(() => import("@/pages/public-booking"));

// Cache helpers + key builders live in @/lib/protectedFlagCache so other
// pages (subscribe / select-plan / onboarding) that write these flags
// agree on shape + TTL.

// Redirect components for legacy routes
function BirthdaysRedirect() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    setLocation('/cards?type=birthday');
  }, [setLocation]);
  return null;
}

function ECardsRedirect() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    setLocation('/cards?type=ecard');
  }, [setLocation]);
  return null;
}

/** Advertise is now part of Promotions. Old links keep their id and query. */
function AdvertiseRedirect() {
  const [location] = useLocation();
  return <Redirect replace to={location.replace(/^\/advertise/i, "/promotion-campaigns") + window.location.search} />;
}

// Suspense fallbacks now render layout-shaped skeletons instead of a
// centered spinner — see @/components/PageSkeletons. Eliminates the CLS
// jump when chunks finish loading and makes the app feel instant during
// route transitions.
const PageLoader = FullPageSkeleton;
const ContentLoader = ContentSkeleton;

// Error Boundary to catch React errors
class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('React Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    return this.state.hasError ? <AppErrorPage /> : this.props.children;
  }
}


// Component to handle route protection and redirection
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user, isInitialized } = useReduxAuth();
  const [location, setLocation] = useLocation();
  const [accessChecked, setAccessChecked] = useState(false);
  const [subscriptionError, setSubscriptionError] = useState(false);

  const isEmailVerified = user ? user.emailVerified : undefined;

  // Pages that are part of the signup flow and should not be redirected away from
  const signupFlowPages = ['/auth', '/verify-email', '/update-profile', '/pending-verification', '/onboarding', '/select-plan'];

  // Handle redirects in useEffect to prevent React warnings about updating during render
  useEffect(() => {
    if (!isInitialized) {
      return;
    }

    if (!isAuthenticated) {
      if (!['/auth', '/verify-email', '/update-profile'].includes(location)) {
        setLocation('/auth');
      }
    } else if (isAuthenticated && isEmailVerified === false) {
      if (!['/pending-verification', '/verify-email'].includes(location)) {
        setLocation('/pending-verification');
      }
    } else if (isAuthenticated && isEmailVerified === true) {
      if (['/auth', '/pending-verification'].includes(location)) {
        setLocation('/dashboard');
      }
    }
  }, [isAuthenticated, isEmailVerified, location, setLocation, isInitialized, user?.email]);

  const isOnSignupFlowPage = signupFlowPages.includes(location);
  // A verified session can leave /auth without a full page load. Checks made
  // on a signup page must never count as permission to render the dashboard.
  const userId = user?.id;
  useEffect(() => {
    setAccessChecked(false);
    setSubscriptionError(false);
  }, [userId, isOnSignupFlowPage]);

  // Check onboarding + subscription status in PARALLEL on first authenticated
  // load. Previously these two `/api/company` and `/api/subscription/check-
  // subscription` calls ran sequentially in two separate effects, which added
  // a full round-trip to every cold load. They have no data dependency on
  // each other — the subscription check doesn't read the company response —
  // so `Promise.all` shaves one RTT.
  //
  // Both results are cached in localStorage with a short TTL (see
  // readCachedFlag below) so a subsequent navigation in the same hour skips
  // the network entirely, while a lapsed subscription / setup change is
  // re-checked at most an hour later. Previously the cache had no expiry,
  // which let a canceled subscription stay accessible for the entire tab
  // lifetime — addressed here together with the parallelisation.
  useEffect(() => {
    if (!isAuthenticated || !isInitialized || !userId || isEmailVerified !== true || isOnSignupFlowPage) {
      return;
    }

    const onboardingCacheKey = onboardingCacheKeyFor(userId);
    const subscriptionCacheKey = subscriptionCacheKeyFor(userId);

    const onboardingCached = readCachedFlag(onboardingCacheKey);
    const subscriptionCached = readCachedFlag(subscriptionCacheKey);

    // Fast path: both cached and still fresh → no network at all.
    if (onboardingCached && subscriptionCached) {
      setAccessChecked(true);
      return;
    }

    let cancelled = false;

    const fetchCompany = onboardingCached
      ? Promise.resolve<'cached'>('cached')
      : fetch('/api/company', { credentials: 'include' }).catch((err) => {
          console.error('Failed to fetch /api/company:', err);
          return null;
        });

    const fetchSubscription = subscriptionCached
      ? Promise.resolve<'cached'>('cached')
      : fetch('/api/subscription/check-subscription', { credentials: 'include' }).catch((err) => {
          console.error('Failed to fetch /api/subscription/check-subscription:', err);
          return null;
        });

    (async () => {
      const [companyRes, subRes] = await Promise.all([fetchCompany, fetchSubscription]);
      if (cancelled) return;

      // ---------- Onboarding / company resolution ----------
      if (companyRes === 'cached') {
        // Already known good — nothing to do.
      } else if (companyRes && companyRes.status === 404) {
        // No company yet — user hasn't paid. Skip onboarding, go to plan selection.
        setLocation('/select-plan');
        return;
      } else if (companyRes && companyRes.ok) {
        try {
          const company = await companyRes.json();
          if (cancelled) return;
          if (company && !company.setupCompleted) {
            setLocation('/onboarding');
            return;
          } else {
            queryClient.setQueryData(["/api/company", user?.tenantId ?? userId], company);
            writeCachedFlag(onboardingCacheKey);
          }
        } catch (jsonErr) {
          console.error('Failed to parse /api/company response:', jsonErr);
        }
      }
      if (cancelled) return;
      if (subRes !== 'cached') {
        if (!subRes?.ok) {
          setSubscriptionError(true);
          return;
        }
        try {
          const data = await subRes.json();
          if (cancelled) return;
          if (!data.hasSubscription) {
            setLocation('/select-plan');
            return;
          }
          writeCachedFlag(subscriptionCacheKey, data.accessUntil);
        } catch (jsonErr) {
          console.error('Failed to parse /api/subscription/check-subscription response:', jsonErr);
          if (!cancelled) setSubscriptionError(true);
          return;
        }
      }
      setAccessChecked(true);
    })();

    return () => { cancelled = true; };
  }, [isAuthenticated, isInitialized, userId, user?.tenantId, isEmailVerified, isOnSignupFlowPage, setLocation]);

  // Determine if we need to gate rendering behind signup checks
  const isFullyAuthenticated = isAuthenticated && isEmailVerified === true && isInitialized;

  // Asked separately from the checks above, which fail while deletion is pending and
  // are skipped when cached.
  const { data: deletionStatus, isLoading: deletionStatusLoading } =
    useDeletionStatus(isFullyAuthenticated && !isOnSignupFlowPage);

  // Block dashboard/protected pages from rendering until both checks pass.
  // Don't block signup flow pages — they manage their own state.
  //
  // Use the layout-shaped skeleton instead of a centered spinner so the
  // user immediately sees the page structure they're about to interact
  // with. With the parallelised onboarding+subscription check this branch
  // is usually <300 ms on cold loads.
  const { data: company } = useCompanyProfile(isFullyAuthenticated && !isOnSignupFlowPage && accessChecked);
  if (isFullyAuthenticated && !isOnSignupFlowPage) {
    if (deletionStatus?.pending) {
      return <PendingDeletionPage status={deletionStatus} />;
    }
    if (subscriptionError && deletionStatusLoading) {
      return <FullPageSkeleton />;
    }
    if (subscriptionError) {
      return <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-3">
        <p>We couldn’t check your subscription.</p>
        <button className="underline" onClick={() => window.location.reload()}>Try again</button>
      </div>;
    }
    if (!accessChecked) {
      return <FullPageSkeleton />;
    }
  }

  return <ScheduleLanguage businessType={company?.businessType}>{children}</ScheduleLanguage>;
}

function Router() {
  const { isAuthenticated, isLoading, user, isInitialized } = useReduxAuth();
  const { handleAuthError } = useAuthErrorHandler();
  const [currentLocation] = useLocation();
  const [sessionChecked, setSessionChecked] = useState(false);
  useEffect(() => {
    if (isInitialized) setSessionChecked(true);
  }, [isInitialized]);

  // Set up global auth error handler
  useEffect(() => {
    setGlobalAuthErrorHandler(handleAuthError);
  }, [handleAuthError]);

  // Render public pages outside of ProtectedRoute — no auth required
  if (currentLocation === "/reset-password") {
    return <Suspense fallback={<PageLoader />}><ResetPasswordPage /></Suspense>;
  }

  if (currentLocation.startsWith('/form/')) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Switch>
          <Route path="/form/:id" component={PublicFormPage} />
        </Switch>
      </Suspense>
    );
  }

  if (currentLocation.startsWith('/n/')) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Switch>
          <Route path="/n/preview/:tenantSlug/:newsletterId" component={PublicNewsletterView} />
          <Route path="/n/:tenantSlug/:newsletterSlug" component={PublicNewsletterView} />
          <Route path="/n/:tenantSlug" component={PublicNewsletterHub} />
        </Switch>
      </Suspense>
    );
  }

  if (currentLocation.startsWith('/p/')) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Switch>
          <Route path="/p/:tenantSlug/:promotionId/terms" component={PublicPromotionTerms} />
        </Switch>
      </Suspense>
    );
  }

  if (currentLocation.startsWith('/rewards/')) {
    return <Suspense fallback={<PageLoader />}><PublicLoyaltyPage key={currentLocation} /></Suspense>;
  }

  if (currentLocation.startsWith('/book/')) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Switch>
          <Route path="/book/view/:id" component={PublicBookingPage} />
          <Route path="/book/:slug" component={PublicBookingPage} />
        </Switch>
      </Suspense>
    );
  }

  // Signing out a previous session during signup refetches the session.
  // Keep the form mounted so the in-flight submission can report any error.
  if (isLoading && !isInitialized && !(currentLocation === "/auth" && sessionChecked)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const isEmailVerified = user ? user.emailVerified : undefined;

  return (
    <ProtectedRoute>
      <Suspense fallback={<PageLoader />}>
        <Switch>
          {/* Routes that should NOT be wrapped in AppLayout */}
          <Route path="/auth" component={AuthPage} />
          <Route path="/pending-verification" component={PendingVerificationPage} />
          <Route path="/verify-email" component={VerifyEmailPage} />
          <Route path="/update-profile" component={UpdateProfilePage} />
          <Route path="/onboarding" component={OnboardingPage} />
          <Route path="/select-plan" component={SelectPlanPage} />
          <Route path="/communications-service-agreement" component={CommunicationsServiceAgreementPage} />
          <Route path="/confirm-appointment/:id" component={ConfirmAppointmentPage} />
          <Route path="/newsletter/create/:id"><LightPlanGate><NewsletterCreatePage /></LightPlanGate></Route>
          <Route path="/newsletter/create"><LightPlanGate><NewsletterCreatePage /></LightPlanGate></Route>
          <Route path="/promotion-campaigns/create/:id?"><LightPlanGate><NewsletterCreatePage /></LightPlanGate></Route>
          <Route path="/advertise/*?" component={AdvertiseRedirect} />

          {/* Routes that should be wrapped in AppLayout */}
          {isAuthenticated && isEmailVerified === true ? (
            <LightPlanGate>
            <AppLayout>
              <Suspense fallback={<ContentLoader />}>
                <Switch>
                  <Route path="/" component={Dashboard} />
                  <Route path="/dashboard" component={Dashboard} />
                  <Route path="/live-activity" component={LiveActivity} />
                  <Route path="/newsletter" component={NewsletterPage} />
                  <Route path="/newsletters" component={NewsletterPage} />
                  <Route path="/newsletters/:id" component={NewsletterViewPage} />
                  <Route path="/promotion-campaigns"><NewsletterPage key="promotion" /></Route>
                  <Route path="/promotion-campaigns/:id" component={NewsletterViewPage} />
                  <Route path="/promotions" component={PromotionsPage} />
                  <Route path="/promotions/generate" component={PromoStudio} />
                  <Route path="/promotions/create" component={CreatePromotionPage} />
                  <Route path="/promotions/:id/edit" component={EditPromotionPage} />
                  <Route path="/templates/create" component={CreateTemplatePage} />
                  <Route path="/templates" component={TemplatesPage} />
                  <Route path="/company" component={CompanyPage} />

                  <Route path="/email-approvals" component={EmailApprovalsPage} />
                  <Route path="/email-compose" component={EmailComposePage} />
                  <Route path="/contacts" component={EmailContactsPage} />

                  <Route path="/contacts/view/:id" component={ViewEmailContactPage} />
                  <Route path="/contacts/view/:id/schedule" component={ScheduleEmailContactPage} />
                  <Route path="/contacts/view/:id/scheduled" component={ScheduledTimelineContactPage} />
                  <Route path="/contacts/edit/:id" component={EditEmailContactPage} />
                  <Route path="/contacts/customer/:id" component={CustomerViewPage} />
                  <Route path="/email-analytics" component={EmailAnalyticsPage} />
                  <Route path="/segmentation" component={SegmentationPage} />
                  <Route path="/analytics" component={AnalyticsPage} />
                  <Route path="/cards" component={CardsPage} />
                  <Route path="/birthdays" component={BirthdaysRedirect} />
                  <Route path="/e-cards" component={ECardsRedirect} />
                  <Route path="/loyalty/requests" component={LoyaltyRequests} />
                  <Route path="/loyalty" component={LoyaltyPage} />
                  <Route path="/appointments" component={AppointmentsPage} />
                  <Route path="/shops" component={ShopsPage} />
                  <Route path="/shops/new" component={NewShopPage} />
                  <Route path="/shops/tags" component={ShopTagsPage} />
                  <Route path="/shops/:id" component={ShopDetailsPage} />
                  <Route path="/shops/:id/edit" component={EditShopPage} />
                  <Route path="/management" component={ManagementPage} />
                  <Route path="/forms" component={FormsPage} />
                  <Route path="/forms/add" component={FormsAddPage} />
                  <Route path="/forms/:id/edit" component={FormsEditPage} />
                  <Route path="/profile" component={ProfilePage} />
                  <Route path="/sessions" component={SessionsPage} />
                  <Route path="/users" component={UsersPage} />
                  <Route path="/table-example" component={TableExamplePage} />
                  <Route path="/subscribe" component={Subscribe} />
                  <Route path="/privacy-security" component={PrivacySecurityPage} />
                  <Route path="/terms-of-service" component={TermsOfServicePage} />
                  <Route path="/acceptable-use" component={AcceptableUsePage} />
                  <Route path="/data-processing" component={DataProcessingPage} />
                  <Route path="/cookie-policy" component={CookiePolicyPage} />
                  <Route path="/legal-agreements" component={LegalAgreementsPage} />
                  <Route path="/communications-service-agreement" component={CommunicationsServiceAgreementPage} />

                  <Route component={NotFound} />
                </Switch>
              </Suspense>
            </AppLayout>
            </LightPlanGate>
          ) : (
            /* Default route for unauthenticated users */
            <Route path="/" component={isAuthenticated ? PendingVerificationPage : AuthPage} />
          )}
        </Switch>
      </Suspense>
    </ProtectedRoute>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <Provider store={store}>
          <PersistGate
            loading={
              <div className="min-h-screen flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            }
            persistor={persistor}
          >
            <QueryClientProvider client={queryClient}>
              <TooltipProvider>
                <Toaster />
                <Router />
              </TooltipProvider>
            </QueryClientProvider>
          </PersistGate>
        </Provider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
