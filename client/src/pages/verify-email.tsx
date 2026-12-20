import { useEffect, useState, useCallback, type FormEvent } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, XCircle, Mail, Loader2, ArrowLeft, ArrowRight, MailCheck } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { StandaloneShell, StatePanel } from "@/components/TaskyStandalone";

const REDIRECT_SECONDS = 5;

export default function VerifyEmailPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useReduxAuth();
  // Verification is a two-step UX now to avoid email-scanner / link-preview
  // services consuming the single-use token before the real user clicks:
  //   1. On mount we do a GET /api/auth/verify-email which only validates
  //      the token signature (no side effects).
  //   2. The user clicks "Verify my email" which POSTs to the same path to
  //      actually consume the token.
  const [tokenStatus, setTokenStatus] = useState<'checking' | 'valid' | 'invalid'>('checking');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [error, setError] = useState("");
  const [isResending, setIsResending] = useState(false);
  const [resendEmail, setResendEmail] = useState(user?.email ?? "");
  const [redirectCountdown, setRedirectCountdown] = useState(REDIRECT_SECONDS);
  const [token, setToken] = useState<string | null>(null);

  // Step 1: on mount, GET the token — server validates signature only
  // and never consumes / never sets a session cookie.
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const t = urlParams.get("token");

    if (!t) {
      setError("Invalid verification link. Please check your email and try again.");
      setTokenStatus('invalid');
      return;
    }
    setToken(t);

    fetch(`/api/auth/verify-email?token=${encodeURIComponent(t)}`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (response.ok && data?.tokenValid) {
          setTokenStatus('valid');
        } else {
          setError(data?.message || "Verification link is invalid or has expired.");
          setTokenStatus('invalid');
        }
      })
      .catch(() => {
        setError("An error occurred while checking your verification link. Please try again.");
        setTokenStatus('invalid');
      });
  }, []);

  // Step 2: explicit user-driven POST to actually consume the token.
  const handleConfirmVerification = useCallback(async () => {
    if (!token || isVerifying) return;
    setIsVerifying(true);
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setIsVerified(true);
        toast({
          title: "Email Verified!",
          description: "Your account has been successfully verified. Please log in to continue.",
        });
      } else {
        setError(data?.message || "Failed to verify email");
        setTokenStatus('invalid');
      }
    } catch (err) {
      setError("An error occurred while verifying your email. Please try again.");
      setTokenStatus('invalid');
    } finally {
      setIsVerifying(false);
    }
  }, [token, isVerifying, toast]);

  // If user is already verified and authenticated, redirect to dashboard
  useEffect(() => {
    if (isAuthenticated && user?.emailVerified) {
      setLocation("/dashboard");
    }
  }, [isAuthenticated, user?.emailVerified, setLocation]);

  // Pre-fill the resend address once the signed-in user is known.
  useEffect(() => {
    if (user?.email) setResendEmail((current) => current || user.email);
  }, [user?.email]);

  // Redirect to login with a clean auth cache.
  const handleRedirectToLogin = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    await queryClient.invalidateQueries({ queryKey: ["better-auth"] });
    queryClient.clear();
    window.location.href = "/auth"; // Force full page reload with clean state
  }, [queryClient]);

  // Countdown timer for auto-redirect to login
  useEffect(() => {
    if (isVerified && redirectCountdown > 0) {
      const timer = setTimeout(() => {
        setRedirectCountdown(redirectCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (isVerified && redirectCountdown === 0) {
      handleRedirectToLogin();
    }
  }, [isVerified, redirectCountdown, handleRedirectToLogin]);

  const handleResendVerification = async (event: FormEvent) => {
    event.preventDefault();
    const email = resendEmail.trim();
    if (!email || isResending) return;

    setIsResending(true);

    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        toast({
          title: "Verification Email Sent",
          description: "Please check your inbox for the new verification email.",
        });
      } else {
        toast({
          title: "Error",
          description: data.message || "Failed to send verification email",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An error occurred while sending the verification email",
        variant: "destructive",
      });
    } finally {
      setIsResending(false);
    }
  };

  const backToLogin = (
    <button type="button" className="nl-btn ts-ghost" onClick={() => setLocation("/auth")} data-testid="button-back-to-login">
      <ArrowLeft className="h-4 w-4" />
      Back to Login
    </button>
  );

  let panel;
  if (tokenStatus === 'checking') {
    panel = (
      <StatePanel tone="lilac" icon={<Loader2 className="animate-spin" />} title="Checking verification link" text="Please wait..." testId="state-checking" />
    );
  } else if (tokenStatus === 'valid' && !isVerified) {
    // Token is valid but not yet consumed — show explicit verify button so
    // the single-use token is only burned by a real user click.
    panel = (
      <StatePanel tone="blue" icon={<Mail />} title="Verify your email" text="Click the button below to confirm your email address." testId="state-verify">
        <button type="button" className="nl-btn nl-primary" onClick={handleConfirmVerification} disabled={isVerifying} data-testid="button-verify-email">
          {isVerifying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying...
            </>
          ) : (
            <>
              <MailCheck className="h-4 w-4" />
              Verify my email
            </>
          )}
        </button>
        {backToLogin}
      </StatePanel>
    );
  } else if (isVerified) {
    panel = (
      <StatePanel tone="green" icon={<CheckCircle2 />} title="Email verified!" text="Your account has been successfully verified." testId="state-verified">
        <div className="ts-note" role="status" aria-live="polite">
          Redirecting to login in {redirectCountdown} second{redirectCountdown !== 1 ? 's' : ''}...
        </div>
        <div className="ts-progress" aria-hidden>
          <span style={{ width: `${(redirectCountdown / REDIRECT_SECONDS) * 100}%` }} />
        </div>
        <button type="button" className="nl-btn nl-primary" onClick={handleRedirectToLogin} data-testid="button-proceed-to-login">
          Proceed to Login
          <ArrowRight className="h-4 w-4" />
        </button>
      </StatePanel>
    );
  } else {
    panel = (
      <StatePanel tone="pink" icon={<XCircle />} title="Verification failed" text={error || "There was an issue verifying your email."} testId="state-failed">
        <form onSubmit={handleResendVerification} className="ts-resend">
          <div className="ts-field">
            <label htmlFor="resend-email">Send a new link to</label>
            <input
              id="resend-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              data-testid="input-resend-email"
            />
          </div>
          <button type="submit" className="nl-btn nl-primary" disabled={isResending || !resendEmail.trim()} data-testid="button-resend-verification">
            {isResending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Mail className="h-4 w-4" />
                Resend Verification Email
              </>
            )}
          </button>
        </form>
        {backToLogin}
      </StatePanel>
    );
  }

  return <StandaloneShell>{panel}</StandaloneShell>;
}
