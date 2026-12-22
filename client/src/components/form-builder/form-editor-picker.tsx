import { useTranslation } from 'react-i18next';
import { EditorChoices } from '@/components/EditorChoices';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export type FormEditor = 'manual' | 'ai';

export function FormEditorPicker({ open, onClose, onChoose }: {
  open: boolean;
  onClose: () => void;
  onChoose: (editor: FormEditor) => void;
}) {
  const { t } = useTranslation();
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
            onClick: () => onChoose('manual'),
          }}
          ai={{
            label: t('formBuilder.ai.creator'),
            description: t('formBuilder.ai.creatorHint'),
            onClick: () => onChoose('ai'),
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
