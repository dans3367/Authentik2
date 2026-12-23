import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Sticker, X } from 'lucide-react';
import { formStickers, type FormSticker } from '@shared/form-themes';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function StickerPicker({ selected, onChange }: {
  selected?: FormSticker;
  onChange: (sticker?: FormSticker) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.stickerPicker' });
  const [open, setOpen] = useState(false);
  const title = t(selected ? 'change' : 'add');
  const choose = (sticker?: FormSticker) => {
    onChange(sticker);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="gap-1.5">
          {selected
            ? <span aria-hidden className={`tf-sticker-${selected} size-5`} />
            : <Sticker aria-hidden className="size-4" />}
          {title}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl flex-col rounded-2xl p-5 sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('hint')}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2 overflow-y-auto overscroll-contain p-1 sm:grid-cols-5">
          {formStickers.map(sticker => (
            <button key={sticker} type="button" onClick={() => choose(sticker)} aria-pressed={sticker === selected}
              className="relative flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2 text-xs [overflow-wrap:anywhere] font-medium hover:bg-muted focus-visible:outline-indigo-500 aria-pressed:border-indigo-500 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-700 dark:aria-pressed:bg-indigo-950 dark:aria-pressed:text-indigo-200">
              <span aria-hidden className={`tf-sticker-${sticker} size-20`} />
              {t(`names.${sticker}`)}
              {sticker === selected && <Check aria-hidden className="absolute right-1.5 top-1.5 size-3.5" />}
            </button>
          ))}
        </div>
        <Button type="button" variant="outline" disabled={!selected} onClick={() => choose()}>
          <X aria-hidden /> {t('remove')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
