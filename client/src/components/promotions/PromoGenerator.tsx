import { useEffect, useRef, useState } from "react";
import { CircleAlert, ImagePlus, X } from "lucide-react";
import { promoDescription, promoImageBytes, promoImageLimit, promoImageTypes, type PromoFormat } from "@shared/aiPromo";
import { apiRequest } from "@/lib/queryClient";
import "./aiPromo.css";

function PhotoStack() {
  return <svg className="ev-promo-photo-stack" viewBox="0 0 108 82" fill="none" aria-hidden="true">
    <g transform="rotate(-13 43 41)">
      <rect x="12" y="12" width="62" height="54" rx="9" fill="#d9c8ff" stroke="#fff" strokeWidth="3"/>
      <path d="M15 53 35 30 56 54Z" fill="#aa8cf3"/>
    </g>
    <g transform="rotate(9 63 45)">
      <rect x="31" y="19" width="64" height="54" rx="9" fill="#fff"/>
      <rect x="35" y="23" width="56" height="42" rx="5" fill="#e9dcff"/>
      <circle cx="50" cy="36" r="7" fill="#ffad75"/>
      <path d="M35 55 45 46Q48 43 51 46L71 65H40Q35 65 35 60Z" fill="#a587ee"/>
      <path d="M48 65 70 39Q73 35 77 39L91 53V60Q91 65 86 65Z" fill="#7652cf"/>
    </g>
    <path d="M91 2Q92 13 103 14 92 15 91 26 90 15 79 14 90 13 91 2Z" fill="#9463ed"/>
    <path d="M15 59Q16 67 24 68 16 69 15 77 14 69 6 68 14 67 15 59Z" fill="#ffad75"/>
  </svg>;
}

function Reference({ file, number, remove }: { file: File; number?: number; remove: (error?: string) => void }) {
  const [preview, setPreview] = useState<{ file: File; url: string }>();
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <div className="ev-promo-reference">
    {preview?.file === file && <img src={preview.url} alt={file.name}
      onError={() => remove("Couldn’t read “" + file.name + "”. Choose another image.")}/>}
    {number && <span className="promo-reference-number">{number}</span>}
    <button type="button" aria-label={"Remove " + file.name} onClick={() => remove()}><X size={15}/></button>
  </div>;
}

export function usePromoGenerator(shopId?: string) {
  const [busy, setBusy] = useState(false);
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function stop() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
  }

  async function generate(format?: PromoFormat, revision?: { src: string; changes: string; files: File[] }) {
    const prompt = promoDescription.safeParse(revision ? revision.changes : description);
    if (request.current || !prompt.success) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const data = new FormData();
      data.append("description", prompt.data);
      if (format) data.append("format", format);
      if (revision) {
        const name = new URL(revision.src).pathname.split("/").pop();
        if (!name || !format) throw new Error("Invalid image selection");
        data.append("sourceImage", name);
      }
      (revision ? revision.files : files).forEach(file => data.append("images", file));
      const response = await apiRequest("POST", format ? "/api/newsletters/ai/promo" : "/api/newsletters/ai/editor-v1/promo", data, { shopId, signal: controller.signal });
      const { src } = await response.json();
      if (controller.signal.aborted) return;
      if (typeof src !== "string" || !src.startsWith("https://")) throw new Error();
      if (revision?.src === src) {
        setError("The same image was returned. Try New design or describe a specific change.");
        return;
      }
      // Keep the previous result available until the replacement can be displayed.
      const image = new Image();
      image.src = src;
      await image.decode();
      if (controller.signal.aborted) return;
      setPreview(src);
      return src;
    } catch (err) {
      if (controller.signal.aborted) return;
      const message = (err as { data?: { message?: string } }).data?.message;
      setError(err instanceof DOMException && err.name === "EncodingError"
        ? "Couldn’t load the preview. Check Generated images before trying again."
        : message || "Couldn’t create the promo. Check your connection and try again.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  const valid = promoDescription.safeParse(description).success;
  return { description, setDescription, files, setFiles, preview, setPreview, error, setError, busy, stop, generate, valid };
}

export function PromoFields({ generator }: { generator: ReturnType<typeof usePromoGenerator> }) {
  const { description, setDescription, files, setFiles, error, setError } = generator;
  return <>
    <div>
      <div className="ev-promo-label">
        <label htmlFor="ev-promo-description">Describe your product or promotion</label>
        <span>{description.length} / 2000</span>
      </div>
      <textarea id="ev-promo-description" value={description} maxLength={2000} rows={4}
        onChange={e => setDescription(e.target.value)}
        placeholder="Try “20% off our new cold brew this weekend. Show the bottle on ice with a bold headline.”"/>
    </div>
    <PromoReferences files={files} updateFiles={setFiles} setError={setError}/>
    {error && <p role="alert" className="ev-promo-error"><CircleAlert size={17}/>{error}</p>}
  </>;
}

export function PromoReferences({ files, updateFiles, setError, editing = false }: {
  files: File[]; updateFiles: (update: (current: File[]) => File[]) => void;
  setError: (message: string) => void; editing?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function addFiles(uploads: File[]) {
    if (files.length + uploads.length > promoImageLimit) return setError(`Choose up to ${promoImageLimit} reference images.`);
    if (uploads.some(file => !promoImageTypes.includes(file.type) || !file.size || file.size > promoImageBytes)) {
      return setError("Choose JPEG, PNG or WebP images up to 5 MB each.");
    }
    updateFiles(current => [...current, ...uploads]);
    setError("");
  }

  return <div>
    <div className="ev-promo-label"><strong>Reference images</strong>
      <span>{files.length ? `${files.length} of ${promoImageLimit}` : "Optional"}</span>
    </div>
    <input hidden multiple type="file" ref={input} accept={promoImageTypes.join(",")} aria-label="Reference images"
      onChange={event => { addFiles(Array.from(event.target.files ?? [])); event.target.value = ""; }}/>
    <div className="ev-promo-uploads" data-dragging={dragging} data-empty={!files.length}
      onDragOver={event => { event.preventDefault(); setDragging(!input.current?.matches(":disabled")); }}
      onDragLeave={event => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDragging(false); }}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        if (!input.current?.matches(":disabled")) addFiles(Array.from(event.dataTransfer.files));
      }}>
      {files.map((file, i) => <Reference key={i} file={file} number={editing ? i + 1 : undefined}
        remove={(message = "") => { updateFiles(current => current.filter(item => item !== file)); setError(message); }}/>)}
      {files.length < promoImageLimit && <button type="button" className="ev-promo-upload" onClick={() => input.current?.click()}>
        {files.length ? <><ImagePlus size={22}/>Add more</> : <>
          <PhotoStack/>
          <span><strong>{editing ? "Upload logos or photos" : "Upload images"}</strong> or drag them here
            <small>Up to {promoImageLimit} JPG, PNG or WebP files · 5 MB each</small>
          </span>
        </>}
      </button>}
    </div>
  </div>;
}

export function PromoProgress() {
  return <div className="ev-promo-progress" role="status">
    <PhotoStack/>
    <strong>Creating your promo…</strong>
    <span>Keep this window open while your image is generated.</span>
    <div className="ev-promo-track"/>
  </div>;
}
