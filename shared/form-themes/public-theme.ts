import { isFormStyle, publicFormTheme, publicFormThemes } from './index';
import { parseAppearance, type CustomColors } from './appearance';

export interface ThemeStyles {
  id: string;
  name: string;
  customColors?: CustomColors;
  container: string;
  card: string;
  header: string;
  title: string;
  description: string;
  label: string;
  input: string;
  textarea: string;
  select: string;
  radio: string;
  checkbox: string;
  button: string;
  background: string;
}

export const legacyThemes = {
  'brutalist-pop': {
    id: 'brutalist-pop',
    name: 'Brutalist Pop',
    container: 'min-h-screen py-8',
    card: 'bg-yellow-300 border-4 border-black shadow-[12px_12px_0px_0px_rgba(239,68,68,1)]',
    header: 'p-6 border-b-4 border-black',
    title: 'tf-title text-3xl font-black text-black uppercase tracking-tight',
    description: 'tf-description text-black mt-2 font-bold uppercase text-sm',
    label: 'tf-label text-xs font-black text-black uppercase tracking-widest',
    input: 'tf-input w-full px-4 py-3 bg-white border-4 border-black transition-all duration-100 focus:bg-red-50 focus:shadow-[4px_4px_0px_0px_rgba(239,68,68,1)] focus:outline-none font-bold',
    textarea: 'tf-input w-full px-4 py-3 bg-white border-4 border-black transition-all duration-100 focus:bg-red-50 focus:shadow-[4px_4px_0px_0px_rgba(239,68,68,1)] focus:outline-none font-bold resize-none',
    select: 'tf-input w-full px-4 py-3 bg-white border-4 border-black transition-all duration-100 focus:bg-red-50 focus:shadow-[4px_4px_0px_0px_rgba(239,68,68,1)] focus:outline-none font-bold',
    radio: 'h-5 w-5 text-red-500 focus:ring-black border-2 border-black',
    checkbox: 'h-5 w-5 text-red-500 focus:ring-black border-2 border-black',
    button: 'tf-button w-full bg-red-500 hover:bg-red-600 text-white font-black py-4 px-6 border-4 border-black uppercase tracking-wider transition-all duration-100 transform shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[3px] hover:translate-y-[3px] active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] active:translate-x-[5px] active:translate-y-[5px] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none',
    background: 'bg-yellow-200'
  },

  'earthy': {
    id: 'earthy',
    name: 'Earthy',
    container: 'min-h-screen py-8',
    card: 'bg-amber-50/90 backdrop-blur-sm rounded-2xl shadow-lg border border-amber-200',
    header: 'p-6 border-b border-amber-200',
    title: 'tf-title text-2xl font-semibold text-amber-900 tracking-tight',
    description: 'tf-description text-amber-700 mt-2',
    label: 'tf-label text-sm font-medium text-amber-800',
    input: 'tf-input w-full px-4 py-3 bg-white/70 border border-amber-300 rounded-xl transition-all duration-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none text-amber-900 placeholder-amber-400',
    textarea: 'tf-input w-full px-4 py-3 bg-white/70 border border-amber-300 rounded-xl transition-all duration-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none text-amber-900 placeholder-amber-400 resize-none',
    select: 'tf-input w-full px-4 py-3 bg-white/70 border border-amber-300 rounded-xl transition-all duration-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none text-amber-900',
    radio: 'h-4 w-4 text-orange-600 focus:ring-orange-500 border-amber-400',
    checkbox: 'h-4 w-4 text-orange-600 focus:ring-orange-500 border-amber-400 rounded',
    button: 'tf-button w-full bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none',
    background: 'bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50'
  },

  'terminal': {
    id: 'terminal',
    name: 'Terminal',
    container: 'min-h-screen py-8',
    card: 'bg-black/95 rounded-lg shadow-2xl border border-green-500/40 shadow-green-500/10',
    header: 'p-6 border-b border-green-500/30',
    title: 'tf-title text-2xl font-mono font-bold text-green-400 tracking-wide',
    description: 'tf-description text-green-300/70 mt-2 font-mono text-sm',
    label: 'tf-label text-xs font-mono font-bold text-green-500 uppercase tracking-widest',
    input: 'tf-input w-full px-4 py-3 bg-black border-b-2 border-green-500/50 rounded-none font-mono text-green-300 placeholder-green-700 transition-all duration-150 focus:border-green-400 focus:outline-none focus:shadow-[0_2px_8px_rgba(34,197,94,0.2)] caret-green-400',
    textarea: 'tf-input w-full px-4 py-3 bg-black border-b-2 border-green-500/50 rounded-none font-mono text-green-300 placeholder-green-700 transition-all duration-150 focus:border-green-400 focus:outline-none focus:shadow-[0_2px_8px_rgba(34,197,94,0.2)] caret-green-400 resize-none',
    select: 'tf-input w-full px-4 py-3 bg-black border-b-2 border-green-500/50 rounded-none font-mono text-green-300 transition-all duration-150 focus:border-green-400 focus:outline-none',
    radio: 'h-4 w-4 text-green-500 focus:ring-green-500 border-green-600',
    checkbox: 'h-4 w-4 text-green-500 focus:ring-green-500 border-green-600',
    button: 'tf-button w-full bg-green-500/20 hover:bg-green-500/30 text-green-400 font-mono font-bold py-4 px-6 rounded-none border-2 border-green-500 uppercase tracking-widest transition-all duration-150 hover:shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:text-green-300 active:bg-green-500/40 disabled:opacity-50 disabled:cursor-not-allowed',
    background: 'bg-[#0a0a0a]'
  },

  'newspaper': {
    id: 'newspaper',
    name: 'Newspaper',
    container: 'min-h-screen py-8',
    card: 'bg-stone-50 rounded-none shadow-md border-t-4 border-b-4 border-stone-800',
    header: 'p-6 border-b-2 border-stone-300',
    title: 'tf-title text-3xl font-serif font-bold text-stone-900 tracking-tight leading-tight',
    description: 'tf-description text-stone-600 mt-2 font-serif italic',
    label: 'tf-label text-xs font-bold text-stone-700 uppercase tracking-widest',
    input: 'tf-input w-full px-3 py-2 bg-white border-b-2 border-stone-300 rounded-none transition-colors duration-200 focus:border-stone-800 focus:outline-none text-stone-900 font-serif',
    textarea: 'tf-input w-full px-3 py-2 bg-white border-b-2 border-stone-300 rounded-none transition-colors duration-200 focus:border-stone-800 focus:outline-none text-stone-900 font-serif resize-none',
    select: 'tf-input w-full px-3 py-2 bg-white border-b-2 border-stone-300 rounded-none transition-colors duration-200 focus:border-stone-800 focus:outline-none text-stone-900 font-serif',
    radio: 'h-4 w-4 text-stone-800 focus:ring-stone-600 border-stone-400',
    checkbox: 'h-4 w-4 text-stone-800 focus:ring-stone-600 border-stone-400',
    button: 'tf-button w-full bg-stone-800 hover:bg-stone-900 text-stone-50 font-serif font-bold py-3 px-6 rounded-none border-2 border-stone-800 uppercase tracking-wider transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
    background: 'bg-stone-100'
  },
  'custom': {
    id: 'custom',
    name: 'Custom',
    container: 'min-h-screen py-8',
    card: 'bg-white rounded-xl shadow-lg border border-gray-200',
    header: 'p-6 border-b border-gray-200',
    title: 'tf-title text-2xl font-semibold text-gray-900',
    description: 'tf-description text-gray-600 mt-2',
    label: 'tf-label text-sm font-medium text-gray-700',
    input: 'tf-input w-full px-4 py-3 bg-white border border-gray-300 rounded-lg transition-all duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none',
    textarea: 'tf-input w-full px-4 py-3 bg-white border border-gray-300 rounded-lg transition-all duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none resize-none',
    select: 'tf-input w-full px-4 py-3 bg-white border border-gray-300 rounded-lg transition-all duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none',
    radio: 'h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300',
    checkbox: 'h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded',
    button: 'tf-button w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
    background: 'bg-gray-50'
  }
};

export const themes: Record<string, ThemeStyles> = { ...legacyThemes, ...publicFormThemes };

export function getTheme(id: string, icon?: unknown): ThemeStyles {
  if (icon && isFormStyle(id)) return publicFormTheme(id, icon);
  return Object.prototype.hasOwnProperty.call(themes, id) ? themes[id] : themes.modern;
}

export function readTheme(value: unknown) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { /* Older forms store a plain ID. */ }
  }
  if (typeof value === 'string') return { id: value };
  return (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
}

export function parseTheme(value: unknown): ThemeStyles {
  const data = readTheme(value);
  const theme = getTheme(typeof data.id === 'string' ? data.id : 'modern', data.icon);
  return { ...theme, customColors: parseAppearance(data.customColors) };
}
