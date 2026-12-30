import { ZippFooter } from '../../../shared/ZippFooter';
import { formAppearance } from '../../../shared/form-themes/appearance';
import type { FormPromotion } from '../../../shared/formSuccess';
import { useFormLogo, type FormBranding, type FormLogoSettings } from '../../../shared/form-themes/form-logo';
import { FormSuccessCard } from '../../../shared/form-themes/success';
import { formProgress, formRows, isSplitRow, type RowLayout } from '../../../shared/formLayout';
import { StepActions, StepFields, useFormSteps, type StepSettings } from '../../../shared/formSteps';
import { FormBackgroundPhoto, FormHeaderArt } from '../../../shared/form-themes/header-photo';
import { FormStickers } from '../../../shared/form-themes/stickers/sticker';
import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Star } from 'lucide-react';
import { savedFormBackground, savedFormHeader, savedFormStickers } from '../../../shared/form-themes';
import { parseTheme, ThemeStyles } from '../themes';
import { FullName } from './ui/FullName';
import { PhoneInput } from './ui/PhoneInput';
import PrivacyStatement from './PrivacyStatement';
import GoogleSignInButton from './GoogleSignInButton';
import { useBotDetection } from '../hooks/useBotDetection';
import TurnstileWidget from './TurnstileWidget';

interface FormElement {
  id: string;
  type: string;
  joinPrevious?: boolean;
  rowLayout?: RowLayout;
  labelSubtext?: string;
  dateTimeVariant?: 'date-only' | 'time-only' | 'datetime';
  rateVariant?: 'numbers' | 'stars' | 'faces';
  validation?: { min?: number; max?: number; minLength?: number; maxLength?: number };
  src?: string;
  alt?: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  numberVariant?: 'number' | 'phone' | 'country-phone' | 'currency';
}

// Form language translations for button texts
type FormLanguage = 'en' | 'es';
const formButtonTranslations: Record<FormLanguage, { submit: string; submitting: string; disclaimer: string }> = {
  en: { 
    submit: 'Submit Form', 
    submitting: 'Submitting...',
    disclaimer: 'By submitting this form or signing in with Google, you expressly consent to receive email and phone communications from us, including marketing materials, newsletters, promotional offers, customer engagement messages, surveys, product updates, event invitations, and transactional notifications. Standard message and data rates may apply to phone and SMS communications. Your consent covers all communication categories. You can opt out of marketing communications at any time by following the unsubscribe instructions in our emails, replying STOP to any SMS, or by contacting us directly. Opting out does not affect transactional or service-related messages.'
  },
  es: { 
    submit: 'Enviar Formulario', 
    submitting: 'Enviando...',
    disclaimer: 'Al enviar este formulario o iniciar sesión con Google, aceptas expresamente recibir comunicaciones por correo electrónico y teléfono de nuestra parte, incluidos materiales de marketing, boletines informativos, ofertas promocionales, mensajes de interacción con clientes, encuestas, actualizaciones de productos, invitaciones a eventos y notificaciones transaccionales. Se pueden aplicar tarifas estándar de mensajes y datos a las comunicaciones telefónicas y SMS. Tu consentimiento cubre todas las categorías de comunicación. Puedes darte de baja de las comunicaciones de marketing en cualquier momento siguiendo las instrucciones de cancelación en nuestros correos electrónicos, respondiendo STOP a cualquier SMS o contactándonos directamente. La cancelación no afecta los mensajes transaccionales o relacionados con el servicio.'
  },
};

interface FormData extends FormBranding {
  id: string;
  title: string;
  description?: string;
  category?: string;
  formData: {
    elements: FormElement[];
    settings?: StepSettings & {
      language?: FormLanguage;
      successMessage?: string;
      logo?: FormLogoSettings;
      animationAutoplay?: boolean;
      [key: string]: any;
    };
  };
  theme: string;
}

interface FormViewProps {
  formId: string;
}

const FormView: React.FC<FormViewProps> = ({ formId }) => {
  const [form, setForm] = useState<FormData | null>(null);
  const logo = useFormLogo(form, form?.formData.settings?.logo);
  const flow = useFormSteps(form?.formData.elements ?? [], form?.formData.settings);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [promotion, setPromotion] = useState<FormPromotion>();
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [theme, setTheme] = useState<ThemeStyles | null>(null);
  const [formLoadTime] = useState<number>(Date.now());
  const [honeypot, setHoneypot] = useState('');
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [showTurnstile, setShowTurnstile] = useState(false);
  const [turnstileAttempt, setTurnstileAttempt] = useState(0);
  const botDetection = useBotDetection();
  const [googleSignInSuccess, setGoogleSignInSuccess] = useState<{ email: string; firstName?: string; lastName?: string } | null>(null);
  const [googleSignInError, setGoogleSignInError] = useState<string | null>(null);

  useEffect(() => {
    const fetchForm = async () => {
      try {
        setLoading(true);
        setSubmitted(false);
        setPromotion(undefined);
        flow.reset();
        const response = await fetch(`/api/forms/${formId}`);
        
        if (!response.ok) {
          if (response.status === 404) {
            setError('Form not found or inactive');
          } else {
            setError('Failed to load form');
          }
          return;
        }

        const formData = await response.json();
        setForm(formData);
        if (formData.turnstileSiteKey) {
          setTurnstileSiteKey(formData.turnstileSiteKey);
        }

        // Parse and set theme
        const parsedTheme = parseTheme(formData.theme);
        setTheme(parsedTheme);
        
        // Initialize form values
        const initialValues: Record<string, any> = {};
        formData.formData.elements?.forEach((element: FormElement) => {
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
    setFormValues(prev => ({
      ...prev,
      [elementId]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form) return;

    if (flow.advance()) return;

    // Client-side bot detection: if suspicious and Turnstile is available, require challenge
    if (turnstileSiteKey && botDetection.isSuspicious && !turnstileToken) {
      setShowTurnstile(true);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/forms/${formId}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          responseData: formValues,
          _hp_email: honeypot,
          _ft: formLoadTime,
          ...(turnstileToken ? { _turnstile_token: turnstileToken } : {}),
        })
      });

      // Server requested a CAPTCHA challenge, or rejected the token we sent.
      // Tokens are single use, so remount the widget to get a fresh one.
      if (response.status === 449 && turnstileSiteKey) {
        setTurnstileToken(null);
        setTurnstileAttempt(attempt => attempt + 1);
        setShowTurnstile(true);
        setSubmitting(false);
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to submit form');
      }

      const result = await response.json().catch(() => null);
      setPromotion(result?.promotion);
      setSubmitted(true);
    } catch (err) {
      setError('Failed to submit form. Please try again.');
    } finally {
      setSubmitting(false);
    }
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
          placeholder={placeholder}
          required={required}
          value={formValues[id] || ''}
          onChange={(value) => handleInputChange(id, value)}
          inputClassName={theme?.input || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'}
        />
      </div>
    );
  };

  const renderFormElement = (element: FormElement) => {
    const { id, type, label, required, placeholder, options } = element;

    switch (type) {
      case 'label':
        return <div key={id}><p className={theme?.label}>{label}</p>{element.labelSubtext}</div>;
      case 'image':
        return element.src ? <img key={id} className="w-full rounded" src={element.src} alt={element.alt || label} /> : null;
      case 'spacer':
        return <div key={id} className="h-8" />;
      case 'tel':
        return renderPhoneField(element);

      case 'number-input':
      case 'datetime-picker':
      case 'text':
      case 'text-input':
      case 'email':
      case 'email-input':
      case 'url': {
        if (element.numberVariant === 'phone' || element.numberVariant === 'country-phone') {
          return renderPhoneField(element);
        }
        const inputType = type === 'datetime-picker'
          ? element.dateTimeVariant === 'datetime' ? 'datetime-local' : element.dateTimeVariant === 'time-only' ? 'time' : 'date'
          : type.replace(/-input$/, '');
        return (
          <div key={id} className="space-y-2">
            <label htmlFor={id} className={theme?.label || 'text-sm font-medium text-gray-700'}>
              {label} {required && <span className="text-red-500">*</span>}
            </label>
            <input
              id={id}
              type={inputType}
              step={inputType === 'number' ? 'any' : undefined}
              min={element.validation?.min}
              max={element.validation?.max}
              minLength={element.validation?.minLength}
              maxLength={element.validation?.maxLength}
              placeholder={placeholder}
              required={required}
              value={formValues[id] || ''}
              onChange={(e) => handleInputChange(id, e.target.value)}
              className={theme?.input || 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'}
            />
          </div>
        );
      }

      case 'full-name':
        return (
          <div key={id} className="space-y-2">
            <FullName
              id={id}
              required={required}
              firstNameValue={formValues[`${id}_first`] || ''}
              lastNameValue={formValues[`${id}_last`] || ''}
              onFirstNameChange={(value) => handleInputChange(`${id}_first`, value)}
              onLastNameChange={(value) => handleInputChange(`${id}_last`, value)}
              firstNamePlaceholder={flow.spanish ? 'Nombre' : 'First Name'}
              lastNamePlaceholder={flow.spanish ? 'Apellido' : 'Last Name'}
              theme={theme}
            />
          </div>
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
              <option value="">Select an option...</option>
              {options?.map((option, index) => (
                <option key={index} value={option}>
                  {option}
                </option>
              ))}
            </select>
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
          </div>
        );

      case 'rate-scale': {
        const stars = element.rateVariant === 'stars';
        const min = Math.min(10, Math.max(1, element.validation?.min || 1));
        const max = Math.max(min, Math.min(10, element.validation?.max || 10));
        return (
          <fieldset key={id} className={`space-y-2 ${stars ? theme?.label || '' : ''}`}>
            <legend className={theme?.label}>{label} {required && '*'}</legend>
            <div className={stars ? 'flex flex-wrap gap-1' : 'flex flex-wrap gap-3'}>
              {Array.from({ length: max - min + 1 }, (_, i) => i + min).map(value => (
                <label key={value} className={stars ? 'rate-star relative' : 'flex items-center gap-1'}
                  data-active={stars && value <= formValues[id]}>
                  <input type="radio" name={id} required={required}
                    aria-label={stars ? `${value} / ${max}` : undefined}
                    className={stars ? 'absolute inset-0 w-full h-full opacity-0 cursor-pointer' : theme?.radio}
                    checked={formValues[id] === value} onChange={() => handleInputChange(id, value)} />
                  {stars ? <Star aria-hidden="true" /> : value}
                </label>
              ))}
            </div>
          </fieldset>
        );
      }

      case 'boolean-switch':
      case 'checkbox':
        if (type === 'checkbox' && options?.length) {
          const selected: string[] = Array.isArray(formValues[id]) ? formValues[id] : [];
          return (
            <fieldset key={id} className="space-y-2">
              <legend className={theme?.label}>{label} {required && '*'}</legend>
              {options.map((option, index) => (
                <label key={index} className="flex items-center gap-2">
                  <input type="checkbox" className={theme?.checkbox} checked={selected.includes(option)}
                    required={required && !selected.length && index === 0}
                    onChange={event => handleInputChange(id, event.target.checked
                      ? [...selected, option] : selected.filter(item => item !== option))} />
                  {option}
                </label>
              ))}
            </fieldset>
          );
        }
        return (
          <div key={id} className="space-y-2">
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id={id}
                required={type === 'checkbox' && required}
                checked={formValues[id] || false}
                onChange={(e) => handleInputChange(id, e.target.checked)}
                className={theme?.checkbox || 'h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded'}
              />
              <label htmlFor={id} className={theme?.label || 'text-sm font-normal text-gray-700'}>
                {label} {required && <span className="text-red-500">*</span>}
              </label>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center ${theme?.background || 'bg-gray-50'}`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading form...</p>
        </div>
        <ZippFooter onPhoto />
      </div>
    );
  }

  const appearance = formAppearance(theme?.id ?? 'modern', theme?.customColors);
  const backgroundPhoto = savedFormBackground(form?.theme);
  const headerPhoto = savedFormHeader(form?.theme);
  const stickers = savedFormStickers(form?.theme);
  const animationAutoplay = form?.formData.settings?.animationAutoplay;

  if (error || !form) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center ${theme?.background || 'bg-gray-50'}`}>
        <FormBackgroundPhoto photo={backgroundPhoto} />
        <div className={`w-full max-w-md ${theme?.card || 'bg-white rounded-lg shadow-md border border-gray-300'}`}>
          <div className={theme?.header || 'p-6 border-b border-gray-200'}>
            <FormHeaderArt themeId={theme?.id} photo={headerPhoto} autoPlay={animationAutoplay} speed={theme?.customColors?.animationSpeed} />
            <h3 className={`flex items-center space-x-2 ${theme?.title || 'text-xl font-semibold text-gray-900'}`}>
              <AlertCircle className="h-5 w-5 text-red-500" />
              <span>Error</span>
            </h3>
          </div>
          <div className="p-6">
            <p className={theme?.description || 'text-gray-600'}>{error || 'Form not found'}</p>
          </div>
        </div>
        <ZippFooter onPhoto />
      </div>
    );
  }

  const progress = formProgress(form.formData.elements ?? [], formValues);
  return (
    <div style={appearance.page} className={`tf-sticker-page ${theme?.container || 'min-h-screen py-8'} ${theme?.background || 'bg-gray-50'}`}>
      <FormBackgroundPhoto photo={backgroundPhoto} />
      <div className="container mx-auto px-4 max-w-2xl">
        {logo.above}
        {submitted ? (
          <FormSuccessCard title={form.title} theme={theme} customColors={theme?.customColors}
            headerPhoto={headerPhoto} headerLogo={logo.header} stickers={stickers}
            message={form.formData.settings?.successMessage} promotion={promotion} language={form.formData.settings?.language} />
        ) : (
          <div {...appearance.sheet} className={theme?.card || 'bg-white rounded-lg shadow-md border border-gray-300'}>
            <div className={theme?.header || 'p-6 border-b border-gray-200'}>
              <FormHeaderArt themeId={theme?.id} photo={headerPhoto} autoPlay={animationAutoplay} speed={theme?.customColors?.animationSpeed} />
              {logo.header}
              <h1 className={theme?.title || 'text-2xl font-bold text-gray-900'}>{form.title}</h1>
              {form.description && (
                <p className={theme?.description || 'text-gray-600 mt-2'}>{form.description}</p>
              )}
            </div>
            <div className="p-6">
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Honeypot field - hidden from real users, bots will fill it */}
                <div aria-hidden="true" tabIndex={-1} style={{ position: 'absolute', left: '-9999px', top: '-9999px', opacity: 0, height: 0, overflow: 'hidden' }}>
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

                {!flow.wizard && flow.showBar && (
                  <div>
                    <div className="flex justify-between text-sm"><span>{flow.spanish ? 'Progreso del formulario' : 'Form Progress'}</span>{progress}%</div>
                    <div className="tf-progress mt-2 h-1.5 rounded-full bg-gray-200">
                      <div className="h-full rounded-full bg-indigo-500" style={{ width: progress + '%' }} />
                    </div>
                  </div>
                )}
                <StepFields flow={flow}>
                  {formRows(flow.fields, form.formData.settings?.compactMode).map(row =>
                    !isSplitRow(row) ? renderFormElement(row[0]) : (
                      <div key={row[0].id} className="grid md:grid-cols-2 gap-4 items-start">
                        {row.map(renderFormElement)}
                      </div>
                    )
                  )}
                </StepFields>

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
                    key={turnstileAttempt}
                    siteKey={turnstileSiteKey}
                    onVerify={(token) => setTurnstileToken(token)}
                    onError={() => setTurnstileToken(null)}
                  />
                )}

                <StepActions flow={flow} buttonClass={theme?.button} busy={submitting}>
                  <button
                    type="submit"
                    disabled={submitting || (showTurnstile && !turnstileToken)}
                    className={theme?.button || 'w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-md transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed'}
                  >
                    {(() => {
                      const lang = (form?.formData?.settings?.language || 'en') as FormLanguage;
                      const t = formButtonTranslations[lang] || formButtonTranslations.en;
                      return submitting ? t.submitting : t.submit;
                    })()}
                  </button>
                </StepActions>
              </form>

              {form.category === 'email-signup' && (
                <div className="mt-2">
                  {googleSignInSuccess ? (
                    <div className="flex items-center space-x-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                      <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                      <p className="text-sm text-green-700">
                        {(() => {
                          const lang = (form?.formData?.settings?.language || 'en') as FormLanguage;
                          return lang === 'es'
                            ? `¡Registrado con éxito con ${googleSignInSuccess.email}!`
                            : `Successfully signed up with ${googleSignInSuccess.email}!`;
                        })()}
                      </p>
                    </div>
                  ) : (
                    <>
                      <GoogleSignInButton
                        formId={form.id}
                        disabled={submitting}
                        language={form?.formData?.settings?.language || 'en'}
                        onEmailReceived={(email, firstName, lastName, offer) => {
                          setPromotion(offer);
                          setGoogleSignInSuccess({ email, firstName, lastName });
                          setGoogleSignInError(null);
                          // Auto-submit success after Google sign-in
                          setSubmitted(true);
                        }}
                        onError={(errorMsg) => {
                          setGoogleSignInError(errorMsg);
                        }}
                      />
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
            <FormStickers stickers={stickers} />
          </div>
        )}

        <PrivacyStatement className="tf-privacy" />
        <ZippFooter onPhoto />
      </div>
    </div>
  );
};

export default FormView;
