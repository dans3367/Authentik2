import { useEffect, useId, useRef, useState } from "react";
import { Loader2, WandSparkles } from "lucide-react";
import { pictureRequest, promoFormat, promoRatios, type PromoFormat } from "@shared/aiPromo";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/queryClient";

/** A button that opens a form to create a regular, non-promotional image from a description. */
export function CreateImage({ shopId, onCreated, onBusy }: {
  shopId?: string;
  onCreated: (src: string) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [format, setFormat] = useState<PromoFormat>("landscape");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const input = pictureRequest.safeParse({ description, format });

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    onBusy?.(busy);
    return () => onBusy?.(false);
  }, [busy, onBusy]);

  function stop() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
  }

  async function create() {
    if (request.current || !input.success) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("POST", "/api/newsletters/ai/image", input.data, { shopId, signal: controller.signal });
      const { src } = await response.json();
      if (controller.signal.aborted) return;
      if (typeof src !== "string" || !src.startsWith("https://")) throw new Error("Invalid image");
      setDescription("");
      setOpen(false);
      onCreated(src);
    } catch (error) {
      if (controller.signal.aborted) return;
      setError((error as { data?: { message?: string } }).data?.message
        || "Couldn’t create the image. Check your connection and try again.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  if (!open) return <Button type="button" className="mb-4 w-full" onClick={() => setOpen(true)}>
    <WandSparkles size={16}/>Create image with AI
  </Button>;

  return <form className="mb-4 space-y-3 rounded-xl border bg-muted/40 p-3" aria-label="Create an image" aria-busy={busy}
    onSubmit={event => { event.preventDefault(); void create(); }}>
    <label htmlFor={id} className="block text-sm font-medium">Describe your image</label>
    <Textarea id={id} autoFocus rows={2} maxLength={2000} value={description} disabled={busy}
      className="min-h-0 resize-none bg-background"
      onChange={event => { setDescription(event.target.value); setError(""); }}
      placeholder="Try “A man lifting weights in a bright, modern gym.”"/>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div role="group" aria-label="Image format" className="flex gap-1">
        {promoFormat.options.map(value => <button key={value} type="button" disabled={busy} aria-pressed={format === value}
          title={promoRatios[value]} onClick={() => setFormat(value)}
          className="rounded-full border bg-background px-3 py-1 text-xs font-medium capitalize hover:bg-muted disabled:opacity-60 aria-pressed:border-violet-600 aria-pressed:text-violet-700">
          {value}
        </button>)}
      </div>
      {/* Separate keys, or React turns the clicked Stop button into the submit button and generates again. */}
      {busy ? <Button key="stop" type="button" size="sm" variant="outline" onClick={stop}>Stop generating</Button>
        : <div key="generate" className="flex gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => { setOpen(false); setError(""); }}>Cancel</Button>
          <Button type="submit" size="sm" disabled={!input.success}><WandSparkles size={16}/>Generate image</Button>
        </div>}
    </div>
    {busy ? <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
      <Loader2 size={14} className="shrink-0 animate-spin"/>Creating your image… Keep this window open.
    </p> : <p className="text-xs text-muted-foreground">Meta Muse Image 2 · Saved to your generated images.</p>}
  </form>;
}
