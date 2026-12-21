import { useEffect, useRef, useState } from "react";
import { ImageIcon, Loader2, Upload } from "lucide-react";
import { v3DocumentSchema } from "@shared/newsletterV3";
import { UnsplashSearch, type UnsplashPhoto } from "@/components/UnsplashCoverPicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest } from "@/lib/queryClient";
import type { ImageTarget } from "./HtmlLetter";

interface Props {
  target: ImageTarget;
  onClose: () => void;
  onReplace: (html: string) => void;
}

// Start from the draft, so frame-only controls never make it into the email.
// Match by position because several images can share one URL.
function replaceImage(target: ImageTarget, url: string, alt: string) {
  const template = document.createElement("template");
  template.innerHTML = target.html;
  const image = template.content.querySelectorAll("img")[target.index];
  if (!image || image.getAttribute("src") !== target.src || !url.startsWith("https://")) return;
  image.setAttribute("src", url);
  image.setAttribute("alt", alt);
  return template.innerHTML;
}

export function ChangeImage({ target, onClose, onReplace }: Props) {
  const [upload, setUpload] = useState<{ file: File; preview: string }>();
  const [ready, setReady] = useState(false);
  const [alt, setAlt] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState<string | null>(null);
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

  async function apply(photo?: UnsplashPhoto) {
    if (request.current || (!photo && (!upload || !ready))) return;
    const controller = new AbortController();
    request.current = controller;
    setAdding(photo?.id ?? "upload");
    setError("");
    try {
      const options = { signal: controller.signal };
      let response: Response;
      if (photo) {
        response = await apiRequest("POST", "/api/newsletter-images/unsplash", { photoId: photo.id }, options);
      } else {
        const data = new FormData();
        data.append("file", upload!.file);
        response = await apiRequest("POST", "/api/newsletter-images/upload", data, options);
      }
      const result = await response.json();
      if (controller.signal.aborted) return;
      const html = replaceImage(target, result.url, photo ? result.alt || photo.alt : alt.trim());
      if (!html) throw new Error("Invalid image");
      if (!v3DocumentSchema.shape.html.safeParse(html).success) {
        setError("This draft is too long for the replacement. Shorten it and try again.");
        return;
      }
      onReplace(html);
    } catch {
      if (!controller.signal.aborted) setError(photo
        ? "Couldn’t load this photo. Try again or choose another."
        : "Couldn’t upload this image. Check your connection and try again.");
    } finally {
      request.current = null;
      setAdding(null);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[90dvh] max-w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
      <DialogHeader className="flex-row items-center gap-4 space-y-0 px-6 py-5 pr-12 text-left">
        <img src={target.src} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover"/>
        <div>
          <DialogTitle>Change image</DialogTitle>
          <DialogDescription>Choose a photo from Unsplash or upload your own.</DialogDescription>
        </div>
      </DialogHeader>
      <Tabs defaultValue="unsplash" className="flex min-h-0 flex-col" onValueChange={() => setError("")}>
        <TabsList aria-label="Image source" className="mx-6 grid shrink-0 grid-cols-2">
          <TabsTrigger value="unsplash" disabled={!!adding} className="gap-2"><ImageIcon size={16}/>Unsplash</TabsTrigger>
          <TabsTrigger value="upload" disabled={!!adding} className="gap-2"><Upload size={16}/>Upload</TabsTrigger>
        </TabsList>
        {error && <p role="alert" className="px-6 pt-3 text-sm text-destructive">{error}</p>}
        <TabsContent value="unsplash" className="mt-0 min-h-0 flex-col data-[state=active]:flex">
          <UnsplashSearch resource="newsletter-images" adding={adding} choose={apply}
            placeholder="Search Unsplash" empty="Try a subject like “coffee beans” or “mountain lake”."/>
        </TabsContent>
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
              {adding && <Loader2 className="animate-spin"/>}{adding ? "Uploading…" : "Replace image"}
            </Button>
          </>}
        </TabsContent>
      </Tabs>
    </DialogContent>
  </Dialog>;
}
