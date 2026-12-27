import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AccountPanel } from "@/components/AccountPanel";
import { AuthIllustration } from "@/components/AuthIllustration";
import { GreetingArt } from "@/components/GreetingArt";
import { ZippLogo } from "@/components/ZippLogo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useLogin, useRegister } from "@/hooks/useAuth";
import { loginSchema, forgotPasswordSchema } from "@shared/schema";
import type { LoginCredentials, ForgotPasswordData } from "@shared/schema";
import { passwordHint, registerSchema, signupPassword, type RegisterData } from "@shared/registration";
import { ArrowLeft, ArrowRight, CircleAlert, Eye, EyeOff, Loader2, LockKeyhole, Mail } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import "@/components/newsletter/newsletter.css";
import "./auth.css";

type AuthView = "login" | "register" | "forgot" | "twoFactor";

export default function AuthPage() {
  const getInitialView = (): AuthView => {
    const hash = window.location.hash.replace("#", "");
    if (hash === "register" || hash === "login" || hash === "forgot") return hash;
    return "login";
  };
  const [sentTo, setSentTo] = useState("");
  const [currentView, setCurrentView] = useState<AuthView>(getInitialView);

  useEffect(() => {
    if (currentView === "twoFactor") return;
    const newHash = currentView === "login" ? "" : `#${currentView}`;
    if (window.location.hash !== (newHash || "#")) {
      window.history.replaceState(null, "", newHash || window.location.pathname + window.location.search);
    }
  }, [currentView]);

  useEffect(() => {
    const onHashChange = () => {
      setSentTo("");
      const hash = window.location.hash.replace("#", "");
      if (hash === "register" || hash === "login" || hash === "forgot") {
        setCurrentView(hash);
      } else {
        setCurrentView("login");
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const REGISTER_STORAGE_KEY = "auth_register_form";

  const [showPassword, setShowPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  // The temp 2FA session token is now carried server-side in an HttpOnly
  // cookie set by /check-2fa-requirement; we only track `rememberMe` here so
  // it can be forwarded to /verify-2fa.
  const [twoFactorData, setTwoFactorData] = useState<{
    rememberMe: boolean;
  } | null>(null);
  const [is2FAVerifying, setIs2FAVerifying] = useState(false);
  const [is2FAStatusChecking, setIs2FAStatusChecking] = useState(false);

  const loginMutation = useLogin();
  const registerMutation = useRegister();
  const { toast } = useToast();

  const isLoginLoading = loginMutation.isPending || false;
  const isRegisterLoading = registerMutation.isPending;

  const onLoginSubmit = async (data: LoginCredentials) => {
    try {
      setIs2FAStatusChecking(true);

      const check2FAResponse = await fetch("/api/auth/check-2fa-requirement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: data.email,
          password: data.password,
          rememberMe,
        }),
      });

      if (!check2FAResponse.ok) {
        let errorMessage = "Login failed";
        try {
          const error = await check2FAResponse.json();
          errorMessage = error.message || errorMessage;
        } catch (parseError) {
          errorMessage = `Login failed with status ${check2FAResponse.status}`;
        }
        throw new Error(errorMessage);
      }

      const check2FAResult = await check2FAResponse.json();

      if (check2FAResult.requires2FA) {
        setTwoFactorData({
          rememberMe,
        });
        setCurrentView("twoFactor");
      } else {
        toast({
          title: "Login Successful",
          description: "Welcome back! Redirecting to dashboard...",
        });

        setTimeout(() => {
          window.location.href = "/dashboard";
        }, 300);
      }
    } catch (error: any) {
      console.error("Login error:", error);
      toast({
        title: "Login Failed",
        description: error.message || "Login failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIs2FAStatusChecking(false);
    }
  };

  const forgotPasswordMutation = {
    mutateAsync: async (data: ForgotPasswordData) => {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message);
      }
      return response.json();
    },
  };

  const loginForm = useForm<LoginCredentials>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const getSavedRegisterData = (): Partial<RegisterData> => {
    try {
      const saved = sessionStorage.getItem(REGISTER_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  };
  const savedRegister = getSavedRegisterData();

  const registerForm = useForm<RegisterData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: savedRegister.email || "",
      password: savedRegister.password || "",
      firstName: savedRegister.firstName || "",
      lastName: savedRegister.lastName || "",
      confirmPassword: savedRegister.confirmPassword || "",
      companyName: savedRegister.companyName || "",
    },
  });

  const handleRegister = async (data: RegisterData) => {
    try {
      const signup = await registerMutation.mutateAsync(data);
      // Better Auth can require verification before issuing a session.
      if (!signup?.token) setSentTo(data.email);
    } catch (error) {
      registerForm.setError("root.server", {
        message: error instanceof TypeError
          ? "Couldn’t reach the signup server. Check your connection and try again."
          : error instanceof Error ? error.message : "Couldn’t create your account. Please try again.",
      });
      return;
    }
    try { sessionStorage.removeItem(REGISTER_STORAGE_KEY); } catch {}
  };

  const forgotForm = useForm<ForgotPasswordData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const twoFactorForm = useForm<{ token: string }>({
    defaultValues: {
      token: "",
    },
  });

  const watchAllRegister = registerForm.watch();
  useEffect(() => {
    try {
      const { password, confirmPassword, ...safeToPersist } = watchAllRegister;
      sessionStorage.setItem(REGISTER_STORAGE_KEY, JSON.stringify(safeToPersist));
    } catch {}
  }, [watchAllRegister]);

  const passwordCheck = signupPassword.safeParse(watchAllRegister.password);
  const passwordError = registerForm.formState.errors.password;
  const passwordHelp = !watchAllRegister.password ? passwordHint
    : passwordCheck.success ? "Password meets all requirements."
    : passwordCheck.error.issues[0].message;

  const onForgotPassword = async (data: ForgotPasswordData) => {
    try {
      await forgotPasswordMutation.mutateAsync(data);
      setSentTo(data.email);
    } catch {
      toast({
        title: "Couldn’t send the reset link",
        description: "Please try again later.",
        variant: "destructive",
      });
    }
  };

  const onTwoFactorSubmit = async (data: { token: string }) => {
    if (!twoFactorData || is2FAVerifying) return;

    setIs2FAVerifying(true);
    twoFactorForm.clearErrors();

    try {
      const response = await fetch("/api/auth/verify-2fa", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          token: data.token,
          rememberMe: twoFactorData.rememberMe,
        }),
      });

      if (!response.ok) {
        let errorMessage = "Invalid 2FA code";
        try {
          const error = await response.json();
          errorMessage = error.message || errorMessage;
        } catch (parseError) {
          try {
            const errorText = await response.text();
            errorMessage = errorText || errorMessage;
          } catch (textError) {
            errorMessage = `2FA verification failed with status ${response.status}`;
          }
        }
        throw new Error(errorMessage);
      }

      let result;
      try {
        result = await response.json();
      } catch (parseError) {
        throw new Error("Invalid response format from server");
      }
      if (result.success && result.verified) {
        toast({
          title: "2FA Verified",
          description: "Two-factor authentication successful! Redirecting to dashboard...",
        });

        setTwoFactorData(null);
        twoFactorForm.reset();

        setTimeout(() => {
          window.location.href = "/dashboard";
        }, 500);
      } else {
        throw new Error("Invalid 2FA code");
      }
    } catch (error: any) {
      console.error("2FA verification error:", error);
      twoFactorForm.setError("token", {
        type: "manual",
        message: error.message || "Invalid verification code",
      });
    } finally {
      setIs2FAVerifying(false);
    }
  };

  if (sentTo) {
    const reset = currentView === "forgot";
    return (
      <AccountPanel
        tone="lilac"
        label={reset ? "Password reset" : "Account setup"}
        title="Check your inbox"
        text={reset
          ? <>If an account exists for <strong>{sentTo}</strong>, you’ll receive a password reset link. It expires in one hour.</>
          : <>Look for a verification link at <strong>{sentTo}</strong>. Open it and select <strong>Verify my email</strong> within 24 hours.</>}
      >
        <button className="nl-btn nl-primary" onClick={() => { setSentTo(""); setCurrentView("login"); }}>
          Back to sign in <ArrowRight size={18} />
        </button>
        {reset && <button className="nl-btn ts-ghost" onClick={() => setSentTo("")}>Try another address</button>}
      </AccountPanel>
    );
  }

  const { title, description } = {
    login: {
      title: "Welcome back",
      description: "Sign in to your ZIPP workspace.",
    },
    register: {
      title: "Create your account",
      description: "We’ll send a link to verify your email.",
    },
    forgot: {
      title: "Reset your password",
      description: "Enter your email and we’ll send you a password reset link.",
    },
    twoFactor: {
      title: "Verify your sign-in",
      description: "Enter the 6-digit code for ZIPP from your authenticator app.",
    },
  }[currentView];

  return (
    <main className="newsletter-shell auth-page" data-view={currentView}>
      <header className="auth-header">
        <ZippLogo symbol="line" className="h-auto w-[clamp(106px,10vw,136px)]" />
        <AuthIllustration />
      </header>

      <aside className="auth-intro">
        <AuthIllustration />
        <h2>Keep in touch with<br />your customers.</h2>
        <p>Manage contacts, send campaigns, and schedule appointments in one place.</p>
      </aside>

      <section className="auth-content" aria-labelledby="auth-title">
        {currentView === "forgot" || currentView === "twoFactor" ? (
          <button
            type="button"
            className="auth-back"
            onClick={() => {
              setCurrentView("login");
              setTwoFactorData(null);
            }}
          >
            <ArrowLeft size={16} />
            Back to sign in
          </button>
        ) : (
          <div className="auth-switch" role="group" aria-label="Account access">
            <button
              type="button"
              onClick={() => setCurrentView("login")}
              aria-pressed={currentView === "login"}
              data-testid="tab-login"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setCurrentView("register")}
              aria-pressed={currentView === "register"}
              data-testid="tab-register"
            >
              Create account
            </button>
          </div>
        )}

        <h1 id="auth-title">
          {title}
          {currentView === "login" && <GreetingArt />}
        </h1>
        <p className="auth-description">{description}</p>

        {currentView === "login" && (
          <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="auth-form">
            <div>
              <Label htmlFor="email">Email</Label>
              <div className="auth-field mt-1.5">
                <Mail size={18} aria-hidden />
                <Input
                  id="email"
                  autoComplete="username"
                  type="email"
                  placeholder="you@company.com"
                  className="auth-input"
                  {...loginForm.register("email")}
                />
              </div>
              {loginForm.formState.errors.email && (
                <p className="mt-1.5 text-xs text-destructive">
                  {loginForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <div className="auth-field mt-1.5">
                <LockKeyhole size={18} aria-hidden />
                <Input
                  id="password"
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  className="auth-input pr-11"
                  {...loginForm.register("password")}
                />
                <button
                  type="button"
                  className="auth-visibility"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
                </button>
              </div>
              {loginForm.formState.errors.password && (
                <p className="mt-1.5 text-xs text-destructive">
                  {loginForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <div className="auth-options">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="remember"
                  checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(checked === true)}
                />
                <Label htmlFor="remember" className="cursor-pointer">
                  Remember me
                </Label>
              </div>
              <button
                type="button"
                className="auth-link"
                onClick={() => setCurrentView("forgot")}
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              className="nl-btn nl-primary w-full"
              disabled={isLoginLoading || is2FAStatusChecking}
            >
              {isLoginLoading || is2FAStatusChecking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {is2FAStatusChecking ? "Verifying..." : "Signing in..."}
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        )}

        {currentView === "register" && (
          <form onSubmit={registerForm.handleSubmit(handleRegister)} className="auth-form">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="firstName">First name</Label>
                <Input
                  id="firstName"
                  autoComplete="given-name"
                  placeholder="John"
                  className="auth-input mt-1.5"
                  {...registerForm.register("firstName")}
                />
                {registerForm.formState.errors.firstName && (
                  <p className="mt-1 text-xs text-destructive">
                    {registerForm.formState.errors.firstName.message}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="lastName">Last name</Label>
                <Input
                  id="lastName"
                  autoComplete="family-name"
                  placeholder="Doe"
                  className="auth-input mt-1.5"
                  {...registerForm.register("lastName")}
                />
                {registerForm.formState.errors.lastName && (
                  <p className="mt-1 text-xs text-destructive">
                    {registerForm.formState.errors.lastName.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="companyName">Company</Label>
              <Input
                id="companyName"
                autoComplete="organization"
                placeholder="Acme Inc."
                className="auth-input mt-1.5"
                {...registerForm.register("companyName")}
              />
              {registerForm.formState.errors.companyName && (
                <p className="mt-1 text-xs text-destructive">
                  {registerForm.formState.errors.companyName.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="registerEmail">Email</Label>
              <Input
                id="registerEmail"
                autoComplete="email"
                type="email"
                placeholder="john@company.com"
                className="auth-input mt-1.5"
                {...registerForm.register("email")}
              />
              {registerForm.formState.errors.email && (
                <p className="mt-1 text-xs text-destructive">
                  {registerForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="registerPassword">Password</Label>
              <div className="relative mt-1.5">
                <Input
                  id="registerPassword"
                  aria-describedby="signup-password-help"
                  aria-invalid={!!passwordError}
                  autoComplete="new-password"
                  type={showRegisterPassword ? "text" : "password"}
                  placeholder="Create a strong password"
                  className="auth-input pr-11"
                  {...registerForm.register("password")}
                />
                <button
                  type="button"
                  className="auth-visibility"
                  onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                  aria-label={showRegisterPassword ? "Hide password" : "Show password"}
                >
                  {showRegisterPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
                </button>
              </div>
              <p id="signup-password-help" aria-live="polite"
                className={`mt-1.5 text-xs ${passwordError ? "text-destructive" : passwordCheck.success ? "text-emerald-600" : "text-muted-foreground"}`}>
                {passwordHelp}
              </p>
            </div>

            <div>
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <Input
                id="confirmPassword"
                autoComplete="new-password"
                type="password"
                placeholder="Confirm your password"
                className="auth-input mt-1.5"
                {...registerForm.register("confirmPassword")}
              />
              {registerForm.formState.errors.confirmPassword && (
                <p className="mt-1 text-xs text-destructive">
                  {registerForm.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <div className="flex items-start gap-3 pt-1">
              <Checkbox
                id="terms"
                required
                className="mt-0.5"
              />
              <Label htmlFor="terms" className="cursor-pointer text-sm leading-relaxed text-muted-foreground">
                I agree to the{" "}
                <a href="/terms-of-service" className="auth-link">
                  Terms of Service
                </a>{" "}
                and{" "}
                <a href="/privacy-security" className="auth-link">
                  Privacy Policy
                </a>
              </Label>
            </div>

            {registerForm.formState.errors.root?.server?.message && (
              <p className="auth-alert" role="alert">
                <CircleAlert size={18} aria-hidden />
                {registerForm.formState.errors.root.server.message}
              </p>
            )}

            <button
              type="submit"
              className="nl-btn nl-primary w-full"
              disabled={isRegisterLoading}
            >
              {isRegisterLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create account <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        )}

        {currentView === "forgot" && (
          <form onSubmit={forgotForm.handleSubmit(onForgotPassword)} className="auth-form">
            <div>
              <Label htmlFor="resetEmail">Email address</Label>
              <Input
                id="resetEmail"
                autoComplete="email"
                type="email"
                placeholder="you@company.com"
                className="auth-input mt-1.5"
                {...forgotForm.register("email")}
              />
              {forgotForm.formState.errors.email && (
                <p className="mt-1.5 text-xs text-destructive">
                  {forgotForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="nl-btn nl-primary w-full"
              disabled={forgotForm.formState.isSubmitting}
            >
              {forgotForm.formState.isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  Send reset link <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        )}

        {currentView === "twoFactor" && (
          <form onSubmit={twoFactorForm.handleSubmit(onTwoFactorSubmit)} className="auth-form">
            <div className="flex justify-center">
              <InputOTP
                aria-label="Verification code"
                autoComplete="one-time-code"
                maxLength={6}
                value={twoFactorForm.watch("token")}
                onChange={(value) => twoFactorForm.setValue("token", value)}
                disabled={is2FAVerifying}
              >
                <InputOTPGroup className="gap-2">
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <InputOTPSlot
                      key={index}
                      index={index}
                      className="auth-digit text-lg font-bold"
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>

            {twoFactorForm.formState.errors.token && (
              <p className="text-center text-xs text-destructive">
                {twoFactorForm.formState.errors.token.message}
              </p>
            )}

            <button
              type="submit"
              className="nl-btn nl-primary w-full"
              disabled={is2FAVerifying}
            >
              {is2FAVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  Verify and sign in <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>
        )}
      </section>

      <footer className="auth-footer">© {new Date().getFullYear()} Zendwise LLC</footer>
    </main>
  );
}
