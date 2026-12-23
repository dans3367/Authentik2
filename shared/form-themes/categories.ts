/** The categories in the form style picker, in the order they are shown. */
export const styleCategories = [
  'animated',
  'essentials',
  'bold',
  'retro',
  'celebrations',
  'food',
  'flowers',
  'animals',
  'nature',
  'ocean',
  'sky',
  'travel',
  'sports',
  'entertainment',
  'arts',
  'work',
  'home',
  'kids',
] as const;

export type StyleCategory = (typeof styleCategories)[number];

/** What the picker needs from each style. A style without a category does not compile. */
export interface StyleEntry {
  id: string;
  name: string;
  category: StyleCategory;
  description: string;
  swatch: string;
}
