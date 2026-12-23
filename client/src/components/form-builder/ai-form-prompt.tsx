import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ClipboardList, FileQuestion, Loader2, Mail, Pencil, Sparkles, Undo2 } from 'lucide-react';
import { formElements, formDraftSchema, formPromptLimit, type FormDraft } from '@shared/aiForm';
import type { FormCategory, WizardState } from '@/types/form-builder';
import { apiRequest } from '@/lib/queryClient';
import { formSteps, type LayoutSettings } from '@shared/formLayout';
import { FormLayoutSwitch } from './form-layout-switch';
import { RowPrompt } from './row-prompt';
import './ai-form-prompt.css';

type Version = { draft: FormDraft; language: string; category: FormCategory; prompt: string };

export function useAiForm(initialCategory: FormCategory, shopId: string | undefined, layoutSettings: LayoutSettings,
  onApply: (data: WizardState['formData']) => void) {
  const [category, setCategory] = useState(initialCategory);
  const [description, setDescription] = useState('');
  const [change, setChange] = useState('');
  const [version, setVersion] = useState<Version>();
  const [previous, setPrevious] = useState<Version>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  function apply(next: Version) {
    setVersion(next);
    setCategory(next.category);
    setDescription(next.prompt);
    setChange('');
    setError('');
    const { title, description, compactMode, showProgressBar } = next.draft;
    onApply({
      title,
      category: next.category,
      elements: formElements(next.draft),
      settings: { description, ...layoutSettings, compactMode, showProgressBar, showFormTitle: true, language: next.language },
    });
  }

  async function generate(revising: boolean) {
    const prompt = (revising ? change : description).trim();
    if (!prompt || pending) return;
    setPending(true);
    setError('');
    const type = revising && version ? version.category : category;
    try {
      const response = await apiRequest('POST', '/api/forms/generate', {
        prompt, category: type, layout: layoutSettings.layout, current: revising ? version?.draft : undefined,
      }, { shopId });
      const result = await response.json();
      const draft = formDraftSchema.parse(result.draft);
      setPrevious(version);
      apply({
        draft,
        category: type,
        prompt: revising && version ? version.prompt : prompt,
        language: result.language === 'es' ? 'es' : 'en',
      });
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(status === 429 ? 'limit' : status === 503 ? 'unavailable' : 'error');
    } finally {
      setPending(false);
    }
  }

  function undo() {
    if (!previous || pending) return;
    apply(previous);
    setPrevious(undefined);
  }

  return {
    category, setCategory, layoutSettings, description, setDescription, change, setChange,
    pending, error, clearError: () => setError(''), generate, undo, canUndo: !!previous,
    hasDraft: !!version,
    fields: version?.draft.fields,
  };
}

const categories = [
  ['intake', ClipboardList], ['survey', FileQuestion], ['email-signup', Mail],
] as const;

export function AiFormPrompt({ ai, revising = false, disabled, onLayoutChange, onEdit }: {
  ai: ReturnType<typeof useAiForm>;
  revising?: boolean;
  disabled: boolean;
  onLayoutChange: (changes: LayoutSettings) => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const prompt = revising ? ai.change : ai.description;
  const setPrompt = revising ? ai.setChange : ai.setDescription;
  const signup = ai.category === 'email-signup';
  const wizard = ai.layoutSettings.layout === 'wizard' && !signup;
  const example = t(`formBuilder.ai.${wizard ? 'wizardExample' : 'example'}.${ai.category}`);
  const steps = revising && wizard && ai.fields ? formSteps(ai.fields) : undefined;
  const hint = signup ? 'signupHint' : steps ? 'wizardReviseHint' : wizard ? 'wizardHint' : revising ? 'reviseHint' : 'describeHint';
  const changeHint = signup ? 'signupChange' : wizard ? 'wizardChange' : 'change';
  return (
    <section className="fw-ai fw-panel" data-revising={revising} data-expanded={expanded || !!ai.error}>
      {revising && (
        <button className="nl-btn fw-ai-toggle" aria-controls="ai-revision" aria-expanded={expanded || !!ai.error}
          onClick={() => { ai.clearError(); setExpanded(!expanded); }}>
          <Sparkles size={17} /> {t('formBuilder.ai.revise')} <ChevronDown size={16} />
        </button>
      )}
      <div className="fw-ai-heading">
        <span className="fw-icon"><Sparkles size={21} /></span>
        <h2><label htmlFor="ai-prompt">{t(revising ? 'formBuilder.ai.revise' : 'formBuilder.ai.describeTitle')}</label></h2>
      </div>
      {!revising && (
        <div className="fw-types" role="group" aria-label={t('formBuilder.properties.formCategory')}>
          {categories.map(([type, Icon]) => (
            <button key={type} type="button" data-kind={type} aria-pressed={ai.category === type}
              disabled={disabled} onClick={() => ai.setCategory(type)}>
              <Icon size={17} /> {t(`formsPage.${type}`)}
            </button>
          ))}
        </div>
      )}
      <FormLayoutSwitch settings={ai.layoutSettings} onChange={onLayoutChange} disabled={disabled} />
      {steps && (
        <details className="fw-advanced fw-step-overview">
          <summary>{t('formBuilder.ai.stepOverview', { count: steps.length })}<ChevronDown size={16} /></summary>
          <ol>
            {steps.map((step, index) => (
              <li key={index}>{step.map(field => field.label).join(' · ')}</li>
            ))}
          </ol>
        </details>
      )}
      <p>{t(`formBuilder.ai.${hint}`)}</p>
      <form id={revising ? "ai-revision" : undefined} onSubmit={event => { event.preventDefault(); if (!disabled) void ai.generate(revising); }} aria-busy={ai.pending}>
        {!signup && (
          <RowPrompt
            wizard={wizard}
            prompt={prompt}
            fields={revising ? ai.fields : undefined}
            disabled={disabled}
            onChange={value => {
              ai.clearError();
              setPrompt(value);
              // Show the line that was just added at the end.
              requestAnimationFrame(() => textarea.current?.scrollTo({ top: textarea.current.scrollHeight }));
            }}
          />
        )}
        <textarea
          ref={textarea}
          aria-label={t(revising ? 'formBuilder.ai.revise' : 'formBuilder.ai.describeTitle')}
          id="ai-prompt"
          rows={revising ? 4 : 6}
          maxLength={formPromptLimit}
          value={prompt}
          disabled={disabled}
          placeholder={revising ? t(`formBuilder.ai.${changeHint}`) : example}
          onChange={event => { ai.clearError(); setPrompt(event.target.value); }}
          onKeyDown={event => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className="fw-ai-options">
          {!revising && !prompt && (
            <button type="button" disabled={disabled} onClick={() => setPrompt(example)}>{t('formBuilder.ai.useExample')}</button>
          )}
          {revising && ai.canUndo && (
            <button type="button" disabled={disabled} onClick={ai.undo}><Undo2 size={15} /> {t('formBuilder.ai.undo')}</button>
          )}
          <span>{prompt.length} / {formPromptLimit}</span>
        </div>
        {ai.error && <p role="alert">{t(`formBuilder.ai.${ai.error}`)}</p>}
        <button className="nl-btn nl-primary" type="submit" disabled={disabled || !prompt.trim()}>
          {ai.pending ? <Loader2 className="animate-spin" size={17} /> : <Sparkles size={17} />}
          <strong aria-live="polite">
            {t(ai.pending ? 'formBuilder.ai.generating' : revising ? 'formBuilder.ai.update'
              : ai.hasDraft ? 'formBuilder.ai.regenerate' : 'formBuilder.ai.generate')}
          </strong>
        </button>
      </form>
      {(revising || ai.error) && (
        <button className="nl-btn" disabled={disabled} onClick={onEdit}>
          <Pencil size={16} /> {t('formBuilder.ai.openEditor')}
        </button>
      )}
    </section>
  );
}
