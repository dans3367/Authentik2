import { formStyles, isFormStyle, isPhotoStyle, styleMoods } from './index';

const classicSwatches: Record<string, string> = {
  'brutalist-pop': 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)',
  custom: 'linear-gradient(135deg, #7c5cff 0%, #5b3df5 60%, #2dd4bf 100%)',
  earthy: 'linear-gradient(135deg, #78350f 38%, #fef3c7 38% 66%, #d97706 66%)',
  terminal: 'linear-gradient(135deg, #0a0a0a 38%, #166534 38% 66%, #4ade80 66%)',
  newspaper: 'linear-gradient(135deg, #292524 38%, #fafaf9 38% 66%, #a8a29e 66%)',
};

export function themeSwatch(id: string) {
  if (isFormStyle(id)) return formStyles[id].swatch;
  return Object.hasOwn(classicSwatches, id) ? classicSwatches[id] : formStyles.minimal.swatch;
}

const stripes = (a: string, b: string, c: string) =>
  `linear-gradient(135deg, ${a} 38%, ${b} 38% 66%, ${c} 66%)`;
const dots = (ink: string, base: string) =>
  `radial-gradient(circle, ${ink} 9%, transparent 11%) center / var(--tf-dot-tile, 20px 20px) ${base}`;
const confetti = (a: string, b: string, c: string, d: string, base: string) => [
  `radial-gradient(circle at 15% 22%, ${a} 5%, transparent 6%)`,
  `radial-gradient(circle at 65% 12%, ${b} 4%, transparent 5%)`,
  `radial-gradient(circle at 38% 70%, ${c} 5%, transparent 6%)`,
  `radial-gradient(circle at 86% 58%, ${d} 4%, transparent 5%)`,
].map(dot => `${dot} center / var(--tf-confetti-tile, 54px 54px)`).join(', ') + ' ' + base;
const sunrise = (a: string, b: string, c: string) =>
  `linear-gradient(160deg, ${a}, ${b} 48%, ${c} 88%)`;
const lagoon = (a: string, b: string, c: string, d: string) =>
  `radial-gradient(ellipse at 90% 5%, ${a}, transparent 68%), linear-gradient(145deg, ${b}, ${c} 68%, ${d})`;
const ripple = (a: string, b: string, c: string, d: string, e: string, f: string, base: string) =>
  `radial-gradient(ellipse at 0% 100%, ${a} 24%, ${b} 24.2% 38%, ${c} 38.2% 52%, transparent 52.2%), ` +
  `radial-gradient(ellipse at 100% 0%, ${d} 24%, ${e} 24.2% 38%, ${f} 38.2% 52%, ${base} 52.2%)`;

// Keep the original IDs and fills independent of the chosen style.
export const backgroundDesigns = {
  sorbet: stripes('#f5c8da', '#fff4df', '#c5efda'),
  seaside: stripes('#c9e2e5', '#fff8e7', '#f9d2c4'),
  dots: dots('#afa4df', '#f4f1ff'),
  confetti: confetti('#f4a49a', '#efc765', '#83c8bd', '#adade7', '#fffaf0'),
  sunrise: sunrise('#b9aff7', '#ffc2cd', '#ffe6a7'),
  lagoon: lagoon('#d7ffda', '#95ece1', '#87bcf9', '#a39be9'),
  ripple: ripple('#c4d1ff', '#dae1ff', '#ecebff', '#f7bdd9', '#ffdae4', '#ffebe8', '#fff8f2'),
};
type Pattern = keyof typeof backgroundDesigns;
export type BackgroundDesign = Pattern | `theme-${Pattern}`;

export function isThemeDesign(design?: BackgroundDesign): design is `theme-${Pattern}` {
  return !!design?.startsWith('theme-');
}

export function isBackgroundDesign(value: unknown): value is BackgroundDesign {
  return typeof value === 'string' && Object.hasOwn(backgroundDesigns, value.replace(/^theme-/, ''));
}

export function luminance(color: string) {
  const hex = color.length === 4 ? color.slice(1).replace(/./g, '$&$&') : color.slice(1);
  const [r, g, b] = [0, 2, 4].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

// Resolve from the catalog at render time. Only an allowlisted ID travels with the form.
export function themeBackgrounds(id: string) {
  const palette = themeSwatch(id).match(/#(?:[\da-f]{6}|[\da-f]{3})\b/gi) ?? ['#202527', '#9ba3a6', '#e5e7e7'];
  const [a, b = a, c = b, d = a] = palette;
  const style = isFormStyle(id) ? formStyles[id] : undefined;
  const dark = id === 'terminal' || id === 'blue-hour' || styleMoods.dark.includes(id)
    || (style && 'dark' in style && style.dark);
  const base = dark ? '#111218' : '#ffffff';
  const tint = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, ${base})`;
  // Photo swatches start with the backdrop and paper, then the accent.
  const primary = isPhotoStyle(id) ? c : a;
  const visible = dark ? luminance(primary) > .45 : luminance(primary) < .35;
  const ink = visible ? primary : palette.reduce((best, color) => {
    const difference = luminance(color) - luminance(best);
    return (dark ? difference > 0 : difference < 0) ? color : best;
  });
  return {
    'theme-sorbet': stripes(tint(a, 32), tint(b, 32), tint(c, 32)),
    'theme-seaside': stripes(tint(c, 44), tint(a, 9), tint(b, 54)),
    'theme-dots': dots(tint(ink, 62), tint(ink, 8)),
    'theme-confetti': confetti(tint(a, 62), tint(b, 84), tint(c, 68), tint(d, 46), tint(ink, 5)),
    'theme-sunrise': sunrise(tint(a, 56), tint(b, 42), tint(c, 58)),
    'theme-lagoon': lagoon(tint(b, 64), tint(c, 48), tint(a, 52), tint(d, 70)),
    'theme-ripple': ripple(tint(a, 38), tint(a, 24), tint(a, 13), tint(c, 38), tint(c, 24), tint(c, 13), tint(b, 9)),
  } satisfies Record<`theme-${Pattern}`, string>;
}
