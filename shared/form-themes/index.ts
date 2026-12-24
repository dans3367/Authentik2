import type { StyleEntry } from './categories';
import { illustrationGallery } from './illustrations/catalog';
import { defaultPhotoIcon, parsePhotoIcon } from './photos/icons';
import { photoGallery } from './photos/catalog';

export * from './categories';
export * from './photos/icons';
export * from './stickers/catalog';

// The editor and both public renderers use the same class names and artwork.
const photoStyles = {
  'alpine-lake': {
    id: 'alpine-lake',
    name: 'Alpine Lake',
    category: 'nature',
    description: 'A lakeside cabin beneath the peaks, with pine green accents',
    swatch: 'linear-gradient(135deg, #a9bdc9, #f1e8d6 44%, #1c5948 45%, #17372e)',
  },
  'golden-poppies': {
    id: 'golden-poppies',
    name: 'Golden Poppies',
    category: 'flowers',
    description: 'Sunlit poppies against blue sky, with a warm ivory form',
    swatch: 'linear-gradient(135deg, #057ca7 40%, #ffcc36 40% 65%, #bf5316 65%)',
  },
  'blue-hour': {
    id: 'blue-hour',
    name: 'Blue Hour',
    category: 'travel',
    description: 'City lights at dusk, midnight blue fields and a neon peach glow',
    swatch: 'linear-gradient(135deg, #122037 38%, #4a648a 38% 65%, #ffab8b 65%)',
  },
  'sea-glass': {
    id: 'sea-glass',
    name: 'Sea Glass',
    category: 'ocean',
    description: 'Sunrise on the shore, translucent seafoam and deep teal',
    swatch: 'linear-gradient(135deg, #eec9af 25%, #def6ee 50%, #00656b 90%)',
  },
  'reading-room': {
    id: 'reading-room',
    name: 'Reading Room',
    category: 'work',
    description: 'A lamplit library, bookish serif type and oxblood details',
    swatch: 'linear-gradient(135deg, #43272b 36%, #f4e3c7 36% 62%, #822f35 62%)',
  },
  'fresh-bread': {
    id: 'fresh-bread',
    name: 'Fresh Bread',
    category: 'food',
    description: 'Rustic loaves and wheat above a cream form with crusty browns',
    swatch: 'linear-gradient(135deg, #2f2a28 32%, #8f4a1f 32% 58%, #e2b777 58% 76%, #fffaf0 76%)',
  },
  ...photoGallery,
} as const satisfies Record<string, StyleEntry>;

export const photoStyleIds = Object.values(photoStyles).map(style => style.id);

export function isPhotoStyle(id: string): id is keyof typeof photoStyles {
  return Object.prototype.hasOwnProperty.call(photoStyles, id);
}

export const illustrationStyleIds = Object.values(illustrationGallery).map(style => style.id);

export const formStyles = {
  minimal: {
    id: 'minimal',
    name: 'Minimal',
    category: 'essentials',
    description: 'Fine contour lines, charcoal type and generous white space',
    swatch: 'linear-gradient(135deg, #e5e7e7 40%, #9ba3a6 40% 65%, #202527 65%)',
  },
  modern: {
    id: 'modern',
    name: 'Modern',
    category: 'essentials',
    description: 'Layered waves of color, a gradient title and soft, rounded fields',
    swatch: 'linear-gradient(135deg, #5b43dc 15%, #a77cf8 48%, #fb8aa8 75%, #ffcc90)',
  },
  professional: {
    id: 'professional',
    name: 'Professional',
    category: 'essentials',
    description: 'A navy letterhead, serif title and crisp blue accents',
    swatch: 'linear-gradient(135deg, #102647 48%, #2354aa 49%, #5aa8ed)',
  },
  playful: {
    id: 'playful',
    name: 'Playful',
    category: 'kids',
    description: 'Sunny doodles, soft corners and a pop of purple',
    swatch: 'linear-gradient(125deg, #ffdb61 35%, #ff82ad 35% 63%, #623ad5 63%)',
  },
  elegant: {
    id: 'elegant',
    name: 'Elegant',
    category: 'essentials',
    description: 'Deep forest green, fine gold details and a serif title',
    swatch: 'linear-gradient(135deg, #173b34 40%, #eace96 41% 53%, #396459 54%)',
  },
  'modern-bold': {
    id: 'modern-bold',
    name: 'Modern Bold',
    category: 'bold',
    description: 'Poster-size type on hot orange with cut-paper shapes',
    swatch: 'linear-gradient(135deg, #ff6130 42%, #ffc42e 42% 60%, #6a2bf0 60%)',
  },
  neon: {
    id: 'neon',
    name: 'Neon',
    category: 'bold',
    description: 'A glowing sign on a midnight wall, with electric fields',
    swatch: 'linear-gradient(135deg, #37e6ff, #7a5cff 50%, #ff3fb4)',
  },
  nature: {
    id: 'nature',
    name: 'Nature',
    category: 'nature',
    description: 'A sunlit meadow, leaf-shaped fields and earthy greens',
    swatch: 'linear-gradient(135deg, #2f6b46 40%, #86b283 40% 66%, #f7b04b 66%)',
  },
  retro: {
    id: 'retro',
    name: 'Retro',
    category: 'retro',
    description: 'Sunset stripes, bold serif type and a warm cream backdrop',
    swatch: 'linear-gradient(135deg, #b63221 28%, #f47532 28% 50%, #ffc452 50% 72%, #177671 72%)',
  },
  'neo-modern': {
    id: 'neo-modern',
    name: 'Neo Modern',
    category: 'essentials',
    description: 'Mint contour lines and precise lettering on graphite',
    swatch: 'linear-gradient(135deg, #101b1d 32%, #1c7262 60%, #77ffc0)',
  },
  aurora: {
    id: 'aurora',
    name: 'Aurora',
    category: 'sky',
    description: 'Northern lights over violet peaks with soft, rounded fields',
    swatch: 'linear-gradient(130deg, #283675, #58ecd0 34%, #8a79ff 65%, #f9acd9)',
  },
  cosmic: {
    id: 'cosmic',
    name: 'Cosmic',
    category: 'sky',
    description: 'A ringed planet, midnight blue fields and luminous lilac accents',
    swatch: 'linear-gradient(135deg, #10132e 18%, #5646ac 48%, #c995ff 72%, #ffad9e)',
  },
  brutalist: {
    id: 'brutalist',
    name: 'Brutalist',
    category: 'bold',
    description: 'Oversized type, black outlines and a flash of safety yellow',
    swatch: 'linear-gradient(135deg, #151515 40%, #ffdc26 40% 69%, #faf9f4 69%)',
  },
  'pastel-dream': {
    id: 'pastel-dream',
    name: 'Pastel Dream',
    category: 'sky',
    description: 'Hot air balloons above pink clouds and soft lavender fields',
    swatch: 'linear-gradient(140deg, #aba8f8, #ffb7d4 50%, #ffe1be 80%, #a2e6de)',
  },
  promotional: {
    id: 'promotional',
    name: 'Promotional',
    category: 'bold',
    description: 'A burst of confetti, bold lettering and a cherry red button',
    swatch: 'linear-gradient(135deg, #be1437, #ff4f45 46%, #ffbe3c 84%)',
  },
  'brutalist-noir': {
    id: 'brutalist-noir',
    name: 'Brutalist Noir',
    category: 'bold',
    description: 'A cobalt skyline, sharp edges and bright type on black',
    swatch: 'linear-gradient(130deg, #0c0e15 42%, #2555ed 42% 68%, #8abfff 68%)',
  },
  'ocean-breeze': {
    id: 'ocean-breeze',
    name: 'Ocean Breeze',
    category: 'ocean',
    description: 'A sailboat on turquoise water and soft seafoam fields',
    swatch: 'linear-gradient(145deg, #96e5ed, #28c5bb 40%, #087d97 70%, #084465)',
  },
  vapor: {
    id: 'vapor',
    name: 'Vapor',
    category: 'retro',
    description: 'A neon sunset, palm silhouettes and a pink and cyan glow',
    swatch: 'linear-gradient(135deg, #2a0c55 12%, #fd4baf 48%, #9f78ff 68%, #53f4ff)',
  },
  'art-deco': {
    id: 'art-deco',
    name: 'Art Deco',
    category: 'retro',
    description: 'A golden fan, fine geometric borders and midnight navy',
    swatch: 'linear-gradient(125deg, #0b192c 28%, #b6853f 29%, #ffe6a4 54%, #173553 55%)',
  },
  silk: {
    id: 'silk',
    name: 'Silk',
    category: 'essentials',
    description: 'Blush satin folds, ivory fields and a delicate serif title',
    swatch: 'linear-gradient(140deg, #b17774, #f9d3c1 35%, #fffbf4 56%, #dda69b 85%)',
  },
  'monospace-terminal': {
    id: 'monospace-terminal',
    name: 'Monospace Terminal',
    category: 'retro',
    description: 'Pixel mountains, green screen lettering and a block cursor',
    swatch: 'linear-gradient(135deg, #07140f 20%, #14633e 65%, #6bff9f)',
  },
  luxury: {
    id: 'luxury',
    name: 'Luxury',
    category: 'essentials',
    description: 'A faceted jewel, champagne gold and rich plum velvet',
    swatch: 'linear-gradient(135deg, #24132f 25%, #79446e 54%, #f9d79c 55%, #b9895a)',
  },
  'sunset-warmth': {
    id: 'sunset-warmth',
    name: 'Sunset Warmth',
    category: 'nature',
    description: 'A golden sunset over terracotta hills with warm coral accents',
    swatch: 'linear-gradient(135deg, #ffd37c, #ff9165 38%, #cb4f44 74%, #803452)',
  },
  citrus: {
    id: 'citrus',
    name: 'Citrus',
    category: 'food',
    description: 'Fresh lemons, leafy branches and cobalt blue tilework',
    swatch: 'linear-gradient(130deg, #214fa9 36%, #fff6d9 36% 48%, #ffce2e 48% 76%, #237358 76%)',
  },
  fiesta: {
    id: 'fiesta',
    name: 'Fiesta',
    category: 'celebrations',
    description: 'Papel picado banners, marigolds and a splash of hot pink',
    swatch: 'linear-gradient(130deg, #d8127c 38%, #ffd23d 38% 54%, #19c9c0 54% 78%, #8b4be0 78%)',
  },
  tropical: {
    id: 'tropical',
    name: 'Tropical',
    category: 'animals',
    description: 'A bright toucan, hibiscus blooms and lush jungle greens',
    swatch: 'linear-gradient(135deg, #0a6b56 36%, #ff2f6d 36% 58%, #ffb59a 58% 78%, #ffd02e 78%)',
  },
  mosaic: {
    id: 'mosaic',
    name: 'Mosaic',
    category: 'bold',
    description: 'Bright geometric tiles, bold type and a stacked-color button',
    swatch: 'linear-gradient(135deg, #232046 25%, #ff6b43 25% 45%, #ffc936 45% 63%, #17b3a6 63% 81%, #3d6bff 81%)',
  },
  'pop-art': {
    id: 'pop-art',
    name: 'Pop Art',
    category: 'bold',
    description: 'Comic book panels, halftone dots and a punchy red button',
    swatch: 'linear-gradient(135deg, #ffdd1f 32%, #17121f 32% 36%, #25bdf5 36% 64%, #17121f 64% 68%, #f01c36 68%)',
  },
  voltage: {
    id: 'voltage',
    name: 'Voltage',
    category: 'bold',
    description: 'Lightning bolts, acid lime and a jolt of ultraviolet',
    swatch: 'linear-gradient(125deg, #15101f 24%, #5b1fe0 24% 52%, #d4ff3a 52% 84%, #ff5fd2 84%)',
  },
  speedway: {
    id: 'speedway',
    name: 'Speedway',
    category: 'sports',
    description: 'A vintage race car, checkered flags and fast, slanted type',
    swatch: 'linear-gradient(115deg, #1546d6 38%, #fff 38% 46%, #1546d6 46% 54%, #f0243c 54% 80%, #0d1430 80%)',
  },
  'big-deal': {
    id: 'big-deal',
    name: 'Big Deal',
    category: 'bold',
    description: 'Gifts, price tags and a coupon button for your next big offer',
    swatch: 'linear-gradient(135deg, #ffd21f 34%, #ff6a1f 34% 56%, #ff2e7e 56% 78%, #00a68f 78%)',
  },
  ...illustrationGallery,
  ...photoStyles,
} as const satisfies Record<string, StyleEntry>;

/** Looks that cut across the categories: filters in the form editor and on the marketing page. */
export const styleMoods = {
  clean: ['minimal', 'professional', 'silk', 'botanical', 'paper-cranes', 'tea-time', 'azulejo', 'terrazzo',
    'patisserie', 'check-up', 'kind-care', 'comfort-zone', 'clean-sweep', 'palm-keys', 'minty-molar', 'rose-atelier', 'bright-smile', 'metro-map', 'wedding-day', 'growth-chart', 'newsroom', 'paper-layers',
    'contour', 'polka-dot', 'kitchen-shelf', 'passport-stamps', 'chat-bubbles'],
  colorful: ['modern', 'playful', 'nature', 'aurora', 'pastel-dream', 'ocean-breeze', 'sunset-warmth', 'citrus',
    'fiesta', 'tropical', 'mosaic', 'penny-wise', 'octave', 'woolly-jumper', 'clay-bloom', 'say-cheese', 'island-hopper', 'balloon-voyage', 'puddle-jump', 'fox-post', 'true-colors', 'lucky-cat', 'snow-globe', 'fresh-stripes', 'petal-parcel', 'fluff-buff', 'cherry-on-top', 'donut-parade', 'candy-carnival', 'golden-crust', 'brew-bear', 'pizza-presto', 'paper-bloom', 'canyon-cruise', 'sunny-side', 'corner-cafe', 'koi-pond', 'toadstool', 'winter-village', 'plant-shop',
    'under-the-sea', 'sweet-shop', 'paws', 'rainy-day', 'folk-garden', 'pumpkin-patch', 'airmail', 'robot-lab',
    'bookshelf', 'barnyard', 'sunday-ride', 'picnic', 'dino-park', 'honeybee', 'steam-train', 'desert-bloom',
    'ramen-shop', 'butterfly-garden', 'sewing-box', 'laundry-day', 'science-lab', 'nursery', 'flamingos', 'treasure-map',
    'lighthouse', 'safari', 'kite-day', 'cable-car', 'fairy-tale', 'penguin-parade', 'taco-truck', 'veggie-patch',
    'gingerbread', 'pencil-case', 'moving-day', 'beach-day', 'orchestra', 'beauty-counter', 'panda-grove', 'ice-pops',
    'brunch-table', 'whale-song', 'desert-caravan', 'cap-and-gown', 'helping-hands', 'row-houses', 'acorn-woods', 'egg-hunt',
    'bubble-bath', 'birthday-bash', 'fireside', 'chairlift', 'tulip-fields', 'volcano-island', 'frog-chorus', 'playground',
    'monster-party', 'nesting-dolls', 'lemonade-stand',
    'climbing-wall', 'skate-park', 'up-and-away', 'over-the-rainbow', 'seashells', 'harbor-town', 'flower-cart',
    'greenhouse', 'toy-box', 'paper-boats', 'puppet-show', 'window-sill', 'songbirds', 'sleepy-sloth', 'fox-den',
    'bubble-tea', 'donut-box', 'camper-van', 'paint-box', 'sticky-notes', 'love-letters', 'papel-picado'],
  bold: ['modern-bold', 'retro', 'brutalist', 'brutalist-pop', 'pop-art', 'voltage', 'speedway',
    'promotional', 'big-deal', 'record-club', 'bauhaus', 'big-top', 'great-wave', 'workshop', 'memphis',
    'lift-off', 'sushi-bar', 'mid-century', 'strike', 'game-night', 'groovy', 'kilim', 'lunar-new-year', 'regatta', 'crane-site',
    'tartan', 'op-art', 'fire-station', 'mixtape', 'diner-counter', 'halftone',
    'zigzag', 'cut-outs', 'test-pattern', 'trophy-shelf', 'national-park', 'patchwork'],
  dark: ['elegant', 'neon', 'luxury', 'neo-modern', 'cosmic', 'brutalist-noir', 'monospace-terminal', 'art-deco', 'vapor',
    'campfire', 'blueprint', 'chalkboard', 'stained-glass', 'night-market', 'arcade', 'jazz-club', 'jungle',
    'moon-phases', 'film-set', 'circuit-board', 'festival-lamps', 'haunted-house', 'crescent-night', 'owl-woods',
    'roller-disco', 'ufo-night', 'drive-in', 'submarine', 'peacock', 'stargazers',
    'lava-lamps', 'planet-parade', 'jelly-glow', 'moon-jelly', 'dream-dragon', 'aurora-express', 'vanilla-drizzle', 'velvet-rouge', 'rush-delivery', 'starbound', 'bright-spark', 'pipe-works', 'dapper-mane', 'pit-stop', 'power-paws', 'pixel-loot', 'after-hours', 'hocus-pocus', 'northern-glow', 'city-lights', 'fun-fair', 'magic-show'],
  photos: photoStyleIds,
};

export type FormStyle = keyof typeof formStyles;

export function isFormStyle(id: string): id is FormStyle {
  return Object.prototype.hasOwnProperty.call(formStyles, id);
}

const galleryStyles: Record<string, { layout: string; dark?: boolean }> = { ...illustrationGallery, ...photoGallery };

/** The class names that draw a style, on a page, a sheet or a miniature. */
export function formStyleClass(id: FormStyle, icon?: unknown) {
  const kind = isPhotoStyle(id) ? 'tf-photo' : 'tf-art';
  const gallery = Object.prototype.hasOwnProperty.call(galleryStyles, id) ? galleryStyles[id] : undefined;
  const symbol = parsePhotoIcon(id, icon) ?? defaultPhotoIcon(id);
  const style = symbol ? `tf-${id} tf-icon-${symbol}` : `tf-${id}`;
  if (!gallery) return kind === 'tf-photo' ? `tf-photo ${style}` : style;
  const animated = formStyles[id].category === 'animated' ? ' tf-animated' : '';
  return `tf-gallery ${kind} ${kind}-${gallery.layout}${gallery.dark ? ' tf-dark' : ''}${animated} ${style}`;
}

export function publicFormTheme(id: FormStyle, icon?: unknown) {
  const classes = formStyleClass(id, icon);
  return {
    id,
    name: formStyles[id].name,
    container: 'tf-page',
    background: `tf-background ${classes}`,
    card: `tf-sheet ${classes}`,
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

// Keep both public renderers in sync as more themes move into this collection.
export const publicFormThemes = Object.fromEntries(
  Object.values(formStyles).map(({ id }) => [id, publicFormTheme(id)]),
);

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

// Backgrounds use the same position and zoom as headers, with height set by the layout.
export function parseBackgroundPhoto(theme: { backgroundImageUrl?: unknown; backgroundFrame?: unknown }): HeaderPhoto | undefined {
  const url = theme.backgroundImageUrl;
  if (typeof url !== 'string' || !/^https?:\/\//.test(url)) return;
  return { url, frame: parseHeaderFrame(theme.backgroundFrame) ?? defaultHeaderFrame };
}

export function savedFormBackground(theme?: string | null): (HeaderPhoto & { themeId: string }) | undefined {
  if (!theme) return;
  try {
    const parsed = JSON.parse(theme);
    if (typeof parsed?.id !== 'string' || !isPhotoStyle(parsed.id)) return;
    const photo = parseBackgroundPhoto(parsed);
    if (photo) return { themeId: parsed.id, ...photo };
  } catch {
    // Legacy plain IDs use the theme's bundled photograph.
  }
}
