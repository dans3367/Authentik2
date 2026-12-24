import type { CSSProperties } from 'react';
import { isPhotoStyle } from './index';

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

// Store only the design ID. The picker, library and public forms use the same fills.
export const backgroundDesigns = {
  sorbet: 'linear-gradient(135deg, #f5c8da 38%, #fff4df 38% 66%, #c5efda 66%)',
  seaside: 'linear-gradient(135deg, #c9e2e5 38%, #fff8e7 38% 66%, #f9d2c4 66%)',
  dots: 'radial-gradient(circle, #afa4df 9%, transparent 11%) center / var(--tf-dot-tile, 20px 20px) #f4f1ff',
  confetti: [
    'radial-gradient(circle at 15% 22%, #f4a49a 5%, transparent 6%)',
    'radial-gradient(circle at 65% 12%, #efc765 4%, transparent 5%)',
    'radial-gradient(circle at 38% 70%, #83c8bd 5%, transparent 6%)',
    'radial-gradient(circle at 86% 58%, #adade7 4%, transparent 5%)',
  ].map(dot => `${dot} center / var(--tf-confetti-tile, 54px 54px)`).join(', ') + ' #fffaf0',
  sunrise: 'linear-gradient(160deg, #b9aff7, #ffc2cd 48%, #ffe6a7 88%)',
  lagoon: 'radial-gradient(ellipse at 90% 5%, #d7ffda, transparent 68%), linear-gradient(145deg, #95ece1, #87bcf9 68%, #a39be9)',
  ripple: 'radial-gradient(ellipse at 0% 100%, #c4d1ff 24%, #dae1ff 24.2% 38%, #ecebff 38.2% 52%, transparent 52.2%), radial-gradient(ellipse at 100% 0%, #f7bdd9 24%, #ffdae4 24.2% 38%, #ffebe8 38.2% 52%, #fff8f2 52.2%)',
};
export type BackgroundDesign = keyof typeof backgroundDesigns;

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
  if (option(backgroundDesigns, data.backgroundDesign)) {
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
  const hex = color.length === 4 ? color.slice(1).replace(/./g, '$&$&') : color.slice(1);
  const [r, g, b] = [0, 2, 4].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b > .179 ? '#000000' : '#ffffff';
}

/** Scope overrides to one sheet. Two previews on the same page can have different appearances. */
export function formAppearance(id: string, value?: CustomColors) {
  const c = parseAppearance(value);
  if (!c) return { page: {} as CSSProperties, sheet: { style: {} as CSSProperties, 'data-appearance': undefined } };
  const photo = isPhotoStyle(id);
  const accent = c.buttonGradient?.match(/#[\da-f]{6}/i)?.[0] || c.button;
  const page: CSSProperties = photo
    ? (c.photoBrightness ? { '--tf-photo-filter': `brightness(${brightness[c.photoBrightness]})` } as CSSProperties : {})
    : { background: c.backgroundDesign ? backgroundDesigns[c.backgroundDesign] : c.backgroundGradient || c.background };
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
