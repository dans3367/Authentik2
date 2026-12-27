import { useState } from "react";
import { ArrowLeft, Check, Expand, Shrink, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PromoFields, PromoProgress, usePromoGenerator } from "@/components/promotions/PromoGenerator";

export function AiPromo({ shopId, onClose, onApply }: {
  shopId?: string; onClose: () => void; onApply: (src: string, alt: string) => void;
}) {
  const generator = usePromoGenerator(shopId);
  const { preview, busy, stop, generate, valid } = generator;
  const [alt, setAlt] = useState("");
  const [view, setView] = useState<"edit" | "preview" | "expanded">("edit");
  const expanded = view === "expanded";
  const reviewing = expanded || view === "preview";

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="ai-promo" data-view={view}
      onEscapeKeyDown={event => {
        if (expanded || busy) event.preventDefault();
        if (expanded) setView("preview");
        if (busy) stop();
      }}
      onPointerDownOutside={event => { if (busy || expanded) event.preventDefault(); }}>
      <div className="ev-promo-header">
        <span className="ev-promo-mark"><Sparkles size={23}/></span>
        <div>
          <DialogTitle>AI Promo</DialogTitle>
          <DialogDescription>{reviewing ? "Check the wording, prices and product details."
            : "Create an email graphic with Meta Muse Image 2."}</DialogDescription>
        </div>
        {reviewing && <button type="button" className="ev-promo-zoom" onClick={() => setView(expanded ? "preview" : "expanded")}
          aria-label={expanded ? "Shrink preview" : "Expand preview"}>
          {expanded ? <Shrink size={17}/> : <Expand size={17}/>}
        </button>}
      </div>

      <div className="ev-promo-body" key={reviewing ? "review" : view}>
        {busy ? <PromoProgress/> : reviewing ? <>
          <div className="ev-promo-art">
            <img src={preview} alt="Generated promo preview"/>
          </div>
          {!expanded && <div>
            <div className="ev-promo-label"><label htmlFor="ev-promo-alt">Alt text</label><span>Optional</span></div>
            <textarea id="ev-promo-alt" value={alt} onChange={e => setAlt(e.target.value)} maxLength={500}
              placeholder="Describe the product and offer for screen readers." rows={2}/>
          </div>}
        </> : <PromoFields generator={generator}/>}
      </div>

      {!expanded && <div className="ev-promo-actions">
        {busy ? <button type="button" onClick={stop}>Stop generating</button> : reviewing ? <>
          <button type="button" onClick={() => setView("edit")}><ArrowLeft size={16}/>Edit and retry</button>
          <button type="button" className="ev-promo-primary" onClick={() => onApply(preview, alt.trim())}><Check size={17}/>Use promo</button>
        </> : <>
          {preview ? <button type="button" onClick={() => setView("preview")}>Back to preview</button>
            : <button type="button" onClick={onClose}>Cancel</button>}
          <button type="button" className="ev-promo-primary" disabled={!valid}
            onClick={async () => { if (await generate()) setView("preview"); }}>
            <Sparkles size={17}/>Generate promo
          </button>
        </>}
      </div>}
    </DialogContent>
  </Dialog>;
}
