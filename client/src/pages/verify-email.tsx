import { buildApiUrl } from "@/lib/apiConfig";
import { useEffect, useState, useCallback, type FormEvent } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Mail, Loader2, ArrowLeft, ArrowRight, MailCheck } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { AccountPanel } from "@/components/AccountPanel";

const REDIRECT_SECONDS = 5;

function verificationError(status: number, message?: string) {
  if (status === 400) return "This link may have expired or already been used. Request a new one below.";
  return message || "We couldn’t check your link. Please try again.";
}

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
  const [tokenStatus, setTokenStatus] = useState<"checking" | "valid" | "invalid">("checking");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [error, setError] = useState("");
  const [isResending, setIsResending] = useState(false);
  const [resent, setResent] = useState(false);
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
      setTokenStatus("invalid");
      return;
    }
    setToken(t);

    fetch(buildApiUrl(`/api/auth/verify-email?token=${encodeURIComponent(t)}`))
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (response.ok && data?.tokenValid) {
          setTokenStatus("valid");
        } else {
          setError(verificationError(response.status, data?.message));
          setTokenStatus("invalid");
        }
      })
      .catch(() => {
        setError("An error occurred while checking your verification link. Please try again.");
        setTokenStatus("invalid");
      });
  }, []);

  // Step 2: explicit user-driven POST to actually consume the token.
  const handleConfirmVerification = useCallback(async () => {
    if (!token || isVerifying) return;
    setIsVerifying(true);
    try {
      const response = await fetch(buildApiUrl("/api/auth/verify-email"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setIsVerified(true);
      } else {
        setError(verificationError(response.status, data?.message));
        setTokenStatus("invalid");
      }
    } catch (err) {
      setError("An error occurred while verifying your email. Please try again.");
      setTokenStatus("invalid");
    } finally {
      setIsVerifying(false);
    }
  }, [token, isVerifying]);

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
      const response = await fetch(buildApiUrl("/api/auth/resend-verification"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setResent(true);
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
    <button
      type="button"
      className="nl-btn ts-ghost"
      onClick={() => setLocation("/auth")}
      data-testid="button-back-to-login"
    >
      <ArrowLeft className="h-4 w-4" />
      {isAuthenticated ? "Back to my account" : "Back to sign in"}
    </button>
  );

  let panel;
  if (tokenStatus === "checking") {
    panel = (
      <AccountPanel
        tone="lilac"
        label="Email verification"
        title="Checking your link…"
        text={<Loader2 className="animate-spin" aria-label="Checking" />}
        testId="state-checking"
      />
    );
  } else if (tokenStatus === "valid" && !isVerified) {
    // Token is valid but not yet consumed — show explicit verify button so
    // the single-use token is only burned by a real user click.
    panel = (
      <AccountPanel
        tone="blue"
        label="Account setup"
        title="Verify your email"
        text="Confirm that this email address belongs to you to finish setting up your ZIPP account."
        testId="state-verify"
      >
        <button
          type="button"
          className="nl-btn nl-primary"
          onClick={handleConfirmVerification}
          disabled={isVerifying}
          data-testid="button-verify-email"
        >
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
      </AccountPanel>
    );
  } else if (isVerified) {
    panel = (
      <AccountPanel
        tone="green"
        label="Email verified"
        title="You’re all set!"
        text="Your address is confirmed. You can now open your ZIPP workspace."
        testId="state-verified"
      >
        <div className="ts-note" role="status" aria-live="polite">
          Continuing in {redirectCountdown} second{redirectCountdown !== 1 ? "s" : ""}...
        </div>
        <div className="ts-progress" aria-hidden>
          <span style={{ width: `${(redirectCountdown / REDIRECT_SECONDS) * 100}%` }} />
        </div>
        <button
          type="button"
          className="nl-btn nl-primary"
          onClick={handleRedirectToLogin}
          data-testid="button-proceed-to-login"
        >
          {isAuthenticated ? "Continue to ZIPP" : "Sign in"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </AccountPanel>
    );
  } else {
    panel = resent ? (
      <AccountPanel
        tone="blue"
        label="Email verification"
        title="Check your inbox"
        text={
          <>
            If this address needs verification, look for a new link at <strong>{resendEmail.trim()}</strong>.
          </>
        }
        testId="state-resent"
      >
        {backToLogin}
      </AccountPanel>
    ) : (
      <AccountPanel
        tone="pink"
        label="Email verification"
        title="We couldn’t verify your email"
        text={error}
        testId="state-failed"
      >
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
          <button
            type="submit"
            className="nl-btn nl-primary"
            disabled={isResending || !resendEmail.trim()}
            data-testid="button-resend-verification"
          >
            {isResending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Mail className="h-4 w-4" />
                Send a new link
              </>
            )}
          </button>
        </form>
        {backToLogin}
      </AccountPanel>
    );
  }

  return panel;
}
