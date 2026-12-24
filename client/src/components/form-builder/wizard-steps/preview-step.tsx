import { FormPreviewPage } from '../form-preview-page';
import type { useFormLogo } from '@shared/form-themes/form-logo';
import { FormStickers } from '@shared/form-themes/stickers/sticker';
import type { HeaderPhoto, PlacedSticker } from '@shared/form-themes';
import { FormElement, FormTheme, WizardState } from '@/types/form-builder';
import { CustomThemedForm } from '@/components/form-builder/custom-themed-form';
import { useState, useMemo, useCallback, useEffect } from 'react';
import { lightenColor } from '@/utils/theme-color-utils';
import { FormLanguage, getFormTranslations } from '@/utils/form-translations';

import { formRows, isQuestion } from '@shared/formLayout';
import { StepActions, StepFields, useFormSteps } from '@shared/formSteps';
import { previewElements } from '../preview-elements';
import { FormThemeHeading } from '../form-theme-heading';
import { StickerEditor } from '../sticker-editor';
import { SubmissionPreview, readSubmission, type Submission } from '../submission-preview';

interface PreviewStepProps {
  logo: ReturnType<typeof useFormLogo>;
  formTitle: string;
  headerPhoto?: HeaderPhoto;
  backgroundPhoto?: HeaderPhoto;
  stickers?: PlacedSticker[];
  /** Without it the stickers stay where they are. */
  onStickersChange?: (stickers: PlacedSticker[]) => void;
  elements: FormElement[];
  selectedTheme: FormTheme | null;
  formSettings?: WizardState['formData']['settings'];
  formCategory?: string;
}

export function PreviewStep({ 
  formTitle,
  logo,
  headerPhoto,
  backgroundPhoto,
  stickers,
  onStickersChange,
  elements, 
  selectedTheme, 
  formSettings = {},
  formCategory = 'intake',
}: PreviewStepProps) {
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [liveFormData, setLiveFormData] = useState<Record<string, any>>({});

  const flow = useFormSteps(elements, formSettings);
  const [missingField, setMissingField] = useState<string>();
  const [resetCount, setResetCount] = useState(0);

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const result = readSubmission(e.currentTarget, elements);
    if (flow.wizard) {
      // Custom choice controls use hidden inputs, which skip native required checks.
      const missing = flow.fields.find(field => {
        if (!field.required || field.disabled || !isQuestion(field) || field.type === 'full-name') return false;
        const answer = result.data[field.name];
        return answer == null || answer === '' || (Array.isArray(answer) && !answer.length);
      });
      setMissingField(missing?.id);
      if (missing || flow.advance()) return;
    }
    setSubmission(result);
    setShowEmailPreview(true);
  };

  // Show error if no theme is selected
  if (!selectedTheme) {
    return (
      <div className="flex flex-col items-center justify-center bg-neutral-50 dark:bg-neutral-950">
        <div className="text-center">
          <div className="text-lg font-medium text-slate-800 dark:text-slate-200 mb-2">No theme selected</div>
          <div className="text-sm text-slate-600 dark:text-slate-400">Please go back to Step 2 and select a theme</div>
        </div>
      </div>
    );
  }

  // Get translations based on form language setting
  const formLanguage = (formSettings.language || 'en') as FormLanguage;
  const formT = getFormTranslations(formLanguage);

  const themeStyles = selectedTheme.styles;

  // Track form changes in real-time
  const handleFormChange = useCallback((fieldName: string, value: any) => {
    setMissingField(undefined);
    setLiveFormData(prev => ({
      ...prev,
      [fieldName]: value
    }));
  }, []);

  // Handle form reset
  const handleFormReset = () => {
    flow.reset();
    setMissingField(undefined);
    setResetCount(count => count + 1);
    setLiveFormData({});
    setSubmission(null);
    setShowEmailPreview(false);
  };

  // Calculate progress percentage based on filled fields with accurate field units
  // - Treat checkbox group as 1 unit (filled when any option is selected)
  // - Treat full-name as 2 units (first and last)
  // - Ignore non-input UI elements (image, spacer, auto buttons)
  const progressPercentage = useMemo(() => {
    if (flow.wizard || !elements || elements.length === 0) return 0;

    // Total field units expected to be filled
    const totalUnits = elements.reduce((acc, el) => {
      switch (el.type) {
        case 'full-name':
          return acc + 2;
        case 'image':
        case 'label':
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
            const val = (liveFormData as Record<string, any>)[key];
            return val !== null && val !== undefined && val !== '' && val !== false;
          });
          return acc + (hasAnyChecked ? 1 : 0);
        }
        case 'full-name': {
          const firstFilled = (liveFormData as Record<string, any>)[`${el.name}_first`];
          const lastFilled = (liveFormData as Record<string, any>)[`${el.name}_last`];
          const unit1 = firstFilled ? 1 : 0;
          const unit2 = lastFilled ? 1 : 0;
          return acc + unit1 + unit2;
        }
        case 'image':
        case 'label':
        case 'spacer':
          return acc;
        case 'rate-scale': {
          const val = (liveFormData as Record<string, any>)[el.name];
          // Treat 0, null, undefined, "", false, or "NA" as not filled
          return acc + (val !== null && val !== undefined && val !== '' && val !== false && val !== 'NA' ? 1 : 0);
        }
        default: {
          const val = (liveFormData as Record<string, any>)[el.name];
          return acc + (val !== null && val !== undefined && val !== '' && val !== false ? 1 : 0);
        }
      }
    }, 0);

    return Math.min(100, Math.round((filledUnits / totalUnits) * 100));
  }, [flow.wizard, elements, liveFormData]);

  // Progress bar component
  const ThemedProgressBar = () => {
    if (flow.wizard || !formSettings.showProgressBar || !themeStyles.progressBar) return null;
    
    return (
      <div className="mb-6">
        <div className="flex justify-between items-center mb-2 text-sm font-medium text-[color:var(--tf-ink,#374151)]">
          <span>{formT.formProgress}</span>
          <span>{progressPercentage}%</span>
        </div>
        <div className={themeStyles.progressBar.container}>
          <div 
            className={themeStyles.progressBar.fill}
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </div>
    );
  };

  // Get background styles for page and form
  const getBackgroundStyles = () => {
    if (!selectedTheme.customColors) {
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

  const { pageStyle, formStyle } = getBackgroundStyles();

  // Inject custom color CSS when theme has custom colors
  useEffect(() => {
    if (selectedTheme?.customColors) {
      const customColors = selectedTheme.customColors;
      const styleId = 'custom-theme-colors-preview';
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
        .custom-theme-wrapper {
          font-family: ${fontFamilies[customColors.font]} !important;
        }
        .custom-theme-wrapper * {
          font-family: inherit !important;
        }
        .custom-theme-wrapper h1:first-child {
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
      `;
      
      return () => {
        // Cleanup on unmount
        if (existingStyle && existingStyle.parentNode) {
          existingStyle.parentNode.removeChild(existingStyle);
        }
      };
    }
  }, [selectedTheme?.customColors]);

  return (
    <div className="flex flex-col">
      {/* Preview */}
      <FormPreviewPage photo={backgroundPhoto} logo={logo.above}
        className={`rounded-[26px] p-3 sm:p-6 ${backgroundPhoto || !selectedTheme.customColors ? themeStyles.background : ''}`}
        style={!backgroundPhoto && selectedTheme.customColors ? pageStyle : undefined}
      >
        <div 
          className={`${themeStyles.container} ${selectedTheme.customColors ? 'custom-theme-wrapper' : ''}`}
          style={selectedTheme.customColors ? {
            ...formStyle,
            borderRadius: selectedTheme.customColors.borderRadius === 'none' ? '0px' :
                         selectedTheme.customColors.borderRadius === 'small' ? '0.375rem' :
                         selectedTheme.customColors.borderRadius === 'large' ? '1rem' :
                         selectedTheme.customColors.borderRadius === 'full' ? '1.5rem' : '0.75rem',
            boxShadow: selectedTheme.customColors.containerShadow === 'none' ? 'none' :
                      selectedTheme.customColors.containerShadow === 'small' ? '0 1px 2px 0 rgb(0 0 0 / 0.05)' :
                      selectedTheme.customColors.containerShadow === 'large' ? '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)' :
                      '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'
          } : {}}
        >
          <FormThemeHeading logo={logo.header} theme={selectedTheme} title={formTitle} description={formSettings.description}
            animationAutoplay={formSettings.animationAutoplay}
            showTitle={formSettings.showFormTitle} headerPhoto={headerPhoto} />

          <ThemedProgressBar />
          
          <form key={resetCount} className="space-y-4" onSubmit={handleFormSubmit}>
            {flow.wizard ? (
              <>
                <StepFields flow={flow}>
                  {/* Keep earlier controls mounted for Back and FormData. Disable
                      future steps so required fields cannot block Next. */}
                  {flow.steps.map((step, index) => (
                    <fieldset key={index} hidden={index !== flow.index} disabled={index > flow.index}
                      className="min-w-0 space-y-4">
                      {formRows(step, formSettings.compactMode).map(row => (
                        <div key={row[0].id} className={row.length === 2 ? 'grid md:grid-cols-2 gap-4 items-start' : undefined}>
                          {row.map(element => (
                            <div key={element.id}>
                              <CustomThemedForm theme={selectedTheme} element={element} onChange={handleFormChange} />
                              {missingField === element.id && <p role="alert" className="text-sm text-red-500">{formT.required}</p>}
                            </div>
                          ))}
                        </div>
                      ))}
                    </fieldset>
                  ))}
                </StepFields>
                <StepActions flow={flow} buttonClass={themeStyles.button}>
                  <button type="submit" className={themeStyles.button}>{formT.submit}</button>
                </StepActions>
                <button type="reset" className={themeStyles.button} onClick={handleFormReset}>{formT.reset}</button>
              </>
            ) : formRows(previewElements(elements, selectedTheme.id, formT), formSettings.compactMode).map(row => (
              <div key={row[0].id} className={row.length === 2 ? 'grid md:grid-cols-2 gap-4 items-start' : undefined}>
                {row.map(element => (
                  <CustomThemedForm
                    key={element.id}
                    theme={selectedTheme}
                    element={element as FormElement}
                    onChange={handleFormChange}
                    onReset={handleFormReset}
                  />
                ))}
              </div>
            ))}

            {formCategory === 'email-signup' && (
              <div className="tf-consent mt-4 p-4 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg">
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                  {formT.disclaimer}
                </p>
              </div>
            )}

            {elements.length === 0 && (
              <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                <div className="text-lg font-medium mb-2">No form elements</div>
                <div className="text-sm">Go back to the build step to add form elements</div>
              </div>
            )}


          </form>
          {onStickersChange
            ? <StickerEditor stickers={stickers ?? []} onChange={onStickersChange} />
            : <FormStickers stickers={stickers} />}
        </div>
      </FormPreviewPage>

      <SubmissionPreview
        open={showEmailPreview}
        onClose={() => setShowEmailPreview(false)}
        formTitle={formTitle}
        successMessage={formSettings.successMessage}
        successPromotionId={formSettings.successPromotionId}
        language={formSettings.language}
        themeId={selectedTheme.id}
        headerPhoto={headerPhoto}
        stickers={stickers}
        elements={elements}
        submission={submission}
      />
    </div>
  );
}
