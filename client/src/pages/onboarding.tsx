import { specificBusinessType } from "@shared/businessTypes";
import { suggestBlogName } from '@shared/blogAddress';
import { BlogAddressField, useBlogAddress } from '@/components/BlogAddressField';
import { OnboardingSender } from './onboarding-sender';
import { useTenantPlan } from '@/hooks/useTenantPlan';
import { LogoUpload, useLogoUpload } from './management-design-logo';
import { BusinessTypeField } from '@/components/BusinessTypeField';
import { businessTypeSchema, completeOnboardingSchema, professionSchema } from '@shared/companySchemas';
import { companyNameSchema } from '@shared/registration';
import { Input } from '@/components/ui/input';
import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from 'react-i18next';
import {
    Globe,
    Mail,
    Languages,
    Building2,
    UserRound,
    Sparkles,
    ArrowRight,
    ArrowLeft,
    Loader2,
    LogOut,
    Check
} from 'lucide-react';
import { ZippWideLogo } from "@/components/ZippLogo";
import '@/components/newsletter/newsletter.css';
import '@/components/tasky-forms.css';
import './onboarding.css';
import { clearAllAuthState, setIntentionalLogout } from '@/lib/clearAuthState';
import { writeCachedFlag, onboardingCacheKey } from '@/lib/protectedFlagCache';

interface OnboardingData {
    geographicalLocation: string;
    language: string;
    accountType: 'individual' | 'business' | '';
    profession: string;
    companyName: string;
    replyToEmail: string;
    businessType: string;
    businessDescription: string;
    logoUrl?: string;
}

const LANGUAGES = [
    { value: 'en', label: 'English' },
    { value: 'es', label: 'Español (Spanish)' },
    { value: 'fr', label: 'Français (French)' },
    { value: 'de', label: 'Deutsch (German)' },
    { value: 'it', label: 'Italiano (Italian)' },
    { value: 'pt', label: 'Português (Portuguese)' },
    { value: 'zh', label: '中文 (Chinese)' },
    { value: 'ja', label: '日本語 (Japanese)' },
    { value: 'ko', label: '한국어 (Korean)' },
    { value: 'ar', label: 'العربية (Arabic)' },
];

const REGIONS = [
    { value: 'north-america', label: 'North America', emoji: '🌎' },
    { value: 'south-america', label: 'South America', emoji: '🌎' },
    { value: 'europe', label: 'Europe', emoji: '🌍' },
    { value: 'asia', label: 'Asia', emoji: '🌏' },
    { value: 'africa', label: 'Africa', emoji: '🌍' },
    { value: 'oceania', label: 'Oceania', emoji: '🌏' },
    { value: 'middle-east', label: 'Middle East', emoji: '🌍' },
];

const STEPS = [
    { id: 1, title: 'Location', icon: Globe },
    { id: 2, title: 'Account', icon: Building2 },
    { id: 3, title: 'Email', icon: Mail },
    { id: 4, title: 'Review', icon: Sparkles },
];

export default function OnboardingPage() {
    const { isLight, isLoading: planLoading } = useTenantPlan();
    const [step, setStep] = useState(1);
    const [ownerName, setOwnerName] = useState("");
    const [senderSummary, setSenderSummary] = useState("");
    const [loading, setLoading] = useState(false);
    const [checkingStatus, setCheckingStatus] = useState(true);
    const [animateIn, setAnimateIn] = useState(true);
    const { toast } = useToast();
    const { i18n } = useTranslation();
    const [, setLocation] = useLocation();

    const [formData, setFormData] = useState<OnboardingData>({
        geographicalLocation: '',
        language: '',
        accountType: '',
        profession: '',
        companyName: '',
        replyToEmail: '',
        businessType: '',
        businessDescription: '',
    });

    const individual = formData.accountType === 'individual';
    const fromName = individual ? ownerName : formData.companyName.trim();
    const [chosenName, setChosenName] = useState<string>();
    const [conflict, setConflict] = useState<string>();
    const blogName = chosenName ?? suggestBlogName(fromName);
    const showBlog = !isLight && !planLoading;
    const blogCheck = useBlogAddress(blogName, step === 4 && showBlog);
    const upload = useLogoUpload(logoUrl => setFormData(data => ({ ...data, logoUrl })));
    const [errors, setErrors] = useState<Partial<Record<keyof OnboardingData, string>>>({});

    const cacheOnboardingCompleted = () => {
        const userDataStr = localStorage.getItem('persist:auth');
        if (!userDataStr) return;
        try {
            const parsed = JSON.parse(userDataStr);
            const user = JSON.parse(parsed.user || '{}');
            // Use the shared TTL-wrapped writer so ProtectedRoute's cache
            // read accepts this entry without forcing a redundant network
            // check on the next navigation.
            if (user.id) writeCachedFlag(onboardingCacheKey(user.id));
        } catch { /* ignore */ }
    };

    const redirectToPlanSelection = (delayMs = 0) => {
        const go = () => { window.location.href = '/select-plan'; };
        if (delayMs > 0) { setTimeout(go, delayMs); return; }
        go();
    };

    useEffect(() => {
        const checkOnboardingStatus = async () => {
            try {
                const response = await fetch('/api/company', { credentials: 'include' });
                if (response.ok) {
                    const company = await response.json();
                    setOwnerName(company?.ownerName || "");
                    setFormData(data => ({
                        ...data,
                        companyName: company?.name === "My Organization" ? "" : company?.name || "",
                        businessType: specificBusinessType(company?.businessType) || "",
                        replyToEmail: company?.replyToEmail || company?.ownerEmail || "",
                    }));
                    if (company && company.setupCompleted) {
                        cacheOnboardingCompleted();
                        redirectToPlanSelection();
                        return;
                    }
                }
            } catch (error) {
                console.error('Failed to check onboarding status:', error);
            } finally {
                setCheckingStatus(false);
            }
        };
        checkOnboardingStatus();
    }, [setLocation]);

    useEffect(() => {
        if (formData.language) i18n.changeLanguage(formData.language);
    }, [formData.language, i18n]);

    useEffect(() => {
        setAnimateIn(false);
        const timer = setTimeout(() => setAnimateIn(true), 50);
        return () => clearTimeout(timer);
    }, [step]);

    // Move focus to the new step's heading, so keyboard and screen-reader users land on it.
    const headingRef = useRef<HTMLHeadingElement>(null);
    const firstRender = useRef(true);
    useEffect(() => {
        if (firstRender.current) { firstRender.current = false; return; }
        headingRef.current?.focus();
    }, [step, checkingStatus]);

    const validateStep1 = () => {
        const newErrors: Partial<Record<keyof OnboardingData, string>> = {};
        if (!formData.geographicalLocation) newErrors.geographicalLocation = 'Please select your region';
        if (!formData.language) newErrors.language = 'Please select a language';
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const validateStep2 = () => {
        const newErrors: Partial<Record<keyof OnboardingData, string>> = {};
        if (!formData.accountType) {
            newErrors.accountType = 'Choose an account type';
        } else if (individual) {
            const profession = professionSchema.safeParse(formData.profession);
            if (!profession.success) newErrors.profession = profession.error.issues[0].message;
        } else {
            const name = companyNameSchema.safeParse(formData.companyName);
            if (!name.success) newErrors.companyName = name.error.issues[0].message;
            const type = businessTypeSchema.safeParse(formData.businessType);
            if (!type.success) newErrors.businessType = type.error.issues[0].message;
            if (formData.businessDescription.trim().length < 10) {
                newErrors.businessDescription = 'Please provide at least 10 characters';
            }
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleNext = () => {
        if (step === 1 && validateStep1()) setStep(2);
        else if (step === 2 && validateStep2()) setStep(3);
    };

    const handleBack = () => { if (step > 1) setStep(step - 1); };

    const handleSubmit = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/company/complete-onboarding', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(completeOnboardingSchema.parse({
                    ...formData, blogSubdomain: showBlog ? blogName : undefined,
                })),
            });

            if (!response.ok) {
                const error = await response.json();
                const errorMessage = error?.message || 'Failed to complete onboarding';
                if (error.field === 'blogSubdomain') {
                    setConflict(errorMessage);
                    document.getElementById('blogSubdomain')?.scrollIntoView({ block: 'center' });
                    return;
                }
                if (errorMessage.toLowerCase().includes('onboarding already completed')) {
                    cacheOnboardingCompleted();
                    toast({ title: 'Already Completed', description: 'Taking you to plan selection...' });
                    redirectToPlanSelection(600);
                    return;
                }
                throw new Error(errorMessage);
            }

            cacheOnboardingCompleted();
            toast({ title: 'Welcome aboard!', description: 'Your account setup is complete.' });
            setTimeout(() => { window.location.href = '/dashboard'; }, 800);
        } catch (error) {
            console.error('Onboarding error:', error);
            toast({
                title: 'Error',
                description: error instanceof Error ? error.message : 'Failed to complete onboarding',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        setIntentionalLogout(true);
        await clearAllAuthState();
        window.location.href = '/auth';
    };

    const region = REGIONS.find(r => r.value === formData.geographicalLocation);
    const language = LANGUAGES.find(l => l.value === formData.language);

    if (checkingStatus) {
        return (
            <main className="newsletter-shell ob-shell">
                <div className="ob-loading" role="status">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <p>Loading...</p>
                </div>
            </main>
        );
    }

    return (
        <main className="newsletter-shell ob-shell tasky-vars">
            <header className="ob-header nl-width">
                <ZippWideLogo className="h-auto w-28" />
                <div className="ob-header-tools">
                    <span className="ob-count" data-testid="text-onboarding-step">Step {step} of {STEPS.length}</span>
                    <button type="button" className="nl-btn ob-logout" onClick={handleLogout} data-testid="button-logout">
                        <LogOut className="h-4 w-4" />
                        Log out
                    </button>
                </div>
            </header>

            <div className="ob-body">
                {/* Step indicator */}
                <ol className="ob-steps" aria-label="Setup steps">
                    {STEPS.map((s) => {
                        const Icon = s.icon;
                        const state = step > s.id ? 'done' : step === s.id ? 'current' : 'next';
                        return (
                            <li key={s.id} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
                                <span className="ob-step-icon">
                                    {state === 'done' ? <Check className="h-4 w-4" strokeWidth={3} /> : <Icon className="h-4 w-4" />}
                                </span>
                                {s.title}
                            </li>
                        );
                    })}
                </ol>

                <section className={`ob-panel${step === 3 ? '' : ' tasky-form'}${animateIn ? ' is-in' : ''}`}>
                    {/* Step 1 */}
                    {step === 1 && (
                        <div className="ob-step">
                            <div className="ob-intro">
                                <h1 ref={headingRef} tabIndex={-1}>Where are you <mark>based?</mark></h1>
                                <p>Help us personalize your experience.</p>
                            </div>

                            <div className="ob-field">
                                <Label htmlFor="location">
                                    <Globe className="h-3.5 w-3.5" />
                                    Region
                                </Label>
                                <Select
                                    value={formData.geographicalLocation}
                                    onValueChange={(value) => {
                                        setFormData({ ...formData, geographicalLocation: value });
                                        setErrors({ ...errors, geographicalLocation: undefined });
                                    }}
                                >
                                    <SelectTrigger id="location" aria-invalid={!!errors.geographicalLocation || undefined} data-testid="select-region">
                                        <SelectValue placeholder="Select your region" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {REGIONS.map((r) => (
                                            <SelectItem key={r.value} value={r.value}>
                                                <span className="flex items-center gap-2">
                                                    <span>{r.emoji}</span>
                                                    <span>{r.label}</span>
                                                </span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.geographicalLocation && <p className="ob-error" role="alert">{errors.geographicalLocation}</p>}
                            </div>

                            <div className="ob-field">
                                <Label htmlFor="language">
                                    <Languages className="h-3.5 w-3.5" />
                                    Preferred Language
                                </Label>
                                <Select
                                    value={formData.language}
                                    onValueChange={(value) => {
                                        setFormData({ ...formData, language: value });
                                        setErrors({ ...errors, language: undefined });
                                    }}
                                >
                                    <SelectTrigger id="language" aria-invalid={!!errors.language || undefined} data-testid="select-language">
                                        <SelectValue placeholder="Select language" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {LANGUAGES.map((lang) => (
                                            <SelectItem key={lang.value} value={lang.value}>
                                                {lang.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.language && <p className="ob-error" role="alert">{errors.language}</p>}
                                <p className="ob-hint">Used for all outgoing emails and notifications.</p>
                            </div>
                        </div>
                    )}

                    {/* Step 2 */}
                    {step === 2 && (
                        <div className="ob-step">
                            <div className="ob-intro">
                                <h1 ref={headingRef} tabIndex={-1}>Who is this <mark>account for?</mark></h1>
                                <p>Customers will see your name or your company’s name on emails.</p>
                            </div>

                            <fieldset className="ob-types">
                                <legend className="sr-only">Account type</legend>
                                {([
                                    ['individual', 'Individual', UserRound],
                                    ['business', 'Business', Building2],
                                ] as const).map(([type, label, Icon]) => (
                                    <label key={type}>
                                        <input type="radio" name="accountType" value={type}
                                            checked={formData.accountType === type}
                                            onChange={() => {
                                                setFormData({ ...formData, accountType: type });
                                                setErrors({});
                                            }} />
                                        <Icon size={20} />
                                        {label}
                                    </label>
                                ))}
                            </fieldset>
                            {errors.accountType && <p className="ob-error" role="alert">{errors.accountType}</p>}

                            {individual && <>
                                <div className="ob-note">
                                    <UserRound size={18} />
                                    <p>Sender name <strong>{ownerName}</strong></p>
                                </div>
                                <div className="ob-field">
                                    <Label htmlFor="profession">Profession</Label>
                                    <Input id="profession" placeholder="Real estate agent, mechanic…" maxLength={100}
                                        autoComplete="organization-title" data-testid="input-profession"
                                        value={formData.profession} aria-invalid={!!errors.profession}
                                        onChange={e => {
                                            setFormData({ ...formData, profession: e.target.value });
                                            setErrors({ ...errors, profession: undefined });
                                        }} />
                                    {errors.profession && <p className="ob-error" role="alert">{errors.profession}</p>}
                                </div>
                            </>}
                            {formData.accountType === 'business' && <>
                                <div className="ob-field">
                                    <Label htmlFor="companyName">Company name</Label>
                                    <Input id="companyName" placeholder="Acme Inc." autoComplete="organization"
                                        value={formData.companyName} data-testid="input-company-name"
                                        aria-invalid={!!errors.companyName} onChange={e => {
                                            setFormData({ ...formData, companyName: e.target.value });
                                            setErrors({ ...errors, companyName: undefined });
                                        }} />
                                    {errors.companyName && <p className="ob-error" role="alert">{errors.companyName}</p>}
                                </div>
                                <div className="ob-field">
                                    <BusinessTypeField
                                        showSchedule={!isLight}
                                        value={formData.businessType}
                                        onChange={businessType => {
                                            setFormData({ ...formData, businessType });
                                            setErrors({ ...errors, businessType: undefined });
                                        }}
                                        error={errors.businessType}
                                    />
                                </div>

                                <div className="ob-field">
                                    <Label htmlFor="description">
                                        <Building2 className="h-3.5 w-3.5" />
                                        Business Description
                                    </Label>
                                    <Textarea
                                        id="description"
                                        placeholder="Describe your industry, services, products, or what you do..."
                                        value={formData.businessDescription}
                                        onChange={(e) => {
                                            setFormData({ ...formData, businessDescription: e.target.value });
                                            setErrors({ ...errors, businessDescription: undefined });
                                        }}
                                        rows={4}
                                        className="resize-none"
                                        aria-invalid={!!errors.businessDescription || undefined}
                                        data-testid="input-business-description"
                                    />
                                    {errors.businessDescription && <p className="ob-error" role="alert">{errors.businessDescription}</p>}
                                </div>

                                {!isLight && <div className="ob-field">
                                    <span>Company logo (optional)</span>
                                    <LogoUpload upload={upload} logoUrl={formData.logoUrl} disabled={upload.isPending}
                                        onRemove={() => setFormData(data => ({ ...data, logoUrl: undefined }))} />
                                    <p className="ob-hint">Your logo appears in email headers. If you generate newsletters, it also helps match your brand colors.</p>
                                </div>}
                            </>}
                        </div>
                    )}

                    {/* Step 3 */}
                    {step === 3 && (
                        <div className="ob-step">
                            <div className="ob-intro">
                                <h1 ref={headingRef} tabIndex={-1}>Choose your <mark>sender address</mark></h1>
                                <p>Customers will see <strong>{fromName}</strong> as the sender. Choose where replies should go.</p>
                            </div>
                            <OnboardingSender fromName={fromName}
                                replyTo={formData.replyToEmail}
                                onReplyToChange={replyToEmail => setFormData(data => ({ ...data, replyToEmail }))}
                                onBack={handleBack}
                                onNext={summary => {
                                    setSenderSummary(summary);
                                    setStep(4);
                                }} />
                        </div>
                    )}

                    {/* Step 4 */}
                    {step === 4 && (
                        <div className="ob-step">
                            <div className="ob-intro ob-intro-done">
                                <span className="ob-done-icon"><Sparkles className="h-6 w-6" /></span>
                                <h1 ref={headingRef} tabIndex={-1}>You're all <mark>set</mark></h1>
                                <p>Review your details and complete setup.</p>
                            </div>

                            {showBlog && <BlogAddressField hint="Only newsletters you choose to publish will appear here."
                                name={blogName} disabled={loading}
                                check={blogCheck} conflict={conflict}
                                onChange={value => { setChosenName(value); setConflict(undefined); }} />}

                            <dl className="ob-review">
                                <ReviewItem tone="blue" icon={<Globe className="h-3.5 w-3.5" />} label="Location" value={<>{region?.emoji} {region?.label}</>} />
                                <ReviewItem tone="lilac" icon={<Languages className="h-3.5 w-3.5" />} label="Language" value={language?.label || ''} />
                                <ReviewItem tone="peach" icon={individual ? <UserRound size={14} /> : <Building2 size={14} />}
                                    label={individual ? 'Individual' : 'Business'} value={fromName} />
                                {individual ? (
                                    <ReviewItem tone="peach" icon={<UserRound size={14} />} label="Profession" value={formData.profession.trim()} />
                                ) : <>
                                    <ReviewItem tone="peach" icon={<Building2 size={14} />} label="Business Type" value={formData.businessType.trim()} />
                                    <ReviewItem tone="peach" icon={<Building2 size={14} />} label="Business Description" value={formData.businessDescription} />
                                </>}
                                <ReviewItem tone="lilac" icon={<Mail size={14} />} label="Outgoing email" value={senderSummary} />
                                <ReviewItem tone="lilac" icon={<Mail size={14} />} label="Reply-to email" value={formData.replyToEmail.trim()} />
                                {!individual && formData.logoUrl && <ReviewItem tone="blue" icon={<Building2 className="h-3.5 w-3.5" />} label="Company logo"
                                    value={<img className="ob-logo-preview" src={formData.logoUrl} alt="Company logo" />} />}
                            </dl>
                        </div>
                    )}

                    {/* Actions */}
                    {step !== 3 && <div className="ob-actions">
                        {step > 1 ? (
                            <button type="button" className="nl-btn" onClick={handleBack} disabled={loading} data-testid="button-back">
                                <ArrowLeft className="h-4 w-4" />
                                Back
                            </button>
                        ) : (
                            <span />
                        )}

                        {step < 3 ? (
                            <button type="button" className="nl-btn nl-primary" onClick={handleNext} disabled={loading || upload.isPending} data-testid="button-continue">
                                Continue
                                <ArrowRight className="h-4 w-4" />
                            </button>
                        ) : (
                            <button type="button" className="nl-btn nl-primary ob-complete" onClick={handleSubmit}
                                disabled={loading || planLoading || (showBlog && (!blogCheck.available || !!conflict))} data-testid="button-complete-setup">
                                {loading ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Completing...
                                    </>
                                ) : (
                                    <>
                                        Complete Setup
                                        <Sparkles className="h-4 w-4" />
                                    </>
                                )}
                            </button>
                        )}
                    </div>}
                </section>

                {step !== 3 && <p className="ob-footnote">This information helps personalize your experience and AI features.</p>}
            </div>
        </main>
    );
}

function ReviewItem({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: React.ReactNode; tone: 'blue' | 'lilac' | 'peach' }) {
    return (
        <div className="ob-review-item" data-tone={tone}>
            <dt>{icon}{label}</dt>
            <dd>{value}</dd>
        </div>
    );
}
