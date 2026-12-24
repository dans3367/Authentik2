import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, CirclePlay, Palette } from 'lucide-react';
import { FormBackgroundPhoto, FormHeaderArt } from '@shared/form-themes/header-photo';
import { FormStickers } from '@shared/form-themes/stickers/sticker';
import { type HeaderPhoto, type PlacedSticker, isFormStyle, styleCategories, type StyleCategory, styleMoods } from '@shared/form-themes';
import type { FormTheme } from '@/types/form-builder';
import { formAppearance } from '@shared/form-themes/appearance';

type Mood = keyof typeof styleMoods;
const filters = ['all', ...Object.keys(styleMoods)] as ('all' | Mood)[];
/** How many styles stand for each category when all of them are listed. */
const previewCount = 4;

function inMood(theme: FormTheme, mood: 'all' | Mood) {
  // The color customizer cannot create a photo background.
  if (theme.id === 'custom') return mood !== 'photos';
  return mood === 'all' || (styleMoods[mood] as readonly string[]).includes(theme.id);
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
  const appearance = formAppearance(theme.id, theme.customColors);
  const illustrated = isFormStyle(theme.id);
  // Give the moving artwork the full width of the tile.
  if (theme.category === 'animated') {
    return (
      <div className={`fw-sample ${styles.background}`} style={appearance.page} aria-hidden>
        <div className={styles.container} {...appearance.sheet}>
          <div className="tf-header">
            <FormHeaderArt themeId={theme.id} mode="miniature" autoPlay={animationAutoplay} speed={theme.customColors?.animationSpeed} />
          </div>
        </div>
      </div>
    );
  }
  const fields = [[t('name'), t('nameHint')], [t('email'), 'you@example.com']];
  return (
    <div aria-hidden className={`fw-sample ${styles.background}`} style={appearance.page}>
      <FormBackgroundPhoto photo={background} />
      <div className="fw-mini" data-illustrated={illustrated}>
        <div className={styles.container} {...appearance.sheet}>
          {illustrated ? (
            <div className="tf-header">
              <FormHeaderArt photo={headerPhoto} />
              <div className="tf-title">{t('title')}</div>
            </div>
          ) : (
            <div className={styles.header}>{t('title')}</div>
          )}
          {fields.map(([label, hint]) => (
            <div key={label} className={illustrated ? undefined : styles.field}>
              <div className={styles.label}>{label}</div>
              <div className={illustrated ? styles.input : `${styles.input} flex items-center`}>
                <span className="opacity-70">{hint}</span>
              </div>
            </div>
          ))}
          <div className={illustrated ? styles.button : `${styles.button} text-center`}>{t('submit')}</div>
          <FormStickers stickers={stickers} />
        </div>
      </div>
    </div>
  );
}

interface StyleStepProps {
  themes: FormTheme[];
  animationAutoplay: boolean;
  headerPhoto?: HeaderPhoto;
  stickers?: PlacedSticker[];
  backgrounds: Record<string, HeaderPhoto | null>;
  selectedTheme: FormTheme | null;
  onSelectTheme: (theme: FormTheme) => void;
}

export function StyleStep({ themes, animationAutoplay, headerPhoto, stickers, backgrounds, selectedTheme, onSelectTheme }: StyleStepProps) {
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

  const card = (base: FormTheme) => {
    const selected = selectedTheme?.id === base.id;
    // The selected theme carries the colors picked so far.
    const theme = selected ? selectedTheme : base;

    return (
      <div key={theme.id} className="fw-theme" data-selected={selected}>
        <button
          type="button"
          className="fw-theme-target"
          aria-label={theme.name}
          aria-pressed={selected}
          onClick={() => !selected && onSelectTheme(base)}
        />
        <ThemeSample theme={theme} background={backgrounds[theme.id] ?? undefined} headerPhoto={theme.id === 'modern' ? headerPhoto : undefined}
          animationAutoplay={selected ? animationAutoplay : undefined}
          stickers={selected ? stickers : undefined} />
        {selected && <span className="fw-theme-check"><Check size={15} strokeWidth={3} /></span>}
        <div className="fw-theme-info">
          <h4>
            {theme.id === 'custom' && <Palette size={16} />}
            {theme.name}
          </h4>
          <p>{theme.description}</p>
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
