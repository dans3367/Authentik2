import { useEffect, useState } from "react";
import { Check, Expand, Images, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/queryClient";
import type { NewsletterImage } from "../NewsletterImagePicker";
import { CreateImage } from "./CreateImage";

type Entry = { src: string; createdAt?: string };
export type Placement = "top" | "bottom";

export function useGeneratedImages(shopId?: string) {
  const [images, setImages] = useState<Entry[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [next, setNext] = useState<string>();
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setFailed(false);
      try {
        const query = cursor ? "?" + new URLSearchParams({ cursor }) : "";
        const response = await apiRequest("GET", "/api/newsletter-images/generated" + query, undefined,
          { shopId, signal: controller.signal });
        const page: { images: Entry[]; nextCursor?: string } = await response.json();
        if (controller.signal.aborted) return;
        setImages(previous => {
          const known = new Set(previous.map(image => image.src));
          return [...previous, ...page.images.filter(image => !known.has(image.src))];
        });
        setNext(page.nextCursor);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [shopId, cursor, retry]);

  function add(src: string) {
    // Immediately select the new result without losing previously loaded pages.
    setImages(previous => [{ src, createdAt: new Date().toISOString() }, ...previous.filter(image => image.src !== src)]);
  }

  function forget(src: string) {
    setImages(previous => previous.filter(image => image.src !== src));
    if (images.length <= 6 && next) setCursor(next);
  }

  return { images, loading, failed, add, forget, retryLoad: () => setRetry(value => value + 1),
    loadMore: next ? () => setCursor(next) : undefined };
}

export function GeneratedImages({ shopId, current, insert, onPick, onBusy }: {
  shopId?: string;
  /** Adds a new image to a draft, so ask where to put it. */
  insert?: boolean;
  current?: string;
  /** Reports when an image is being created, since unmounting cancels it. */
  onBusy?: (busy: boolean) => void;
  onPick: (image: NewsletterImage, placement: Placement) => string | void;
}) {
  const { images, loading, failed, add, retryLoad, loadMore } = useGeneratedImages(shopId);
  const [selected, setSelected] = useState<string>();
  const [placement, setPlacement] = useState<Placement>("top");
  const [alt, setAlt] = useState("");
  const [error, setError] = useState("");

  function select(src: string) {
    setSelected(src);
    setAlt("");
    setError("");
  }

  return <div className="flex min-h-0 flex-col">
    <div className="min-h-0 overflow-y-auto px-5 py-4">
      <CreateImage shopId={shopId} onBusy={onBusy} onCreated={src => { add(src); select(src); }}/>
      {!images.length && !loading && !failed && <div className="mx-auto max-w-sm py-6 text-center">
        <Images className="mx-auto mb-3 text-violet-500" aria-hidden="true"/>
        <p className="font-semibold">No generated images yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Create your first one with the button above. Images from your AI newsletters and promos also appear here.</p>
      </div>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map(({ src, createdAt }, index) => {
          const date = createdAt && new Date(createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
          return <div key={src} className="relative">
            <button type="button" aria-pressed={selected === src}
              aria-label={`Generated image ${index + 1}${date ? ", " + date : ""}${src === current ? ", current image" : ""}`}
              className="relative block h-full w-full overflow-hidden rounded-xl border-2 border-transparent bg-muted text-left hover:border-violet-300 aria-pressed:border-violet-600"
              onClick={() => select(src)}>
              <img className="aspect-[3/2] w-full object-cover" loading="lazy" src={src} alt=""/>
              <span className="block px-2 py-1 text-xs text-muted-foreground">{src === current ? "Current image" : date}</span>
              {selected === src && <Check aria-hidden="true" className="absolute right-2 top-2 rounded-full bg-violet-600 p-1 text-white"/>}
            </button>
            <Dialog>
              <DialogTrigger title="Expand image" aria-label={`Expand image ${index + 1}`}
                className="absolute left-2 top-2 grid size-8 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                <Expand size={15} aria-hidden="true"/>
              </DialogTrigger>
              <DialogContent aria-describedby={undefined} className="w-max max-w-[95vw] rounded-2xl p-3 pt-12">
                <DialogTitle className="sr-only">Larger image</DialogTitle>
                <img src={src} alt="Larger view of the generated image" className="max-h-[calc(90dvh-4rem)] max-w-full rounded-lg object-contain"/>
              </DialogContent>
            </Dialog>
          </div>;
        })}
      </div>
      {loading ? <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm">
        <Loader2 size={16} className="animate-spin"/>Loading images…
      </p> : failed ? <p role="alert" className="py-5 text-center text-sm">Couldn’t load your images.{" "}
        <button type="button" className="font-semibold underline" onClick={retryLoad}>Try again</button>
      </p> : loadMore && <Button type="button" variant="outline" className="mt-4 w-full" onClick={loadMore}>Show older images</Button>}
    </div>
    {selected && <div className="space-y-3 border-t px-5 py-4">
      <label className="block space-y-1 text-sm font-medium">Alt text (optional)
        <Input value={alt} onChange={event => setAlt(event.target.value)} maxLength={500} placeholder="Describe the image for screen readers"/>
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {insert && <select aria-label="Insert position" className="h-10 rounded-lg border bg-background px-2 text-sm"
          value={placement} onChange={event => setPlacement(event.target.value as Placement)}>
          <option value="top">At the top</option>
          <option value="bottom">At the bottom</option>
        </select>}
        <Button type="button" className="flex-1" onClick={() => {
          const problem = onPick({ src: selected, alt: alt.trim() }, placement);
          if (problem) setError(problem);
        }}>{insert ? "Insert image" : current ? "Replace image" : "Use image"}</Button>
      </div>
    </div>}
  </div>;
}
