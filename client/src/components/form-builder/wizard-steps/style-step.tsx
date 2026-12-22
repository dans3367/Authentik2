import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Palette } from 'lucide-react';
import { FormBackgroundPhoto, FormHeaderPhoto } from '@shared/form-themes/header-photo';
import { type HeaderPhoto, isFormStyle, isPhotoStyle, photoStyleIds } from '@shared/form-themes';
import { ColorCustomizer } from '@/components/form-builder/color-customizer';
import type { CustomColors, FormTheme } from '@/types/form-builder';
import { lightenColor } from '@/utils/theme-color-utils';
import { FormHeaderPicker, type HeaderChoice } from '../form-header-picker';

const moods = {
  clean: ['minimal', 'professional', 'silk', 'botanical', 'paper-cranes', 'tea-time'],
  colorful: ['modern', 'playful', 'nature', 'aurora', 'pastel-dream', 'ocean-breeze', 'sunset-warmth', 'citrus',
    'fiesta', 'tropical', 'mosaic', 'corner-cafe', 'koi-pond', 'toadstool', 'winter-village', 'plant-shop',
    'under-the-sea', 'sweet-shop', 'paws', 'rainy-day', 'folk-garden', 'pumpkin-patch', 'airmail', 'robot-lab',
    'bookshelf', 'barnyard', 'sunday-ride', 'picnic', 'dino-park', 'honeybee', 'steam-train', 'desert-bloom'],
  bold: ['modern-bold', 'retro', 'brutalist', 'brutalist-pop', 'pop-art', 'voltage', 'speedway',
    'promotional', 'big-deal', 'record-club', 'bauhaus', 'big-top', 'great-wave', 'workshop', 'memphis',
    'lift-off', 'sushi-bar', 'mid-century'],
  dark: ['elegant', 'neon', 'luxury', 'neo-modern', 'cosmic', 'brutalist-noir', 'monospace-terminal', 'art-deco', 'vapor',
    'campfire', 'blueprint', 'chalkboard', 'stained-glass', 'night-market', 'arcade', 'jazz-club'],
  photos: photoStyleIds,
};
type Mood = keyof typeof moods;
const filters = ['all', ...Object.keys(moods)] as ('all' | Mood)[];

const fonts = {
  sans: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  serif: 'Georgia, "Times New Roman", Times, serif',
  mono: 'ui-monospace, SFMono-Regular, Consolas, monospace',
};
const corners = { none: 0, small: 2, medium: 6, large: 8, full: 24 };

const gradientText = (gradient?: string): CSSProperties | undefined => gradient
  ? { backgroundImage: gradient, backgroundClip: 'text', WebkitBackgroundClip: 'text', color: 'transparent' }
  : undefined;

/** The picked colors, laid over the theme's own classes. */
function customStyles(colors?: CustomColors | null): Partial<Record<'page' | 'sheet' | 'title' | 'label' | 'input' | 'button', CSSProperties>> {
  if (!colors) return {};
  const borderRadius = corners[colors.borderRadius ?? 'medium'];
  return {
    page: { background: colors.backgroundGradient || colors.background },
    // The same tint the preview step puts behind the fields.
    sheet: {
      background: colors.backgroundGradient ? 'rgba(255, 255, 255, 0.85)' : lightenColor(colors.background, 85),
      fontFamily: fonts[colors.font],
    },
    title: { color: colors.header, fontFamily: 'inherit', ...gradientText(colors.headerGradient) },
    label: { color: colors.label || colors.text, fontFamily: 'inherit' },
    input: { background: colors.inputBackground, borderColor: colors.inputBorder, color: colors.inputText, borderRadius, fontFamily: 'inherit' },
    button: { background: colors.buttonGradient || colors.button, color: 'white', borderRadius, fontFamily: 'inherit' },
  };
}

/** A small copy of the form, drawn with the theme's own classes. */
function ThemeSample({ theme, headerPhoto, background }: { theme: FormTheme; headerPhoto?: HeaderPhoto; background?: HeaderPhoto }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.styles.sample' });
  const { styles } = theme;
  const custom = customStyles(theme.customColors);
  const illustrated = isFormStyle(theme.id);
  const fields = [[t('name'), t('nameHint')], [t('email'), 'you@example.com']];
  return (
    <div aria-hidden className={`fw-sample ${styles.background}`} style={background ? undefined : custom.page}>
      <FormBackgroundPhoto photo={background} />
      <div className="fw-mini" data-illustrated={illustrated}>
        <div className={styles.container} style={custom.sheet}>
          {illustrated ? (
            <div className="tf-header">
              <FormHeaderPhoto photo={headerPhoto} />
              <div className="tf-title" style={custom.title}>{t('title')}</div>
            </div>
          ) : (
            <div className={styles.header} style={custom.title}>{t('title')}</div>
          )}
          {fields.map(([label, hint]) => (
            <div key={label} className={illustrated ? undefined : styles.field}>
              <div className={styles.label} style={custom.label}>{label}</div>
              <div className={illustrated ? styles.input : `${styles.input} flex items-center`} style={custom.input}>
                <span className="opacity-70">{hint}</span>
              </div>
            </div>
          ))}
          <div className={illustrated ? styles.button : `${styles.button} text-center`} style={custom.button}>{t('submit')}</div>
        </div>
      </div>
    </div>
  );
}

interface StyleStepProps {
  themes: FormTheme[];
  headerPhoto?: HeaderPhoto;
  onHeaderChange: (choice: HeaderChoice) => void;
  backgrounds: Record<string, HeaderChoice>;
  onBackgroundChange: (id: string, choice: HeaderChoice) => void;
  selectedTheme: FormTheme | null;
  onSelectTheme: (theme: FormTheme) => void;
  onCustomizeColors?: (colors: CustomColors) => void;
  onResetColors?: () => void;
}

export function StyleStep({ themes, headerPhoto, onHeaderChange, backgrounds, onBackgroundChange, selectedTheme, onSelectTheme, onCustomizeColors, onResetColors }: StyleStepProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.styles' });
  const [filter, setFilter] = useState<'all' | Mood>('all');
  // The color customizer cannot create a photo background.
  const ids: readonly string[] | undefined = filter === 'all' ? undefined : moods[filter];
  const visible = [
    ...themes.filter(theme => theme.id === 'custom' && filter !== 'photos'),
    ...themes.filter(theme => theme.id !== 'custom' && (!ids || ids.includes(theme.id))),
  ];

  const action = (theme: FormTheme) => {
    if (isPhotoStyle(theme.id)) {
      return <FormHeaderPicker backgroundTheme={theme.id} photo={backgrounds[theme.id] ?? undefined}
        onChange={choice => onBackgroundChange(theme.id, choice)} />;
    }
    if (theme.id === 'modern') return <FormHeaderPicker photo={headerPhoto} onChange={onHeaderChange} />;
    if (theme.id === 'custom' && onCustomizeColors && onResetColors) {
      return <ColorCustomizer theme={theme} onColorsChange={onCustomizeColors} onResetColors={onResetColors} />;
    }
    return null;
  };

  return (
    <section className="fw-styles">
      <div className="fw-styles-head">
        <div>
          <h2>{t('heading')}</h2>
          <p role="status">
            {selectedTheme ? t('selected', { name: selectedTheme.name }) : t('hint')}
          </p>
        </div>
        <div className="fw-filters" role="group" aria-label={t('filter')}>
          {filters.map(key => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {t(`moods.${key}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="fw-theme-grid">
        {visible.map(base => {
          const selected = selectedTheme?.id === base.id;
          // The selected theme carries the colors picked so far.
          const theme = selected ? selectedTheme : base;
          const controls = selected && action(theme);
          return (
            <div key={theme.id} className="fw-theme" data-selected={selected}>
              <button
                type="button"
                className="fw-theme-target"
                aria-label={theme.name}
                aria-pressed={selected}
                // Selecting again would discard those colors.
                onClick={() => !selected && onSelectTheme(base)}
              />
              <ThemeSample theme={theme} background={backgrounds[theme.id] ?? undefined} headerPhoto={theme.id === 'modern' ? headerPhoto : undefined} />
              {selected && <span className="fw-theme-check"><Check size={15} strokeWidth={3} /></span>}
              <div className="fw-theme-info">
                <h3>
                  {theme.id === 'custom' && <Palette size={16} />}
                  {theme.name}
                </h3>
                {controls ? <div className="fw-theme-action">{controls}</div> : <p>{theme.description}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
