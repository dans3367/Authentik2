import { useEffect, useRef, useState } from "react";
import { ImageIcon, Loader2, Upload } from "lucide-react";
import { StockSearch, type StockPhoto } from "@/components/StockCoverPicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest } from "@/lib/queryClient";
import { GeneratedImages } from "./editor-v3/GeneratedImages";

export interface NewsletterImage {
  src: string;
  alt: string;
  attribution?: StockPhoto["attribution"];
}

export function NewsletterImagePicker({ src, onClose, onPick, gallery = false, shopId, generated }: {
  src?: string;
  gallery?: boolean;
  generated?: boolean;
  shopId?: string;
  onClose: () => void;
  onPick: (image: NewsletterImage) => string | void;
}) {
  const [upload, setUpload] = useState<{ file: File; preview: string }>();
  const [ready, setReady] = useState(false);
  const [alt, setAlt] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => () => {
    if (upload) URL.revokeObjectURL(upload.preview);
  }, [upload]);

  function selectFile(next: File) {
    setError("");
    setUpload(undefined);
    setReady(false);
    setAlt("");
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(next.type)) {
      setError("Choose a JPEG, PNG or WebP image.");
    } else if (!next.size || next.size > 5 * 1024 * 1024) {
      setError("Choose a non-empty image up to 5 MB.");
    } else {
      setUpload({ file: next, preview: URL.createObjectURL(next) });
    }
  }

  async function apply(photo?: StockPhoto) {
    if (request.current || (!photo && (!upload || !ready))) return;
    const controller = new AbortController();
    request.current = controller;
    setAdding(photo?.id ?? "upload");
    setError("");
    try {
      const options = { signal: controller.signal, shopId };
      let response: Response;
      if (photo) {
        response = await apiRequest("POST", "/api/newsletter-images/stock", { photoId: photo.id }, options);
      } else {
        const data = new FormData();
        data.append("file", upload!.file);
        response = await apiRequest("POST", "/api/newsletter-images/upload", data, options);
      }
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!result.url?.startsWith("https://")) throw new Error("Invalid image");
      const error = onPick({
        src: result.url, alt: photo ? (result.alt || photo.alt || "").slice(0, 500) : alt.trim(),
        attribution: result.attribution,
      });
      if (error) setError(error);
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = (error as { data?: { message?: string } }).data?.message;
      setError(message || (photo
        ? "Couldn’t load this photo. Try again or choose another."
        : "Couldn’t upload this image. Check your connection and try again."));
    } finally {
      request.current = null;
      setAdding(null);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[90dvh] max-w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
      <DialogHeader className="flex-row items-center gap-4 space-y-0 px-6 py-5 pr-12 text-left">
        {src && /^https?:\/\//i.test(src) && <img src={src} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover"/>}
        <div>
          <DialogTitle>{src ? "Change image" : "Choose image"}</DialogTitle>
          <DialogDescription>{generated ? "Choose a photo, create an image with AI or upload your own." : "Search Pexels and Pixabay or upload your own photo."}</DialogDescription>
        </div>
      </DialogHeader>
      <Tabs defaultValue="stock" className="flex min-h-0 flex-col" onValueChange={() => setError("")}>
        <TabsList aria-label="Image source" className={generated
          ? "mx-3 grid shrink-0 grid-cols-3 [&>button]:px-1 [&>button]:text-xs sm:mx-6 sm:[&>button]:text-sm max-sm:[&_svg]:hidden"
          : "mx-6 grid shrink-0 grid-cols-2"}>
          <TabsTrigger value="stock" disabled={!!adding || creating} className="gap-2"><ImageIcon size={16}/>Stock photos</TabsTrigger>
          {generated && <TabsTrigger value="generated" disabled={!!adding || creating}>Generated</TabsTrigger>}
          <TabsTrigger value="upload" disabled={!!adding || creating} className="gap-2"><Upload size={16}/>Upload</TabsTrigger>
        </TabsList>
        {error && <p role="alert" className="px-6 pt-3 text-sm text-destructive">{error}</p>}
        <TabsContent value="stock" className="mt-0 min-h-0 flex-col data-[state=active]:flex">
          <StockSearch resource="newsletter-images" gallery={gallery} shopId={shopId} adding={adding} choose={apply}
            placeholder="Search stock photos" empty="Try a subject like “coffee beans” or “mountain lake”."/>
        </TabsContent>
        {generated && <TabsContent value="generated" className="mt-0 min-h-0 flex-col data-[state=active]:flex">
          <GeneratedImages key={shopId} shopId={shopId} current={src} onPick={onPick} onBusy={setCreating}/>
        </TabsContent>}
        <TabsContent value="upload" className="space-y-4 overflow-y-auto px-6 pb-6 pt-2">
          <input type="file" hidden ref={input} aria-label="Upload image" accept="image/jpeg,image/png,image/webp"
            onChange={event => {
              const next = event.target.files?.[0];
              event.target.value = "";
              if (next) selectFile(next);
            }}/>
          <button type="button" disabled={!!adding} onClick={() => input.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed p-5 text-sm font-medium hover:bg-muted">
            {upload ? <img src={upload.preview} alt="Upload preview" className="max-h-48 rounded-md object-contain"
              onLoad={() => setReady(true)}
              onError={() => { setUpload(undefined); setError("Couldn’t read this image. Choose another file."); }}/>
              : <Upload className="my-2 text-violet-600"/>}
            {upload ? "Choose a different image" : "Choose a file"}
            <span className="text-xs font-normal text-muted-foreground">JPEG, PNG or WebP up to 5 MB</span>
          </button>
          {upload && <>
            <label className="block space-y-1 text-sm font-medium">Alt text (optional)
              <Input value={alt} onChange={event => setAlt(event.target.value)} maxLength={500} disabled={!!adding}
                placeholder="Describe the image for screen readers"/>
            </label>
            <Button className="w-full" type="button" disabled={!!adding || !ready} onClick={() => void apply()}>
              {adding && <Loader2 className="animate-spin"/>}{adding ? "Uploading…" : src ? "Replace image" : "Use image"}
            </Button>
          </>}
        </TabsContent>
      </Tabs>
    </DialogContent>
  </Dialog>;
}
