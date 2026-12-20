import { useState, useEffect, type FormEvent } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Mail, Loader2, Clock, Pencil, X, Lock, ArrowLeft, Inbox, MailCheck } from "lucide-react";
import { StandaloneShell, StatePanel } from "@/components/TaskyStandalone";
import "./pending-verification.css";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { useQueryClient } from "@tanstack/react-query";

/** Matches RESEND_VERIFICATION_COOLDOWN_MS in server/routes/loginRoutes.ts. */
const RESEND_COOLDOWN_MS = 2 * 60 * 1000;

export default function PendingVerificationPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isResending, setIsResending] = useState(false);
  const [nextAllowedTime, setNextAllowedTime] = useState<Date | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);

  // Change email state
  const [isChangingEmail, setIsChangingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);
  const [emailError, setEmailError] = useState("");

  // Redirect if user is already verified
  useEffect(() => {
    if (user?.emailVerified) {
      window.location.href = "/dashboard";
    }
  }, [user]);

  // Periodically check for verification status updates
  useEffect(() => {
    const interval = setInterval(() => {
      // Refresh user data to check if email was verified
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    }, 10000); // Check every 10 seconds

    return () => clearInterval(interval);
  }, [queryClient]);

  // Countdown timer for rate limiting
  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (nextAllowedTime) {
      interval = setInterval(() => {
        const now = new Date().getTime();
        const targetTime = nextAllowedTime.getTime();
        const difference = targetTime - now;

        if (difference > 0) {
          setTimeRemaining(Math.ceil(difference / 1000));
        } else {
          setTimeRemaining(0);
          setNextAllowedTime(null);
        }
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [nextAllowedTime]);

  const handleResendVerification = async () => {
    if (!user?.email || timeRemaining > 0 || user?.emailVerified) return;

    setIsResending(true);

    try {
      const response = await apiRequest("POST", "/api/auth/resend-verification", {
        email: user.email,
      });

      const data = await response.json();

      if (response.ok) {
        // Check if user was already verified
        if (data.alreadyVerified) {
          toast({
            title: "Already Verified",
            description: "Your email is already verified. Redirecting to dashboard...",
          });
          // Full page reload to get fresh auth state
          setTimeout(() => {
            window.location.href = "/dashboard";
          }, 1500);
          return;
        }

        toast({
          title: "Verification Email Sent",
          description: "Please check your inbox for the new verification email.",
        });

        // The server enforces a silent per-user cooldown and no longer says when it ends,
        // so mirror it here; a nextAllowedAt from the server still wins if it is sent.
        setNextAllowedTime(data.nextAllowedAt ? new Date(data.nextAllowedAt) : new Date(Date.now() + RESEND_COOLDOWN_MS));
      }
    } catch (error) {
      // apiRequest throws on any non-2xx reply; the server's JSON body is on error.data.
      const err = error as Error & { status?: number; data?: { message?: string; retryAfter?: number } };
      toast({
        title: "Error",
        description: err.data?.message || "An error occurred while sending the verification email",
        variant: "destructive",
      });

      // Rate limited: start the countdown from the server's retry time (minutes).
      if (err.status === 429 && err.data?.retryAfter) {
        setNextAllowedTime(new Date(Date.now() + (err.data.retryAfter * 60 * 1000)));
      }
    } finally {
      setIsResending(false);
    }
  };

  const closeChangeEmail = () => {
    setIsChangingEmail(false);
    setNewEmail("");
    setConfirmPassword("");
    setEmailError("");
  };

  const handleChangeEmail = async (event?: FormEvent) => {
    event?.preventDefault();
    if (isSubmittingEmail) return;
    setEmailError("");

    if (!newEmail.trim()) {
      setEmailError("Please enter an email address");
      return;
    }

    if (!confirmPassword) {
      setEmailError("Please enter your password to confirm this change");
      return;
    }

    // Basic client-side email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail.trim())) {
      setEmailError("Please enter a valid email address");
      return;
    }

    // Don't allow submitting the same email
    if (newEmail.trim().toLowerCase() === user?.email?.toLowerCase()) {
      setEmailError("New email is the same as your current email");
      return;
    }

    setIsSubmittingEmail(true);

    try {
      const response = await apiRequest("POST", "/api/auth/change-email-unverified", {
        newEmail: newEmail.trim(),
        password: confirmPassword,
      });

      const data = await response.json();

      if (response.ok) {
        toast({
          title: "Email Changed",
          description: `A verification email has been sent to ${data.email}.`,
        });
        setIsChangingEmail(false);
        setNewEmail("");
        setConfirmPassword("");
        // Refresh session data to show the new email
        queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
        await queryClient.invalidateQueries({ queryKey: ["better-auth"] });
      }
    } catch (error) {
      // apiRequest throws on any non-2xx reply; show the server's reason (e.g. wrong password).
      const err = error as Error & { data?: { message?: string } };
      setEmailError(err.data?.message || "An error occurred while changing your email");
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  return (
    <StandaloneShell>
      <StatePanel
        tone="yellow"
        icon={<Mail />}
        title="Verify your email"
        text={<>We've sent a verification email to <strong className="pv-email" data-testid="text-pending-email">{user?.email}</strong>. Please check your inbox and click the verification link to continue.</>}
        testId="state-pending-verification"
      >
        <div className="pv-tip">
          <Inbox className="h-4 w-4" />
          <div>
            <p>Check your spam folder</p>
            <span>Sometimes verification emails end up in spam or promotional folders.</span>
          </div>
        </div>

        {/* Change email */}
        {isChangingEmail ? (
          <form className="pv-change" onSubmit={handleChangeEmail} noValidate data-testid="form-change-email">
            <div className="pv-change-head">
              <p>Change email address</p>
              <button type="button" className="pv-close" onClick={closeChangeEmail} aria-label="Cancel changing email">
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="email"
              autoComplete="email"
              aria-label="New email address"
              placeholder="Enter your new email address"
              value={newEmail}
              onChange={(e) => {
                setNewEmail(e.target.value);
                if (emailError) setEmailError("");
              }}
              disabled={isSubmittingEmail}
              aria-invalid={!!emailError || undefined}
              autoFocus
              data-testid="input-new-email"
            />
            <div className="pv-password">
              <Lock className="h-4 w-4" aria-hidden />
              <input
                type="password"
                autoComplete="current-password"
                aria-label="Confirm your password"
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (emailError) setEmailError("");
                }}
                disabled={isSubmittingEmail}
                aria-invalid={!!emailError || undefined}
                data-testid="input-confirm-password"
              />
            </div>
            {emailError && <p className="pv-error" role="alert">{emailError}</p>}
            <button
              type="submit"
              className="nl-btn nl-primary"
              disabled={isSubmittingEmail || !newEmail.trim() || !confirmPassword}
              data-testid="button-update-email"
            >
              {isSubmittingEmail ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                <>
                  <MailCheck className="h-4 w-4" />
                  Update Email &amp; Resend Verification
                </>
              )}
            </button>
          </form>
        ) : (
          <button type="button" className="pv-link" onClick={() => setIsChangingEmail(true)} data-testid="button-change-email">
            <Pencil className="h-3.5 w-3.5" />
            Wrong email? Change it
          </button>
        )}

        <div className="ts-divider" />

        <button
          type="button"
          className={`nl-btn${isChangingEmail ? "" : " nl-primary"}`}
          onClick={handleResendVerification}
          disabled={isResending || timeRemaining > 0 || user?.emailVerified}
          data-testid="button-resend-verification"
        >
          {isResending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : timeRemaining > 0 ? (
            <>
              <Clock className="h-4 w-4" />
              Resend in {formatTime(timeRemaining)}
            </>
          ) : (
            <>
              <Mail className="h-4 w-4" />
              Resend Verification Email
            </>
          )}
        </button>

        <button type="button" className="nl-btn ts-ghost" onClick={() => setLocation("/auth")} data-testid="button-back-to-login">
          <ArrowLeft className="h-4 w-4" />
          Back to Login
        </button>

        <p className="pv-footnote">A new verification email can be sent every 2 minutes to prevent spam.</p>
      </StatePanel>
    </StandaloneShell>
  );
}
