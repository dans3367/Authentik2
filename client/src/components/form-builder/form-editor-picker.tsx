import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { formLayouts, type FormLayout } from '@shared/formLayout';
import { useTranslation } from 'react-i18next';
import { EditorChoices } from '@/components/EditorChoices';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export type FormEditor = { editor: 'manual' | 'ai'; layout: FormLayout };

export function FormEditorPicker({ open, onClose, onChoose }: {
  open: boolean;
  onClose: () => void;
  onChoose: (editor: FormEditor) => void;
}) {
  const { t } = useTranslation();
  // The form editor has its own layout switch, so only the AI creator asks first.
  const [choosingAiLayout, setChoosingAiLayout] = useState(false);
  useEffect(() => {
    if (!open) setChoosingAiLayout(false);
  }, [open]);

  if (choosingAiLayout) return (
    <Dialog open={open} onOpenChange={value => !value && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-[640px] overflow-y-auto rounded-2xl p-4 sm:rounded-2xl sm:p-6">
        <DialogHeader className="px-8 sm:text-center">
          <button type="button" className="absolute left-4 top-4 rounded-full p-1 hover:bg-muted"
            aria-label={t('common.back')} onClick={() => setChoosingAiLayout(false)}>
            <ArrowLeft size={18} />
          </button>
          <DialogTitle className="text-xl font-bold sm:text-2xl">{t('formBuilder.layout.choose')}</DialogTitle>
          <DialogDescription>{t('formBuilder.layout.change')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {formLayouts.map(layout => (
            <button type="button" key={layout} data-testid={`layout-${layout}`}
              onClick={() => onChoose({ editor: 'ai', layout })}
              className="grid grid-cols-[100px_1fr] items-center gap-4 rounded-2xl border p-3 text-left transition hover:border-foreground hover:shadow-sm sm:flex sm:flex-col sm:items-stretch sm:p-4">
              <span aria-hidden className={`flex h-24 items-center justify-center rounded-xl sm:h-36 ${layout === 'wizard' ? 'bg-violet-100' : 'bg-sky-100'}`}>
                <span className="grid w-20 gap-1 rounded-lg border border-black/10 bg-white p-2 shadow-sm sm:w-32 sm:gap-2 sm:p-3">
                  {layout === 'wizard' && <span className="flex gap-1">
                    <span className="h-1 flex-1 rounded bg-violet-500" />
                    <span className="h-1 flex-1 rounded bg-gray-200" />
                    <span className="h-1 flex-1 rounded bg-gray-200" />
                  </span>}
                  <span className="h-1 w-1/2 rounded bg-gray-500" />
                  <span className="h-3 rounded border border-gray-300 sm:h-4" />
                  {layout === 'traditional' && <span className="h-3 rounded border border-gray-300 sm:h-4" />}
                  <span className="flex h-3 w-7 items-center justify-center rounded-full bg-gray-900 text-white sm:h-4 sm:w-10">
                    {layout === 'wizard' && <ArrowRight size={12} />}
                  </span>
                </span>
              </span>
              <span className="block">
                <span className="block text-lg font-semibold">{t(`formBuilder.layout.${layout}`)}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{t(`formBuilder.layout.${layout}Hint`)}</span>
              </span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );

  return (
    <Dialog open={open} onOpenChange={value => !value && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] max-w-[640px] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-2xl p-0 sm:rounded-2xl">
        <DialogHeader className="px-10 pt-6 sm:pt-8 sm:text-center">
          <DialogTitle className="text-xl font-bold sm:text-2xl">{t('newsletter.editorPicker.title')}</DialogTitle>
          <DialogDescription className="sr-only">{t('formBuilder.ai.choose')}</DialogDescription>
        </DialogHeader>
        <EditorChoices
          manual={{
            label: t('formBuilder.ai.manual'),
            description: t('formBuilder.ai.manualHint'),
            onClick: () => onChoose({ editor: 'manual', layout: 'traditional' }),
          }}
          ai={{
            label: t('formBuilder.ai.creator'),
            description: t('formBuilder.ai.creatorHint'),
            onClick: () => setChoosingAiLayout(true),
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
