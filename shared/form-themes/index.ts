// The editor and both public renderers use the same class names and artwork.
export const formStyles = {
  modern: {
    id: 'modern',
    name: 'Modern',
    description: 'Flowing color, rounded fields and a violet button',
    swatch: 'linear-gradient(135deg, #6652eb 15%, #ae8bff 48%, #fc96ab 75%, #ffcc90)',
  },
  professional: {
    id: 'professional',
    name: 'Professional',
    description: 'A navy letterhead, serif title and crisp blue accents',
    swatch: 'linear-gradient(135deg, #102647 48%, #2354aa 49%, #5aa8ed)',
  },
  playful: {
    id: 'playful',
    name: 'Playful',
    description: 'Sunny doodles, soft corners and a pop of purple',
    swatch: 'linear-gradient(125deg, #ffdb61 35%, #ff82ad 35% 63%, #623ad5 63%)',
  },
  elegant: {
    id: 'elegant',
    name: 'Elegant',
    description: 'Deep forest green, fine gold details and a serif title',
    swatch: 'linear-gradient(135deg, #173b34 40%, #eace96 41% 53%, #396459 54%)',
  },
};

export type FormStyle = keyof typeof formStyles;

export function isFormStyle(id: string): id is FormStyle {
  return Object.prototype.hasOwnProperty.call(formStyles, id);
}

export function publicFormTheme(id: FormStyle) {
  return {
    id,
    name: formStyles[id].name,
    container: 'tf-page',
    background: `tf-background tf-${id}`,
    card: `tf-sheet tf-${id}`,
    header: 'tf-header',
    title: 'tf-title',
    description: 'tf-description',
    label: 'tf-label',
    input: 'tf-input',
    textarea: 'tf-input',
    select: 'tf-input',
    radio: 'tf-choice',
    checkbox: 'tf-choice',
    button: 'tf-button',
  };
}

// x and y are percentages of the available travel along each axis.
// Height is a percentage of the standard 5:1 banner height.
export interface HeaderFrame {
  x: number;
  y: number;
  zoom: number;
  height: number;
}

export interface HeaderPhoto {
  url: string;
  frame: HeaderFrame;
}

export const defaultHeaderFrame: HeaderFrame = { x: 50, y: 50, zoom: 100, height: 100 };

export function parseHeaderFrame(value: unknown): HeaderFrame | undefined {
  if (!value || typeof value !== 'object') return;
  const { x, y, zoom, height } = value as HeaderFrame;
  const within = (v: number, low: number, high: number) => Number.isFinite(v) && v >= low && v <= high;
  if (within(x, 0, 100) && within(y, 0, 100) && within(zoom, 100, 300) && within(height, 75, 200)) {
    return { x, y, zoom, height };
  }
}

// The saved URL is written by the forms API. Older themes can be plain IDs.
export function savedFormHeader(theme?: string | null): HeaderPhoto | undefined {
  if (!theme) return;
  try {
    const parsed = JSON.parse(theme);
    if (parsed?.id === 'modern' && typeof parsed.headerImageUrl === 'string' && /^https?:\/\//.test(parsed.headerImageUrl)) {
      return { url: parsed.headerImageUrl, frame: parseHeaderFrame(parsed.headerFrame) ?? defaultHeaderFrame };
    }
  } catch {
    // Plain theme ID, with the default artwork.
  }
}
