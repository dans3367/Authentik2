import { useRef, useState } from 'react';
import { AlertTriangle, AlignCenter, AlignLeft, AlignRight, Blend, ChevronDown, Image, Palette } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { logoBackgroundColor, useFormLogo, type FormBranding, type FormLogoSettings } from '@shared/form-themes/form-logo';
import { Button } from '@/components/ui/button';
import { useReduxAuth } from '@/hooks/useReduxAuth';
import { apiRequest } from '@/lib/queryClient';

export function usePreviewLogo(enabled: boolean, settings?: FormLogoSettings) {
  const { user } = useReduxAuth();
  const { data, isError } = useQuery<FormBranding>({
    queryKey: ['/api/forms/branding', user?.tenantId],
    queryFn: async () => (await apiRequest('GET', '/api/forms/branding')).json(),
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const logo = useFormLogo(data, settings);
  return { ...logo, branding: data, isError };
}

export function FormLogoPicker({ preview, settings = {}, onChange, disabled }: {
  preview: ReturnType<typeof usePreviewLogo>;
  settings?: FormLogoSettings;
  onChange: (value: FormLogoSettings) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = (key: string) => t(`formBuilder.logo.${key}`);
  const brand = (key: string) => t(`management.emailDesign.brandInfo.${key}`);
  const { display = 'logo', placement = 'above', alignment = 'center', size = 'large', background = 'theme' } = settings ?? {};

  const { logoUrl, darkLogoUrl } = preview.branding ?? {};
  const variant = settings?.variant ?? 'dark';
  const missing = preview.branding && !(variant === 'white' ? darkLogoUrl : logoUrl);

  const hint = preview.isError ? 'error' : missing && display === 'logo'
    ? (logoUrl || darkLogoUrl ? 'fallback' : 'missing') : 'hint';

  function choices<K extends keyof FormLogoSettings>(
    key: K, title: string, selected: FormLogoSettings[K],
    options: { value: FormLogoSettings[K]; text: string; icon?: typeof AlignLeft }[],
  ) {
    return (
      <fieldset className="min-w-0 disabled:opacity-50" disabled={disabled || (display === 'hidden' && key !== 'display') || (key === 'variant' && display !== 'logo')}>
        <legend className="mb-1.5 text-[13px] font-bold">{title}</legend>
        <div className="flex gap-1 rounded-xl bg-[var(--nl-surface)] p-1">
          {options.map(({ value, text, icon: Icon }) => (
            <button key={value} type="button" aria-pressed={selected === value}
              className="flex min-h-9 flex-auto flex-wrap items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-xs font-semibold aria-[pressed=false]:enabled:hover:bg-[var(--nl-panel)] aria-pressed:bg-[var(--lilac)] aria-pressed:shadow-sm"
              onClick={() => onChange({ ...settings, [key]: value })}>
              {Icon && <Icon size={16} aria-hidden />}{text}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" className="fw-logo-trigger gap-1.5" disabled={disabled}
        ref={trigger} aria-expanded={open} aria-controls="form-logo-options" onClick={() => setOpen(!open)}>
        <Image aria-hidden size={16} />{brand('logo')}<ChevronDown aria-hidden size={14} className={open ? 'rotate-180' : ''} />
      </Button>
      {open && (
        <section id="form-logo-options" aria-label={label('title')}
          className="fw-panel order-last grid w-full grid-cols-1 gap-4 p-4 font-normal"
          onKeyDown={event => {
            if (event.key === 'Escape') {
              setOpen(false);
              trigger.current?.focus();
            }
          }}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-sm font-bold">{label('title')}</h3>
            <p className="text-xs text-[var(--nl-muted)]">
              {hint === 'fallback' && (
                <AlertTriangle aria-hidden="true" size="1em" className="mr-1 inline-block align-[-0.1em] text-amber-600 dark:text-amber-400" />
              )}
              {label(hint)}{' '}
              <a href="/company#company-logos" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
                {label('manage')}
              </a>
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {choices('display', label('display'), display, [
              { value: 'logo', text: brand('logo') },
              { value: 'name', text: label('name') },
              { value: 'hidden', text: label('hidden') },
            ])}
            {choices('placement', label('placement'), placement, [
              { value: 'above', text: label('above') },
              { value: 'header', text: label('header') },
            ])}
            {choices('alignment', label('alignment'), alignment, [
              { value: 'left', text: brand('left'), icon: AlignLeft },
              { value: 'center', text: brand('center'), icon: AlignCenter },
              { value: 'right', text: brand('right'), icon: AlignRight },
            ])}
            {choices('size', label('size'), size, (['small', 'medium', 'large', 'xlarge'] as const)
              .map(value => ({ value, text: brand(value) })))}
          </div>
          <div className="grid items-end gap-4 border-t border-[var(--nl-line)] pt-3 sm:grid-cols-2 xl:grid-cols-4">
            {choices('variant', label('variant'), variant, [
              { value: 'dark', text: label('dark') },
              { value: 'white', text: label('white') },
            ])}
            {choices('background', label('background'), background, [
              { value: 'theme', text: label('theme') },
              { value: 'custom', text: label('custom'), icon: Palette },
              { value: 'transparent', text: label('transparent'), icon: Blend },
            ])}
            {background === 'custom' && (
              <LogoColorPicker disabled={disabled || display === 'hidden'} color={logoBackgroundColor(settings?.backgroundColor)}
                onChange={backgroundColor => onChange({ ...settings, backgroundColor })} />
            )}
            {background === 'transparent' && display === 'logo' && (
              <p className="flex min-h-11 items-center text-xs text-[var(--nl-muted)] xl:col-span-2">{label('transparentHint')}</p>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function LogoColorPicker({ color, disabled, onChange }: {
  color: string;
  disabled: boolean;
  onChange: (color: string) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.logo' });
  // Partial hex input stays local so a draft never replaces the last valid color.
  const [hexDraft, setHexDraft] = useState<string>();
  return (
    <fieldset disabled={disabled}
      className="flex min-w-0 flex-wrap items-center gap-3 disabled:opacity-50 xl:col-span-2">
      <legend className="sr-only">{t('color')}</legend>
      <div className="flex h-11 items-center gap-2 rounded-xl border border-[var(--nl-line)] px-2">
        <input type="color" aria-label={t('color')} value={color}
          className="h-9 w-9 cursor-pointer bg-transparent" onChange={event => onChange(event.target.value)} />
        <input type="text" aria-label={t('hex')} spellCheck={false}
          className="w-[8ch] bg-transparent font-mono text-sm uppercase"
          maxLength={7} value={hexDraft ?? color} onBlur={() => setHexDraft(undefined)}
          onChange={event => {
            const value = event.target.value.trim();
            setHexDraft(value);
            if (/^#?[0-9a-f]{6}$/i.test(value)) onChange('#' + value.replace('#', '').toLowerCase());
          }} />
      </div>
      <div className="flex flex-wrap gap-2">
        {['#ffffff', '#18181b', '#fef3c7', '#fce7f3', '#ede9fe', '#dbeafe', '#ccfbf1'].map(swatch => (
          <button key={swatch} type="button" aria-label={swatch} title={swatch}
            aria-pressed={color.toLowerCase() === swatch} style={{ backgroundColor: swatch }}
            className="size-7 rounded-full border border-black/10 aria-pressed:outline aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-[var(--nl-ink)]"
            onClick={() => onChange(swatch)} />
        ))}
      </div>
    </fieldset>
  );
}
