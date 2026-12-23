import type { FormLayout } from '@shared/formLayout';
import { useCallback, useMemo, useState, useEffect } from 'react';
import { WizardStep, WizardState, FormTheme, FormElement, CustomColors, FormCategory } from '@/types/form-builder';
import { applyCustomColors } from '@/utils/theme-color-utils';

import { formStyles, illustrationStyleIds, isFormStyle, photoStyleIds, publicFormTheme, parsePhotoIcon, parseStickers, type PhotoIcon, type PlacedSticker, type FormStyle } from '@shared/form-themes';

export function editorTheme(id: FormStyle, icon?: PhotoIcon): FormTheme {
  const theme = publicFormTheme(id, icon);
  return {
    id,
    name: theme.name,
    category: formStyles[id].category,
    description: formStyles[id].description,
    preview: `tf-swatch tf-${id}`,
    styles: {
      container: `tf-editor ${theme.card}`,
      background: theme.background,
      header: theme.title,
      field: 'tf-field',
      label: theme.label,
      input: theme.input,
      button: theme.button,
      booleanSwitch: {
        track: 'border-transparent data-[state=unchecked]:bg-slate-300 data-[state=checked]:bg-[var(--tf-accent)]',
        thumb: 'bg-white shadow-sm',
        activeLabel: 'text-[var(--tf-ink)] font-semibold',
        inactiveLabel: 'text-[var(--tf-muted)]',
      },
      progressBar: { container: 'tf-progress', fill: 'transition-[width] duration-300' },
    },
  };
}

export const defaultThemes: FormTheme[] = [
  editorTheme('minimal'),
  editorTheme('modern'),
  editorTheme('professional'),
  editorTheme('playful'),
  editorTheme('elegant'),
  editorTheme('modern-bold'),
  editorTheme('neon'),
  editorTheme('nature'),
  editorTheme('luxury'),
  editorTheme('retro'),
  editorTheme('neo-modern'),
  editorTheme('aurora'),
  editorTheme('cosmic'),
  editorTheme('brutalist'),
  editorTheme('pastel-dream'),
  editorTheme('promotional'),
  {
    id: 'brutalist-pop',
    name: 'Brutalist Pop',
    category: 'bold',
    description: 'Bold brutalist design with vivid color accents and raw offset shadows',
    preview: 'bg-yellow-300 border-4 border-black shadow-[6px_6px_0_0_#000]',
    styles: {
      container: 'max-w-2xl mx-auto p-8 bg-yellow-300 border-8 border-black shadow-[12px_12px_0_0_#ef4444]',
      header: 'text-5xl font-black text-black mb-8 uppercase tracking-tight leading-none',
      field: 'mb-6',
      label: 'block text-sm font-black text-black mb-2 uppercase tracking-widest',
      input: 'w-full px-4 py-3 h-12 border-4 border-black bg-white focus:outline-none focus:bg-red-50 focus:shadow-[4px_4px_0_0_#ef4444] transition-all duration-100 text-black font-bold placeholder-gray-500',
      button: 'w-full bg-red-500 text-white py-4 px-6 border-4 border-black hover:bg-red-600 transition-all duration-100 font-black uppercase tracking-wider shadow-[6px_6px_0_0_#000000] hover:shadow-[3px_3px_0_0_#000000] hover:translate-x-[3px] hover:translate-y-[3px]',
      background: 'bg-yellow-200',
      booleanSwitch: {
        track: 'border-4 data-[state=unchecked]:bg-white data-[state=unchecked]:border-black data-[state=checked]:bg-red-500 data-[state=checked]:border-black',
        thumb: 'data-[state=unchecked]:bg-black data-[state=checked]:bg-yellow-300 shadow-[2px_2px_0_0_#000000]',
        activeLabel: 'text-black font-black uppercase',
        inactiveLabel: 'text-gray-600 font-black uppercase'
      },
      progressBar: {
        container: 'w-full bg-white border-4 border-black h-6 mb-6',
        fill: 'bg-red-500 h-6 transition-all duration-200 ease-linear'
      }
    }
  },
  editorTheme('brutalist-noir'),
  editorTheme('ocean-breeze'),
  editorTheme('sunset-warmth'),
  editorTheme('citrus'),
  editorTheme('fiesta'),
  editorTheme('tropical'),
  editorTheme('mosaic'),
  editorTheme('pop-art'),
  editorTheme('voltage'),
  editorTheme('speedway'),
  editorTheme('big-deal'),
  editorTheme('monospace-terminal'),
  editorTheme('silk'),
  editorTheme('art-deco'),
  editorTheme('vapor'),
  ...illustrationStyleIds.map(id => editorTheme(id)),
  ...photoStyleIds.map(id => editorTheme(id)),
  {
    id: 'custom',
    name: 'Custom',
    category: 'essentials',
    description: 'Design your own theme — pick every color, font, and detail from scratch',
    preview: 'bg-gradient-to-br from-slate-100 via-white to-slate-100 border-2 border-dashed border-slate-300',
    styles: {
      container: 'max-w-2xl mx-auto p-8 bg-white border border-gray-200 rounded-xl shadow-lg',
      header: 'text-3xl font-semibold text-gray-900 mb-8',
      field: 'mb-6',
      label: 'block text-sm font-medium text-gray-700 mb-2',
      input: 'w-full px-4 py-3 h-12 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 bg-white',
      button: 'w-full bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 transition-all duration-200 font-medium shadow-md hover:shadow-lg',
      background: 'bg-gray-50',
      booleanSwitch: {
        track: 'border-2 data-[state=unchecked]:bg-gray-200 data-[state=unchecked]:border-gray-400 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500',
        thumb: 'data-[state=unchecked]:bg-gray-500 data-[state=checked]:bg-white shadow-md',
        activeLabel: 'text-gray-900 font-medium',
        inactiveLabel: 'text-gray-500'
      },
      progressBar: {
        container: 'w-full bg-gray-200 rounded-lg h-2 mb-6',
        fill: 'bg-blue-500 h-2 rounded-lg transition-all duration-500 ease-out'
      }
    }
  }
];

// Storage utility functions
const STORAGE_KEY = 'form-wizard-data';

function saveToStorage(data: WizardState) {
  try {
    // Try localStorage first
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    console.log('💾 Form wizard data saved to localStorage');
  } catch (error) {
    try {
      // Fallback to sessionStorage
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      console.log('💾 Form wizard data saved to sessionStorage (localStorage failed)');
    } catch (fallbackError) {
      console.warn('Failed to save form data to storage:', fallbackError);
    }
  }
}

function loadFromStorage(): WizardState | null {
  try {
    // Try localStorage first
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.warn('Failed to load from localStorage:', error);
  }
  
  try {
    // Fallback to sessionStorage
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.warn('Failed to load from sessionStorage:', error);
  }
  
  return null;
}

function clearStorage() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    console.log('🗑️ Form wizard storage cleared from localStorage and sessionStorage');
  } catch (error) {
    console.warn('Failed to clear storage:', error);
  }
}

interface ExistingFormData {
  id: string;
  title: string;
  description: string;
  formData: string;
  theme: string;
  tags?: string[];
  isActive: boolean;
  responseCount: number;
  createdAt: string;
  updatedAt: string;
}

export function startingFields(category: FormCategory): FormElement[] {
  // Email signups have no component palette, so seed their only field.
  return category === 'email-signup' ? [
    { id: 'email', name: 'email', type: 'email-input', label: 'Email', required: true },
  ] : [];
}

export function useFormWizard(existingForm?: ExistingFormData, newCategory: FormCategory = 'intake', startWithAI = false, initialLayout?: FormLayout) {
  const isEditMode = !!existingForm;
  // Initialize state from storage, existing form, or default values
  const getInitialState = (): WizardState => {
    // If editing an existing form, parse its data
    if (existingForm) {
      try {
        const parsedFormData = JSON.parse(existingForm.formData);
        const parsedTheme = existingForm.theme?.trim().startsWith('{')
          ? JSON.parse(existingForm.theme)
          : { id: existingForm.theme || 'modern' };
        
        // Find the theme by ID
        const selectedTheme = defaultThemes.find(t => t.id === parsedTheme.id);
        
        return {
          currentStep: 'build',
          formData: {
            title: existingForm.title,
            category: (existingForm as any).category || 'intake',
            elements: parsedFormData.elements || [],
            tags: existingForm.tags || [],
            settings: {
              description: existingForm.description || '',
              showProgressBar: parsedFormData.settings?.showProgressBar || false,
              allowSaveProgress: parsedFormData.settings?.allowSaveProgress || false,
              showFormTitle: parsedFormData.settings?.showFormTitle ?? true,
              compactMode: parsedFormData.settings?.compactMode || false,
              ...parsedFormData.settings
            }
          },
          photoIcons: selectedTheme ? { [selectedTheme.id]: parsePhotoIcon(selectedTheme.id, parsedTheme.icon) } : {},
          stickers: parseStickers(parsedTheme),
          selectedTheme: selectedTheme ? {
            ...selectedTheme,
            customColors: parsedTheme.customColors || null
          } : null,
          isComplete: false
        };
      } catch (error) {
        console.error('Failed to parse existing form data:', error);
      }
    }
    
    // AI drafts stay in this wizard, including after switching to the manual
    // editor. They must never load, overwrite or clear a separate manual draft.
    const saved = !existingForm && !startWithAI ? loadFromStorage() : null;
    if (saved && !saved.isComplete) {
      saved.stickers = parseStickers(saved);
      // Older drafts include the theme's CSS classes from the day they were saved.
      const theme = saved.selectedTheme;
      if (theme && isFormStyle(theme.id)) {
        saved.selectedTheme = { ...editorTheme(theme.id), customColors: theme.customColors };
      }
      if (initialLayout) {
        // A resumed draft keeps the layout chosen in the editor.
        saved.formData.settings = { layout: initialLayout, ...saved.formData.settings };
        saved.currentStep = 'build';
      }
      return saved;
    }
    return {
      currentStep: startWithAI ? 'style' : 'build',
      formData: {
        title: 'Untitled Form',
        category: newCategory,
        elements: startWithAI ? [] : startingFields(newCategory),
        tags: [],
        settings: {
          description: '',
          showProgressBar: false,
          allowSaveProgress: false,
          showFormTitle: true,
          compactMode: false,
          language: 'en',
          layout: initialLayout,
        }
      },
      selectedTheme: null,
      isComplete: false
    };
  };

  const [wizardState, setWizardState] = useState<WizardState>(getInitialState);

  // Persist only newly created manual forms. An AI session (even after
  // handoff) or an existing form must leave the user's other draft alone.
  useEffect(() => {
    if (isEditMode || startWithAI) return;
    if (wizardState.isComplete) clearStorage();
    else saveToStorage(wizardState);
  }, [wizardState, isEditMode, startWithAI]);

  useEffect(() => {
    if (!startWithAI || wizardState.isComplete || !wizardState.selectedTheme) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [startWithAI, wizardState.isComplete, wizardState.selectedTheme]);

  const goToStep = (currentStep: WizardStep) => {
    setWizardState(prev => prev.currentStep === currentStep ? prev : { ...prev, currentStep });
  };

  const updateFormData = useCallback((title: string, elements: FormElement[], settings?: WizardState['formData']['settings'], tags?: string[], category?: FormCategory) => {
    setWizardState(prev => ({
      ...prev,
      formData: {
        title,
        category: category ?? prev.formData.category ?? 'intake',
        elements,
        tags: tags ?? prev.formData.tags ?? [],
        settings: settings ?? prev.formData.settings,
      },
    }));
  }, []);

  const selectTheme = (theme: FormTheme) => {
    // Store the base theme so restoring the original icon also restores its classes.
    const base = defaultThemes.find(candidate => candidate.id === theme.id) ?? theme;
    setWizardState(prev => ({ ...prev, selectedTheme: base }));
  };

  const changeIcon = (id: string, icon?: PhotoIcon) => {
    setWizardState(prev => ({
      ...prev, photoIcons: { ...prev.photoIcons, [id]: parsePhotoIcon(id, icon) },
    }));
  };

  const changeStickers = (stickers: PlacedSticker[]) => {
    setWizardState(prev => ({ ...prev, stickers }));
  };

  const customizeThemeColors = (colors: CustomColors) => {
    setWizardState(prev => prev.selectedTheme
      ? { ...prev, selectedTheme: applyCustomColors(prev.selectedTheme, colors) }
      : prev);
  };

  const resetThemeColors = () => {
    if (wizardState.selectedTheme) selectTheme(wizardState.selectedTheme);
  };

  const completeWizard = () => {
    setWizardState(prev => ({ ...prev, isComplete: true }));
  };

  // Keep the catalog immutable and remember each choice while browsing other styles.
  const { photoIcons, selectedTheme } = wizardState;
  const themes = useMemo(() => defaultThemes.map(theme => {
    const icon = photoIcons?.[theme.id];
    return icon && isFormStyle(theme.id) ? editorTheme(theme.id, icon) : theme;
  }), [photoIcons]);
  const selected = useMemo(() => {
    if (!selectedTheme || !photoIcons?.[selectedTheme.id]) return selectedTheme;
    const styled = themes.find(theme => theme.id === selectedTheme.id);
    return styled ? { ...selectedTheme, styles: styled.styles } : selectedTheme;
  }, [themes, selectedTheme, photoIcons]);

  return {
    wizardState: { ...wizardState, selectedTheme: selected },
    themes,
    changeIcon,
    changeStickers,
    goToStep,
    updateFormData,
    selectTheme,
    customizeThemeColors,
    resetThemeColors,
    completeWizard,
  };
}
