import { isFormStyle, publicFormTheme, publicFormThemes } from '../../shared/form-themes';
import '../../shared/form-themes/styles.css';
export interface ThemeStyles {
  id: string;
  name: string;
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

export const themes: Record<string, ThemeStyles> = {
  ...publicFormThemes,

  'brutalist-pop': {
    id: 'brutalist-pop',
    name: 'Brutalist Pop',
    container: 'min-h-screen py-8',
    card: 'bg-yellow-300 border-4 border-black shadow-[12px_12px_0px_0px_rgba(239,68,68,1)]',
    header: 'p-6 border-b-4 border-black',
    title: 'text-3xl font-black text-black uppercase tracking-tight',
    description: 'text-black mt-2 font-bold uppercase text-sm',
    label: 'text-xs font-black text-black uppercase tracking-widest',
    input: 'w-full px-4 py-3 bg-white border-4 border-black transition-all duration-100 focus:bg-red-50 focus:shadow-[4px_4px_0px_0px_rgba(239,68,68,1)] focus:outline-none font-bold',
    textarea: 'w-full px-4 py-3 bg-white border-4 border-black transition-all duration-100 focus:bg-red-50 focus:shadow-[4px_4px_0px_0px_rgba(239,68,68,1)] focus:outline-none font-bold resize-none',
    select: 'w-full px-4 py-3 bg-white border-4 border-black transition-all duration-100 focus:bg-red-50 focus:shadow-[4px_4px_0px_0px_rgba(239,68,68,1)] focus:outline-none font-bold',
    radio: 'h-5 w-5 text-red-500 focus:ring-black border-2 border-black',
    checkbox: 'h-5 w-5 text-red-500 focus:ring-black border-2 border-black',
    button: 'w-full bg-red-500 hover:bg-red-600 text-white font-black py-4 px-6 border-4 border-black uppercase tracking-wider transition-all duration-100 transform shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[3px] hover:translate-y-[3px] active:shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] active:translate-x-[5px] active:translate-y-[5px] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none',
    background: 'bg-yellow-200'
  },

  'earthy': {
    id: 'earthy',
    name: 'Earthy',
    container: 'min-h-screen py-8',
    card: 'bg-amber-50/90 backdrop-blur-sm rounded-2xl shadow-lg border border-amber-200',
    header: 'p-6 border-b border-amber-200',
    title: 'text-2xl font-semibold text-amber-900 tracking-tight',
    description: 'text-amber-700 mt-2',
    label: 'text-sm font-medium text-amber-800',
    input: 'w-full px-4 py-3 bg-white/70 border border-amber-300 rounded-xl transition-all duration-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none text-amber-900 placeholder-amber-400',
    textarea: 'w-full px-4 py-3 bg-white/70 border border-amber-300 rounded-xl transition-all duration-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none text-amber-900 placeholder-amber-400 resize-none',
    select: 'w-full px-4 py-3 bg-white/70 border border-amber-300 rounded-xl transition-all duration-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:outline-none text-amber-900',
    radio: 'h-4 w-4 text-orange-600 focus:ring-orange-500 border-amber-400',
    checkbox: 'h-4 w-4 text-orange-600 focus:ring-orange-500 border-amber-400 rounded',
    button: 'w-full bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none',
    background: 'bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50'
  },

  'terminal': {
    id: 'terminal',
    name: 'Terminal',
    container: 'min-h-screen py-8',
    card: 'bg-black/95 rounded-lg shadow-2xl border border-green-500/40 shadow-green-500/10',
    header: 'p-6 border-b border-green-500/30',
    title: 'text-2xl font-mono font-bold text-green-400 tracking-wide',
    description: 'text-green-300/70 mt-2 font-mono text-sm',
    label: 'text-xs font-mono font-bold text-green-500 uppercase tracking-widest',
    input: 'w-full px-4 py-3 bg-black border-b-2 border-green-500/50 rounded-none font-mono text-green-300 placeholder-green-700 transition-all duration-150 focus:border-green-400 focus:outline-none focus:shadow-[0_2px_8px_rgba(34,197,94,0.2)] caret-green-400',
    textarea: 'w-full px-4 py-3 bg-black border-b-2 border-green-500/50 rounded-none font-mono text-green-300 placeholder-green-700 transition-all duration-150 focus:border-green-400 focus:outline-none focus:shadow-[0_2px_8px_rgba(34,197,94,0.2)] caret-green-400 resize-none',
    select: 'w-full px-4 py-3 bg-black border-b-2 border-green-500/50 rounded-none font-mono text-green-300 transition-all duration-150 focus:border-green-400 focus:outline-none',
    radio: 'h-4 w-4 text-green-500 focus:ring-green-500 border-green-600',
    checkbox: 'h-4 w-4 text-green-500 focus:ring-green-500 border-green-600',
    button: 'w-full bg-green-500/20 hover:bg-green-500/30 text-green-400 font-mono font-bold py-4 px-6 rounded-none border-2 border-green-500 uppercase tracking-widest transition-all duration-150 hover:shadow-[0_0_20px_rgba(34,197,94,0.3)] hover:text-green-300 active:bg-green-500/40 disabled:opacity-50 disabled:cursor-not-allowed',
    background: 'bg-[#0a0a0a]'
  },

  'blueprint': {
    id: 'blueprint',
    name: 'Blueprint',
    container: 'min-h-screen py-8',
    card: 'bg-[#0a1628] rounded-none shadow-2xl border-2 border-sky-400/50 shadow-sky-500/10',
    header: 'p-6 border-b-2 border-dashed border-sky-400/40',
    title: 'text-2xl font-mono font-bold text-sky-300 uppercase tracking-[0.25em]',
    description: 'text-sky-400/60 mt-2 font-mono text-sm tracking-wide',
    label: 'text-xs font-mono font-semibold text-sky-300/80 uppercase tracking-[0.2em]',
    input: 'w-full px-4 py-3 bg-[#0d1f3c] border border-dashed border-sky-400/40 rounded-none font-mono text-sky-200 placeholder-sky-700 transition-all duration-200 focus:border-sky-300 focus:outline-none focus:bg-[#0f2444] focus:shadow-[inset_0_0_12px_rgba(56,189,248,0.08)]',
    textarea: 'w-full px-4 py-3 bg-[#0d1f3c] border border-dashed border-sky-400/40 rounded-none font-mono text-sky-200 placeholder-sky-700 transition-all duration-200 focus:border-sky-300 focus:outline-none focus:bg-[#0f2444] focus:shadow-[inset_0_0_12px_rgba(56,189,248,0.08)] resize-none',
    select: 'w-full px-4 py-3 bg-[#0d1f3c] border border-dashed border-sky-400/40 rounded-none font-mono text-sky-200 transition-all duration-200 focus:border-sky-300 focus:outline-none',
    radio: 'h-4 w-4 text-sky-400 focus:ring-sky-400 border-sky-500',
    checkbox: 'h-4 w-4 text-sky-400 focus:ring-sky-400 border-sky-500',
    button: 'w-full bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 font-mono font-bold py-4 px-6 rounded-none border-2 border-sky-400/60 uppercase tracking-[0.2em] transition-all duration-200 hover:shadow-[0_0_24px_rgba(56,189,248,0.2)] hover:border-sky-300 active:bg-sky-500/35 disabled:opacity-50 disabled:cursor-not-allowed',
    background: 'bg-[#060f1f]'
  },

  'newspaper': {
    id: 'newspaper',
    name: 'Newspaper',
    container: 'min-h-screen py-8',
    card: 'bg-stone-50 rounded-none shadow-md border-t-4 border-b-4 border-stone-800',
    header: 'p-6 border-b-2 border-stone-300',
    title: 'text-3xl font-serif font-bold text-stone-900 tracking-tight leading-tight',
    description: 'text-stone-600 mt-2 font-serif italic',
    label: 'text-xs font-bold text-stone-700 uppercase tracking-widest',
    input: 'w-full px-3 py-2 bg-white border-b-2 border-stone-300 rounded-none transition-colors duration-200 focus:border-stone-800 focus:outline-none text-stone-900 font-serif',
    textarea: 'w-full px-3 py-2 bg-white border-b-2 border-stone-300 rounded-none transition-colors duration-200 focus:border-stone-800 focus:outline-none text-stone-900 font-serif resize-none',
    select: 'w-full px-3 py-2 bg-white border-b-2 border-stone-300 rounded-none transition-colors duration-200 focus:border-stone-800 focus:outline-none text-stone-900 font-serif',
    radio: 'h-4 w-4 text-stone-800 focus:ring-stone-600 border-stone-400',
    checkbox: 'h-4 w-4 text-stone-800 focus:ring-stone-600 border-stone-400',
    button: 'w-full bg-stone-800 hover:bg-stone-900 text-stone-50 font-serif font-bold py-3 px-6 rounded-none border-2 border-stone-800 uppercase tracking-wider transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
    background: 'bg-stone-100'
  },
  'custom': {
    id: 'custom',
    name: 'Custom',
    container: 'min-h-screen py-8',
    card: 'bg-white rounded-xl shadow-lg border border-gray-200',
    header: 'p-6 border-b border-gray-200',
    title: 'text-2xl font-semibold text-gray-900',
    description: 'text-gray-600 mt-2',
    label: 'text-sm font-medium text-gray-700',
    input: 'w-full px-4 py-3 bg-white border border-gray-300 rounded-lg transition-all duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none',
    textarea: 'w-full px-4 py-3 bg-white border border-gray-300 rounded-lg transition-all duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none resize-none',
    select: 'w-full px-4 py-3 bg-white border border-gray-300 rounded-lg transition-all duration-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none',
    radio: 'h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300',
    checkbox: 'h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded',
    button: 'w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
    background: 'bg-gray-50'
  }
};

export function getTheme(themeId: string, icon?: unknown): ThemeStyles {
  if (icon && isFormStyle(themeId)) return publicFormTheme(themeId, icon);
  return themes[themeId] || themes['modern'];
}

export function parseTheme(themeData: any): ThemeStyles {
  console.log('🎨 [Theme] Parsing theme data:', themeData, typeof themeData);
  
  if (typeof themeData === 'string') {
    console.log('🎨 [Theme] Parsing string theme:', themeData);
    try {
      // Try to parse as JSON first
      const parsedTheme = JSON.parse(themeData);
      console.log('🎨 [Theme] Parsed JSON theme:', parsedTheme);
      if (parsedTheme.id) {
        console.log('🎨 [Theme] Using theme ID:', parsedTheme.id);
        const selectedTheme = getTheme(parsedTheme.id, parsedTheme.icon);
        console.log('🎨 [Theme] Selected theme:', selectedTheme.name);
        return selectedTheme;
      }
    } catch (e) {
      // If not JSON, treat as theme ID
      console.log('🎨 [Theme] Not JSON, treating as theme ID:', themeData);
      return getTheme(themeData);
    }
  }
  
  if (typeof themeData === 'object' && themeData !== null) {
    try {
      if (themeData.id) {
        console.log('🎨 [Theme] Using object theme ID:', themeData.id);
        const selectedTheme = getTheme(themeData.id, themeData.icon);
        console.log('🎨 [Theme] Selected theme:', selectedTheme.name);
        return selectedTheme;
      }
      // If it's a custom theme object, return it with fallbacks
      return {
        ...themes['modern'],
        ...themeData
      };
    } catch (error) {
      console.warn('Error parsing theme data:', error);
      return themes['modern'];
    }
  }
  
  console.log('🎨 [Theme] Falling back to modern theme');
  return themes['modern'];
}
