import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Palette, RotateCcw, Blend, SlidersHorizontal, TextCursorInput } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { isPhotoStyle, type HeaderPhoto } from '@shared/form-themes';
import { backgroundDesigns, fonts, formAppearance, type AppearanceColor, type BackgroundDesign, type CustomColors } from '@shared/form-themes/appearance';
import { isThemeDesign, themeBackgrounds } from '@shared/form-themes/background-designs';
import { FormBackgroundPhoto } from '@shared/form-themes/header-photo';
import type { FormTheme } from '@/types/form-builder';
import { getThemeGradientPresets, type GradientPreset } from '@/utils/theme-gradient-presets';
import { FormThemeHeading } from './form-theme-heading';
import './color-customizer.css';

interface AnimationPlaybackProps {
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}

interface Props {
  theme: FormTheme;
  title: string;
  description?: string;
  headerPhoto?: HeaderPhoto;
  background?: HeaderPhoto;
  showProgress?: boolean;
  playback: AnimationPlaybackProps;
  onColorsChange: (colors: CustomColors) => void;
}

const tabs = { colors: Palette, fields: TextCursorInput, style: SlidersHorizontal };
const designOptions = Object.keys(backgroundDesigns) as (keyof typeof backgroundDesigns)[];
const solids = ['#151515', '#475569', '#ffffff', '#fff4dd', '#de4257', '#ea781e', '#11865c', '#2563eb', '#7c3aed'];
const gradientKeys = {
  button: 'buttonGradient', header: 'headerGradient', background: 'backgroundGradient',
  text: 'textGradient', label: 'labelGradient', progressBar: 'progressBarGradient',
} as const;

function hex(value: string) {
  const match = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(value.trim());
  if (!match) return;
  return '#' + (match[1].length === 3 ? match[1].replace(/./g, '$&$&') : match[1]);
}

// Read the actual sample so new themes don't need a second palette in TypeScript.
function sampleColors(page: HTMLElement) {
  const style = (selector: string) => getComputedStyle(page.querySelector(selector)!);
  const button = style('.tf-button');
  const input = style('.tf-input');
  const fill = (css: CSSStyleDeclaration) => css.backgroundImage === 'none' ? css.backgroundColor : css.backgroundImage;
  const title = style('.tf-title');
  return {
    header: title.backgroundClip === 'text' ? fill(title) : title.color,
    text: style('.tf-description').color,
    paper: style('[data-sample-sheet]').backgroundColor,
    background: fill(getComputedStyle(page)),
    button: fill(button),
    buttonText: button.color,
    label: style('.tf-label').color,
    inputBackground: input.backgroundColor,
    inputBorder: input.borderBottomColor,
    inputText: input.color,
    progressBar: page.querySelector('.tf-progress') ? fill(style('.tf-progress > div')) : '',
  };
}

function BackgroundDesigns({ theme, draft, onChange }: {
  theme: FormTheme;
  draft: CustomColors;
  onChange: (design?: BackgroundDesign) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.appearance' });
  const photo = isPhotoStyle(theme.id);
  const fills = { ...backgroundDesigns, ...themeBackgrounds(theme.id) };
  const selected = draft.background || draft.backgroundGradient ? null : draft.backgroundDesign;
  const tile = (design: BackgroundDesign | undefined, label: string) => (
    <button key={design ?? 'default'} type="button" aria-pressed={selected === design}
      aria-label={isThemeDesign(design) ? `${theme.name} · ${label}` : undefined}
      onClick={() => onChange(design)}>
      <span style={{ background: design && fills[design] }}>
        {!design && <RotateCcw size={16} aria-hidden />}
        {design && selected === design && <Check className="fa-design-check" size={21} strokeWidth={3} aria-hidden />}
      </span>
      {label}
    </button>
  );
  return (
    <>
      {!photo && <fieldset className="fa-designs">
        <legend>{t('designs.title')}</legend>
        <div>
          {tile(undefined, t('default'))}
          {designOptions.map(key => tile(key, t(`designs.${key}`)))}
        </div>
      </fieldset>}
      <fieldset className="fa-designs">
        <legend>{t('designs.matched', { theme: theme.name })}</legend>
        <div>
          {photo && tile(undefined, t('designs.photo'))}
          {designOptions.map(key => tile(`theme-${key}`, t(`designs.${key}`)))}
        </div>
      </fieldset>
    </>
  );
}

function ColorRow({ name, inherited, value, gradient, design, presets, update }: {
  name: AppearanceColor;
  inherited?: string;
  value?: string;
  gradient?: string;
  design?: BackgroundDesign;
  presets?: GradientPreset[];
  update: (color?: string, gradient?: string) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.appearance' });
  const [editing, setEditing] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const label = t(name);
  const rgb = inherited?.match(/rgba?\((\d+), (\d+), (\d+)/);
  const fallback = rgb ? '#' + rgb.slice(1).map(n => Number(n).toString(16).padStart(2, '0')).join('') : '#ffffff';
  const current = value && !gradient ? hex(value) : undefined;
  const invalid = editing !== undefined && !hex(editing);
  return (
    <div>
      <div className="fa-color">
        <span>{label}</span>
        <button type="button" aria-label={t('presets', { label })} title={t('presets', { label })}
          aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><Blend size={16} /></button>
        <div className="fa-value" data-invalid={invalid}>
          <label style={{ background: gradient || current || inherited }}>
            <input type="color" aria-label={t('pick', { label })} value={current || fallback}
              onChange={event => update(event.target.value)} />
          </label>
          <input aria-label={label} type="text" spellCheck={false} maxLength={7}
            placeholder={design ? t(`designs.${design.replace(/^theme-/, '')}`) : gradient ? t('gradient') : t('default')} aria-invalid={invalid}
            value={editing ?? current ?? ''}
            onChange={event => {
              const next = event.target.value;
              setEditing(next);
              const color = hex(next);
              if (color && next.replace('#', '').length === 6) update(color);
            }}
            onBlur={() => {
              if (editing !== undefined && hex(editing)) update(hex(editing));
              setEditing(undefined);
            }}
            onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
        </div>
        <button type="button" aria-label={t('restore', { label })} title={t('restore', { label })}
          disabled={!value && !gradient && !design} onClick={() => update()}><RotateCcw size={14} /></button>
      </div>
      {invalid && <p className="text-xs text-destructive">{t('hex')}</p>}
      {expanded && <>
        <div className="fa-presets">
          {solids.map(color => <button key={color} type="button" aria-label={color} title={color}
            style={{ background: color }} aria-pressed={current?.toLowerCase() === color}
            onClick={() => update(color)} />)}
        </div>
        {presets && <div className="fa-presets">
          {presets.map(preset => <button key={preset.name} type="button" aria-label={preset.name} title={preset.name}
            style={{ background: preset.gradient }} aria-pressed={gradient === preset.gradient}
            onClick={() => update(undefined, preset.gradient)}>{gradient === preset.gradient && <Check size={16} />}</button>)}
        </div>}
      </>}
    </div>
  );
}

export function ColorCustomizer(props: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const label = t('formBuilder.appearance.title');
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="rounded-full" disabled={props.playback.disabled}>
          <Palette />{label}
        </Button>
      </DialogTrigger>
      {open && <AppearanceEditor {...props} onClose={() => setOpen(false)} />}
    </Dialog>
  );
}

function AppearanceEditor({ theme, playback, title, description, showProgress, headerPhoto, background, onColorsChange, onClose }: Props & { onClose: () => void }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.appearance' });
  const { t: styleText } = useTranslation(undefined, { keyPrefix: 'formBuilder.styles' });
  const [tab, setTab] = useState<keyof typeof tabs>('colors');
  const [draft, setDraft] = useState<CustomColors>(theme.customColors ?? {});
  const [autoPlay, setAutoPlay] = useState(playback.checked);
  const animated = theme.category === 'animated';
  const photo = isPhotoStyle(theme.id);
  const { styles } = theme;
  const appearance = formAppearance(theme.id, draft);
  const presets = getThemeGradientPresets(theme.id);
  const page = useRef<HTMLDivElement>(null);
  const [swatches, setSwatches] = useState<Partial<Record<AppearanceColor, string>>>({});
  useLayoutEffect(() => {
    if (page.current) setSwatches(sampleColors(page.current));
  }, [draft]);

  const reveal = (selector: string) => {
    page.current?.querySelector(selector)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const setBackground = (backgroundDesign?: BackgroundDesign, background?: string, backgroundGradient?: string) => {
    setDraft(prev => ({ ...prev, backgroundDesign, background, backgroundGradient }));
  };
  const row = (name: AppearanceColor) => {
    const key = name in gradientKeys ? gradientKeys[name as keyof typeof gradientKeys] : undefined;
    const group = name === 'background' ? 'background' : name === 'button' || name === 'progressBar' ? 'primary' : 'secondary';
    const design = name === 'background' ? draft.backgroundDesign : undefined;
    return <ColorRow key={name} name={name} value={draft[name]} design={design}
      inherited={design ? String(appearance.page.background) : swatches[name]}
      gradient={key && draft[key]} presets={key && presets[group]}
      update={(color, gradient) => {
        if (name === 'background') return setBackground(undefined, color, gradient);
        setDraft(prev => ({ ...prev, [name]: color, ...(key && { [key]: gradient }) }));
        if (name === 'button' || name === 'buttonText') reveal('.tf-button');
        if (name === 'header' || name === 'text') reveal('.tf-description');
        if (name === 'progressBar') reveal('.tf-progress');
      }} />;
  };

  function choices<K extends 'font' | 'borderRadius' | 'containerShadow' | 'photoBrightness' | 'animationSpeed'>(key: K, options: NonNullable<CustomColors[K]>[]) {
    return (
      <fieldset className="fa-choices">
        <legend>{t(key)}</legend>
        <div>
          {[undefined, ...options].map(value => (
            <button type="button" key={value ?? 'default'} aria-pressed={draft[key] === value}
              style={key === 'font' && value ? { fontFamily: fonts[value as keyof typeof fonts] } : undefined}
              onClick={() => setDraft(prev => ({ ...prev, [key]: value }))}>{t(value ?? 'default')}</button>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <DialogContent className="fa-dialog">
      <header>
        <DialogTitle>{t('title')}</DialogTitle>
        <DialogDescription>{theme.name} · {t('live')}</DialogDescription>
      </header>
      <div className="fa-body">
        <section className="fa-controls">
          <div className="fa-tabs" role="group" aria-label={t('title')}>
            {(Object.keys(tabs) as (keyof typeof tabs)[]).map(key => {
              const Icon = tabs[key];
              return <button type="button" key={key} aria-pressed={tab === key}
                onClick={() => {
                  setTab(key);
                  if (key === 'fields') reveal('.tf-input');
                  else if (page.current?.parentElement) page.current.parentElement.scrollTop = 0;
                }}><Icon size={15} />{t(key)}</button>;
            })}
          </div>
          <div key={tab} className="fa-panel">
            {tab === 'colors' && <>
              <BackgroundDesigns theme={theme} draft={draft} onChange={setBackground} />
              {!photo && row('background')}
              {animated && <label className="fa-play">
                <span>{styleText('animationAutoplay')}<small>{styleText('animationCompletion')}</small></span>
                <Switch checked={autoPlay} onCheckedChange={setAutoPlay} aria-label={styleText('animationAutoplay')} />
              </label>}
              {animated && choices('animationSpeed', ['slow', 'fast'])}
              {photo && !appearance.page.background && choices('photoBrightness', ['dim', 'bright'])}
              {row('paper')}
              {row('header')}
              {row('text')}
              {row('button')}
              {row('buttonText')}
              {showProgress && row('progressBar')}
            </>}
            {tab === 'fields' && <>
              {row('label')}
              {row('inputBackground')}
              {row('inputBorder')}
              {row('inputText')}
            </>}
            {tab === 'style' && <>
              {choices('font', ['sans', 'serif', 'mono'])}
              {choices('borderRadius', ['none', 'small', 'medium', 'large', 'full'])}
              {choices('containerShadow', ['none', 'small', 'medium', 'large'])}
            </>}
          </div>
        </section>
        <section aria-label={t('live')} className="fa-preview">
          <div ref={page} className={`fa-page ${styles.background}`} style={appearance.page}>
            <FormBackgroundPhoto photo={background} />
            <div className={styles.container} {...appearance.sheet} data-sample-sheet="">
              <FormThemeHeading theme={{ ...theme, customColors: draft }} title={title || styleText('sample.title')}
                description={description || t('sampleDescription')} headerPhoto={headerPhoto} animationAutoplay={autoPlay} />
              {showProgress && <div className={`tf-progress mb-4 ${styles.progressBar?.container}`}>
                <div className={styles.progressBar?.fill} style={{ width: '60%' }} />
              </div>}
              <div className={styles.field}>
                <div className={styles.label}>{styleText('sample.email')}</div>
                <input className={styles.input} aria-label={styleText('sample.email')} readOnly value="you@example.com" />
              </div>
              <button type="button" className={styles.button} aria-disabled="true">{styleText('sample.submit')}</button>
            </div>
          </div>
        </section>
      </div>
      <footer>
        <Button type="button" variant="ghost" size="sm" onClick={() => { setDraft({}); setAutoPlay(true); }}>
          <RotateCcw />{t('reset')}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>{t('cancel')}</Button>
        <Button type="button" size="sm" onClick={() => {
          onColorsChange(draft);
          if (animated && autoPlay !== playback.checked) playback.onCheckedChange(autoPlay);
          onClose();
        }}>{t('apply')}</Button>
      </footer>
    </DialogContent>
  );
}
