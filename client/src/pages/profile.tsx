import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUpdateProfile, useChangePassword, useSetup2FA, useEnable2FA, useDisable2FA } from "@/hooks/useAuth";
import { useReduxAuth } from "@/hooks/useReduxAuth";
import { use2FA } from "@/hooks/use2FA";
import { useDashboardLayout } from "@/hooks/useDashboardLayout";
import { useTranslation } from "react-i18next";
import { useLanguage } from "@/hooks/useLanguage";
import { useSetBreadcrumbs } from "@/contexts/PageTitleContext";
import { updateProfileSchema, changePasswordSchema } from "@shared/schema.ts";
import type { UpdateProfileData, ChangePasswordData } from "@shared/schema";
import { calculatePasswordStrength, getPasswordStrengthText, getPasswordStrengthColor } from "@/lib/authUtils";
import { AvatarUpload } from "@/components/AvatarUpload";
import { AudienceHeader } from "@/components/Audience";
import "./management-users.css";
import "./profile.css";
import {
  User,
  Lock,
  Mail,
  Shield,
  Save,
  Eye,
  EyeOff,
  Loader2,
  Smartphone,
  QrCode,
  Check,
  Languages,
  MessageCircle,
  ArrowUpRight,
  LayoutDashboard
} from "lucide-react";
import { Link, Redirect, useLocation, useSearchParams } from "wouter";

function ProfileCard() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 72"
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g stroke="#17171d" transform="rotate(-8 46 38)">
        <rect x="16" y="16" width="62" height="44" rx="8" fill="#b9d8ff" />
        <rect x="16" y="16" width="62" height="11" rx="5" fill="#c7b2ff" />
        <circle cx="34" cy="41" r="8" fill="#ffdf72" />
        <path d="M23 56q0-7 11-7t11 7" fill="#ff98b2" />
        <path d="M51 38h18m-18 8h12" />
      </g>
      <path stroke="currentColor" d="M9 10v11M3.5 15.5h11M82 7l2-6m4 13 6-3M6 58l6-3" />
      <path stroke="#17171d" d="m84 44 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#a8edbf" />
    </svg>
  );
}

function DashboardMascotSetting() {
  const { t } = useTranslation();
  const { showMascot, isLoading, loadFailed, reload, saveLayout, isSaving, saveFailed } = useDashboardLayout();

  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-green-200/50 bg-green-50/50 p-6 dark:border-green-700/30 dark:bg-green-900/20">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <MessageCircle aria-hidden className="size-5 shrink-0 text-green-600 dark:text-green-400" />
          <Label htmlFor="dashboard-mascot" className="cursor-pointer text-base">
            {t("profile.preferences.mascot.title")}
          </Label>
        </div>
        <p id="dashboard-mascot-description" className="ml-8 text-sm text-gray-600 dark:text-gray-400">
          {t("profile.preferences.mascot.description")}
        </p>
        {(loadFailed || saveFailed) && (
          <p role="alert" className="ml-8 text-sm text-red-600 dark:text-red-400">
            {t(loadFailed ? "profile.preferences.mascot.loadError" : "profile.preferences.mascot.saveError")}
          </p>
        )}
      </div>
      {loadFailed ? (
        <Button variant="outline" onClick={() => reload()}>{t("profile.preferences.mascot.retry")}</Button>
      ) : isLoading ? (
        <Loader2 className="size-5 shrink-0 animate-spin" aria-label={t("profile.loading")} />
      ) : (
        <Switch
          id="dashboard-mascot"
          aria-describedby="dashboard-mascot-description"
          checked={showMascot}
          disabled={isSaving}
          onCheckedChange={(checked) => saveLayout({ showMascot: checked })}
        />
      )}
    </div>
  );
}

export default function ProfilePage() {
  const [params] = useSearchParams();
  const tab = params.get("tab");
  // Preserve bookmarks and plan selections from before billing moved to the company.
  if (tab === "subscription" || tab === "danger") {
    return <Redirect to={`/company?${params}`} replace />;
  }
  const activeTab = tab === "preferences" || tab === "security" || tab === "2fa" ? tab : "profile";
  return <PersonalProfile activeTab={activeTab} />;
}

function PersonalProfile({ activeTab }: { activeTab: string }) {
  const [, setLocation] = useLocation();
  const handleTabChange = (value: string) => {
    setLocation(value === "profile" ? "/profile" : `/profile?tab=${value}`, { replace: true });
  };
  const { user, isLoading: authLoading, isAuthenticated, isInitialized } = useReduxAuth();
  const updateProfileMutation = useUpdateProfile();
  const changePasswordMutation = useChangePassword();
  const setup2FAMutation = useSetup2FA();
  const enable2FAMutation = useEnable2FA();
  const disable2FAMutation = useDisable2FA();

  // Language management
  const { currentLanguage, supportedLanguages, changeLanguage, isChanging, t } = useLanguage();

  useSetBreadcrumbs([
    { label: "Dashboard", href: "/", icon: LayoutDashboard },
    { label: t('profile.title'), icon: User }
  ]);

  // Get current 2FA status from the database
  const { twoFactorEnabled, loading: twoFALoading, check2FARequirement } = use2FA();

  // Local timezone state for immediate UI update
  const [selectedTimezone, setSelectedTimezone] = useState<string>(user?.timezone || 'America/Chicago');

  // Update local timezone when user data changes
  useEffect(() => {
    if (user?.timezone) {
      setSelectedTimezone(user.timezone);
    }
  }, [user?.timezone]);

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [twoFactorSetup, setTwoFactorSetup] = useState<{
    secret: string;
    qrCode: string;
    backupCodes: string[];
  } | null>(null);
  const [twoFactorToken, setTwoFactorToken] = useState("");
  const [disableTwoFactorToken, setDisableTwoFactorToken] = useState("");

  // Security tips dialog
  const [isSecurityTipsOpen, setIsSecurityTipsOpen] = useState(false);

  const profileForm = useForm<UpdateProfileData>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      firstName: user?.firstName || (user?.name ? user.name.split(' ')[0] : "") || "",
      lastName: user?.lastName || (user?.name ? user.name.split(' ').slice(1).join(' ') : "") || "",
      email: user?.email || "",
    },
  });

  const passwordForm = useForm<ChangePasswordData>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const watchNewPassword = passwordForm.watch("newPassword");

  // Update password strength when new password changes
  useEffect(() => {
    if (watchNewPassword) {
      setPasswordStrength(calculatePasswordStrength(watchNewPassword));
    }
  }, [watchNewPassword]);

  // Update form when user data changes
  useEffect(() => {
    if (user) {
      const firstName = user.firstName || (user.name ? user.name.split(' ')[0] : "");
      const lastName = user.lastName || (user.name ? user.name.split(' ').slice(1).join(' ') : "");

      profileForm.reset({
        firstName,
        lastName,
        email: user.email || "",
      });
    }
  }, [user?.id, user?.name, user?.firstName, user?.lastName, user?.email, profileForm]);

  // Redirect unauthenticated users immediately
  if (isInitialized && !isAuthenticated) {
    return <Redirect to="/auth" replace />;
  }

  // Show loading while authentication is being determined
  if (!isInitialized || authLoading || !user) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="ml-4">{t('profile.loading')}</span>
        </div>
      </div>
    );
  }

  const onUpdateProfile = async (data: UpdateProfileData) => {
    await updateProfileMutation.mutateAsync(data);
  };

  const onChangePassword = async (data: ChangePasswordData) => {
    try {
      await changePasswordMutation.mutateAsync(data);
      passwordForm.reset();
    } catch {
      // The mutation displays the error. Keep the form available for correction.
    }
  };

  const onSetup2FA = async () => {
    try {
      const result = await setup2FAMutation.mutateAsync();
      setTwoFactorSetup({
        secret: result.secret,
        qrCode: result.qrCode,
        backupCodes: result.backupCodes || []
      });
    } catch (error) {
      // Error handled by mutation
    }
  };

  const onEnable2FA = async () => {
    if (!twoFactorToken.trim() || !twoFactorSetup?.secret) return;

    try {
      await enable2FAMutation.mutateAsync(twoFactorToken);
      setTwoFactorSetup(null);
      setTwoFactorToken("");
      // Refresh 2FA status to update the UI immediately
      await check2FARequirement();
    } catch (error) {
      // Error handled by mutation
    }
  };

  const onDisable2FA = async () => {
    if (!disableTwoFactorToken.trim()) return;

    try {
      await disable2FAMutation.mutateAsync(disableTwoFactorToken);
      setDisableTwoFactorToken("");
      // Refresh 2FA status to update the UI immediately
      await check2FARequirement();
    } catch (error) {
      // Error handled by mutation
    }
  };

  const renderPasswordStrength = () => {
    const strengthBars = Array.from({ length: 4 }, (_, index) => (
      <div
        key={index}
        className={`h-1 w-1/4 rounded ${index < passwordStrength
          ? passwordStrength <= 1
            ? "bg-red-400"
            : passwordStrength <= 2
              ? "bg-orange-400"
              : passwordStrength <= 3
                ? "bg-yellow-400"
                : "bg-green-400"
          : "bg-gray-200"
          }`}
      />
    ));

    return (
      <div className="mt-2">
        <div className="flex space-x-1">{strengthBars}</div>
        <p className={`text-xs mt-1 ${getPasswordStrengthColor(passwordStrength)}`}>
          {t('profile.security.passwordStrength')}: {getPasswordStrengthText(passwordStrength)}
        </p>
      </div>
    );
  };



  return (
    <div className="nl-width nl-page profile-page" lang={currentLanguage}>
      <AudienceHeader title={t('profile.title')} illustration={<ProfileCard />}>
        {null}
      </AudienceHeader>
      <div className="pf-page space-y-8">

        {/* Security Tips Modal */}
        <Dialog open={isSecurityTipsOpen} onOpenChange={setIsSecurityTipsOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-600" />
                {t('profile.securityTips.title')}
              </DialogTitle>
              <DialogDescription>
                {t('profile.securityTips.description')}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-purple-600 mt-0.5" />
                <div>
                  <p className="font-medium">{t('profile.securityTips.strongPasswords')}</p>
                  <p className="text-sm text-muted-foreground">{t('profile.securityTips.strongPasswordsDescription')}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-emerald-600 mt-0.5" />
                <div>
                  <p className="font-medium">{t('profile.securityTips.enable2FA')}</p>
                  <p className="text-sm text-muted-foreground">{t('profile.securityTips.enable2FADescription')}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Eye className="w-5 h-5 text-orange-600 mt-0.5" />
                <div>
                  <p className="font-medium">{t('profile.securityTips.bewarePhishing')}</p>
                  <p className="text-sm text-muted-foreground">{t('profile.securityTips.bewarePhishingDescription')}</p>
                </div>
              </div>


              <div className="flex items-start gap-3">
                <QrCode className="w-5 h-5 text-teal-600 mt-0.5" />
                <div>
                  <p className="font-medium">{t('profile.securityTips.useAuthenticator')}</p>
                  <p className="text-sm text-muted-foreground">{t('profile.securityTips.useAuthenticatorDescription')}</p>
                </div>
              </div>
            </div>

            <DialogFooter className="flex items-center justify-end gap-2">
              <Button variant="secondary" onClick={() => setIsSecurityTipsOpen(false)}>{t('profile.securityTips.close')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-8">
          <TabsList className="flex flex-wrap justify-start w-full h-auto">
            <TabsTrigger value="profile">{t('profile.tabs.profile')}</TabsTrigger>
            <TabsTrigger value="preferences">{t('profile.tabs.preferences')}</TabsTrigger>
            <TabsTrigger value="security">{t('profile.tabs.security')}</TabsTrigger>
            <TabsTrigger value="2fa">
              <span className="hidden sm:inline">{t('profile.tabs.twoFactor')}</span>
              <span className="sm:hidden">2FA</span>
            </TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            <Card className="bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 shadow-sm">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-gray-900 dark:text-gray-50">
                  {t('profile.profileTab.title')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-8 lg:grid-cols-[minmax(240px,28%)_1fr]">
                  <div className="flex flex-col items-center gap-3 border-b border-[var(--nl-line)] pb-6 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-8">
                    <AvatarUpload key={user.id} user={user} />
                    <p className="max-w-60 text-center text-sm text-[var(--nl-muted)]">{t('profile.profileTab.avatarHint')}</p>
                  </div>

                  {/* Profile Form */}
                  <form onSubmit={profileForm.handleSubmit(onUpdateProfile)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="firstName" className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center">
                          <User className="w-4 h-4 mr-2 text-blue-500 dark:text-blue-400" />
                          {t('profile.profileTab.firstName')}
                        </Label>
                        <Input
                          id="firstName"
                          placeholder="John"
                          className="bg-white/50 dark:bg-gray-700/50 border-blue-200 dark:border-blue-700/50 focus:border-blue-500 dark:focus:border-blue-400 h-11"
                          {...profileForm.register("firstName")}
                        />
                        {profileForm.formState.errors.firstName && (
                          <p className="text-red-500 dark:text-red-400 text-sm mt-1">
                            {profileForm.formState.errors.firstName.message}
                          </p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="lastName" className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center">
                          <User className="w-4 h-4 mr-2 text-blue-500 dark:text-blue-400" />
                          {t('profile.profileTab.lastName')}
                        </Label>
                        <Input
                          id="lastName"
                          placeholder="Doe"
                          className="bg-white/50 dark:bg-gray-700/50 border-blue-200 dark:border-blue-700/50 focus:border-blue-500 dark:focus:border-blue-400 h-11"
                          {...profileForm.register("lastName")}
                        />
                        {profileForm.formState.errors.lastName && (
                          <p className="text-red-500 dark:text-red-400 text-sm mt-1">
                            {profileForm.formState.errors.lastName.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="email" className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center">
                        <Mail className="w-4 h-4 mr-2 text-blue-500 dark:text-blue-400" />
                        {t('profile.profileTab.email')}
                      </Label>
                      <div className="relative">
                        <Input
                          id="email"
                          type="email"
                          placeholder="john@company.com"
                          className="pl-11 bg-white/50 dark:bg-gray-700/50 border-blue-200 dark:border-blue-700/50 focus:border-blue-500 dark:focus:border-blue-400 h-11"
                          {...profileForm.register("email")}
                        />
                        <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 text-blue-400 dark:text-blue-300 w-4 h-4" />
                      </div>
                      {profileForm.formState.errors.email && (
                        <p className="text-red-500 dark:text-red-400 text-sm mt-1">
                          {profileForm.formState.errors.email.message}
                        </p>
                      )}
                    </div>

                    <div className="flex justify-end pt-6">
                      <Button
                        type="submit"
                        disabled={updateProfileMutation.isPending}
                        className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg px-6 h-11"
                      >
                        {updateProfileMutation.isPending ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>{t('profile.profileTab.updating')}</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4" />
                            <span>{t('profile.profileTab.saveChanges')}</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Preferences Tab */}
          <TabsContent value="preferences">
            <Card className="bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 shadow-sm">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-gray-900 dark:text-gray-50">
                  {t('profile.preferences.title')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-8">
                  {/* Language Preference */}
                  <div className="bg-green-50/50 dark:bg-green-900/20 border border-green-200/50 dark:border-green-700/30 rounded-lg p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center space-x-3">
                          <Languages className="w-5 h-5 text-green-600 dark:text-green-400" />
                          <Label className="text-base font-medium text-gray-800 dark:text-gray-200">{t('profile.preferences.language.title')}</Label>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 ml-8">
                          {t('profile.preferences.language.description')}
                        </p>
                      </div>
                      <div className="min-w-[140px]">
                        <Select
                          value={currentLanguage}
                          onValueChange={changeLanguage}
                          disabled={isChanging}
                        >
                          <SelectTrigger className="bg-white/70 dark:bg-gray-700/50 border-green-200 dark:border-green-700/50 focus:border-green-500 dark:focus:border-green-400">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(supportedLanguages).map(([code, name]) => (
                              <SelectItem key={code} value={code}>
                                <div className="flex items-center space-x-2">
                                  <span className="text-lg">
                                    {code === 'en' ? '🇺🇸' : '🇪🇸'}
                                  </span>
                                  <span>{name}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <DashboardMascotSetting />

                  {(user?.role === "Owner" || user?.role === "Administrator") && (
                    <Link href="/management?tab=sender" className="flex items-center justify-between gap-4 rounded-lg border bg-purple-50 p-6">
                      <div>
                        <span className="flex items-center gap-3 text-base font-bold"><Mail size={20} />{t("management.tabs.sender")}</span>
                        <p className="ml-8 mt-2 text-sm">Preview your business sender address and custom domain settings.</p>
                      </div>
                      <ArrowUpRight className="shrink-0" size={20} />
                    </Link>
                  )}

                  {/* Timezone Setting */}
                  <div className="bg-green-50/50 dark:bg-green-900/20 border border-green-200/50 dark:border-green-700/30 rounded-lg p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center space-x-3">
                          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-green-600 dark:text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="2" y1="12" x2="22" y2="12" />
                            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                          </svg>
                          <Label className="text-base font-medium text-gray-800 dark:text-gray-200">{t('profile.preferences.timezone.title')}</Label>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 ml-8">
                          {t('profile.preferences.timezone.description')}
                        </p>
                      </div>
                      <div className="min-w-[200px]">
                        <Select
                          value={selectedTimezone}
                          onValueChange={async (value) => {
                            const previousTimezone = selectedTimezone;
                            setSelectedTimezone(value);
                            try {
                              await updateProfileMutation.mutateAsync({ timezone: value } as any);
                            } catch {
                              setSelectedTimezone(previousTimezone);
                            }
                          }}
                          disabled={updateProfileMutation.isPending}
                        >
                          <SelectTrigger className="bg-white/70 dark:bg-gray-700/50 border-green-200 dark:border-green-700/50 focus:border-green-500 dark:focus:border-green-400">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="max-h-[300px]">
                            <SelectItem value="America/New_York">🇺🇸 Eastern Time (ET)</SelectItem>
                            <SelectItem value="America/Chicago">🇺🇸 Central Time (CT)</SelectItem>
                            <SelectItem value="America/Denver">🇺🇸 Mountain Time (MT)</SelectItem>
                            <SelectItem value="America/Los_Angeles">🇺🇸 Pacific Time (PT)</SelectItem>
                            <SelectItem value="America/Anchorage">🇺🇸 Alaska Time (AKT)</SelectItem>
                            <SelectItem value="Pacific/Honolulu">🇺🇸 Hawaii Time (HT)</SelectItem>
                            <SelectItem value="America/Phoenix">🇺🇸 Arizona (MST)</SelectItem>
                            <SelectItem value="America/Toronto">🇨🇦 Toronto (ET)</SelectItem>
                            <SelectItem value="America/Vancouver">🇨🇦 Vancouver (PT)</SelectItem>
                            <SelectItem value="America/Mexico_City">🇲🇽 Mexico City (CST)</SelectItem>
                            <SelectItem value="Europe/London">🇬🇧 London (GMT/BST)</SelectItem>
                            <SelectItem value="Europe/Paris">🇫🇷 Paris (CET)</SelectItem>
                            <SelectItem value="Europe/Berlin">🇩🇪 Berlin (CET)</SelectItem>
                            <SelectItem value="Europe/Madrid">🇪🇸 Madrid (CET)</SelectItem>
                            <SelectItem value="Asia/Tokyo">🇯🇵 Tokyo (JST)</SelectItem>
                            <SelectItem value="Asia/Shanghai">🇨🇳 Shanghai (CST)</SelectItem>
                            <SelectItem value="Asia/Singapore">🇸🇬 Singapore (SGT)</SelectItem>
                            <SelectItem value="Asia/Dubai">🇦🇪 Dubai (GST)</SelectItem>
                            <SelectItem value="Australia/Sydney">🇦🇺 Sydney (AEST)</SelectItem>
                            <SelectItem value="Australia/Perth">🇦🇺 Perth (AWST)</SelectItem>
                            <SelectItem value="Pacific/Auckland">🇳🇿 Auckland (NZST)</SelectItem>
                            <SelectItem value="UTC">🌐 UTC</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security">
            {/* Security Tips Widget */}
            <Card className="bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 mb-6 shadow-sm">
              {/* Mobile Header with Illustration */}
              <div className="flex justify-center p-4 pb-0 sm:hidden">
                <div className="w-32 h-24 bg-gray-50 dark:bg-gray-700/50 rounded-2xl flex items-center justify-center relative overflow-hidden">
                  <div className="relative z-10 flex items-center justify-center">
                    <div className="w-16 h-12 bg-white dark:bg-gray-600 rounded-lg flex items-center justify-center relative">
                      <Lock className="w-6 h-6 text-gray-600 dark:text-gray-400" />
                      <div className="absolute -top-1 -right-1 w-5 h-5 bg-yellow-400 rounded-full flex items-center justify-center">
                        <div className="w-1.5 h-1.5 bg-yellow-600 rounded-full"></div>
                      </div>
                    </div>
                  </div>
                  <div className="absolute top-2 right-3 w-2.5 h-2.5 bg-gray-300 dark:bg-gray-500 rounded-full"></div>
                  <div className="absolute bottom-3 left-3 w-1.5 h-1.5 bg-gray-300 dark:bg-gray-500 rounded-full"></div>
                  <div className="absolute top-1/2 left-1.5 w-3 h-3 bg-blue-200 dark:bg-blue-800 rounded-full opacity-60"></div>
                </div>
              </div>

              <CardContent className="p-4 sm:p-8">
                <div className="sm:flex sm:items-center sm:justify-between">
                  <div className="flex-1">
                    <h3 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 mb-3">
                      {t('profile.security.tipsTitle')}
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 mb-6 text-sm">
                      {t('profile.security.tipsDescription')}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-8">
                      <div className="flex items-center space-x-3">
                        <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                          <Check className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('profile.security.tip1')}</span>
                      </div>

                      <div className="flex items-center space-x-3">
                        <div className="w-6 h-6 border-2 border-gray-300 dark:border-gray-600 rounded-full flex items-center justify-center flex-shrink-0">
                          <div className="w-2 h-2 bg-green-500 rounded-full opacity-60"></div>
                        </div>
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('profile.security.tip2')}</span>
                      </div>

                      <div className="flex items-center space-x-3">
                        <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                          <Check className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('profile.security.tip3')}</span>
                      </div>

                      <div className="flex items-center space-x-3">
                        <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                          <Check className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('profile.security.tip4')}</span>
                      </div>
                    </div>

                    <Button
                      variant="link"
                      className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 p-0 h-auto font-semibold underline"
                      onClick={() => setIsSecurityTipsOpen(true)}
                    >
                      {t('profile.security.reviewTips')}
                    </Button>
                  </div>

                  {/* Desktop Illustration (hidden on mobile) */}
                  <div className="hidden sm:flex sm:flex-shrink-0 sm:ml-8">
                    <div className="w-40 h-32 bg-gray-50 dark:bg-gray-700/50 rounded-2xl flex items-center justify-center relative overflow-hidden">
                      <div className="relative z-10 flex items-center justify-center">
                        <div className="w-20 h-16 bg-white dark:bg-gray-600 rounded-lg flex items-center justify-center relative">
                          <Lock className="w-8 h-8 text-gray-600 dark:text-gray-400" />
                          <div className="absolute -top-1 -right-1 w-6 h-6 bg-yellow-400 rounded-full flex items-center justify-center">
                            <div className="w-2 h-2 bg-yellow-600 rounded-full"></div>
                          </div>
                        </div>
                      </div>
                      <div className="absolute top-3 right-4 w-3 h-3 bg-gray-300 dark:bg-gray-500 rounded-full"></div>
                      <div className="absolute bottom-4 left-4 w-2 h-2 bg-gray-300 dark:bg-gray-500 rounded-full"></div>
                      <div className="absolute top-1/2 left-2 w-4 h-4 bg-blue-200 dark:bg-blue-800 rounded-full opacity-60"></div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 shadow-sm">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-gray-900 dark:text-gray-50">
                  {t('profile.security.title')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword" className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center">
                      <Lock className="w-4 h-4 mr-2 text-purple-500 dark:text-purple-400" />
                      {t('profile.security.currentPassword')}
                    </Label>
                    <div className="relative">
                      <Input
                        id="currentPassword"
                        type={showCurrentPassword ? "text" : "password"}
                        placeholder="Enter current password"
                        className="pl-11 pr-11 bg-white/50 dark:bg-gray-700/50 border-purple-200 dark:border-purple-700/50 focus:border-purple-500 dark:focus:border-purple-400 h-11"
                        {...passwordForm.register("currentPassword")}
                      />
                      <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-purple-400 dark:text-purple-300 w-4 h-4" />
                      <button
                        type="button"
                        className="absolute right-4 top-1/2 transform -translate-y-1/2 text-purple-400 dark:text-purple-300 hover:text-purple-600 dark:hover:text-purple-200 transition-colors"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      >
                        {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {passwordForm.formState.errors.currentPassword && (
                      <p className="text-red-500 dark:text-red-400 text-sm mt-1">
                        {passwordForm.formState.errors.currentPassword.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="newPassword" className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center">
                      <Lock className="w-4 h-4 mr-2 text-purple-500 dark:text-purple-400" />
                      {t('profile.security.newPassword')}
                    </Label>
                    <div className="relative">
                      <Input
                        id="newPassword"
                        type={showNewPassword ? "text" : "password"}
                        placeholder="Enter new password"
                        className="pl-11 pr-11 bg-white/50 dark:bg-gray-700/50 border-purple-200 dark:border-purple-700/50 focus:border-purple-500 dark:focus:border-purple-400 h-11"
                        {...passwordForm.register("newPassword")}
                      />
                      <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-purple-400 dark:text-purple-300 w-4 h-4" />
                      <button
                        type="button"
                        className="absolute right-4 top-1/2 transform -translate-y-1/2 text-purple-400 dark:text-purple-300 hover:text-purple-600 dark:hover:text-purple-200 transition-colors"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {passwordForm.formState.errors.newPassword && (
                      <p className="text-red-500 dark:text-red-400 text-sm mt-1">
                        {passwordForm.formState.errors.newPassword.message}
                      </p>
                    )}
                    {renderPasswordStrength()}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword" className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center">
                      <Lock className="w-4 h-4 mr-2 text-purple-500 dark:text-purple-400" />
                      {t('profile.security.confirmPassword')}
                    </Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder="Confirm new password"
                        className="pl-11 pr-11 bg-white/50 dark:bg-gray-700/50 border-purple-200 dark:border-purple-700/50 focus:border-purple-500 dark:focus:border-purple-400 h-11"
                        {...passwordForm.register("confirmPassword")}
                      />
                      <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-purple-400 dark:text-purple-300 w-4 h-4" />
                      <button
                        type="button"
                        className="absolute right-4 top-1/2 transform -translate-y-1/2 text-purple-400 dark:text-purple-300 hover:text-purple-600 dark:hover:text-purple-200 transition-colors"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {passwordForm.formState.errors.confirmPassword && (
                      <p className="text-red-500 dark:text-red-400 text-sm mt-1">
                        {passwordForm.formState.errors.confirmPassword.message}
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end pt-6">
                    <Button
                      type="submit"
                      disabled={changePasswordMutation.isPending}
                      className="flex items-center space-x-2 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 dark:from-purple-500 dark:to-purple-600 dark:hover:from-purple-600 dark:hover:to-purple-700 text-white shadow-lg px-6 h-11"
                    >
                      {changePasswordMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t('profile.security.changing')}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>{t('profile.security.changePassword')}</span>
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Two-Factor Authentication Tab */}
          <TabsContent value="2fa">
            <Card className="bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-xl font-semibold text-gray-900 dark:text-gray-50">
                  <span>{t('profile.twoFactor.title')}</span>
                  {twoFactorEnabled && (
                    <div className="ml-auto flex items-center space-x-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span className="text-sm text-green-600 dark:text-green-400 font-medium">{t('profile.twoFactor.enabled')}</span>
                    </div>
                  )}
                </CardTitle>
                <CardDescription>
                  {twoFactorEnabled
                    ? t('profile.twoFactor.enabledDescription')
                    : t('profile.twoFactor.disabledDescription')
                  }
                </CardDescription>
              </CardHeader>
              <CardContent>
                {twoFactorEnabled ? (
                  <div className="space-y-6">
                    <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-200/50 dark:border-green-700/30 rounded-xl p-6">
                      <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center shadow-lg">
                          <Shield className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-green-800 dark:text-green-300">{t('profile.twoFactor.isEnabled')}</h3>
                          <p className="text-sm text-green-700 dark:text-green-400">{t('profile.twoFactor.isEnabledDescription')}</p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-orange-50/50 dark:bg-orange-900/20 border border-orange-200/50 dark:border-orange-700/30 rounded-lg p-6 space-y-4">
                      <h4 className="font-medium text-gray-900 dark:text-gray-100 flex items-center">
                        <Lock className="w-4 h-4 mr-2 text-orange-500 dark:text-orange-400" />
                        {t('profile.twoFactor.disable')}
                      </h4>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {t('profile.twoFactor.disableDescription')}
                      </p>
                      <div className="flex items-center space-x-3">
                        <Input
                          type="text"
                          placeholder="000000"
                          maxLength={6}
                          value={disableTwoFactorToken}
                          onChange={(e) => setDisableTwoFactorToken(e.target.value)}
                          className="w-32 text-center font-mono bg-white/70 dark:bg-gray-700/50 border-orange-200 dark:border-orange-700/50 focus:border-orange-500 dark:focus:border-orange-400 h-11"
                        />
                        <Button
                          onClick={onDisable2FA}
                          disabled={disable2FAMutation.isPending || !disableTwoFactorToken.trim()}
                          variant="destructive"
                          className="flex items-center space-x-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 shadow-lg px-4 h-11"
                        >
                          {disable2FAMutation.isPending ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>{t('profile.twoFactor.disabling')}</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-4 h-4" />
                              <span>{t('profile.twoFactor.disableButton')}</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 border border-yellow-200/50 dark:border-yellow-700/30 rounded-xl p-6">
                      <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-full flex items-center justify-center shadow-lg">
                          <Shield className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-yellow-800 dark:text-yellow-300">{t('profile.twoFactor.isDisabled')}</h3>
                          <p className="text-sm text-yellow-700 dark:text-yellow-400">{t('profile.twoFactor.disabledDescription')}</p>
                        </div>
                      </div>
                    </div>

                    {!twoFactorSetup ? (
                      <div className="bg-orange-50/50 dark:bg-orange-900/20 border border-orange-200/50 dark:border-orange-700/30 rounded-lg p-6 space-y-4">
                        <h4 className="font-medium text-gray-900 dark:text-gray-100 flex items-center">
                          <Shield className="w-4 h-4 mr-2 text-orange-500 dark:text-orange-400" />
                          {t('profile.twoFactor.setup')}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {t('profile.twoFactor.setupDescription')}
                        </p>
                        <Button
                          onClick={onSetup2FA}
                          disabled={setup2FAMutation.isPending}
                          className="flex items-center space-x-2 bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 dark:from-orange-500 dark:to-orange-600 dark:hover:from-orange-600 dark:hover:to-orange-700 text-white shadow-lg px-6 h-11"
                        >
                          {setup2FAMutation.isPending ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>{t('profile.twoFactor.enabling')}</span>
                            </>
                          ) : (
                            <>
                              <Shield className="w-4 h-4" />
                              <span>{t('profile.twoFactor.setupButton')}</span>
                            </>
                          )}
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-8">
                        <div className="bg-orange-50/50 dark:bg-orange-900/20 border border-orange-200/50 dark:border-orange-700/30 rounded-lg p-6">
                          <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-3 flex items-center">
                            <QrCode className="w-4 h-4 mr-2 text-orange-500 dark:text-orange-400" />
                            {t('profile.twoFactor.scanQR')}
                          </h4>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                            {t('profile.twoFactor.setupDescription')}
                          </p>

                          {/* QR Code Display */}
                          <div className="flex justify-center mb-4">
                            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-200 dark:border-gray-600">
                              <img
                                src={twoFactorSetup.qrCode}
                                alt="2FA QR Code"
                                className="w-48 h-48 rounded-lg"
                              />
                            </div>
                          </div>

                          {/* Manual Entry Option */}
                          <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                              {t('profile.twoFactor.manualEntry')}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-500 mb-2">
                              {t('profile.twoFactor.manualEntry')}:
                            </p>
                            <div className="bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded px-3 py-2 font-mono text-sm break-all">
                              {twoFactorSetup.secret}
                            </div>
                          </div>
                        </div>

                        <div className="bg-orange-50/50 dark:bg-orange-900/20 border border-orange-200/50 dark:border-orange-700/30 rounded-lg p-6">
                          <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-3 flex items-center">
                            <Lock className="w-4 h-4 mr-2 text-orange-500 dark:text-orange-400" />
                            {t('profile.twoFactor.verificationCode')}
                          </h4>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                            {t('profile.twoFactor.setupDescription')}
                          </p>
                          <div className="flex items-center space-x-3">
                            <Input
                              type="text"
                              placeholder="000000"
                              maxLength={6}
                              value={twoFactorToken}
                              onChange={(e) => setTwoFactorToken(e.target.value)}
                              className="w-32 text-center font-mono bg-white/70 dark:bg-gray-700/50 border-orange-200 dark:border-orange-700/50 focus:border-orange-500 dark:focus:border-orange-400 h-11"
                            />
                            <Button
                              onClick={onEnable2FA}
                              disabled={enable2FAMutation.isPending || !twoFactorToken.trim()}
                              className="flex items-center space-x-2 bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 dark:from-orange-500 dark:to-orange-600 dark:hover:from-orange-600 dark:hover:to-orange-700 text-white shadow-lg px-6 h-11"
                            >
                              {enable2FAMutation.isPending ? (
                                <>
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                  <span>{t('profile.twoFactor.enabling')}</span>
                                </>
                              ) : (
                                <>
                                  <Shield className="w-4 h-4" />
                                  <span>{t('profile.twoFactor.enableButton')}</span>
                                </>
                              )}
                            </Button>
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <Button
                            variant="outline"
                            onClick={() => {
                              setTwoFactorSetup(null);
                              setTwoFactorToken("");
                            }}
                            className="bg-white/50 dark:bg-gray-700/50 border-orange-200 dark:border-orange-700/50 hover:bg-orange-50 dark:hover:bg-orange-900/20 px-6 h-11"
                          >
                            {t('profile.danger.cancel')}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
