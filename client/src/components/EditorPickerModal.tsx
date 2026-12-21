import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useLanguage } from "@/hooks/useLanguage";
import { useAppSelector, useAppDispatch } from "@/store";
import { setSelectedShop } from "@/store/shopSlice";
import { apiRequest } from "@/lib/queryClient";
import { Sparkles, ArrowRight, Store, ArrowUpRight, PanelsTopLeft } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface Shop {
  id: string;
  name: string;
  status: string;
  language?: string | null;
}

interface EditorPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  createBasePath?: string;
}

export function EditorPickerModal({ open, onOpenChange, createBasePath = '/newsletter/create' }: EditorPickerModalProps) {
  const [, setLocation] = useLocation();
  const { t, currentLanguage } = useLanguage();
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
  const languages = new Intl.DisplayNames(currentLanguage, { type: "language" });
  const editorShop = selectedShopId ? shops.find(shop => shop.id === selectedShopId) : shops.length === 1 ? shops[0] : undefined;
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

  const handleShopContinue = () => {
    if (selectedShopForCreate) {
      dispatch(setSelectedShop(selectedShopForCreate));
      setStep('editor');
    }
  };

  const openEditor = (version: "v1" | "v3") => {
    onOpenChange(false);
    setLocation(`${createBasePath}?editor=${version}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-h-[92dvh] gap-0 overflow-hidden p-0 ${
        step === 'shop'
          ? 'grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-[520px]'
          : 'w-[calc(100%-1rem)] max-w-[640px] grid-rows-[auto_minmax(0,1fr)] rounded-2xl sm:rounded-2xl'
      }`}>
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
                  {shop.language && <span className="text-xs text-muted-foreground">{languages.of(shop.language)}</span>}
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
            <DialogHeader className="px-10 pt-6 sm:pt-8 sm:text-center">
              <DialogTitle className="text-xl font-bold sm:text-2xl">
                {t("newsletter.editorPicker.title", "Choose Your Editor")}
              </DialogTitle>
              <DialogDescription className={editorShop?.language ? "text-sm text-muted-foreground" : "sr-only"}>
                {editorShop?.language
                  ? `${editorShop.name} · ${languages.of(editorShop.language)}`
                  : t("newsletter.editorPicker.description", "Choose how to create your email.")}
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-2.5 overflow-y-auto px-3 pb-3 pt-5 sm:gap-4 sm:p-6">
              {([
                {
                  version: "v1",
                  label: t("newsletter.editorPicker.v1", "Manual Editor"),
                  description: t("newsletter.editorPicker.v1Desc", "Drag and drop blocks, then edit text in place."),
                  Icon: PanelsTopLeft,
                  colors: "border-neutral-200 bg-white text-black hover:border-neutral-500",
                },
                {
                  version: "v3",
                  label: t("newsletter.editorPicker.v3", "AI Editor"),
                  description: t("newsletter.editorPicker.v3Desc", "Describe your idea. AI writes and designs the email."),
                  Icon: Sparkles,
                  colors: "border-neutral-900 bg-neutral-900 text-white hover:bg-black dark:border-neutral-600",
                },
              ] as const).map(({ version, label, description, Icon, colors }) => (
                <button
                  key={version}
                  type="button"
                  data-testid={`editor-picker-${version}`}
                  onClick={() => openEditor(version)}
                  className={`group relative flex flex-col items-center rounded-2xl border px-2 pb-6 pt-12 text-center transition hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground motion-safe:hover:-translate-y-0.5 sm:px-6 sm:pb-9 sm:pt-14 ${colors}`}
                >
                  <Icon className="mb-4 h-10 w-10 sm:mb-5 sm:h-14 sm:w-14" strokeWidth={1.5} aria-hidden="true" />
                  <span className="text-base font-semibold tracking-tight sm:text-xl">{label}</span>
                  <span className="absolute left-3 top-3 rounded-full border border-current px-2 text-xs font-medium opacity-70 sm:left-4 sm:top-4">
                    {version}
                  </span>
                  <span className="mt-2 max-w-[13rem] text-pretty text-xs leading-relaxed opacity-75 sm:text-sm">
                    {description}
                  </span>
                  <ArrowUpRight
                    className="absolute right-3 top-3 h-5 w-5 opacity-60 transition group-hover:opacity-100 sm:right-4 sm:top-4"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
