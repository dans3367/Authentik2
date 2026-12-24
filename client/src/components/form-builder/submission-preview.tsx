import { useSuccessPromotion } from './success-promotion';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { FormElement } from '@/types/form-builder';
import { getTheme } from '@shared/form-themes/public-theme';
import type { CustomColors } from '@shared/form-themes/appearance';
import type { HeaderPhoto, PlacedSticker } from '@shared/form-themes';
import { FormSuccessCard } from '@shared/form-themes/success';
import { customSuccessMessage, defaultSuccessMessage } from '@shared/formSuccess';
// The dialog's colors and base styles, which not every page that opens it loads.
import '@/components/audience.css';
import '@/pages/forms.css';
import './submission-preview.css';

type Value = string | number | boolean | string[] | null;

export interface Submission {
  submittedAt: string;
  data: Record<string, Value>;
}

const isField = ({ type }: FormElement) => type !== 'label' && type !== 'image' && type !== 'spacer';

export function readSubmission(form: HTMLFormElement, elements: FormElement[]): Submission {
  const entries = new FormData(form);
  const text = (name: string) => String(entries.get(name) ?? '').trim() || null;
  const data: Submission['data'] = {};

  for (const element of elements.filter(isField)) {
    const { name, type, numberVariant } = element;
    const value = text(name);
    if (type === 'full-name') {
      data[`${name}_first`] = text(`${name}_first`);
      data[`${name}_last`] = text(`${name}_last`);
    } else if (type === 'checkbox') {
      data[name] = entries.getAll(name).map(String);
    } else if (type === 'boolean-switch') {
      data[name] = value === 'true';
    } else if (type === 'rate-scale') {
      data[name] = value && Number(value);
    } else if (type === 'number-input' && numberVariant !== 'phone' && numberVariant !== 'country-phone') {
      data[name] = value && Number(value);
    } else {
      data[name] = value;
    }
  }
  return { submittedAt: new Date().toISOString(), data };
}

interface SubmissionPreviewProps {
  open: boolean;
  onClose: () => void;
  formTitle: string;
  elements: FormElement[];
  submission: Submission | null;
  successMessage?: string;
  successPromotionId?: string;
  language?: string;
  themeId: string;
  customColors?: CustomColors;
  headerPhoto?: HeaderPhoto;
  stickers?: PlacedSticker[];
}

export function SubmissionPreview({
  open, onClose, formTitle, elements, submission, successMessage, successPromotionId, language, themeId, customColors, headerPhoto, stickers,
}: SubmissionPreviewProps) {
  const { t, i18n } = useTranslation();
  const message = customSuccessMessage(successMessage);
  const initialView = message || successPromotionId ? 'success' : 'email';
  const { data: preview } = useSuccessPromotion(open ? successPromotionId : undefined);
  const [view, setView] = useState<'success' | 'email' | 'json'>(initialView);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) setView(initialView);
  }, [open, initialView]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!submission) return null;

  const { data, submittedAt } = submission;
  const sentAt = new Date(submittedAt).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  const subject = t('formBuilder.emailPreview.subject', { title: formTitle, interpolation: { escapeValue: false } });

  const answer = (element: FormElement): string => {
    const { name, type, validation, dateTimeVariant = 'date-only' } = element;
    if (type === 'full-name') return [data[`${name}_first`], data[`${name}_last`]].filter(Boolean).join(' ');
    const value = data[name];
    if (value === null || value === undefined) return '';
    if (Array.isArray(value)) return value.join(', ');
    if (typeof value === 'boolean') return t(value ? 'common.yes' : 'common.no');
    if (type === 'rate-scale') return `${value} / ${validation?.max || 10}`;
    if (type === 'datetime-picker' && dateTimeVariant !== 'time-only') {
      return dateTimeVariant === 'date-only'
        ? new Date(`${value}T00:00`).toLocaleDateString(i18n.language, { dateStyle: 'medium' })
        : new Date(String(value)).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
    }
    return String(value);
  };

  const missing = t('formBuilder.emailPreview.notProvided');
  const answers = elements.filter(isField).map(element => ({ element, value: answer(element) }));
  const json = JSON.stringify({ formTitle, submittedAt, formData: data }, null, 2);

  const copy = async () => {
    const email = [subject, sentAt, '', ...answers.map(({ element, value }) => `${element.label}: ${value || missing}`)].join('\n');
    try {
      const text = { success: message || defaultSuccessMessage, json, email };
      await navigator.clipboard.writeText(text[view]);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => !next && onClose()}>
      <DialogContent className="forms-dialog fw-mail">
        <DialogHeader className="fw-mail-head">
          <DialogTitle>{t(view === 'success' ? 'formBuilder.emailPreview.successTitle' : 'formBuilder.emailPreview.title')}</DialogTitle>
          <DialogDescription>{t(view === 'success' ? 'formBuilder.emailPreview.successHint' : 'formBuilder.emailPreview.hint')}</DialogDescription>
        </DialogHeader>

        <div className="fw-mail-body" tabIndex={0} role="region" aria-label={t(`formBuilder.emailPreview.${view}`)}>
          {view === 'success' ? (
            <FormSuccessCard title={formTitle} theme={getTheme(themeId)} customColors={customColors} headerPhoto={headerPhoto} stickers={stickers} message={message}
              promotion={preview?.status === 'active' ? preview.promotion : undefined} language={language} />
          ) : view === 'json' ? <pre>{json}</pre> : (
            <article>
              <header>
                <h3>{subject}</h3>
                <div className="fw-mail-from">
                  <span className="fw-mail-avatar"><Mail size={18} aria-hidden="true" /></span>
                  <p>
                    <strong>noreply@yoursite.com</strong>
                    <span>{t('formBuilder.emailPreview.to', { email: 'admin@yoursite.com' })}</span>
                  </p>
                  <time dateTime={submittedAt}>{sentAt}</time>
                </div>
              </header>
              <dl>
                {answers.map(({ element, value }) => (
                  <div key={element.id}>
                    <dt>{element.label}</dt>
                    <dd data-empty={!value || undefined}>{value || missing}</dd>
                  </div>
                ))}
              </dl>
            </article>
          )}
        </div>

        <footer className="fw-mail-foot">
          <div className="fw-mail-views" role="group" aria-label={t('formBuilder.emailPreview.view')}>
            {(['success', 'email', 'json'] as const).map(name => (
              <button key={name} type="button" aria-pressed={view === name}
                onClick={() => { setView(name); setCopied(false); }}>
                {t(`formBuilder.emailPreview.${name}`)}
              </button>
            ))}
          </div>
          <Button variant="outline" onClick={copy}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            <span aria-live="polite">{t(`formBuilder.emailPreview.${copied ? 'copied' : 'copy'}`)}</span>
          </Button>
          <Button className="fw-mail-done" onClick={onClose}>{t('common.close')}</Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
