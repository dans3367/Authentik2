import { StepActions, StepHeader, useFormSteps, type StepSettings } from '@shared/formSteps';
import { FormBackgroundPhoto, FormHeaderPhoto } from '@shared/form-themes/header-photo';
import { isFormStyle, publicFormTheme, publicFormThemes, savedFormBackground, savedFormHeader } from '@shared/form-themes';
import '@shared/form-themes/styles.css';
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useRoute } from 'wouter';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useBotDetection } from '@/hooks/useBotDetection';
import TurnstileWidget from '@/components/TurnstileWidget';
import { Switch } from '@/components/ui/switch';
import { RateScale } from '@/components/ui/rate-scale';
import { formRows, isQuestion } from '@shared/formLayout';
import { getFormTranslations } from '@/utils/form-translations';
import type { FormElement as EditorField } from '@/types/form-builder';
import { PhoneInput } from '@/components/ui/phone-input';

// ─── Theme System ────────────────────────────────────────────────────────────

type ThemeStyles = (typeof publicFormThemes)[string];

function getTheme(themeId: string, icon?: unknown): ThemeStyles {
  if (icon && isFormStyle(themeId)) return publicFormTheme(themeId, icon);
  return publicFormThemes[themeId] || publicFormThemes.modern;
}

function parseTheme(themeData: any): ThemeStyles {
  if (typeof themeData === 'string') {
    try {
      const parsedTheme = JSON.parse(themeData);
      if (parsedTheme.id) {
        return getTheme(parsedTheme.id, parsedTheme.icon);
      }
    } catch (e) {
      return getTheme(themeData);
    }
  }

  if (typeof themeData === 'object' && themeData !== null) {
    try {
      if (themeData.id) {
        return getTheme(themeData.id, themeData.icon);
      }
      return { ...publicFormThemes.modern, ...themeData };
    } catch {
      return publicFormThemes.modern;
    }
  }

  return publicFormThemes.modern;
}

// ─── FullName Component ──────────────────────────────────────────────────────

interface FullNameProps {
  id: string;
  required?: boolean;
  firstNameValue?: string;
  lastNameValue?: string;
  onFirstNameChange?: (value: string) => void;
  onLastNameChange?: (value: string) => void;
  firstNamePlaceholder?: string;
  lastNamePlaceholder?: string;
  theme?: { label?: string; input?: string } | null;
}

function FullName({
  id,
  required = false,
  firstNameValue = '',
  lastNameValue = '',
  onFirstNameChange,
  onLastNameChange,
  firstNamePlaceholder = "First Name",
  lastNamePlaceholder = "Last Name",
  theme
}: FullNameProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-2">
        <label htmlFor={`${id}-first`} className={theme?.label || 'text-sm font-medium text-gray-700'}>
          {firstNamePlaceholder} {required && <span className="text-red-500">*</span>}
        </label>
        <input
          id={`${id}-first`}
          type="text"
          placeholder={firstNamePlaceholder}
          value={firstNameValue}
          onChange={(e) => onFirstNameChange?.(e.target.value)}
          required={required}
          className={theme?.input || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor={`${id}-last`} className={theme?.label || 'text-sm font-medium text-gray-700'}>
          {lastNamePlaceholder} {required && <span className="text-red-500">*</span>}
        </label>
        <input
          id={`${id}-last`}
          type="text"
          placeholder={lastNamePlaceholder}
          value={lastNameValue}
          onChange={(e) => onLastNameChange?.(e.target.value)}
          required={required}
          className={theme?.input || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'}
        />
      </div>
    </div>
  );
}

// ─── Form Language Translations ──────────────────────────────────────────────

type FormLanguage = 'en' | 'es';
const formButtonTranslations: Record<FormLanguage, { submit: string; submitting: string; disclaimer: string }> = {
  en: {
    submit: 'Submit Form',
    submitting: 'Submitting...',
    disclaimer: 'By submitting this form, you agree to receive email and phone communications from us, including marketing messages, updates, and promotional offers. Standard message and data rates may apply to phone communications. You can opt out at any time by following the unsubscribe instructions in our emails or by contacting us directly.'
  },
  es: {
    submit: 'Enviar Formulario',
    submitting: 'Enviando...',
    disclaimer: 'Al enviar este formulario, aceptas recibir comunicaciones por correo electr\u00f3nico y tel\u00e9fono de nuestra parte, incluidos mensajes de marketing, actualizaciones y ofertas promocionales. Se pueden aplicar tarifas est\u00e1ndar de mensajes y datos a las comunicaciones telef\u00f3nicas. Puedes darte de baja en cualquier momento siguiendo las instrucciones de cancelaci\u00f3n de suscripci\u00f3n en nuestros correos electr\u00f3nicos o contact\u00e1ndonos directamente.'
  },
};

// ─── Types ───────────────────────────────────────────────────────────────────

interface FormElement {
  id: string;
  type: string;
  joinPrevious?: boolean;
  src?: string;
  alt?: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  rowLayout?: EditorField['rowLayout'];
  dateTimeVariant?: EditorField['dateTimeVariant'];
  labelSize?: EditorField['labelSize'];
  labelSubtext?: string;
  helpText?: string;
  disabled?: boolean;
  rateVariant?: 'numbers' | 'stars' | 'faces';
  numberVariant?: 'number' | 'phone' | 'country-phone' | 'currency';
  validation?: {
    min?: number;
    max?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
  };
}

interface FormData {
  id: string;
  title: string;
  description?: string;
  category?: string;
  formData: {
    elements: FormElement[];
    settings?: StepSettings & {
      language?: FormLanguage;
      [key: string]: any;
    };
  };
  theme: string;
  logoUrl?: string | null;
  companyName?: string | null;
}

// ─── Public Form Page ────────────────────────────────────────────────────────

const PublicFormPage: React.FC = () => {
  const [, params] = useRoute('/form/:id');
  return <PublicForm formId={params?.id} />;
};

export function PublicForm({ formId, embedded = false }: { formId?: string; embedded?: boolean }) {
  const [form, setForm] = useState<FormData | null>(null);
  const flow = useFormSteps(form?.formData.elements ?? [], form?.formData.settings);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [theme, setTheme] = useState<ThemeStyles | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [formLoadTime] = useState<number>(Date.now());
  const [honeypot, setHoneypot] = useState('');
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [showTurnstile, setShowTurnstile] = useState(false);
  const botDetection = useBotDetection();
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [googleSignInLoading, setGoogleSignInLoading] = useState(false);
  const [googleSignInSuccess, setGoogleSignInSuccess] = useState<{ email: string } | null>(null);
  const [googleSignInError, setGoogleSignInError] = useState<string | null>(null);
  const [googleInitialized, setGoogleInitialized] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);

  // Fetch Google Client ID
  useEffect(() => {
    // Embedded forms use the regular fields without opening third-party sign-in popups.
    if (embedded) return;
    fetch('/api/forms/public/google-client-id')
      .then(r => r.json())
      .then(data => { if (data.clientId) setGoogleClientId(data.clientId); })
      .catch(() => {});
  }, [embedded]);

  const handleGoogleCredential = useCallback(async (response: { credential: string }) => {
    if (!formId) return;
    setGoogleSignInLoading(true);
    setGoogleSignInError(null);
    try {
      const res = await fetch('/api/forms/public/google-signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: response.credential, formId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to verify Google sign-in');
      }
      const data = await res.json();
      setGoogleSignInSuccess({ email: data.email });
      setSubmitted(true);
    } catch (err: any) {
      setGoogleSignInError(err.message || 'Google sign-in failed');
    } finally {
      setGoogleSignInLoading(false);
    }
  }, [formId]);

  useEffect(() => {
    if (!googleClientId || googleInitialized || !form || form.category !== 'email-signup') return;

    if (!document.querySelector('script[src*="accounts.google.com/gsi/client"]')) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }, [googleClientId, googleInitialized, form]);

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current || googleInitialized || !form || form.category !== 'email-signup') return;

    let retryCount = 0;
    const maxRetries = 25;
    const initGoogle = () => {
      if (!window.google?.accounts?.id) {
        retryCount++;
        if (retryCount >= maxRetries) return;
        setTimeout(initGoogle, 300);
        return;
      }
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: handleGoogleCredential,
        auto_select: false,
        cancel_on_tap_outside: true,
      });
      if (googleButtonRef.current) {
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signup_with',
          shape: 'rectangular',
          width: 320,
        });
      }
      setGoogleInitialized(true);
    };
    initGoogle();
  }, [googleClientId, googleInitialized, form, handleGoogleCredential]);

  useEffect(() => {
    if (!formId) {
      setError('Invalid form link');
      setLoading(false);
      return;
    }

    const fetchForm = async () => {
      try {
        setLoading(true);
        flow.reset();
        const response = await fetch(`/api/forms/public/${formId}`, { credentials: 'omit' });

        if (!response.ok) {
          if (response.status === 404) {
            setError('Form not found or inactive');
          } else {
            setError('Failed to load form');
          }
          return;
        }

        const data = await response.json();

        // Normalize: the main server public endpoint returns formData as parsed object
        const formData = typeof data.formData === 'string' ? JSON.parse(data.formData) : data.formData;
        const normalized: FormData = { ...data, formData };

        setForm(normalized);

        // Store logo URL and company name from API response
        if (data.logoUrl) {
          setLogoUrl(data.logoUrl);
        }
        if (data.companyName) {
          setCompanyName(data.companyName);
        }
        if (data.turnstileSiteKey) {
          setTurnstileSiteKey(data.turnstileSiteKey);
        }

        const parsedTheme = parseTheme(data.theme);
        setTheme(parsedTheme);

        // Initialize form values
        const initialValues: Record<string, any> = {};
        formData.elements?.forEach((element: FormElement) => {
          if (element.type === 'label') return;
          initialValues[element.id] = element.type === 'boolean-switch' ? false : '';
        });
        setFormValues(initialValues);
      } catch (err) {
        setError('Failed to connect to server');
      } finally {
        setLoading(false);
      }
    };

    fetchForm();
  }, [formId]);

  const handleInputChange = (elementId: string, value: any) => {
    setFormValues(prev => ({ ...prev, [elementId]: value }));
    // Clear error for this field when user provides a value
    const baseId = elementId.replace(/_first$|_last$/, '');
    if (fieldErrors[baseId]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[baseId];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    // Only the current step is mounted. Previous steps have already passed validation.
    const requiredMessage = flow.spanish ? 'Este campo es obligatorio' : 'This field is required';
    const errors: Record<string, string> = {};
    for (const element of flow.fields) {
      const isEmailField = element.type === 'email' || element.type === 'email-input';
      const isRequired = element.required || (form.category === 'email-signup' && isEmailField);

      if (!isRequired || !isQuestion(element)) continue;

      const val = formValues[element.id];
      const isEmpty = val === undefined || val === null || val === '' || (Array.isArray(val) && !val.length);
      if (element.type === 'full-name') {
        if (!formValues[`${element.id}_first`] || !formValues[`${element.id}_last`]) {
          errors[element.id] = requiredMessage;
        }
      } else if (isEmpty) {
        errors[element.id] = requiredMessage;
      } else if (isEmailField && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        errors[element.id] = flow.spanish ? 'Ingresa un correo electrónico válido' : 'Please enter a valid email address';
      }
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    if (flow.advance()) return;

    // Client-side bot detection: if suspicious and Turnstile is available, require challenge
    if (turnstileSiteKey && botDetection.isSuspicious && !turnstileToken) {
      setShowTurnstile(true);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/forms/public/${formId}/submit`, {
        credentials: 'omit',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: formValues,
          _hp_email: honeypot,
          _ft: formLoadTime,
          ...(turnstileToken ? { _turnstile_token: turnstileToken } : {}),
        })
      });

      // Server requested CAPTCHA challenge
      if (response.status === 449 && turnstileSiteKey) {
        setShowTurnstile(true);
        setSubmitting(false);
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to submit form');
      }

      setSubmitted(true);
    } catch (err) {
      setError('Failed to submit form. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderFieldError = (id: string) => {
    if (!fieldErrors[id]) return null;
    return <p role="alert" className="text-sm text-red-500 mt-1">{fieldErrors[id]}</p>;
  };

  const renderPhoneField = (element: FormElement) => {
    const { id, label, required, placeholder } = element;
    return (
      <div key={id} className="space-y-2">
        <label htmlFor={id} className={theme?.label || 'text-sm font-medium text-gray-700'}>
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        <PhoneInput
          id={id}
          placeholder={placeholder || undefined}
          required={required}
          value={formValues[id] || ''}
          onChange={(value) => handleInputChange(id, value)}
          inputClassName={theme?.input || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'}
          countryButtonClassName="border-gray-300"
        />
        {renderFieldError(id)}
      </div>
    );
  };

  const renderFormElement = (element: FormElement) => {
    const { id, type, label, required, placeholder, options } = element;

    switch (type) {
      case 'image':
        return element.src ? <img key={id} className="w-full rounded" src={element.src} alt={element.alt || label} /> : null;
      case 'spacer':
        return <div key={id} className="h-8" />;
      case 'tel':
        return renderPhoneField(element);

      case 'label': {
        const sizes = { h1: 'text-3xl font-bold', h2: 'text-2xl font-bold', h3: 'text-xl font-semibold',
          h4: 'text-lg font-semibold', body: 'text-base', small: 'text-sm' };
        return (
          <div key={id}>
            <p className={sizes[element.labelSize || 'body']}>{label}</p>
            {element.labelSubtext && <p className="mt-1 text-sm">{element.labelSubtext}</p>}
          </div>
        );
      }
      case 'number-input':
      case 'datetime-picker':
      case 'text':
      case 'text-input':
      case 'url': {
        if (type === 'number-input' && (element.numberVariant === 'phone' || element.numberVariant === 'country-phone')) {
          return renderPhoneField(element);
        }
        const inputType = type === 'datetime-picker'
          ? element.dateTimeVariant === 'datetime' ? 'datetime-local' : element.dateTimeVariant === 'time-only' ? 'time' : 'date'
          : type === 'number-input' ? 'number' : type === 'text-input' ? 'text' : type;
        return (
          <div key={id} className="space-y-2">
            <label htmlFor={id} className={theme?.label || 'text-sm font-medium text-gray-700'}>
              {label} {required && <span className="text-red-500">*</span>}
            </label>
            <input
              id={id}
              type={inputType}
              minLength={element.validation?.minLength}
              maxLength={element.validation?.maxLength}
              min={element.validation?.min}
              max={element.validation?.max}
              step={inputType === 'number' ? 'any' : undefined}
              placeholder={placeholder}
              required={required}
              value={formValues[id] || ''}
              onChange={(e) => handleInputChange(id, e.target.value)}
              className={theme?.input || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'}
            />
            {renderFieldError(id)}
          </div>
        );
      }

      case 'email':
      case 'email-input':
        const isEmailRequired = required || form?.category === 'email-signup';
        return (
          <div key={id} className="space-y-2">
            <label htmlFor={id} className={theme?.label || 'text-sm font-medium text-gray-700'}>
              {label} {isEmailRequired && <span className="text-red-500">*</span>}
            </label>
            <input
              id={id}
              type="email"
              placeholder={placeholder}
              required={isEmailRequired}
              value={formValues[id] || ''}
              onChange={(e) => handleInputChange(id, e.target.value)}
              className={theme?.input || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'}
            />
            {renderFieldError(id)}
          </div>
        );

      case 'full-name':
        return (
          <fieldset key={id} className="space-y-2">
            <legend className={theme?.label}>{label}</legend>
            <FullName
              id={id}
              required={required}
              firstNameValue={formValues[`${id}_first`] || ''}
              lastNameValue={formValues[`${id}_last`] || ''}
              onFirstNameChange={(value) => handleInputChange(`${id}_first`, value)}
              onLastNameChange={(value) => handleInputChange(`${id}_last`, value)}
              firstNamePlaceholder={formText.firstName}
              lastNamePlaceholder={formText.lastName}
              theme={theme}
            />
            {renderFieldError(id)}
          </fieldset>
        );

      case 'first-name':
      case 'last-name':
        return (
          <div key={id} className="space-y-2">
            <label htmlFor={id} className={theme?.label || 'text-sm font-medium text-gray-700'}>
              {label} {required && <span className="text-red-500">*</span>}
            </label>
            <input
              id={id}
              type="text"
              placeholder={placeholder}
              required={required}
              value={formValues[id] || ''}
              onChange={(e) => handleInputChange(id, e.target.value)}
              className={theme?.input || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'}
            />
            {renderFieldError(id)}
          </div>
        );

      case 'textarea':
        return (
          <div key={id} className="space-y-2">
            <label htmlFor={id} className={theme?.label || 'text-sm font-medium text-gray-700'}>
              {label} {required && <span className="text-red-500">*</span>}
            </label>
            <textarea
              id={id}
              minLength={element.validation?.minLength}
              maxLength={element.validation?.maxLength}
              placeholder={placeholder}
              required={required}
              value={formValues[id] || ''}
              onChange={(e) => handleInputChange(id, e.target.value)}
              className={theme?.textarea || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none'}
              rows={4}
            />
            {renderFieldError(id)}
          </div>
        );

      case 'select':
        return (
          <div key={id} className="space-y-2">
            <label htmlFor={id} className={theme?.label || 'text-sm font-medium text-gray-700'}>
              {label} {required && <span className="text-red-500">*</span>}
            </label>
            <select
              id={id}
              required={required}
              value={formValues[id] || ''}
              onChange={(e) => handleInputChange(id, e.target.value)}
              className={theme?.select || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'}
            >
              <option value="">{placeholder || formText.selectOption}</option>
              {options?.map((option, index) => (
                <option key={index} value={option}>{option}</option>
              ))}
            </select>
            {renderFieldError(id)}
          </div>
        );

      case 'radio':
        return (
          <div key={id} className="space-y-2">
            <label className={theme?.label || 'text-sm font-medium text-gray-700'}>
              {label} {required && <span className="text-red-500">*</span>}
            </label>
            <div className="space-y-2">
              {options?.map((option, index) => (
                <div key={index} className="flex items-center space-x-2">
                  <input
                    type="radio"
                    id={`${id}-${index}`}
                    name={id}
                    value={option}
                    required={required}
                    checked={formValues[id] === option}
                    onChange={(e) => handleInputChange(id, e.target.value)}
                    className={theme?.radio || 'h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300'}
                  />
                  <label htmlFor={`${id}-${index}`} className={theme?.label || 'text-sm font-normal text-gray-700'}>
                    {option}
                  </label>
                </div>
              ))}
            </div>
            {renderFieldError(id)}
          </div>
        );

      case 'boolean-switch':
        return (
          <label key={id} className="flex items-center gap-3">
            <Switch aria-label={label} checked={!!formValues[id]}
              className="data-[state=checked]:bg-[var(--tf-accent,#4f46e5)] data-[state=unchecked]:bg-gray-300"
              onCheckedChange={value => handleInputChange(id, value)} />
            <span className={theme?.label}>{label}</span>
          </label>
        );

      case 'checkbox':
        if (options?.length) {
          const selected: string[] = Array.isArray(formValues[id]) ? formValues[id] : [];
          return (
            <fieldset key={id} className="space-y-2">
              <legend className={theme?.label}>{label} {required && <span className="text-red-500">*</span>}</legend>
              {options.map((option, index) => (
                <label key={index} className="flex items-center gap-2">
                  <input type="checkbox" className={theme?.checkbox} checked={selected.includes(option)}
                    onChange={event => handleInputChange(id, event.target.checked
                      ? [...selected, option] : selected.filter(item => item !== option))} />
                  <span className={theme?.label}>{option}</span>
                </label>
              ))}
              {renderFieldError(id)}
            </fieldset>
          );
        }
        return (
          <div key={id} className="space-y-2">
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id={id}
                required={required}
                checked={formValues[id] || false}
                onChange={(e) => handleInputChange(id, e.target.checked)}
                className={theme?.checkbox || 'h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded'}
              />
              <label htmlFor={id} className={theme?.label || 'text-sm font-normal text-gray-700'}>
                {label} {required && <span className="text-red-500">*</span>}
              </label>
            </div>
            {renderFieldError(id)}
          </div>
        );

      case 'rate-scale':
        return (
          <div key={id} className="space-y-2">
            <label className={theme?.label || 'text-sm font-medium text-gray-700'}>
              {label} {required && <span className="text-red-500">*</span>}
            </label>
            <RateScale
              name={id}
              min={element.validation?.min || 1}
              max={element.validation?.max || 10}
              variant={element.rateVariant || 'numbers'}
              disabled={element.disabled}
              required={required}
              value={formValues[id] !== undefined ? Number(formValues[id]) : undefined}
              onChange={(value) => handleInputChange(id, value)}
              className="justify-start"
            />
            {renderFieldError(id)}
          </div>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme?.background || 'bg-gray-50'}`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading form...</p>
        </div>
      </div>
    );
  }

  const backgroundPhoto = savedFormBackground(form?.theme);
  const headerPhoto = savedFormHeader(form?.theme);

  if (error || !form) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme?.background || 'bg-gray-50'}`}>
        <FormBackgroundPhoto photo={backgroundPhoto} />
        <div className={`w-full max-w-md ${theme?.card || 'bg-white rounded-lg shadow-md border border-gray-300'}`}>
          <div className={theme?.header || 'p-6 border-b border-gray-200'}>
            <FormHeaderPhoto photo={headerPhoto} />
            <h3 className={`flex items-center space-x-2 ${theme?.title || 'text-xl font-semibold text-gray-900'}`}>
              <AlertCircle className="h-5 w-5 text-red-500" />
              <span>Error</span>
            </h3>
          </div>
          <div className="p-6">
            <p className={theme?.description || 'text-gray-600'}>{error || 'Form not found'}</p>
          </div>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${theme?.background || 'bg-gray-50'}`}>
        <FormBackgroundPhoto photo={backgroundPhoto} />
        <div className={`w-full max-w-md ${theme?.card || 'bg-white rounded-lg shadow-md border border-gray-300'}`}>
          <div className={theme?.header || 'p-6 border-b border-gray-200'}>
            <FormHeaderPhoto photo={headerPhoto} />
            <h3 className={`flex items-center space-x-2 ${theme?.title || 'text-xl font-semibold text-gray-900'}`}>
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <span>Success!</span>
            </h3>
          </div>
          <div className="p-6">
            <p className={theme?.description || 'text-gray-600'}>
              Thank you for your submission. Your response has been recorded.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const fields = form.formData.elements || [];
  const settings = form.formData.settings;
  const formText = getFormTranslations(settings?.language);
  const renderField = (field: FormElement) => {
    const control = renderFormElement(field);
    if (!control || !field.helpText) return control;
    return <div key={field.id}>{control}<p className="mt-1 text-sm opacity-80">{field.helpText}</p></div>;
  };
  const inputs = fields.flatMap(field => {
    if (['image', 'label', 'spacer'].includes(field.type)) return [];
    if (field.type === 'full-name') return [formValues[`${field.id}_first`], formValues[`${field.id}_last`]];
    return [formValues[field.id]];
  });
  const filled = inputs.filter(value => Array.isArray(value) ? value.length : value !== '' && value != null).length;
  const progress = inputs.length ? Math.round(100 * filled / inputs.length) : 0;

  return (
    <div className={`${theme?.container || 'min-h-screen py-8'} ${theme?.background || 'bg-gray-50'}`}>
      <FormBackgroundPhoto photo={backgroundPhoto} />
      <div className="container mx-auto px-4 max-w-2xl">
        {logoUrl ? (
          <div className="flex justify-center mb-6">
            <img
              src={logoUrl}
              alt={companyName || 'Company Logo'}
              className="max-h-32 max-w-[400px] object-contain"
            />
          </div>
        ) : companyName ? (
          <div className="text-center mb-6">
            <span className="text-lg font-semibold text-gray-700">{companyName}</span>
          </div>
        ) : null}
        <div className={theme?.card || 'bg-white rounded-lg shadow-md border border-gray-300'}>
          <div className={theme?.header || 'p-6 border-b border-gray-200'}>
            <FormHeaderPhoto photo={headerPhoto} />
            <h1 className={theme?.title || 'text-2xl font-bold text-gray-900'}>{form.title}</h1>
            {form.description && (
              <p className={theme?.description || 'text-gray-600 mt-2'}>{form.description}</p>
            )}
          </div>
          <div className="p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Honeypot field - hidden from real users, bots will fill it */}
              <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', top: '-9999px', opacity: 0, height: 0, overflow: 'hidden' }}>
                <label htmlFor="_hp_email">Email</label>
                <input
                  type="email"
                  id="_hp_email"
                  name="_hp_email"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <StepHeader flow={flow} />
              {!flow.wizard && settings?.showProgressBar && (
                <div>
                  <div className="flex justify-between text-sm"><span>{formText.formProgress}</span>{progress}%</div>
                  <div className="tf-progress mt-2 h-1.5 rounded-full bg-gray-200">
                    <div className="h-full rounded-full bg-indigo-500" style={{ width: progress + '%' }} />
                  </div>
                </div>
              )}
              {formRows(flow.fields, settings?.compactMode).map(row => row.length === 1 ? renderField(row[0]) : (
                <div key={row[0].id} className="grid md:grid-cols-2 gap-4 items-start">
                  {row.map(renderField)}
                </div>
              ))}

              {form.category === 'email-signup' && (
                <div className="tf-consent p-4 bg-gray-50 border border-gray-200 rounded-lg">
                  <p className="text-xs text-gray-500 leading-relaxed">
                    {(() => {
                      const lang = (form?.formData?.settings?.language || 'en') as FormLanguage;
                      const t = formButtonTranslations[lang] || formButtonTranslations.en;
                      return t.disclaimer;
                    })()}
                  </p>
                </div>
              )}

              {flow.last && showTurnstile && turnstileSiteKey && (
                <TurnstileWidget
                  siteKey={turnstileSiteKey}
                  onVerify={(token) => setTurnstileToken(token)}
                />
              )}

              <StepActions flow={flow} buttonClass={theme?.button} busy={submitting}>
                <button
                  type="submit"
                  disabled={submitting || (showTurnstile && !turnstileToken)}
                  className={theme?.button || 'w-full bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-3 px-4 rounded-md transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed'}
                >
                  {(() => {
                    const lang = (form?.formData?.settings?.language || 'en') as FormLanguage;
                    const t = formButtonTranslations[lang] || formButtonTranslations.en;
                    return submitting ? t.submitting : t.submit;
                  })()}
                </button>
              </StepActions>
            </form>

            {form.category === 'email-signup' && googleClientId && (
              <div className="mt-4">
                {googleSignInSuccess ? (
                  <div className="flex items-center space-x-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                    <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                    <p className="text-sm text-green-700">
                      Successfully signed up with {googleSignInSuccess.email}!
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Divider */}
                    <div className="relative my-4">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-gray-300"></div>
                      </div>
                      <div className="relative flex justify-center text-sm">
                        <span className="tf-divider px-3 bg-white text-gray-500">
                          {((form?.formData?.settings?.language || 'en') === 'es')
                            ? 'o regístrate con Google'
                            : 'or sign up with Google'}
                        </span>
                      </div>
                    </div>

                    {/* Google Sign-In Button */}
                    <div className="flex flex-col items-center">
                      {googleSignInLoading ? (
                        <div className="flex items-center space-x-2 py-3 px-6 border border-gray-300 rounded-md bg-gray-50">
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                          <span className="text-sm text-gray-600">Processing...</span>
                        </div>
                      ) : (
                        <div
                          ref={googleButtonRef}
                          className={submitting ? 'opacity-50 pointer-events-none' : ''}
                        />
                      )}
                    </div>

                    {googleSignInError && (
                      <div className="mt-2 flex items-center space-x-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                        <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
                        <p className="text-sm text-red-600">{googleSignInError}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

export default PublicFormPage;
