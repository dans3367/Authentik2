import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutGrid, Plus, Search, Sticker, Trash2, X } from 'lucide-react';
import { formStickers, maxStickers, placeSticker, travelStickers, type FormSticker, type PlacedSticker } from '@shared/form-themes';
import { lottiePacks } from '@shared/form-themes/stickers/packs';
import { StickerArt } from '@shared/form-themes/stickers/sticker';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/-/g, ' ');

function StickerTile({ id, name, full, add }: { id: FormSticker; name: string; full: boolean; add: () => void }) {
  const [preview, setPreview] = useState(false);
  return (
    <button type="button" disabled={full} onClick={add}
      onMouseEnter={() => setPreview(true)} onMouseLeave={() => setPreview(false)}
      onFocus={() => setPreview(true)} onBlur={() => setPreview(false)}
      className="group relative flex min-w-0 flex-col items-center gap-1.5 rounded-xl border border-transparent bg-muted px-1 py-2.5 text-xs font-medium hover:border-indigo-300 hover:bg-indigo-50 focus-visible:outline-indigo-500 disabled:opacity-50 dark:hover:bg-indigo-950">
      <StickerArt id={id} play={preview} className="block aspect-square w-4/5 max-w-20" />
      <span className="w-full truncate px-1" title={name}>{name}</span>
      {!full && <Plus aria-hidden className="absolute right-1.5 top-1.5 size-4 rounded-full bg-indigo-600 p-0.5 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />}
    </button>
  );
}

function StickerLibrary({ stickers, choose }: { stickers: PlacedSticker[]; choose: (next: PlacedSticker[]) => void }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.stickerPicker' });
  const [pack, setPack] = useState('');
  const [query, setQuery] = useState('');
  const results = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const full = stickers.length >= maxStickers;
  const packs = useMemo(() => [{ name: t('travel'), stickers: travelStickers }, ...lottiePacks].map(({ name, stickers }) => ({
    name,
    items: stickers.map(id => {
      const label = t(`names.${id}`);
      return { id, label, keywords: normalize(`${name} ${id} ${label}`) };
    }),
  })), [t]);
  const words = normalize(query).trim().split(/\s+/);
  const shown = packs.filter(group => !pack || group.name === pack)
    .map(group => ({ ...group, items: group.items.filter(item => words.every(word => item.keywords.includes(word))) }))
    .filter(group => group.items.length);

  // Searching always covers the whole library, including packs outside the current view.
  function browse(name: string, text = '') {
    setPack(name);
    setQuery(text);
    results.current?.scrollTo(0, 0);
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b bg-card p-4 sm:px-6 sm:py-5">
        <div className="mr-auto flex items-center gap-3 pr-6 sm:pr-0">
          <span className="grid size-11 place-items-center rounded-xl bg-indigo-100 text-indigo-700"><Sticker aria-hidden /></span>
          <div>
            <DialogTitle className="text-xl">{t('title')}</DialogTitle>
            <DialogDescription>{t('summary', { total: formStickers.length, packs: packs.length })}</DialogDescription>
          </div>
        </div>
        <div className="relative w-full sm:mr-7 sm:w-64 md:w-80">
          <Search aria-hidden className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input ref={search} aria-label={t('search')} placeholder={t('search')} className="rounded-xl px-9 focus-visible:ring-indigo-400"
            value={query} onChange={event => browse('', event.target.value)}
            onKeyDown={event => {
              // Let keyboard users reach a match without tabbing through every pack.
              if (event.key === 'ArrowDown' || event.key === 'Enter') {
                event.preventDefault();
                results.current?.querySelector('button')?.focus();
              }
            }} />
          {query && <button type="button" aria-label={t('clear')} className="absolute right-0 top-0 p-3" onClick={() => {
            browse('');
            search.current?.focus();
          }}><X aria-hidden className="size-4" /></button>}
        </div>
        <select aria-label={t('packs')} className="h-10 w-full rounded-xl border bg-background px-2 text-sm md:hidden"
          value={pack} onChange={event => browse(event.target.value)}>
          <option value="">{t('all')}</option>
          {packs.map(group => <option key={group.name}>{group.name}</option>)}
        </select>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav aria-label={t('packs')} className="hidden w-56 shrink-0 flex-col border-r bg-background p-3 md:flex">
          <button type="button" aria-pressed={!pack} onClick={() => browse('')}
            className="mb-2 flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold hover:bg-muted aria-pressed:bg-indigo-100 aria-pressed:text-indigo-800">
            <LayoutGrid aria-hidden className="size-5" /> {t('all')}
          </button>
          <div className="min-h-0 overflow-y-auto overscroll-contain">
            {packs.map(({ name, items }) => (
              <button key={name} type="button" aria-pressed={pack === name} onClick={() => browse(name)}
                className="flex w-full items-center gap-2 rounded-lg p-2 text-left text-sm font-medium hover:bg-muted focus-visible:outline-offset-[-2px] aria-pressed:bg-indigo-100 aria-pressed:text-indigo-800">
                <StickerArt id={items[0].id} play={false} className="block size-7 shrink-0" />
                {name}
                <span aria-hidden className="ml-auto text-xs tabular-nums opacity-60">{items.length}</span>
              </button>
            ))}
          </div>
        </nav>
        <div ref={results} className="min-w-0 flex-1 space-y-6 overflow-y-auto overscroll-contain bg-card p-4 sm:p-6">
          {shown.map(({ name, items }) => (
            <section key={name} aria-label={name}>
              <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
                {name} <span className="text-xs font-normal text-muted-foreground">{items.length}</span>
              </h3>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-4 lg:grid-cols-5 lg:gap-3">
                {items.map(({ id, label }) => (
                  <StickerTile key={id} id={id} name={label} full={full} add={() => choose([...stickers, placeSticker(id, stickers)])} />
                ))}
              </div>
            </section>
          ))}
          {!shown.length && (
            <div role="status" className="flex h-full flex-col items-center justify-center gap-3 text-sm">
              <Search aria-hidden className="size-7 text-muted-foreground" />
              {t('empty')}
              <Button type="button" variant="outline" onClick={() => { browse(''); search.current?.focus(); }}>{t('clear')}</Button>
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t bg-card px-4 py-3 sm:px-6">
        <div className="text-xs text-muted-foreground sm:text-sm">
          <span className="font-semibold text-foreground">{t('used', { used: stickers.length, max: maxStickers })}</span>
          <span className={full ? 'block' : 'ml-3 hidden md:inline'}>{full ? t('full', { max: maxStickers }) : t('hint')}</span>
        </div>
        {!!stickers.length && (
          <Button type="button" size="sm" variant="ghost" className="shrink-0 text-destructive" onClick={() => choose([])}>
            <Trash2 aria-hidden /> {t('removeAll')}
          </Button>
        )}
      </div>
    </>
  );
}

export function StickerPicker({ stickers = [], onChange }: {
  stickers?: PlacedSticker[];
  onChange: (stickers: PlacedSticker[]) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.stickerPicker' });
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="gap-1.5">
          <Sticker aria-hidden className="size-4" />
          {t('add')}
        </Button>
      </DialogTrigger>
      <DialogContent
        onOpenAutoFocus={event => {
          // Keep the mobile keyboard closed until the visitor chooses to search.
          if (window.matchMedia('(pointer: coarse)').matches) {
            event.preventDefault();
            (event.target as HTMLElement).focus();
          }
        }}
        className="flex h-[min(90dvh,760px)] w-[calc(100%-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:rounded-2xl">
        <StickerLibrary stickers={stickers} choose={next => { onChange(next); setOpen(false); }} />
      </DialogContent>
    </Dialog>
  );
}
