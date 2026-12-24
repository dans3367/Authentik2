import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, CirclePlay, Palette, Settings } from 'lucide-react';
import { FormBackgroundPhoto, FormHeaderArt } from '@shared/form-themes/header-photo';
import { FormStickers } from '@shared/form-themes/stickers/sticker';
import { type HeaderPhoto, type PhotoIcon, type PlacedSticker, isFormStyle, isPhotoStyle, styleCategories, type StyleCategory, styleMoods } from '@shared/form-themes';
import { ColorCustomizer } from '@/components/form-builder/color-customizer';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import type { CustomColors, FormTheme } from '@/types/form-builder';
import { lightenColor } from '@/utils/theme-color-utils';
import { PhotoStyleActions } from '../photo-style-actions';
import { FormHeaderPicker, type HeaderChoice } from '../form-header-picker';

type Mood = keyof typeof styleMoods;
const filters = ['all', ...Object.keys(styleMoods)] as ('all' | Mood)[];
/** How many styles stand for each category when all of them are listed. */
const previewCount = 4;

function inMood(theme: FormTheme, mood: 'all' | Mood) {
  // The color customizer cannot create a photo background.
  if (theme.id === 'custom') return mood !== 'photos';
  return mood === 'all' || (styleMoods[mood] as readonly string[]).includes(theme.id);
}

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
function ThemeSample({ theme, headerPhoto, background, stickers, animationAutoplay }: {
  theme: FormTheme;
  headerPhoto?: HeaderPhoto;
  background?: HeaderPhoto;
  stickers?: PlacedSticker[];
  animationAutoplay?: boolean;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.styles.sample' });
  const { styles } = theme;
  const custom = customStyles(theme.customColors);
  const illustrated = isFormStyle(theme.id);
  // Give the moving artwork the full width of the tile.
  if (theme.category === 'animated') {
    return (
      <div className={`fw-sample ${styles.background}`} aria-hidden>
        <div className={styles.container}>
          <div className="tf-header">
            <FormHeaderArt themeId={theme.id} mode="miniature" autoPlay={animationAutoplay} />
          </div>
        </div>
      </div>
    );
  }
  const fields = [[t('name'), t('nameHint')], [t('email'), 'you@example.com']];
  return (
    <div aria-hidden className={`fw-sample ${styles.background}`} style={background ? undefined : custom.page}>
      <FormBackgroundPhoto photo={background} />
      <div className="fw-mini" data-illustrated={illustrated}>
        <div className={styles.container} style={custom.sheet}>
          {illustrated ? (
            <div className="tf-header">
              <FormHeaderArt photo={headerPhoto} />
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
          <FormStickers stickers={stickers} />
        </div>
      </div>
    </div>
  );
}

interface AnimationPlaybackProps {
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export function AnimationSettings(props: AnimationPlaybackProps) {
  const { t } = useTranslation();
  const hintId = useId();
  const label = t('formBuilder.styles.animationAutoplay');
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="gap-1.5" disabled={props.disabled}>
          <Settings aria-hidden />
          {t('common.settings')}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('common.settings')} collisionPadding={12} sideOffset={8}
        className="w-80 max-w-[calc(100vw-24px)] rounded-2xl">
        <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
          <span>
            {label}
            <small id={hintId} className="mt-1 block text-xs font-normal text-muted-foreground">
              {t('formBuilder.styles.animationCompletion')}
            </small>
          </span>
          <Switch {...props} aria-label={label} aria-describedby={hintId} />
        </label>
      </PopoverContent>
    </Popover>
  );
}

interface StyleStepProps {
  themes: FormTheme[];
  animationPlayback: AnimationPlaybackProps;
  headerPhoto?: HeaderPhoto;
  onHeaderChange: (choice: HeaderChoice) => void;
  icons?: Record<string, PhotoIcon | undefined>;
  onIconChange: (id: string, icon?: PhotoIcon) => void;
  stickers?: PlacedSticker[];
  backgrounds: Record<string, HeaderChoice>;
  onBackgroundChange: (id: string, choice: HeaderChoice) => void;
  selectedTheme: FormTheme | null;
  onSelectTheme: (theme: FormTheme) => void;
  onCustomizeColors?: (colors: CustomColors) => void;
  onResetColors?: () => void;
}

export function StyleStep({ themes, animationPlayback, headerPhoto, onHeaderChange, icons, onIconChange, stickers, backgrounds, onBackgroundChange, selectedTheme, onSelectTheme, onCustomizeColors, onResetColors }: StyleStepProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.styles' });
  const [filter, setFilter] = useState<'all' | Mood>('all');
  // Reopen on the category of the style picked earlier.
  const [category, setCategory] = useState<'all' | StyleCategory>(
    () => themes.find(theme => theme.id === selectedTheme?.id)?.category ?? 'all');
  const catalog = useRef<HTMLDivElement>(null);
  const categoryList = useRef<HTMLElement>(null);
  const headingId = useId();

  const matching = [
    ...themes.filter(theme => theme.id === 'custom'),
    ...themes.filter(theme => theme.id !== 'custom'),
  ].filter(theme => inMood(theme, filter));
  const groups = styleCategories.map(key => ({ key, themes: matching.filter(theme => theme.category === key) }));
  const shown = groups.filter(group => group.themes.length && (category === 'all' || group.key === category));

  // Narrow screens list the categories in one scrolling row.
  useEffect(() => {
    const list = categoryList.current;
    const current = list?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (list && current) list.scrollLeft = current.offsetLeft - list.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  }, [category]);

  const pickFilter = (mood: 'all' | Mood) => {
    setFilter(mood);
    // Not every category has a style in every look.
    if (!themes.some(theme => theme.category === category && inMood(theme, mood))) setCategory('all');
  };
  const pickCategory = (key: 'all' | StyleCategory) => {
    setCategory(key);
    // A long list may be scrolled well past the start of the next one, or under the page header.
    const list = catalog.current;
    if (list && list.getBoundingClientRect().top < parseFloat(getComputedStyle(list).scrollMarginTop)) list.scrollIntoView();
  };

  const action = (theme: FormTheme) => {
    if (theme.category === 'animated') return <AnimationSettings {...animationPlayback} />;
    if (isPhotoStyle(theme.id)) {
      return <PhotoStyleActions id={theme.id} photo={backgrounds[theme.id]} icon={icons?.[theme.id]}
        onBackgroundChange={onBackgroundChange} onIconChange={onIconChange} />;
    }
    if (theme.id === 'modern') return <FormHeaderPicker photo={headerPhoto} onChange={onHeaderChange} />;
    if (theme.id === 'custom' && onCustomizeColors && onResetColors) {
      return <ColorCustomizer theme={theme} onColorsChange={onCustomizeColors} onResetColors={onResetColors} />;
    }
    return null;
  };

  const card = (base: FormTheme) => {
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
        <ThemeSample theme={theme} background={backgrounds[theme.id] ?? undefined} headerPhoto={theme.id === 'modern' ? headerPhoto : undefined}
          animationAutoplay={selected ? animationPlayback.checked : undefined}
          stickers={selected ? stickers : undefined} />
        {selected && <span className="fw-theme-check"><Check size={15} strokeWidth={3} /></span>}
        <div className="fw-theme-info">
          <h4>
            {theme.id === 'custom' && <Palette size={16} />}
            {theme.name}
          </h4>
          {controls ? <div className="fw-theme-action">{controls}</div> : <p>{theme.description}</p>}
        </div>
      </div>
    );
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
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => pickFilter(key)}>
              {t(`moods.${key}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="fw-browse">
        <nav ref={categoryList} className="fw-categories" aria-label={t('categoryList')}>
          {[{ key: 'all' as const, themes: matching }, ...groups].map(group => (
            <button key={group.key} type="button" data-category={group.key} aria-pressed={category === group.key} disabled={!group.themes.length}
              onClick={() => pickCategory(group.key)}>
              {group.key === 'animated' && <CirclePlay size={19} aria-hidden />}
              {t(`categories.${group.key}`)}
              {group.key === 'animated' && <strong>{t('newBadge')}</strong>}
              <span>{group.themes.length}</span>
            </button>
          ))}
        </nav>
        <div ref={catalog} tabIndex={-1} className="fw-catalog">
          {shown.map(group => {
            const preview = category === 'all' && group.themes.length > previewCount;
            const name = t(`categories.${group.key}`);
            return (
              <section key={group.key} aria-labelledby={`${headingId}-${group.key}`}>
                <div className="fw-category-head">
                  <h3 id={`${headingId}-${group.key}`}>{name}</h3>
                  {preview && (
                    <button type="button" aria-label={t('seeAllIn', { total: group.themes.length, name })}
                      onClick={() => {
                        pickCategory(group.key);
                        // This button is about to go.
                        catalog.current?.focus({ preventScroll: true });
                      }}>
                      {t('seeAll', { total: group.themes.length })}
                      <ArrowRight size={15} />
                    </button>
                  )}
                </div>
                <div className="fw-theme-grid" data-category={group.key} data-preview={category === 'all'}>
                  {(preview ? group.themes.slice(0, previewCount) : group.themes).map(card)}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
