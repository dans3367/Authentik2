import type { CSSProperties } from 'react';
import { isPhotoStyle } from './index';
import { backgroundDesigns, isBackgroundDesign, isThemeDesign, luminance, themeBackgrounds, type BackgroundDesign } from './background-designs';

export { backgroundDesigns, type BackgroundDesign };

const colors = ['header', 'text', 'background', 'paper', 'button', 'buttonText', 'label', 'inputBackground', 'inputBorder', 'inputText', 'progressBar'] as const;
const gradients = ['headerGradient', 'textGradient', 'backgroundGradient', 'buttonGradient', 'labelGradient', 'progressBarGradient'] as const;
export type AppearanceColor = typeof colors[number];

export const fonts = {
  sans: 'Inter, system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, Menlo, Consolas, monospace',
};
const radius = { none: '0px', small: '4px', medium: '8px', large: '16px', full: '28px' };
const shadows = {
  none: 'none', small: '0 2px 6px #0002', medium: '0 8px 24px #0003', large: '0 20px 48px #0004',
};
export const animationRates = { slow: .65, fast: 1.5 };
const brightness = { dim: '.65', bright: '1.2' };

// Missing properties inherit the original theme, including its artwork and dark palette.
export type CustomColors = Partial<Record<AppearanceColor | typeof gradients[number], string>> & {
  backgroundDesign?: BackgroundDesign;
  font?: keyof typeof fonts;
  borderRadius?: keyof typeof radius;
  containerShadow?: keyof typeof shadows;
  animationSpeed?: keyof typeof animationRates;
  photoBrightness?: keyof typeof brightness;
};

function option<T extends object>(options: T, value: unknown): value is keyof T {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(options, value);
}

// Accept the existing preset format, never arbitrary CSS from a saved form.
const gradient = /^linear-gradient\(\d{1,3}deg,(?:\s*#[\da-f]{6}(?: \d{1,3}%)?,){1,3}\s*#[\da-f]{6}(?: \d{1,3}%)?\)$/i;
export function parseAppearance(value: unknown): CustomColors | undefined {
  if (!value || typeof value !== 'object') return;
  const data = value as Record<string, unknown>;
  const result: CustomColors = {};
  for (const key of colors) {
    const color = data[key];
    if (typeof color === 'string' && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color)) result[key] = color;
  }
  for (const key of gradients) {
    const fill = data[key];
    if (typeof fill === 'string' && fill.length < 200 && gradient.test(fill)) result[key] = fill;
  }
  if (isBackgroundDesign(data.backgroundDesign)) {
    result.backgroundDesign = data.backgroundDesign;
    delete result.background;
    delete result.backgroundGradient;
  }
  if (option(fonts, data.font)) result.font = data.font;
  if (option(radius, data.borderRadius)) result.borderRadius = data.borderRadius;
  if (option(shadows, data.containerShadow)) result.containerShadow = data.containerShadow;
  if (option(animationRates, data.animationSpeed)) result.animationSpeed = data.animationSpeed;
  if (option(brightness, data.photoBrightness)) result.photoBrightness = data.photoBrightness;
  return Object.keys(result).length ? result : undefined;
}

function contrast(color: string) {
  return luminance(color) > .179 ? '#000000' : '#ffffff';
}

/** Scope overrides to one sheet. Two previews on the same page can have different appearances. */
export function formAppearance(id: string, value?: CustomColors) {
  const c = parseAppearance(value);
  if (!c) return { page: {} as CSSProperties, sheet: { style: {} as CSSProperties, 'data-appearance': undefined } };
  const photo = isPhotoStyle(id);
  const accent = c.buttonGradient?.match(/#[\da-f]{6}/i)?.[0] || c.button;
  const design = c.backgroundDesign;
  const page: CSSProperties = {};
  if (isThemeDesign(design)) {
    page.background = themeBackgrounds(id)[design];
    if (photo) Object.assign(page, { '--tf-scene-display': 'none', alignContent: 'center' });
  } else if (!photo) {
    page.background = design ? backgroundDesigns[design] : c.backgroundGradient || c.background;
  } else if (c.photoBrightness) {
    Object.assign(page, { '--tf-photo-filter': `brightness(${brightness[c.photoBrightness]})` });
  }
  const style = {
    background: c.paper,
    boxShadow: c.containerShadow && shadows[c.containerShadow],
    borderRadius: c.borderRadius && radius[c.borderRadius],
    fontFamily: c.font && fonts[c.font],
    '--tf-radius': c.borderRadius && radius[c.borderRadius],
    '--tf-corner': c.borderRadius && radius[c.borderRadius],
    '--tf-custom-font': c.font && fonts[c.font],
    '--tf-custom-title': c.headerGradient || c.header,
    '--tf-custom-text': c.textGradient || c.text,
    '--tf-custom-label': c.labelGradient || c.label,
    '--tf-custom-button': c.buttonGradient || c.button,
    '--tf-custom-button-text': c.buttonText || (accent && contrast(accent)),
    '--tf-custom-input': c.inputText,
    '--tf-custom-progress': c.progressBarGradient || c.progressBar,
    '--tf-accent': accent,
    '--tf-on-accent': accent && contrast(accent),
    '--tf-control': c.inputBackground,
    '--tf-line': c.inputBorder,
    '--tf-paper': c.paper,
  } as CSSProperties;
  return { page, sheet: { style, 'data-appearance': Object.keys(c).join(' ') } };
}
