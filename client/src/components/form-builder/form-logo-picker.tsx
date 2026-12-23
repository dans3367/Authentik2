import { useRef, useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, ChevronDown, Image } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useFormLogo, type FormBranding, type FormLogoSettings } from '@shared/form-themes/form-logo';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/queryClient';

export function usePreviewLogo(enabled: boolean, settings?: FormLogoSettings) {
  const { data, isError } = useQuery<FormBranding>({
    queryKey: ['/api/forms/branding'],
    queryFn: async () => (await apiRequest('GET', '/api/forms/branding')).json(),
    enabled,
    staleTime: 0,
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
  const { display = 'logo', placement = 'above', alignment = 'center', size = 'large' } = settings ?? {};

  function choices<K extends keyof FormLogoSettings>(
    key: K, title: string, selected: FormLogoSettings[K],
    options: { value: FormLogoSettings[K]; text: string; icon?: typeof AlignLeft }[],
  ) {
    return (
      <fieldset className="min-w-0 disabled:opacity-50" disabled={disabled || (display === 'hidden' && key !== 'display')}>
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
          className="fw-panel order-last grid w-full gap-4 p-4 font-normal"
          onKeyDown={event => {
            if (event.key === 'Escape') {
              setOpen(false);
              trigger.current?.focus();
            }
          }}>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-sm font-bold">{label('title')}</h3>
            <p className="text-xs text-[var(--nl-muted)]">
              {label(preview.isError ? 'error' : preview.branding && !preview.branding.logoUrl ? 'missing' : 'hint')}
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
        </section>
      )}
    </>
  );
}
