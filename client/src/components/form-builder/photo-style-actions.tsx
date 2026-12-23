import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, CircleOff, RotateCcw, Search } from 'lucide-react';
import { defaultPhotoIcon, parsePhotoIcon, photoIcons, type PhotoIcon } from '@shared/form-themes';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { FormHeaderPicker, type HeaderChoice } from './form-header-picker';

interface PhotoStyleActionsProps {
  id: string;
  photo?: HeaderChoice;
  icon?: PhotoIcon;
  onBackgroundChange: (id: string, choice: HeaderChoice) => void;
  onIconChange: (id: string, icon?: PhotoIcon) => void;
}

export function PhotoStyleActions({ id, photo, icon, onBackgroundChange, onIconChange }: PhotoStyleActionsProps) {
  const original = defaultPhotoIcon(id);
  return (
    <>
      <FormHeaderPicker backgroundTheme={id} photo={photo ?? undefined} onChange={choice => onBackgroundChange(id, choice)} />
      {original && <IconPicker original={original} selected={parsePhotoIcon(id, icon) ?? original} onChange={choice => onIconChange(id, choice)} />}
    </>
  );
}

function IconPicker({ original, selected, onChange }: {
  original: PhotoIcon;
  selected: PhotoIcon;
  onChange: (icon: PhotoIcon) => void;
}) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'formBuilder.iconPicker' });
  const title = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const choose = (icon: PhotoIcon) => {
    onChange(icon);
    setOpen(false);
  };
  const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const search = normalize(query.trim());
  const options = open ? Array.from(photoIcons, icon => ({ icon, name: t(`names.${icon}`) }))
    .filter(({ name }) => normalize(name).includes(search))
    .sort((a, b) => Number(b.icon === selected) - Number(a.icon === selected) || a.name.localeCompare(b.name, i18n.resolvedLanguage)) : [];
  if (open && normalize(t('none')).includes(search)) {
    options.unshift({ icon: 'none', name: t('none') });
  }

  return (
    <Dialog open={open} onOpenChange={next => {
      if (next) setQuery('');
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="relative z-10 gap-1.5">
          {selected === 'none' ? <CircleOff aria-hidden /> : <span aria-hidden className={`fw-icon-mask tf-icon-${selected} h-4 w-5`} />}
          {t('change')}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl flex-col rounded-2xl p-5 sm:rounded-2xl sm:p-6"
        onOpenAutoFocus={event => {
          // Keep the software keyboard out of the way while browsing.
          if (window.matchMedia('(pointer: coarse), (max-width: 600px)').matches) {
            event.preventDefault();
            title.current?.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle ref={title} tabIndex={-1} className="outline-none">{t('change')}</DialogTitle>
          <DialogDescription>{t('hint')}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search aria-hidden className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input type="search" className="pl-9 focus-visible:ring-indigo-500" aria-label={t('search')} placeholder={t('search')}
            value={query} onChange={event => setQuery(event.target.value)} />
        </div>
        <div className="h-[45dvh] max-h-96 overflow-y-auto overscroll-contain p-1" key={search}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {options.map(({ icon, name }) => (
              <button key={icon} type="button" onClick={() => choose(icon)} aria-pressed={icon === selected}
                className="relative flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-xs [overflow-wrap:anywhere] font-medium hover:bg-muted focus-visible:outline-indigo-500 aria-pressed:border-indigo-500 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-700 dark:aria-pressed:bg-indigo-950 dark:aria-pressed:text-indigo-200">
                {icon === 'none' ? <CircleOff aria-hidden className="size-8" strokeWidth={1.5} />
                  : <span aria-hidden className={`fw-icon-mask tf-icon-${icon} h-8 w-12`} />}
                {name}
                {icon === selected && <Check aria-hidden className="absolute right-1.5 top-1.5 size-3.5" />}
              </button>
            ))}
          </div>
          {!options.length && <p role="status" className="py-8 text-center text-sm text-muted-foreground">{t('empty')}</p>}
        </div>
        <Button type="button" variant="outline" disabled={selected === original} onClick={() => choose(original)}>
          <RotateCcw aria-hidden /> {t('reset')}
          <span aria-hidden className={`fw-icon-mask tf-icon-${original} h-5 w-7`} />
        </Button>
      </DialogContent>
    </Dialog>
  );
}
