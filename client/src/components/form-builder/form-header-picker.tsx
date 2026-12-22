import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus, RotateCcw, Search, Upload } from 'lucide-react';
import { defaultHeaderFrame, type HeaderPhoto } from '@shared/form-themes';
import { HeaderFraming } from './header-framing';
import { UnsplashCoverPicker } from '@/components/UnsplashCoverPicker';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

type DraftPhoto = HeaderPhoto & { source?: { dataUrl: string } | { photoId: string } };
export type HeaderChoice = DraftPhoto | null;

export function FormHeaderPicker({ photo, onChange, backgroundTheme }: {
  backgroundTheme?: string;
  photo?: DraftPhoto;
  onChange: (choice: HeaderChoice) => void;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'formBuilder.headerImage' });
  const change = t(backgroundTheme ? 'changeBackground' : 'change');
  const [draft, setDraft] = useState<DraftPhoto>();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(false);
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function chooseFile(file: File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError(true);
      return;
    }
    setReading(true);
    setError(false);
    const reader = new FileReader();
    reader.onerror = () => {
      setError(true);
      setReading(false);
    };
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      const image = new Image();
      image.src = dataUrl;
      try {
        await image.decode();
        setDraft({ url: dataUrl, frame: defaultHeaderFrame, source: { dataUrl } });
      } catch {
        setError(true);
      } finally {
        setReading(false);
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={next => {
        if (reading) return;
        if (next) setDraft(photo);
        setError(false);
        setOpen(next);
      }}>
        <DialogTrigger asChild>
          <Button type="button" size="sm" variant="outline" className="relative z-10 gap-1.5">
            <ImagePlus className="size-4" /> {change}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl p-5 sm:rounded-2xl sm:p-6">
          <DialogHeader>
            <DialogTitle>{change}</DialogTitle>
            <DialogDescription>{draft ? t('position') : t(backgroundTheme ? 'backgroundHint' : 'hint')}</DialogDescription>
          </DialogHeader>
          {draft ? (
            <HeaderFraming background={!!backgroundTheme} photo={draft} onChange={frame => setDraft({ ...draft, frame })} />
          ) : backgroundTheme ? (
            <div className={`tf-${backgroundTheme} aspect-[16/10] rounded-xl bg-cover bg-center`}
              style={{ backgroundImage: 'var(--tf-scene)' }} aria-hidden />
          ) : (
            <div className="tf-modern" aria-hidden>
              <div className="tf-header rounded-xl [--tf-pad:0px] before:!mb-0 before:!h-auto before:aspect-[5/1]" />
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) chooseFile(file);
            }} />
            <Button type="button" variant={draft ? 'outline' : 'default'} disabled={reading} onClick={() => input.current?.click()}>
              <Upload className="size-4" /> {t('upload')}
            </Button>
            <Button type="button" variant="outline" disabled={reading} onClick={() => {
              setError(false);
              setOpen(false);
              setSearching(true);
            }}>
              <Search className="size-4" /> {t('unsplash')}
            </Button>
          </div>
          <p role={error ? 'alert' : undefined} className={`text-center text-xs ${error ? 'text-destructive' : 'text-muted-foreground'}`}>
            {error && `${t('error')}. `}{t('formats')}
          </p>
          {draft && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
              <Button type="button" size="sm" variant="ghost" disabled={reading} onClick={() => {
                onChange(null);
                setOpen(false);
              }}>
                <RotateCcw className="size-4" /> {t(backgroundTheme ? 'resetBackground' : 'reset')}
              </Button>
              <Button type="button" disabled={reading} onClick={() => {
                onChange(draft);
                setOpen(false);
              }}>
                {t('apply')}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <UnsplashCoverPicker
        target="form"
        background={!!backgroundTheme}
        open={searching}
        onOpenChange={next => {
          setSearching(next);
          setOpen(!next);
        }}
        onSelect={result => setDraft({ url: result.url, frame: defaultHeaderFrame, source: { photoId: result.id } })}
      />
    </>
  );
}
