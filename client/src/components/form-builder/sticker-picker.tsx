import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sticker, X } from 'lucide-react';
import { formStickers, maxStickers, placeSticker, type PlacedSticker } from '@shared/form-themes';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function StickerPicker({ stickers = [], onChange }: {
  stickers?: PlacedSticker[];
  onChange: (stickers: PlacedSticker[]) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.stickerPicker' });
  const [open, setOpen] = useState(false);
  const full = stickers.length >= maxStickers;
  const choose = (next: PlacedSticker[]) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="gap-1.5">
          <Sticker aria-hidden className="size-4" />
          {t('add')}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl flex-col rounded-2xl p-5 sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <DialogTitle>{t('add')}</DialogTitle>
          <DialogDescription>{full ? t('full', { max: maxStickers }) : t('hint')}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2 overflow-y-auto overscroll-contain p-1 sm:grid-cols-5">
          {formStickers.map(sticker => (
            <button key={sticker} type="button" disabled={full} onClick={() => choose([...stickers, placeSticker(sticker, stickers)])}
              className="flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2 text-xs [overflow-wrap:anywhere] font-medium hover:bg-muted focus-visible:outline-indigo-500 disabled:opacity-50">
              <span aria-hidden className={`tf-sticker-${sticker} size-20`} />
              {t(`names.${sticker}`)}
            </button>
          ))}
        </div>
        <Button type="button" variant="outline" disabled={!stickers.length} onClick={() => choose([])}>
          <X aria-hidden /> {t('removeAll')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
