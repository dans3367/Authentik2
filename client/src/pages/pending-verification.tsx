import { useState, useEffect, type FormEvent } from "react";
import { useToast } from "@/hooks/use-toast";
import { Mail, Loader2, Clock, Pencil, X, Lock, ArrowLeft, Inbox, MailCheck } from "lucide-react";
import { AccountPanel } from "@/components/AccountPanel";
import "./pending-verification.css";
import { useAuth, useLogout } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";

/** Matches RESEND_VERIFICATION_COOLDOWN_MS in server/routes/loginRoutes.ts. */
const RESEND_COOLDOWN_MS = 2 * 60 * 1000;

export default function PendingVerificationPage() {
  const { toast } = useToast();
  const { user, refetch } = useAuth();
  const logout = useLogout();
  const [isResending, setIsResending] = useState(false);
  const [nextAllowedTime, setNextAllowedTime] = useState(0);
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
      void refetch();
    }, 10000); // Check every 10 seconds

    return () => clearInterval(interval);
  }, [refetch]);

  // Mirror the server’s silent two-minute cooldown, including time spent in a background tab.
  useEffect(() => {
    if (!nextAllowedTime) return;
    function tick() {
      const seconds = Math.ceil((nextAllowedTime - Date.now()) / 1000);
      setTimeRemaining(Math.max(0, seconds));
      if (seconds <= 0) setNextAllowedTime(0);
    }
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [nextAllowedTime]);

  const handleResendVerification = async () => {
    if (isResending || !user?.email || nextAllowedTime || user.emailVerified) return;

    setIsResending(true);

    try {
      await apiRequest("POST", "/api/auth/resend-verification", { email: user.email });
      setNextAllowedTime(Date.now() + RESEND_COOLDOWN_MS);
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
        setNextAllowedTime(Date.now() + err.data.retryAfter * 60 * 1000);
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
          title: "Email changed",
          description:
            data.emailDispatch?.sent === false
              ? "We couldn’t send a link. Try resending it."
              : `Check ${data.email} for a new link.`,
        });
        setIsChangingEmail(false);
        setNewEmail("");
        setConfirmPassword("");
        // Refresh session data to show the new email
        await refetch();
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
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  };

  return (
    <AccountPanel
      tone="lilac"
      label="Account setup"
      title={isChangingEmail ? "Change your email" : "Check your inbox"}
      text={
        isChangingEmail ? (
          <>
            Your current address is <strong data-testid="text-pending-email">{user?.email}</strong>. Confirm your
            password to send a link to a different address.
          </>
        ) : (
          <>
            Open the link we sent to <strong data-testid="text-pending-email">{user?.email}</strong> and select{" "}
            <strong>Verify my email</strong>.
          </>
        )
      }
      testId="state-pending-verification"
    >
      {isChangingEmail ? (
        <form className="pv-change" onSubmit={handleChangeEmail} noValidate data-testid="form-change-email">
          <div className="pv-change-head">
            <p>New email address</p>
            <button
              type="button"
              className="pv-close"
              onClick={closeChangeEmail}
              disabled={isSubmittingEmail}
              aria-label="Cancel changing email"
            >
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
          {emailError && (
            <p className="pv-error" role="alert">
              {emailError}
            </p>
          )}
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
                Update and send link
              </>
            )}
          </button>
        </form>
      ) : (
        <>
          <div className="pv-tip">
            <Inbox className="h-4 w-4" />
            <div>
              <p role="status">{timeRemaining ? "Check for the latest link" : "Can’t find it?"}</p>
              <span>
                {timeRemaining
                  ? "Only the most recent link works. Allow a few minutes for it to arrive."
                  : "Check spam or promotions. You can request a new link every 2 minutes."}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="pv-link"
            onClick={() => setIsChangingEmail(true)}
            data-testid="button-change-email"
          >
            <Pencil className="h-3.5 w-3.5" />
            Change email address
          </button>

          <button
            type="button"
            className="nl-btn nl-primary"
            onClick={handleResendVerification}
            disabled={!user?.email || isResending || !!nextAllowedTime || user?.emailVerified}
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
                Resend verification email
              </>
            )}
          </button>

          <button
            type="button"
            className="nl-btn ts-ghost"
            onClick={async () => {
              await logout.mutateAsync();
              window.location.href = "/auth";
            }}
            data-testid="button-back-to-login"
          >
            <ArrowLeft className="h-4 w-4" />
            Sign out and go back
          </button>
        </>
      )}
    </AccountPanel>
  );
}
