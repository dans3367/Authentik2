import { FormLogoPicker, usePreviewLogo } from './form-logo-picker';
import { NotificationBell } from '@/components/ui/notification-bell';
import type { FormLayout, LayoutSettings } from '@shared/formLayout';
import { WizardOptionsMenu } from './form-layout-switch';
import { FormHeaderPicker, type HeaderChoice } from './form-header-picker';
import { StickerPicker } from './sticker-picker';
import { PhotoStyleActions } from './photo-style-actions';
import { formStyles, isFormStyle, isPhotoStyle, savedFormBackground, savedFormHeader } from '@shared/form-themes';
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
import { startingFields, useFormWizard } from '@/hooks/use-form-wizard';
import { AiFormPrompt, useAiForm } from './ai-form-prompt';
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
  Sparkles,
  Eye,
  Save,
  Info,
  Move,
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
  startWithAI?: boolean;
  initialLayout?: FormLayout;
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

export function FormWizard({ editMode = false, startWithAI = false, initialLayout, formData: existingFormData }: FormWizardProps) {
  const [aiMode, setAiMode] = useState(startWithAI);
  const { isInitialized, isAuthenticated, isLoading: authLoading } = useReduxAuth();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { t } = useTranslation();
  // Keep pending photos out of localStorage and the serialized theme.
  const [headerChoice, setHeaderChoice] = useState<HeaderChoice>();
  const headerPhoto = headerChoice === undefined ? savedFormHeader(existingFormData?.theme) : headerChoice ?? undefined;
  const [backgroundChoices, setBackgroundChoices] = useState<Record<string, HeaderChoice>>(() => {
    const saved = savedFormBackground(existingFormData?.theme);
    return saved ? { [saved.themeId]: saved } : {};
  });
  function changeBackground(id: string, choice: HeaderChoice) {
    setBackgroundChoices(current => ({ ...current, [id]: choice }));
    if (selectedTheme?.id === id && selectedTheme.customColors?.backgroundDesign) {
      customizeThemeColors({ ...selectedTheme.customColors, backgroundDesign: undefined });
    }
  }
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
    changeIcon,
    changeStickers,
    customizeThemeColors,
    completeWizard,
  } = useFormWizard(editMode ? existingFormData : undefined, newCategory, startWithAI, initialLayout);

  const { formData, selectedTheme, currentStep } = wizardState;
  const logo = usePreviewLogo(currentStep === 'preview', formData.settings?.logo);
  const { layout = 'traditional', wizardType, stepTransition } = formData.settings ?? {};
  const changeLayout = (changes: LayoutSettings) => {
    updateFormData(formData.title, formData.elements, { ...formData.settings, ...changes });
  };
  const ai = useAiForm(newCategory, chosenShopId || selectedShopId || undefined, { layout, wizardType, stepTransition }, data => {
    updateFormData(data.title, data.elements, {
      ...data.settings,
      logo: formData.settings?.logo,
      animationAutoplay: formData.settings?.animationAutoplay,
    }, [], data.category);
    scrollPositions.current.preview = 0;
    goToStep('preview');
    window.scrollTo(0, 0);
  });
  const busy = isSaving || ai.pending;
  const animationPlayback = {
    checked: formData.settings?.animationAutoplay !== false,
    disabled: busy,
    onCheckedChange: (animationAutoplay: boolean) =>
      updateFormData(formData.title, formData.elements, { ...formData.settings, animationAutoplay }),
  };
  const openEditor = () => {
    if (!ai.hasDraft) {
      updateFormData(wizardState.formData.title, startingFields(ai.category), undefined, [], ai.category);
    }
    setAiMode(false);
    goToStep('build');
  };

  const background = selectedTheme && isPhotoStyle(selectedTheme.id) ? backgroundChoices[selectedTheme.id] : undefined;
  const hasEmail = formData.elements.some(element => element.type === 'email-input');
  const style = { key: 'style', title: t('formBuilder.wizard.style'), icon: Palette } as const;
  const preview = { key: 'preview', title: t('formBuilder.wizard.preview'), icon: Eye } as const;
  const steps = aiMode
    ? [style, { key: 'describe', title: t('formBuilder.ai.describe'), icon: Sparkles }, preview] as const
    : [{ key: 'build', title: t('formBuilder.wizard.build'), icon: Blocks }, style, preview] as const;
  const current = steps.findIndex(step => step.key === currentStep);
  const category = aiMode && currentStep !== 'preview' ? ai.category : formData.category;
  const heading = aiMode && currentStep !== 'preview' ? t('formBuilder.ai.creator') : formData.title || t('formsPage.new');
  const hint = !aiMode && !hasEmail
    ? t('formBuilder.wizard.buildHint')
    : !selectedTheme && (editMode || currentStep === 'style')
      ? t('formBuilder.wizard.styleHint')
      : null;
  const canVisit = (index: number) => {
    if (aiMode) return index === 0 || (!!selectedTheme && (index === 1 || ai.hasDraft));
    return index <= current || (hasEmail && (index === 1 || !!selectedTheme));
  };

  const navigate = (index: number) => {
    if (busy || current === index || !canVisit(index)) return;
    ai.clearError();
    if (aiMode && steps[index].key === 'preview') ai.setCategory(formData.category);
    scrollPositions.current[wizardState.currentStep] = window.scrollY;
    goToStep(steps[index].key);
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      window.scrollTo(0, scrollPositions.current[wizardState.currentStep] ?? 0),
    );
    return () => cancelAnimationFrame(frame);
  }, [wizardState.currentStep]);

  const isDraft = editMode && existingFormData?.isActive === false;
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

    try {
      // Prepare form data for saving
      const formDataToSave = {
        ...(isDraft && { published: true }),
        title: wizardState.formData.title,
        description: wizardState.formData.settings?.description || '',
        category: wizardState.formData.category || 'intake',
        formData: JSON.stringify({
          elements: wizardState.formData.elements,
          settings: wizardState.formData.settings || {},
        }),
        theme: JSON.stringify({
          id: wizardState.selectedTheme.id,
          icon: wizardState.photoIcons?.[wizardState.selectedTheme.id],
          stickers: wizardState.stickers,
          backgroundFrame: background?.frame,
          headerFrame: selectedTheme?.id === 'modern' ? headerChoice?.frame : undefined,
          name: wizardState.selectedTheme.name,
          customColors: wizardState.selectedTheme.customColors || null,
        }),
        tags: wizardState.formData.tags || [],
        shopId: chosenShopId || selectedShopId || undefined,
      };

      const backgroundImage = background === null ? null : background?.source;
      const headerImage = selectedTheme?.id !== 'modern' ? undefined
        : headerChoice === null ? null : headerChoice?.source;

      // Make authenticated API call to create or update the form
      const url = editMode && existingFormData ? `/api/forms/${existingFormData.id}` : '/api/forms';
      const method = editMode && existingFormData ? 'PUT' : 'POST';
      const response = await apiRequest(method, url, { ...formDataToSave, headerImage, backgroundImage });
      const result = await response.json();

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
              onClick={() => setLocation('/forms/add')}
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
            <h1 title={heading}>{heading}</h1>
            <div className="fw-meta">
              {editMode && (
                <span className="fw-status" data-active={existingFormData?.isActive}>
                  {t(existingFormData?.isActive ? 'formsPage.active' : 'formsPage.draft')}
                </span>
              )}
              <span>{t(`formsPage.${category}`)}</span>
              {aiMode && currentStep !== 'preview'
                ? <span>{t('formBuilder.wizard.stepOf', { current: current + 1, total: steps.length })}</span>
                : <span>{t('formsPage.fields', { count: formData.elements.length })}</span>}
            </div>
          </div>
        </div>
        <nav aria-label={t(aiMode ? 'formBuilder.ai.creator' : 'formBuilder.ai.manual')}>
          {steps.map(({ key, title, icon: Icon }, index) => (
            <button
              key={key}
              aria-current={current === index ? 'step' : undefined}
              className={current === index ? 'is-current' : undefined}
              disabled={busy || !canVisit(index)}
              onClick={() => navigate(index)}
            >
              {index < current ? <Check size={16} /> : <Icon size={16} />}
              {title}
            </button>
          ))}
        </nav>
        <div className="fw-actions">
          <NotificationBell />
          {!editMode && current > 0 && (
            <button className="nl-btn" disabled={busy} onClick={() => navigate(current - 1)}>
              <ArrowLeft size={16} />
              {t('formBuilder.wizard.previous', 'Previous')}
            </button>
          )}
          {editMode || current === 2 ? (
            <button className="nl-btn nl-primary" disabled={busy || !!hint} onClick={handleSave}>
              {isSaving ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
              {isSaving ? t('formBuilder.wizard.saving', 'Saving…') : isDraft ? t('formBuilder.wizard.publish', 'Save and publish') : t('formBuilder.wizard.save', 'Save form')}
            </button>
          ) : currentStep === 'describe' && !ai.hasDraft ? null : (
            <button
              className="nl-btn nl-primary"
              disabled={busy || !canVisit(current + 1)}
              onClick={() => navigate(current + 1)}
            >
              {t(currentStep === 'describe' ? 'formBuilder.ai.returnPreview' : 'formBuilder.wizard.next')} <ArrowRight size={17} />
            </button>
          )}
        </div>
      </header>
      {/* The style step has its own prompt to pick a theme. */}
      {hint && (currentStep !== 'style' || (!aiMode && !hasEmail)) && (
        <p className="fw-hint" role="status">
          <Info size={16} />
          {hint}
        </p>
      )}
      {(currentStep === 'preview' || currentStep === 'describe') && selectedTheme && (
        <div className="fw-theme-bar">
          <span
            className={`fw-swatch ${selectedTheme.preview}`}
            style={isFormStyle(selectedTheme.id) ? { background: formStyles[selectedTheme.id].swatch } : undefined}
          />
          {selectedTheme.name}
          {currentStep === 'preview' && (
            <>
              {aiMode && layout === 'wizard' && (
                <WizardOptionsMenu settings={{ wizardType, stepTransition }} onChange={changeLayout} disabled={busy} />
              )}
              {selectedTheme.id === 'modern' && <FormHeaderPicker photo={headerPhoto} onChange={setHeaderChoice} />}
              {isPhotoStyle(selectedTheme.id) && (
                <PhotoStyleActions id={selectedTheme.id} photo={background} icon={wizardState.photoIcons?.[selectedTheme.id]}
                  onBackgroundChange={changeBackground} onIconChange={changeIcon} />
              )}
              <FormLogoPicker preview={logo} settings={formData.settings?.logo} disabled={busy}
                onChange={value => updateFormData(formData.title, formData.elements, { ...formData.settings, logo: value })} />
              <StickerPicker stickers={wizardState.stickers} onChange={changeStickers} />
              <ColorCustomizer theme={selectedTheme} title={formData.title} description={formData.settings?.description}
                background={background ?? undefined} headerPhoto={selectedTheme.id === 'modern' ? headerPhoto : undefined}
                playback={animationPlayback} showProgress={formData.settings?.showProgressBar} onColorsChange={customizeThemeColors} />
            </>
          )}
        </div>
      )}
      {currentStep === 'preview' && !!wizardState.stickers?.length && (
        <p className="fw-sticker-hint"><Move aria-hidden size={14} />{t('formBuilder.stickerPicker.arrange')}</p>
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
            animationAutoplay={animationPlayback.checked}
            headerPhoto={headerPhoto}
            stickers={wizardState.stickers}
            backgrounds={backgroundChoices}
            selectedTheme={wizardState.selectedTheme}
            onSelectTheme={selectTheme}
          />
        )}

        {currentStep === 'describe' && (
          <div className="fw-desk fw-ai-desk">
            <AiFormPrompt ai={ai} disabled={busy} onLayoutChange={changeLayout} onEdit={openEditor} />
          </div>
        )}
        {currentStep === 'preview' && (
          <div className={aiMode ? 'fw-ai-review' : undefined} key={formData.elements[0]?.id}>
            {aiMode && <AiFormPrompt ai={ai} revising disabled={busy} onLayoutChange={changeLayout} onEdit={openEditor} />}
            <PreviewStep
              key={layout}
              logo={logo}
              formTitle={wizardState.formData.title}
              backgroundPhoto={background ?? undefined}
              headerPhoto={selectedTheme?.id === 'modern' ? headerPhoto : undefined}
              stickers={wizardState.stickers}
              onStickersChange={changeStickers}
              elements={wizardState.formData.elements}
              selectedTheme={wizardState.selectedTheme}
              formSettings={wizardState.formData.settings}
              formCategory={wizardState.formData.category}
            />
          </div>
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
