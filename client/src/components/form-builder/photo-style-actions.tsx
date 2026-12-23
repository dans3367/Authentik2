import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, CircleOff, RotateCcw, Search } from 'lucide-react';
import { defaultPhotoIcon, parsePhotoIcon, photoIconGroups, photoIcons, type PhotoIcon } from '@shared/form-themes';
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

const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/-/g, ' ');

function IconPicker({ original, selected, onChange }: {
  original: PhotoIcon;
  selected: PhotoIcon;
  onChange: (icon: PhotoIcon) => void;
}) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'formBuilder.iconPicker' });
  const title = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const choose = (icon: PhotoIcon) => {
    onChange(icon);
    setOpen(false);
  };
  const catalog = useMemo(() => {
    if (!open) return [];
    const collator = new Intl.Collator(i18n.resolvedLanguage);
    return Object.entries(photoIconGroups).flatMap(([group, icons]) => icons.map(icon => {
      const name = t(`names.${icon}`);
      return { icon, name, group, keywords: normalize(`${name} ${icon}`) };
    })).sort((a, b) => Number(b.icon === selected) - Number(a.icon === selected) || collator.compare(a.name, b.name));
  }, [open, selected, t, i18n.resolvedLanguage]);
  const search = normalize(query.trim());
  const words = search.split(/\s+/);
  const options: { icon: PhotoIcon; name: string }[] = catalog.filter(({ group, keywords }) =>
    (!category || group === category) && words.every(word => keywords.includes(word)));
  if (open && !category && normalize(t('none')).includes(search)) {
    options.unshift({ icon: 'none', name: t('none') });
  }

  return (
    <Dialog open={open} onOpenChange={next => {
      if (next) {
        setQuery('');
        setCategory('');
      }
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="relative z-10 gap-1.5">
          {selected === 'none' ? <CircleOff aria-hidden /> : <span aria-hidden className={`fw-icon-mask tf-icon-${selected} h-4 w-5`} />}
          {t('change')}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-3xl flex-col rounded-2xl px-3 py-5 sm:rounded-2xl sm:p-6"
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
        <div className="grid gap-2 sm:grid-cols-[1fr_15rem]">
          <div className="relative">
            <Search aria-hidden className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <Input type="search" className="pl-9 focus-visible:ring-indigo-500" aria-label={t('search')} placeholder={t('search')}
              value={query} onChange={event => setQuery(event.target.value)} />
          </div>
          <select aria-label={t('category')} className="h-10 min-w-0 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-indigo-500"
            value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">{t('all')} ({photoIcons.size})</option>
            {Object.entries(photoIconGroups).map(([group, icons]) => (
              <option key={group} value={group}>{t(`categories.${group}`)} ({icons.length})</option>
            ))}
          </select>
        </div>
        <div className="h-[52dvh] max-h-[30rem] overflow-y-auto overscroll-contain p-1" key={`${category}:${search}`}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">
            {options.map(({ icon, name }) => (
              <button key={icon} type="button" onClick={() => choose(icon)} aria-pressed={icon === selected}
                className="relative flex min-h-20 [content-visibility:auto] [contain-intrinsic-block-size:auto_5rem] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-xs tracking-tight [overflow-wrap:anywhere] font-medium hover:bg-muted focus-visible:outline-indigo-500 aria-pressed:border-indigo-500 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-700 dark:aria-pressed:bg-indigo-950 dark:aria-pressed:text-indigo-200">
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
