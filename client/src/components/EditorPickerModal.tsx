import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useLanguage } from "@/hooks/useLanguage";
import { useAppSelector, useAppDispatch } from "@/store";
import { setSelectedShop } from "@/store/shopSlice";
import { apiRequest } from "@/lib/queryClient";
import { PenTool, Sparkles, ArrowRight, Store, ArrowLeft, Wand2, PanelsTopLeft, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AINewsletterWizardModal } from "@/components/AINewsletterWizardModal";
import { DEFAULT_NEWSLETTER_EDITOR, resolveNewsletterEditor, type NewsletterEditorType } from "@shared/newsletterEditors";

interface Shop {
  id: string;
  name: string;
  status: string;
}

interface EditorPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  createBasePath?: string;
}

export function EditorPickerModal({ open, onOpenChange, createBasePath = '/newsletter/create' }: EditorPickerModalProps) {
  const [, setLocation] = useLocation();
  const { t } = useLanguage();
  const dispatch = useAppDispatch();
  const selectedShopId = useAppSelector((state) => state.shop.selectedShopId);

  // Fetch shops to determine if we need the shop selection step
  const { data: shopsData } = useQuery({
    queryKey: ["/api/shops", { limit: 100 }],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/shops?limit=100");
      return response.json();
    },
    enabled: open,
  });

  const shops: Shop[] = shopsData?.shops || [];
  const needsShopSelection = selectedShopId === null && shops.length > 1;

  // Step: 'shop' | 'editor'
  const [step, setStep] = useState<'shop' | 'editor'>('editor');
  const [selectedShopForCreate, setSelectedShopForCreate] = useState<string | null>(null);

  // Reset step when modal opens/closes
  useEffect(() => {
    if (open) {
      setStep(needsShopSelection ? 'shop' : 'editor');
      setSelectedShopForCreate(null);
    }
  }, [open, needsShopSelection]);

  // Fetch blog design to get the user's preferred editor type
  const { data: blogDesignData } = useQuery<{ newsletterEditorType?: string }>({
    queryKey: ["/api/blog-design"],
    queryFn: async () => {
      const response = await fetch('/api/blog-design', { credentials: 'include' });
      if (!response.ok) return { newsletterEditorType: DEFAULT_NEWSLETTER_EDITOR };
      return response.json();
    },
  });

  const preferredEditor = resolveNewsletterEditor(blogDesignData?.newsletterEditorType);
  const [selected, setSelected] = useState<NewsletterEditorType | 'v3' | 'ai-notion'>(preferredEditor);
  const [aiWizardOpen, setAiWizardOpen] = useState(false);

  // Sync selection when preference loads
  useEffect(() => {
    setSelected(preferredEditor);
  }, [preferredEditor]);

  const handleShopContinue = () => {
    if (selectedShopForCreate) {
      dispatch(setSelectedShop(selectedShopForCreate));
      setStep('editor');
    }
  };

  const handleContinue = () => {
    if (selected === 'ai-notion') {
      onOpenChange(false);
      setAiWizardOpen(true);
      return;
    }
    onOpenChange(false);
    setLocation(`${createBasePath}?editor=${selected}`);
  };

  const aiShopId = selectedShopId ?? selectedShopForCreate ?? null;

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)_auto] p-0 gap-0 overflow-hidden">
        {step === 'shop' ? (
          <>
            <DialogHeader className="px-6 pt-6 pb-2">
              <DialogTitle className="text-xl font-bold">
                {t("newsletter.shopPicker.title", "Select a Shop")}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {t("newsletter.shopPicker.description", "Choose which shop this item belongs to before continuing.")}
              </DialogDescription>
            </DialogHeader>

            <div className="px-6 py-4 space-y-2 max-h-[360px] overflow-y-auto">
              {shops.filter((s) => s.status === 'active').map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => setSelectedShopForCreate(shop.id)}
                  className={`relative w-full flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all text-left ${
                    selectedShopForCreate === shop.id
                      ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20 shadow-md ring-1 ring-blue-500/20'
                      : 'border-border bg-background hover:border-muted-foreground/30 hover:bg-muted/50'
                  }`}
                >
                  <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${
                    selectedShopForCreate === shop.id
                      ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400'
                      : 'bg-muted text-muted-foreground'
                  }`}>
                    <Store className="w-5 h-5" />
                  </div>
                  <span className="font-medium text-sm flex-1">{shop.name}</span>
                  {selectedShopForCreate === shop.id && (
                    <div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0">
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  )}
                </button>
              ))}
            </div>

            <div className="px-6 pb-6 pt-2 flex justify-end gap-3">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {t("common.cancel", "Cancel")}
              </Button>
              <Button onClick={handleShopContinue} disabled={!selectedShopForCreate} className="gap-2">
                {t("common.next", "Next")}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </>
        ) : (
          <>
            <DialogHeader className="px-6 pt-6 pb-2">
              <DialogTitle className="text-xl font-bold">
                {t("newsletter.editorPicker.title", "Choose Your Editor")}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                {t("newsletter.editorPicker.description", "Select which editor you'd like to use for this newsletter. You can change the default in Management > Blog Design.")}
              </DialogDescription>
            </DialogHeader>

            <div className="px-6 py-4 space-y-3 overflow-y-auto">
              {([
                {
                  version: "v3", label: t("newsletter.editorPicker.v3", "Editor v3"),
                  badge: t("newsletter.editorPicker.experimental", "Experimental"),
                  description: t("newsletter.editorPicker.v3Desc", "Ask AI to change any part of the newsletter, from list markers to the entire layout."),
                },
                {
                  version: "v2", label: t("newsletter.editorPicker.v2", "Editor v2"),
                  badge: preferredEditor === 'v2' ? t("newsletter.editorPicker.default", "Default") : t("newsletter.editorPicker.new", "New"),
                  description: t("newsletter.editorPicker.v2Desc", "Describe an idea. AI writes the whole newsletter, then you type any changes you want."),
                },
              ] as const).map(({ version, label, badge, description }) => (
                <button
                  type="button"
                  key={version}
                  data-testid={`editor-picker-${version}`}
                  aria-pressed={selected === version}
                  onClick={() => setSelected(version)}
                  className={`relative w-full flex items-start gap-4 p-4 rounded-xl border-2 transition-all text-left ${
                    selected === version
                      ? 'border-purple-500 bg-purple-50/50 dark:bg-purple-950/20 shadow-md ring-1 ring-purple-500/20'
                      : 'border-border bg-background hover:border-muted-foreground/30 hover:bg-muted/50'
                  }`}
                >
                  <span className="shrink-0 w-11 h-11 rounded-lg flex items-center justify-center bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-300">
                    <Sparkles size={20} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{label}</span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                        {badge}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {description}
                    </p>
                  </div>
                  {selected === version && <Check className="absolute top-3 right-3 w-5 h-5 rounded-full bg-purple-500 p-1 text-white" />}
                </button>
              ))}

              <button
                type="button"
                data-testid="editor-picker-v1"
                aria-pressed={selected === 'v1'}
                onClick={() => setSelected('v1')}
                className={`relative w-full flex items-start gap-4 p-4 rounded-xl border-2 transition-all text-left ${
                  selected === 'v1'
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 shadow-md ring-1 ring-indigo-500/20'
                    : 'border-border bg-background hover:border-muted-foreground/30 hover:bg-muted/50'
                }`}
              >
                <span className="shrink-0 w-11 h-11 rounded-lg flex items-center justify-center bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
                  <PanelsTopLeft size={20} />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{t("newsletter.editorPicker.v1", "Editor v1")}</span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                      {preferredEditor === 'v1' ? t("newsletter.editorPicker.default", "Default") : t("newsletter.editorPicker.new", "New")}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {t("newsletter.editorPicker.v1Desc", "Drag blocks into place, edit text directly and ask AI to update your newsletter.")}
                  </p>
                </div>
                {selected === 'v1' && <Check className="absolute top-3 right-3 w-5 h-5 rounded-full bg-indigo-500 p-1 text-white" />}
              </button>

              {/* Notion-like (TipTap) */}
              <button
                type="button"
                onClick={() => setSelected('notion')}
                className={`relative w-full flex items-start gap-4 p-4 rounded-xl border-2 transition-all text-left ${
                  selected === 'notion'
                    ? 'border-violet-500 bg-violet-50/50 dark:bg-violet-950/20 shadow-md ring-1 ring-violet-500/20'
                    : 'border-border bg-background hover:border-muted-foreground/30 hover:bg-muted/50'
                }`}
              >
                <div className={`flex-shrink-0 w-11 h-11 rounded-lg flex items-center justify-center ${
                  selected === 'notion'
                    ? 'bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  <PenTool className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">
                      {t("newsletter.editorPicker.notion", "Notion-like Editor")}
                    </span>
                    {preferredEditor === 'notion' && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400">
                        {t("newsletter.editorPicker.default", "Default")}
                      </span>
                    )}
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                      <Sparkles className="w-2.5 h-2.5" />
                      {t("newsletter.editorPicker.new", "New")}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {t("newsletter.editorPicker.notionDesc", "Clean writing experience with slash commands and inline formatting. Perfect for content-focused newsletters.")}
                  </p>
                </div>
                {selected === 'notion' && (
                  <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-violet-500 flex items-center justify-center">
                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                )}
              </button>

              {/* Create with AI (opens in the Notion-like editor) */}
              <button
                type="button"
                onClick={() => setSelected('ai-notion')}
                className={`relative w-full flex items-start gap-4 p-4 rounded-xl border-2 transition-all text-left ${
                  selected === 'ai-notion'
                    ? 'border-fuchsia-500 bg-fuchsia-50/50 dark:bg-fuchsia-950/20 shadow-md ring-1 ring-fuchsia-500/20'
                    : 'border-border bg-background hover:border-muted-foreground/30 hover:bg-muted/50'
                }`}
              >
                <div className={`flex-shrink-0 w-11 h-11 rounded-lg flex items-center justify-center ${
                  selected === 'ai-notion'
                    ? 'bg-fuchsia-100 dark:bg-fuchsia-900/40 text-fuchsia-600 dark:text-fuchsia-400'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  <Wand2 className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">
                      {t("newsletter.editorPicker.aiNotion", "Create with AI")}
                    </span>
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-fuchsia-100 dark:bg-fuchsia-900/40 text-fuchsia-600 dark:text-fuchsia-400 flex items-center gap-0.5">
                      <Sparkles className="w-2.5 h-2.5" />
                      {t("newsletter.editorPicker.beta", "Beta")}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {t("newsletter.editorPicker.aiNotionDesc", "Describe your topic and let AI draft the newsletter and suggest images. Continue editing in the Notion-like editor.")}
                  </p>
                </div>
                {selected === 'ai-notion' && (
                  <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-fuchsia-500 flex items-center justify-center">
                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                )}
              </button>
            </div>

            <div className="px-6 pb-6 pt-2 flex justify-end gap-3">
              {needsShopSelection && (
                <Button variant="ghost" onClick={() => setStep('shop')} className="mr-auto gap-2">
                  <ArrowLeft className="w-4 h-4" />
                  {t("common.back", "Back")}
                </Button>
              )}
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {t("common.cancel", "Cancel")}
              </Button>
              <Button onClick={handleContinue} className="gap-2">
                {t("newsletter.editorPicker.continue", "Continue")}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
    <AINewsletterWizardModal
      open={aiWizardOpen}
      onOpenChange={setAiWizardOpen}
      shopId={aiShopId}
      createBasePath={createBasePath}
    />
    </>
  );
}
