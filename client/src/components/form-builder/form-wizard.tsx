import type { HeaderChoice } from './form-header-picker';
import { formStyles, isFormStyle, savedFormHeader } from '@shared/form-themes';
import { ColorCustomizer } from './color-customizer';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import '@/pages/forms.css';
import './form-wizard.css';
import { useFormWizard } from '@/hooks/use-form-wizard';
import { BuildStep } from './wizard-steps/build-step';
import { StyleStep } from './wizard-steps/style-step';
import { PreviewStep } from './wizard-steps/preview-step';
import { FormQRCode } from './form-qr-code';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Store,
  Blocks,
  Palette,
  Eye,
  Save,
  Info,
} from 'lucide-react';
import { useReduxAuth } from '@/hooks/useReduxAuth';
import { useAppSelector } from '@/store';
import { useLocation } from 'wouter';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

interface FormWizardProps {
  editMode?: boolean;
  formData?: {
    id: string;
    title: string;
    description: string;
    category?: string;
    formData: string;
    theme: string;
    isActive: boolean;
    responseCount: number;
    createdAt: string;
    updatedAt: string;
  };
}

export function FormWizard({ editMode = false, formData: existingFormData }: FormWizardProps) {
  const { isInitialized, isAuthenticated, isLoading: authLoading } = useReduxAuth();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { t } = useTranslation();
  // Keep pending photos out of localStorage and the serialized theme.
  const [headerChoice, setHeaderChoice] = useState<HeaderChoice>();
  const headerPhoto = headerChoice === undefined ? savedFormHeader(existingFormData?.theme) : headerChoice ?? undefined;
  const [isSaving, setIsSaving] = useState(false);
  const [createdFormData, setCreatedFormData] = useState<{ id: string; title: string } | null>(null);
  const scrollPositions = useRef<Record<string, number>>({});

  // Support retrieving shopId from URL query parameter or fallback to selection modal
  const params = new URLSearchParams(window.location.search);
  const queryShopId = params.get('shopId');
  // The forms library passes the type it was showing.
  const queryCategory = params.get('category');
  const newCategory = queryCategory === 'survey' || queryCategory === 'email-signup' ? queryCategory : 'intake';
  const [chosenShopId, setChosenShopId] = useState<string | null>(queryShopId || null);
  const [shopPickerOpen, setShopPickerOpen] = useState(false);
  const [shopPickerSelection, setShopPickerSelection] = useState<string | null>(null);

  const requireShopSelection = !editMode && !selectedShopId && !chosenShopId;
  const { data: shopsData, isSuccess: shopsLoaded } = useQuery<{ shops: Array<{ id: string; name: string; status: string }> }>({
    queryKey: ['/api/shops', { limit: 100 }],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/shops?limit=100');
      return response.json();
    },
    enabled: isInitialized && isAuthenticated && !authLoading && requireShopSelection,
    staleTime: 5 * 60 * 1000,
  });
  const activeShops = (shopsData?.shops || []).filter((shop) => shop.status === 'active');
  const onlyShopId = activeShops.length === 1 ? activeShops[0].id : null;

  // Ask for a shop only when there is a real choice, as the forms page does.
  // With one shop use it; with none (or a plan without shops, where the list
  // request is refused) the server falls back to the tenant's default shop.
  useEffect(() => {
    if (!requireShopSelection || !shopsLoaded) return;
    if (onlyShopId) setChosenShopId(onlyShopId);
    else if (activeShops.length > 1) setShopPickerOpen(true);
  }, [requireShopSelection, shopsLoaded, onlyShopId, activeShops.length]);

  const {
    wizardState,
    themes,
    goToStep,
    updateFormData,
    selectTheme,
    customizeThemeColors,
    resetThemeColors,
    completeWizard,
    resetWizard,
    checkStorageState,
  } = useFormWizard(editMode ? existingFormData : undefined, newCategory);

  const canProceedToStyle = wizardState.formData.elements.some((element) => element.type === 'email-input');
  const canProceedToPreview = wizardState.selectedTheme !== null;

  const steps = [
    { key: 'build', title: t('formBuilder.wizard.build', 'Build'), icon: Blocks },
    { key: 'style', title: t('formBuilder.wizard.style', 'Style'), icon: Palette },
    { key: 'preview', title: t('formBuilder.wizard.preview', 'Preview'), icon: Eye },
  ] as const;
  const current = steps.findIndex((step) => step.key === wizardState.currentStep);
  const { formData, selectedTheme } = wizardState;
  const category =
    formData.category === 'survey' || formData.category === 'email-signup' ? formData.category : 'intake';
  // What still blocks saving. A new form only hears about the theme once it reaches that step.
  const hint = !canProceedToStyle
    ? t('formBuilder.wizard.buildHint')
    : !canProceedToPreview && (editMode || current === 1)
      ? t('formBuilder.wizard.styleHint')
      : null;
  const canVisit = (index: number) =>
    index <= current || (canProceedToStyle && (index === 1 || canProceedToPreview));

  const navigate = (index: number) => {
    if (isSaving || current === index || !canVisit(index)) return;
    scrollPositions.current[wizardState.currentStep] = window.scrollY;
    goToStep(steps[index].key);
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      window.scrollTo(0, scrollPositions.current[wizardState.currentStep] ?? 0),
    );
    return () => cancelAnimationFrame(frame);
  }, [wizardState.currentStep]);

  const handleSave = async () => {
    if (!wizardState.selectedTheme) {
      toast({
        title: 'Error',
        description: 'No theme selected. Please go back to step 2 and select a theme.',
        variant: 'destructive',
      });
      return;
    }

    if (wizardState.formData.elements.length === 0) {
      toast({
        title: 'Error',
        description: 'Cannot save an empty form. Please add some form elements.',
        variant: 'destructive',
      });
      return;
    }

    setIsSaving(true);

    // Check storage state before saving
    console.log('📝 Before saving form:');
    checkStorageState();

    try {
      // Prepare form data for saving
      const formDataToSave = {
        title: wizardState.formData.title,
        description: wizardState.formData.settings?.description || '',
        category: wizardState.formData.category || 'intake',
        formData: JSON.stringify({
          elements: wizardState.formData.elements,
          settings: wizardState.formData.settings || {},
        }),
        theme: JSON.stringify({
          id: wizardState.selectedTheme.id,
          headerFrame: selectedTheme?.id === 'modern' ? headerChoice?.frame : undefined,
          name: wizardState.selectedTheme.name,
          customColors: wizardState.selectedTheme.customColors || null,
        }),
        tags: wizardState.formData.tags || [],
        shopId: chosenShopId || selectedShopId || undefined,
      };

      const headerImage = selectedTheme?.id !== 'modern' ? undefined
        : headerChoice === null ? null : headerChoice?.source;

      // Make authenticated API call to create or update the form
      const url = editMode && existingFormData ? `/api/forms/${existingFormData.id}` : '/api/forms';
      const method = editMode && existingFormData ? 'PUT' : 'POST';
      const response = await apiRequest(method, url, { ...formDataToSave, headerImage });
      const result = await response.json();

      console.log(`Form ${editMode ? 'updated' : 'created'} successfully:`, result);

      // Invalidate the forms cache to refresh the forms list
      queryClient.invalidateQueries({ queryKey: ['/api/forms'] });
      queryClient.invalidateQueries({ queryKey: ['/api/forms', selectedShopId] });
      if (editMode && existingFormData) {
        queryClient.invalidateQueries({ queryKey: ['/api/forms', existingFormData.id] });
      }

      // Extract form ID from response
      const formId = editMode && existingFormData ? existingFormData.id : result?.id;

      if (!formId) {
        throw new Error('Failed to get form ID from server response');
      }

      // Set created form data and show success dialog
      setCreatedFormData({
        id: formId,
        title: wizardState.formData.title,
      });

      // Clear the form data from storage and reset wizard state (only for new forms)
      if (!editMode) {
        console.log('🧹 Clearing form wizard data from storage...');
        resetWizard();
        console.log('✅ Form wizard data cleared from storage');

        // Verify storage is cleared
        console.log('🔍 After clearing storage:');
        checkStorageState();
      }

      // Complete the wizard and show success dialog
      completeWizard();
    } catch (error: any) {
      console.error('Error saving form:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to save form. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (wizardState.isComplete) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center py-12 px-4">
        <div className="fw-panel w-full max-w-2xl p-6 sm:p-10">
          <div className="text-center mb-10">
            <div className="w-16 h-16 bg-[var(--green)] rounded-full flex items-center justify-center mx-auto mb-6">
              <Check className="w-8 h-8" />
            </div>
            <h2 className="text-3xl font-bold text-stone-900 dark:text-stone-100 mb-3 tracking-tight">
              {editMode ? 'Form Updated' : 'Form Created'}
            </h2>
            <p className="text-base text-stone-500 dark:text-stone-400">
              {editMode
                ? `Your form is updated and ready to receive responses.`
                : `Your form has been saved and is ready to go.`}
            </p>
          </div>

          {createdFormData && (
            <div className="border-t border-stone-200 dark:border-neutral-800 pt-8 mb-8">
              <div className="text-center mb-6">
                <h3 className="text-lg font-semibold text-stone-800 dark:text-stone-200">Share Your Form</h3>
                <p className="text-stone-500 dark:text-stone-400 mt-1 text-sm">
                  Use the QR code below or share the direct URL to collect responses
                </p>
              </div>
              <FormQRCode formId={createdFormData.id} formTitle={createdFormData.title} />
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-8 border-t border-stone-200 dark:border-neutral-800">
            <button className="nl-btn" onClick={() => setLocation('/forms')}>
              Return to Forms
            </button>
            <button
              className="nl-btn nl-primary"
              onClick={() => (editMode ? setLocation('/forms/add') : resetWizard())}
            >
              Create Another Form
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fw-page nl-width">
      <header className="fw-header nl-header">
        <div className="fw-title">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button
              className="fw-exit"
              data-testid="button-exit-editor"
              aria-label={t('navigation.forms')}
              title={t('navigation.forms')}
              disabled={isSaving}
            >
              <ArrowLeft size={18} />
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent className="forms-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle>Exit Editor?</AlertDialogTitle>
              <AlertDialogDescription>Any unsaved changes will be lost.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('common.cancel', 'Cancel')}</AlertDialogCancel>
              <AlertDialogAction onClick={() => setLocation('/forms')}>Exit</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
          <div className="min-w-0">
            <h1 title={formData.title}>{formData.title || t('formsPage.new')}</h1>
            <div className="fw-meta">
              {editMode && (
                <span className="fw-status" data-active={existingFormData?.isActive}>
                  {t(existingFormData?.isActive ? 'formsPage.active' : 'formsPage.draft')}
                </span>
              )}
              <span>{t(`formsPage.${category}`)}</span>
              <span>{t('formsPage.fields', { count: formData.elements.length })}</span>
            </div>
          </div>
        </div>
        <nav aria-label="Form editor">
          {steps.map(({ key, title, icon: Icon }, index) => (
            <button
              key={key}
              aria-current={current === index ? 'step' : undefined}
              className={current === index ? 'is-current' : undefined}
              disabled={isSaving || !canVisit(index)}
              onClick={() => navigate(index)}
            >
              {index < current ? <Check size={16} /> : <Icon size={16} />}
              {title}
            </button>
          ))}
        </nav>
        <div className="fw-actions">
          {!editMode && current > 0 && (
            <button className="nl-btn" disabled={isSaving} onClick={() => navigate(current - 1)}>
              <ArrowLeft size={16} />
              {t('formBuilder.wizard.previous', 'Previous')}
            </button>
          )}
          {editMode || current === 2 ? (
            <button className="nl-btn nl-primary" disabled={isSaving || !!hint} onClick={handleSave}>
              {isSaving ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
              {isSaving ? t('formBuilder.wizard.saving', 'Saving…') : t('formBuilder.wizard.save', 'Save form')}
            </button>
          ) : (
            <button
              className="nl-btn nl-primary"
              disabled={!canVisit(current + 1)}
              onClick={() => navigate(current + 1)}
            >
              {t('formBuilder.wizard.next', 'Next')} <ArrowRight size={17} />
            </button>
          )}
        </div>
      </header>
      {hint && (
        <p className="fw-hint" role="status">
          <Info size={16} />
          {hint}
        </p>
      )}
      {current === 2 && selectedTheme && (
        <div className="fw-theme-bar">
          <span
            className={`fw-swatch ${selectedTheme.preview}`}
            style={isFormStyle(selectedTheme.id) ? { background: formStyles[selectedTheme.id].swatch } : undefined}
          />
          {selectedTheme.name}
          <ColorCustomizer
            theme={selectedTheme}
            onColorsChange={customizeThemeColors}
            onResetColors={resetThemeColors}
          />
        </div>
      )}
      <div>
        {wizardState.currentStep === 'build' && (
          <BuildStep
            onDataChange={updateFormData}
            initialTitle={wizardState.formData.title}
            initialElements={wizardState.formData.elements}
            initialSettings={wizardState.formData.settings}
            initialTags={wizardState.formData.tags}
            initialCategory={wizardState.formData.category}
            isEditMode={editMode}
          />
        )}

        {wizardState.currentStep === 'style' && (
          <StyleStep
            themes={themes}
            headerPhoto={headerPhoto}
            onHeaderChange={setHeaderChoice}
            selectedTheme={wizardState.selectedTheme}
            onSelectTheme={selectTheme}
            onCustomizeColors={customizeThemeColors}
            onResetColors={resetThemeColors}
          />
        )}

        {wizardState.currentStep === 'preview' && (
          <PreviewStep
            formTitle={wizardState.formData.title}
            headerPhoto={selectedTheme?.id === 'modern' ? headerPhoto : undefined}
            elements={wizardState.formData.elements}
            selectedTheme={wizardState.selectedTheme}
            formSettings={wizardState.formData.settings}
            formCategory={wizardState.formData.category}
          />
        )}
      </div>
      {/* ──────── SHOP PICKER DIALOG FALLBACK ──────── */}
      <Dialog
        open={shopPickerOpen}
        onOpenChange={(open) => {
          setShopPickerOpen(open);
          if (!open && !chosenShopId) {
            // If they close the picker without selecting a shop, send them back to /forms
            setLocation('/forms');
          }
        }}
      >
        <DialogContent className="forms-dialog">
          <DialogHeader>
            <DialogTitle>{t('formsPage.chooseShop')}</DialogTitle>
            <DialogDescription>{t('formsPage.chooseShopHint')}</DialogDescription>
          </DialogHeader>
          <div className="forms-shops">
            {activeShops.map((shop) => (
              <button
                key={shop.id}
                type="button"
                onClick={() => setShopPickerSelection(shop.id)}
                aria-pressed={shopPickerSelection === shop.id}
              >
                <Store size={17} />
                {shop.name}
                {shopPickerSelection === shop.id && <Check size={16} className="ml-auto" />}
              </button>
            ))}
          </div>
          <div className="forms-buttons">
            <button onClick={() => setLocation('/forms')}>{t('common.cancel')}</button>
            <button
              disabled={!shopPickerSelection}
              onClick={() => {
                setChosenShopId(shopPickerSelection);
                setShopPickerOpen(false);
              }}
            >
              {t('common.next')} <ArrowRight size={16} />
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
