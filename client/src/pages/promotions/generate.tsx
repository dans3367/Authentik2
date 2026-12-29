import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronLeft, ChevronRight, Download, Expand, Images, Link2, Loader2, Pencil, Plus, RotateCcw, WandSparkles, X } from "lucide-react";
import { newDesign, polishDesign, promoDescription, promoFormat, promoImageTypes, promoRatios, type PromoFormat } from "@shared/aiPromo";
import { useAppSelector } from "@/store";
import { usePermissions } from "@/hooks/usePermissions";
import { apiRequest } from "@/lib/queryClient";
import { PromotionsShell } from "@/components/promotions/PromotionsShell";
import { PromoFields, PromoProgress, PromoReferences, usePromoGenerator } from "@/components/promotions/PromoGenerator";
import { useGeneratedImages } from "@/components/newsletter/editor-v3/GeneratedImages";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import "./generate.css";

const example = "Create a sneaker sale ad using the red shoe in the photo. Place the shoe on the right against a bright red background. Use large, bold italic white text on the left reading “WEEKEND DROP” and a lime label reading “20% OFF”.";
const photo = "/images/newsletter-themes/market.webp";
const suggestions = [
  ["Polish design", polishDesign],
  ["New design", newDesign],
  ["Make text clearer", "Increase the contrast and readability of the lettering without changing any words."],
  ["Simplify background", "Remove distractions from the background so the product stands out."],
];

type Edit = { changes: string; files: File[]; format?: PromoFormat; saved?: boolean };

function EditFields({ src, edit, change }: { src: string; edit: Edit; change: (text: string) => void }) {
  const input = useRef<HTMLTextAreaElement>(null);
  return <div className="promo-edit">
    <div className="promo-edit-source">
      <img src={src} alt="Image to edit"/>
      <div>
        <h2>Edit image</h2>
        <p role="status">{edit.saved ? "New version saved. You can edit it again." : "Your original stays in the library."}</p>
      </div>
    </div>
    <div className="ev-promo-label">
      <label htmlFor="promo-changes">What should change?</label>
      <span>{edit.changes.length} / 2000</span>
    </div>
    <textarea id="promo-changes" ref={input} maxLength={2000} rows={4} value={edit.changes}
      onChange={event => change(event.target.value)}
      placeholder={!edit.files.length ? "Try “Make the background navy and change the headline to ‘Weekend sale’. Keep the logo and price.”"
        : edit.files.length === 1 ? "Try “Use the uploaded logo in the top right. Keep the product and price as they are.”"
        : "Try “Use the logo from reference 1 and the product from reference 2. Keep the price.”"}/>
    <div className="promo-suggestions" role="group" aria-label="Suggested edits">
      {suggestions.map(([label, prompt]) => {
        const previous = prompt === newDesign ? edit.changes.replace(polishDesign, "")
          : prompt === polishDesign ? edit.changes.replace(newDesign, "") : edit.changes;
        const combined = [previous.trim(), prompt].filter(Boolean).join(" ");
        return <button type="button" key={label} disabled={combined.length > 2000 || edit.changes.includes(prompt)}
          onClick={() => { change(combined); input.current?.focus(); }}>{label}</button>;
      })}
    </div>
  </div>;
}

type RemoveImage = (src: string) => Promise<void>;

function DeleteImage({ src, label, remove, disabled }: {
  src: string; label: string; remove: RemoveImage; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function confirm() {
    setPending(true);
    setFailed(false);
    try {
      await remove(src);
      setOpen(false);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return <AlertDialog open={open} onOpenChange={next => {
    if (pending) return;
    setFailed(false);
    setOpen(next);
  }}>
    <AlertDialogTrigger asChild>
      <button type="button" className="promo-delete" disabled={disabled} aria-label={label} title="Delete image">
        <X size={16} strokeWidth={2.5}/>
      </button>
    </AlertDialogTrigger>
    <AlertDialogContent className="tasky-dialog promo-delete-dialog">
      <AlertDialogTitle>Delete this image?</AlertDialogTitle>
      <img src={src} alt="Image to delete"/>
      <AlertDialogDescription>
        This permanently deletes the image. Emails and links that use it may stop displaying it.
      </AlertDialogDescription>
      {failed && <p role="alert" className="ev-promo-error">Couldn’t delete the image. Please try again.</p>}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
        <button type="button" disabled={pending} className="promo-delete-confirm" onClick={confirm}>
          {pending && <Loader2 className="animate-spin" size={16}/>}Delete image
        </button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

type GalleryProps = {
  gallery: ReturnType<typeof useGeneratedImages>; current: string; select: (src: string) => void; remove: RemoveImage;
};

function Library({ gallery, current, select, remove }: GalleryProps) {
  const { images, loading, failed, loadMore, retryLoad } = gallery;
  return <DialogContent className="promo-library tasky-dialog">
    <header>
      <DialogTitle>Image library</DialogTitle>
      <DialogDescription>Choose an image to edit, preview or download.</DialogDescription>
    </header>
    <div className="promo-library-body">
      {(loading || images.length > 0) && <div className="promo-library-list">
        {images.map(({ src, createdAt }, i) => <div className="promo-tile" key={src}>
          <button type="button" className="promo-pick" aria-pressed={current === src}
            aria-label={`Preview image ${i + 1}`} aria-describedby={createdAt && `promo-library-date-${i}`} onClick={() => select(src)}>
            <span className="promo-library-art">
              <img src={src} loading="lazy" alt=""/>
              {current === src && <Check size={15} strokeWidth={3}/>}
            </span>
            {createdAt && <time id={`promo-library-date-${i}`} dateTime={createdAt}>
              {new Date(createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
            </time>}
          </button>
          <DeleteImage src={src} label={`Delete library image ${i + 1}`} remove={remove} disabled={loading}/>
        </div>)}
        {loading && Array.from({ length: 3 }, (_, i) => <span className="promo-library-loading" key={i}/>)}
      </div>}
      {loading && <p role="status" className="sr-only">Loading images…</p>}
      {failed ? <p role="alert" className="promo-library-note">Couldn’t load images.
        <button type="button" onClick={retryLoad}>Try again</button>
      </p> : !loading && !images.length ? <div className="promo-library-note">
        <Images size={26} aria-hidden="true"/>
        <strong>No images yet</strong>
        <span>Images you generate are saved here.</span>
      </div> : loadMore && !loading && <button type="button" className="promo-library-more" onClick={loadMore}>Show older images</button>}
    </div>
  </DialogContent>;
}

function Recent({ gallery, current, disabled, select, remove, openLibrary }: GalleryProps & {
  disabled: boolean; openLibrary: () => void;
}) {
  const { images, loading, failed, retryLoad } = gallery;
  return <section className="promo-recent" aria-label="Recent images">
    <div className="promo-bar">
      <h2>Recent images</h2>
      <button type="button" disabled={disabled} onClick={openLibrary}><Images size={16}/>Image library</button>
    </div>
    {images.length ? <div className="promo-recent-list">
      {images.slice(0, 6).map(({ src }, i) => <div className="promo-tile" key={src}>
        <button type="button" className="promo-pick" disabled={disabled} aria-pressed={current === src}
          aria-label={`Show recent image ${i + 1}`} onClick={() => select(src)}>
          <img src={src} loading="lazy" alt=""/>
        </button>
        <DeleteImage src={src} label={`Delete recent image ${i + 1}`} remove={remove} disabled={disabled || loading}/>
      </div>)}
    </div> : loading ? <div className="promo-recent-list" role="status" aria-label="Loading recent images">
      {Array.from({ length: 6 }, (_, i) => <span key={i}/>)}
    </div> : failed ? <p role="alert">Couldn’t load recent images. <button type="button" onClick={retryLoad}>Try again</button></p>
      : <p>Images you generate are saved here.</p>}
  </section>;
}

function ResultActions({ src, shopId, expand }: { src: string; shopId?: string; expand: () => void }) {
  const name = new URL(src).pathname.split("/").pop()!;
  const extension = name.split(".").pop()?.toUpperCase();
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setDownloading(true);
    setError("");
    try {
      const res = await apiRequest("GET", "/api/newsletter-images/generated/" + encodeURIComponent(name) + "/download", undefined, { shopId });
      const blob = await res.blob();
      if (!blob.size || !promoImageTypes.includes(blob.type)) throw new Error();
      const anchor = document.createElement("a");
      anchor.href = URL.createObjectURL(blob);
      anchor.download = "promo-" + name;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(anchor.href), 30_000);
    } catch {
      setError("Couldn’t download the image. Try again.");
    } finally {
      setDownloading(false);
    }
  }

  async function copy() {
    setError("");
    try {
      await navigator.clipboard.writeText(src);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Allow clipboard access to copy the image link.");
    }
  }

  return <div className="promo-result-actions">
    <button type="button" onClick={expand}><Expand size={16}/>Expand</button>
    <button type="button" className="nl-btn" onClick={copy}>{copied ? <Check size={16}/> : <Link2 size={16}/>}{copied ? "Copied" : "Copy link"}</button>
    <button type="button" className="nl-btn nl-primary" onClick={download} disabled={downloading}>
      {downloading ? <Loader2 className="animate-spin" size={16}/> : <Download size={16}/>}Download {extension}
    </button>
    {error && <p role="alert" className="ev-promo-error">{error}</p>}
  </div>;
}

function Studio({ shopId }: { shopId?: string }) {
  const { t } = useTranslation();
  const generator = usePromoGenerator(shopId);
  const { preview, setPreview, busy, stop, generate, description, files, setFiles, setDescription, setError } = generator;
  const [createFormat, setCreateFormat] = useState<PromoFormat>("landscape");
  const [edit, setEdit] = useState<Edit | null>(null);
  const [source, setSource] = useState<{ src: string; format: PromoFormat }>();
  const sourceFormat = source?.src === preview ? source.format : undefined;
  const format = edit ? edit.format ?? sourceFormat : createFormat;
  const valid = edit ? promoDescription.safeParse(edit.changes).success : generator.valid;
  const [library, setLibrary] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [showExample, setShowExample] = useState(true);
  const result = useRef<HTMLElement>(null);
  const brief = useRef<HTMLElement>(null);
  const gallery = useGeneratedImages(shopId);
  const selected = gallery.images.findIndex(image => image.src === preview);
  const empty = !description && !files.length;
  const exampleVisible = showExample && (empty || description === example);

  async function tryExample() {
    setAdding(true);
    try {
      const response = await fetch(photo);
      if (!response.ok) throw new Error();
      setFiles([new File([await response.blob()], "sneaker.webp", { type: "image/webp" })]);
      setDescription(example);
      setShowExample(true);
      setError("");
      document.getElementById("ev-promo-description")?.scrollIntoView({ block: "nearest" });
    } catch {
      setError("Couldn’t load the example. Try your own photo.");
    } finally {
      setAdding(false);
    }
  }

  function reset() {
    stop();
    setSource(undefined);
    setEdit(null);
    setShowExample(false);
    setDescription("");
    setFiles([]);
    setError("");
    setPreview("");
    setCreateFormat("landscape");
  }

  function startNew() {
    reset();
    requestAnimationFrame(() => {
      brief.current?.scrollIntoView({ block: "nearest" });
      document.getElementById("ev-promo-description")?.focus({ preventScroll: true });
    });
  }

  function showResult() {
    requestAnimationFrame(() => result.current?.scrollIntoView({ block: "nearest" }));
  }

  function startEdit(src: string, focusBrief = true) {
    if (!edit || src !== preview) setEdit({ changes: "", files: [] });
    setPreview(src);
    setError("");
    setLibrary(false);
    if (focusBrief) requestAnimationFrame(() => brief.current?.scrollIntoView({ block: "nearest" }));
  }

  function browse(offset: number) {
    const index = (selected + offset + gallery.images.length) % gallery.images.length;
    startEdit(gallery.images[index].src, false);
  }

  async function remove(src: string) {
    const name = new URL(src).pathname.split("/").pop();
    if (!name) throw new Error("Missing image filename");
    const response = await apiRequest("DELETE", "/api/newsletter-images/generated/" + encodeURIComponent(name), undefined, { shopId });
    if (response.status !== 204) throw new Error("Deletion failed");
    gallery.forget(src);
    if (preview === src) {
      setEdit(null);
      setSource(undefined);
      setPreview("");
      setError("");
    }
  }

  async function submit() {
    if (!format) return;
    const src = await generate(format, edit ? { src: preview, changes: edit.changes, files: edit.files } : undefined);
    if (!src) return;
    if (edit) setEdit({ changes: "", files: [], saved: true });
    showResult();
    gallery.add(src);
  }

  return <PromotionsShell className="promo-studio" title={t("navigation.promoStudio")}>
    <div className="promo-workspace">
      <section ref={brief} className="promo-brief ai-promo" aria-label="Promo settings">
        <fieldset disabled={busy || adding} className="ev-promo-body">
          {edit ? <>
            <EditFields src={preview} edit={edit} change={changes => {
              setEdit({ ...edit, changes, saved: false });
              setError("");
            }}/>
            <PromoReferences editing files={edit.files} setError={setError}
              updateFiles={update => setEdit(current => current && { ...current, files: update(current.files), saved: false })}/>
            {generator.error && <p role="alert" className="ev-promo-error">{generator.error}</p>}
          </> : <PromoFields generator={generator}/>}
          <div>
            <strong className="ev-promo-label">Image format</strong>
            <div className="promo-formats" role="group" aria-label="Image format">
              {promoFormat.options.map(value => <button key={value} type="button" aria-pressed={format === value}
                onClick={() => edit ? setEdit({ ...edit, format: value }) : setCreateFormat(value)}>
                <span style={{ aspectRatio: promoRatios[value].replace(":", "/") }} />
                {value[0].toUpperCase() + value.slice(1)}<small>{promoRatios[value]}</small>
              </button>)}
            </div>
          </div>
        </fieldset>
        <div className="ev-promo-actions">
          {busy ? <button type="button" onClick={stop}>Stop generating</button> : <>
            {edit ? <button type="button" className="promo-reset" onClick={() => { setEdit(null); setError(""); }}>
              {edit.changes || edit.files.length ? "Cancel" : "Done"}
            </button> : !preview && (!empty || format !== "landscape") && <button type="button" className="promo-reset" disabled={adding} onClick={reset}>
              <RotateCcw size={15}/>Start over
            </button>}
            <button type="button" className="ev-promo-primary" disabled={!valid || !format || adding} aria-describedby="promo-note" onClick={submit}>
              <WandSparkles size={18}/>{edit ? "Generate new version" : "Generate promo"}
            </button>
          </>}
          <p id="promo-note">{edit ? "Meta Muse Image 2 · Each edit saves a separate image."
            : valid || busy ? "Meta Muse Image 2 · Results are saved to your image library."
            : "Describe your promotion to get started."}</p>
        </div>
      </section>
      <section ref={result} className="promo-output" aria-label="Promo preview">
        <div className="promo-bar">
          <h2>{!busy && !preview && exampleVisible ? "Example promo" : "Preview"}</h2>
          {preview && !busy && !edit && <button type="button" onClick={() => startEdit(preview)}><Pencil size={15}/>Edit image</button>}
          {preview && !busy && <ResultActions key={preview} src={preview} shopId={shopId} expand={() => setExpanded(true)}/>}
          {!preview && !busy && empty && <button type="button" disabled={adding} onClick={tryExample}>
            {adding ? <Loader2 className="animate-spin" size={16}/> : <WandSparkles size={16}/>}Try this example
          </button>}
        </div>
        <div className="promo-stage">
          {busy ? <div className="promo-pending ai-promo" data-format={format}><PromoProgress/></div> : preview
            ? <div className="promo-tile" key={preview}>
              <button type="button" className="promo-preview-button" aria-label={edit ? "Expand image" : "Edit this preview"}
                onClick={() => edit ? setExpanded(true) : startEdit(preview)}>
                <img className="promo-output-image" src={preview} alt="Generated promotional graphic"
                  onLoad={({ currentTarget: image }) => setSource({ src: preview, format: image.naturalWidth === image.naturalHeight
                    ? "square" : image.naturalWidth > image.naturalHeight ? "landscape" : "portrait" })}/>
              </button>
              <DeleteImage src={preview} label="Delete preview image" remove={remove} disabled={gallery.loading}/>
            </div>
            : exampleVisible ? <div className="promo-sample" data-format={format}>
              <img src={photo} alt="Red sneaker"/>
              <div>Weekend<br/>drop<br/><span>20% off</span></div>
            </div> : <div className="promo-pending promo-empty ai-promo" data-format={format}>
              <Images size={28} aria-hidden="true"/>
              <p>Your new promo will appear here.</p>
            </div>}
        </div>
        {preview && <div className="promo-navigation">
          {!busy && selected >= 0 && gallery.images.length > 1 && <div role="group" aria-label="Browse designs">
            <button type="button" aria-label="Previous design" onClick={() => browse(-1)}><ChevronLeft size={18}/></button>
            <span aria-live="polite">{selected + 1} of {gallery.images.length}</span>
            <button type="button" aria-label="Next design" onClick={() => browse(1)}><ChevronRight size={18}/></button>
          </div>}
          <button type="button" className="nl-btn" onClick={startNew}>
            <Plus size={16}/>New promo
          </button>
        </div>}
      </section>
      <Recent gallery={gallery} current={preview} disabled={busy || adding} select={startEdit}
        remove={remove} openLibrary={() => setLibrary(true)}/>
    </div>
    <Dialog open={library} onOpenChange={setLibrary}>
      {library && <Library current={preview} gallery={gallery} select={startEdit} remove={remove}/>}
    </Dialog>
    <Dialog open={expanded} onOpenChange={setExpanded}>
      <DialogContent className="promo-enlarged" aria-describedby={undefined}>
        <DialogTitle className="sr-only">Full promo preview</DialogTitle>
        <img src={preview} alt="Full promotional graphic"/>
      </DialogContent>
    </Dialog>
  </PromotionsShell>;
}

export default function PromoStudio() {
  const { hasPermission, isLoading, error } = usePermissions();
  const shopId = useAppSelector(state => state.shop.selectedShopId) ?? undefined;
  const { t } = useTranslation();
  if (isLoading || !hasPermission("newsletters.create")) return <PromotionsShell title={t("navigation.promoStudio")}>
    <p role="status">{isLoading ? "Loading studio…" : error ? "Couldn’t check permissions. Reload to try again."
      : "You need permission to create newsletters to use Promo Studio."}</p>
  </PromotionsShell>;
  return <Studio key={shopId} shopId={shopId}/>;
}
