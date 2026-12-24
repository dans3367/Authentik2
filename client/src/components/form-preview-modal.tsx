import { PreviewStep } from './form-builder/wizard-steps/preview-step';
import { FormPreviewPage } from './form-builder/form-preview-page';
import { usePreviewLogo } from './form-builder/form-logo-picker';
import { FormStickers } from '@shared/form-themes/stickers/sticker';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormElement, FormTheme } from '@/types/form-builder';
import { ThemedFormRenderer } from '@/components/form-builder/themed-form-renderer';
import { lightenColor } from '@/utils/theme-color-utils';
import { Eye, RotateCcw } from 'lucide-react';

import { defaultThemes, editorTheme } from '@/hooks/use-form-wizard';
import { FormThemeHeading } from './form-builder/form-theme-heading';
import { isFormStyle, savedFormHeader, savedFormStickers } from '@shared/form-themes';
import { libraryTheme } from './form-builder/library-theme';

import { formRows } from '@shared/formLayout';
import { previewElements } from './form-builder/preview-elements';
import { SubmissionPreview, readSubmission, type Submission } from './form-builder/submission-preview';

interface FormPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  form: {
    id: string;
    title: string;
    description?: string;
    category?: string;
    formData: string;
    theme: string;
  };
  formSettings?: {
    description?: string;
    showProgressBar?: boolean;
    allowSaveProgress?: boolean;
    showFormTitle?: boolean;
    compactMode?: boolean;
  };
}

export function FormPreviewModal({ isOpen, onClose, form, formSettings = {} }: FormPreviewModalProps) {
  const [resetCount, setResetCount] = useState(0);
  const [liveFormData, setLiveFormData] = useState<Record<string, any>>({});
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [selectedTheme, setSelectedTheme] = useState<FormTheme | null>(null);
  const [elements, setElements] = useState<FormElement[]>([]);
  const [parsedFormSettings, setParsedFormSettings] = useState<any>({});
  const logo = usePreviewLogo(isOpen, parsedFormSettings.logo);
  const theme = useMemo(() => libraryTheme(form.theme), [form.theme]);

  // Parse form data and theme on mount
  useEffect(() => {
    if (!form) {
      return;
    }

    // Validate form structure
    if (!form.formData) {
      console.error('FormPreviewModal: Form is missing formData field');
      setElements([]);
      setSelectedTheme(defaultThemes[0]);
      return;
    }

    try {
      // Parse form data
      let parsedFormData;
      try {
        // Check if formData is already an object or needs parsing
        if (typeof form.formData === 'string') {
          parsedFormData = JSON.parse(form.formData);
        } else {
          parsedFormData = form.formData;
        }
      } catch (parseError) {
        console.error('FormPreviewModal: Failed to parse formData:', parseError);
        parsedFormData = { elements: [], settings: {} };
      }

      const elements = parsedFormData.elements || [];
      setElements(elements);

      // Parse and store form settings from the database
      const storedSettings = parsedFormData.settings || {};
      setParsedFormSettings(storedSettings);

      const matchedTheme = theme.icon && isFormStyle(theme.id)
        ? editorTheme(theme.id, theme.icon)
        : defaultThemes.find(t => t.id === theme.id) || defaultThemes[0];
      setSelectedTheme(theme.customColors ? { ...matchedTheme, customColors: theme.customColors } : matchedTheme);
    } catch (error) {
      console.error('FormPreviewModal: Error parsing form data:', error);
      // Fallback to minimal theme
      setSelectedTheme(defaultThemes[0]);
    }
  }, [form, theme]);

  const elementsWithButtons = elements.length && selectedTheme
    ? previewElements(elements, selectedTheme.id)
    : [];

  // Track form changes in real-time
  const handleFormChange = useCallback((fieldName: string, value: any) => {
    setLiveFormData(prev => ({
      ...prev,
      [fieldName]: value
    }));
  }, []);

  // Handle form reset
  const handleFormReset = useCallback(() => {
    setResetCount(count => count + 1);
    setLiveFormData({});
    // Also reset all form inputs by clearing their values
    const formElement = document.querySelector('#form-preview-form');
    if (formElement) {
      (formElement as HTMLFormElement).reset();
    }
  }, []);

  // Calculate progress percentage based on filled fields with accurate field units
  // - Treat checkbox group as 1 unit (filled when any option is selected)
  // - Treat full-name as 2 units (first and last)
  // - Ignore non-input UI elements (image, spacer, auto buttons)
  const progressPercentage = useMemo(() => {
    if (!elements || elements.length === 0) return 0;

    // Total field units expected to be filled
    const totalUnits = elements.reduce((acc, el) => {
      switch (el.type) {
        case 'full-name':
          return acc + 2;
        case 'image':
        case 'spacer':
          return acc; // not input fields
        default:
          return acc + 1;
      }
    }, 0);

    if (totalUnits === 0) return 0;

    // Filled units based on current live data
    const filledUnits = elements.reduce((acc, el) => {
      switch (el.type) {
        case 'checkbox': {
          const hasAnyChecked = (el.options || []).some((opt) => {
            const key = `${el.name}_${opt}`;
            const val = liveFormData[key];
            return val !== null && val !== undefined && val !== '' && val !== false;
          });
          return acc + (hasAnyChecked ? 1 : 0);
        }
        case 'full-name': {
          const firstFilled = liveFormData[`${el.name}_first`];
          const lastFilled = liveFormData[`${el.name}_last`];
          const unit1 = firstFilled ? 1 : 0;
          const unit2 = lastFilled ? 1 : 0;
          return acc + unit1 + unit2;
        }
        case 'image':
        case 'spacer':
          return acc;
        case 'rate-scale': {
          const val = liveFormData[el.name];
          // Treat 0, null, undefined, "", false, or "NA" as not filled
          return acc + (val !== null && val !== undefined && val !== '' && val !== false && val !== 'NA' ? 1 : 0);
        }
        default: {
          const val = liveFormData[el.name];
          return acc + (val !== null && val !== undefined && val !== '' && val !== false ? 1 : 0);
        }
      }
    }, 0);

    return Math.min(100, Math.round((filledUnits / totalUnits) * 100));
  }, [elements, liveFormData]);

  // Progress bar component
  const ThemedProgressBar = () => {
    // Use parsed form settings instead of passed formSettings
    const shouldShowProgressBar = selectedTheme && isFormStyle(selectedTheme.id)
      ? parsedFormSettings.showProgressBar
      : parsedFormSettings.showProgressBar !== false;
    
    if (!shouldShowProgressBar || !selectedTheme?.styles.progressBar) return null;
    
    return (
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2 text-sm font-medium text-[color:var(--tf-ink,#374151)]">
          <span>Form Progress</span>
          <span>{progressPercentage}%</span>
        </div>
        <div className={selectedTheme.styles.progressBar.container}>
          <div 
            className={selectedTheme.styles.progressBar.fill}
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </div>
    );
  };

  // Get background styles for page and form
  const getBackgroundStyles = () => {
    if (!selectedTheme?.customColors) {
      return {
        pageStyle: {},
        formStyle: {}
      };
    }

    const customColors = selectedTheme.customColors;
    
    // Page gets the selected background color
    const pageStyle = customColors.backgroundGradient 
      ? { background: customColors.backgroundGradient }
      : { backgroundColor: customColors.background };
    
    // Form gets a lighter shade (or semi-transparent overlay for gradients)
    let formStyle = {};
    if (customColors.backgroundGradient) {
      // For gradients, use a semi-transparent white overlay
      formStyle = { 
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        backdropFilter: 'blur(10px)'
      };
    } else {
      // For solid colors, lighten the color
      formStyle = { 
        backgroundColor: lightenColor(customColors.background, 85) 
      };
    }
    
    return { pageStyle, formStyle };
  };

  // Inject custom color CSS when theme has custom colors
  useEffect(() => {
    if (selectedTheme?.customColors) {
      const customColors = selectedTheme.customColors;
      const styleId = 'custom-theme-colors-preview-modal';
      let existingStyle = document.getElementById(styleId);
      
      if (!existingStyle) {
        existingStyle = document.createElement('style');
        existingStyle.id = styleId;
        document.head.appendChild(existingStyle);
      }
      
      // Define font families
      const fontFamilies = {
        sans: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        serif: 'Georgia, "Times New Roman", Times, serif',
        mono: 'ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace'
      };
      
      existingStyle.textContent = `
        .custom-theme-wrapper-modal {
          font-family: ${fontFamilies[customColors.font]} !important;
          --tf-accent: ${customColors.button};
          --tf-on-accent: white;
          --tf-ink: ${customColors.text};
          ${customColors.inputBackground ? `--tf-control: ${customColors.inputBackground};` : ''}
          ${customColors.inputBorder ? `--tf-line: ${customColors.inputBorder};` : ''}
        }
        .custom-theme-wrapper-modal * {
          font-family: inherit !important;
        }
        .custom-theme-wrapper-modal h1:first-child {
          ${customColors.headerGradient 
            ? `background: ${customColors.headerGradient} !important; 
               -webkit-background-clip: text !important; 
               -webkit-text-fill-color: transparent !important; 
               background-clip: text !important;
               color: transparent !important;` 
            : `color: ${customColors.header} !important;
               background: none !important;
               -webkit-text-fill-color: ${customColors.header} !important;`}
        }
        .custom-theme-wrapper-modal button[type="submit"],
        .custom-theme-wrapper-modal button[type="reset"] {
          ${customColors.buttonGradient 
            ? `background: ${customColors.buttonGradient} !important;` 
            : `background: ${customColors.button} !important;`}
          border-color: ${customColors.button} !important;
          color: white !important;
        }
        .custom-theme-wrapper-modal button[type="submit"]:hover,
        .custom-theme-wrapper-modal button[type="reset"]:hover {
          opacity: 0.9 !important;
          transform: translateY(-1px);
        }
        .custom-theme-wrapper-modal input:focus,
        .custom-theme-wrapper-modal select:focus,
        .custom-theme-wrapper-modal textarea:focus,
        .custom-theme-wrapper-modal .headlessui-listbox-button:focus {
          border-color: ${customColors.button} !important;
          box-shadow: 0 0 0 2px ${customColors.button}30 !important;
        }
        .custom-theme-wrapper-modal label,
        .custom-theme-wrapper-modal p,
        .custom-theme-wrapper-modal span:not(.form-title) {
          ${customColors.textGradient 
            ? `background: ${customColors.textGradient}; -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;` 
            : `color: ${customColors.text} !important;`}
        }
        .custom-theme-wrapper-modal .tf-input,
        .custom-theme-wrapper-modal button.tf-input span,
        .custom-theme-wrapper-modal .phone-input > button span {
          color: ${customColors.inputText || customColors.text} !important;
        }
      `;
      
      return () => {
        // Cleanup on unmount
        if (existingStyle && existingStyle.parentNode) {
          existingStyle.parentNode.removeChild(existingStyle);
        }
      };
    }
  }, [selectedTheme?.customColors]);

  if (!selectedTheme) return null;

  const { pageStyle, formStyle } = getBackgroundStyles();
  const themeStyles = selectedTheme.styles;
  const pageBackground = theme.photoClass ? `tf-background ${theme.photoClass}`
    : selectedTheme.customColors ? '' : themeStyles.background;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden p-0">
        <DialogHeader className="p-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Eye className="w-5 h-5 text-blue-600" />
                <DialogTitle className="text-lg font-semibold text-gray-900 dark:text-white">
                  Form Preview: {form.title}
                </DialogTitle>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleFormReset}
                className="flex items-center space-x-1"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Form</span>
              </Button>
            </div>
            <div>{/* Space for built-in close button */}</div>
          </div>
        </DialogHeader>

        <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
          {parsedFormSettings.layout === 'wizard' ? (
            <PreviewStep key={resetCount} logo={logo} formTitle={form.title} elements={elements}
              selectedTheme={selectedTheme} formCategory={form.category}
              formSettings={{ ...parsedFormSettings, description: form.description || parsedFormSettings.description }}
              headerPhoto={savedFormHeader(form.theme)} backgroundPhoto={theme.background}
              stickers={savedFormStickers(form.theme)} />
          ) : (
            <FormPreviewPage photo={theme.background} logo={logo.above}
              className={`p-6 ${pageBackground}`}
              style={!theme.photoClass && selectedTheme.customColors ? pageStyle : undefined}
            >
              <form
                id="form-preview-form"
                className={`${themeStyles.container} ${selectedTheme.customColors ? 'custom-theme-wrapper-modal' : ''}`}
                style={selectedTheme.customColors ? formStyle : {}}
                onSubmit={(e) => {
                  e.preventDefault();
                  setSubmission(readSubmission(e.currentTarget, elements));
                }}
              >
                <FormThemeHeading logo={logo.header} theme={selectedTheme} title={form.title} description={form.description || parsedFormSettings.description}
                  animationAutoplay={parsedFormSettings.animationAutoplay}
                  showTitle={parsedFormSettings.showFormTitle} headerPhoto={savedFormHeader(form.theme)} />

                <ThemedProgressBar />

                {formRows(elementsWithButtons, parsedFormSettings.compactMode).map(row => (
                  <div key={row[0].id} className={row[0].type === 'spacer' ? 'h-6' : themeStyles.field}>
                    <div className={row.length === 2 ? 'grid md:grid-cols-2 gap-4 items-start' : undefined}>
                      {row.map(element => (
                        <ThemedFormRenderer
                          key={element.id}
                          element={element}
                          themeStyles={themeStyles}
                          onChange={handleFormChange}
                          onReset={handleFormReset}
                        />
                      ))}
                    </div>
                  </div>
                ))}

                {form.category === 'email-signup' && (
                  <div className="tf-consent mt-4 p-4 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg">
                    <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                      By submitting this form, you agree to receive email and phone communications from us,
                      including marketing messages, updates, and promotional offers. Standard message and data
                      rates may apply to phone communications. You can opt out at any time by following the
                      unsubscribe instructions in our emails or by contacting us directly.
                    </p>
                  </div>
                )}
                <FormStickers stickers={savedFormStickers(form.theme)} />
              </form>
            </FormPreviewPage>
          )}
        </div>
        <SubmissionPreview
          open={!!submission}
          onClose={() => setSubmission(null)}
          formTitle={form.title}
          successMessage={parsedFormSettings.successMessage}
          successPromotionId={parsedFormSettings.successPromotionId}
          language={parsedFormSettings.language}
          themeId={selectedTheme.id}
          headerPhoto={savedFormHeader(form.theme)}
          stickers={savedFormStickers(form.theme)}
          elements={elements}
          submission={submission}
        />
      </DialogContent>
    </Dialog>
  );
};
