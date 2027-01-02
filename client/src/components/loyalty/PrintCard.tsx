import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Download, Gift, LoaderCircle, Printer, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { themes, type Program } from "@shared/loyalty";
import { ThemeSample } from "./StampCard";
import { loyaltyPoster } from "./loyaltyPoster";

type Props = { program: Program; business: string; image: string; url: string };

export function PrintCard({ program, business, image, url }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState("");
  const [mode, setMode] = useState<"templates" | "plain">("templates");
  const [theme, setTheme] = useState(program.theme);
  const [sample, setSample] = useState<HTMLSpanElement | null>(null);
  const gift = useRef<SVGSVGElement>(null);
  const [template, setTemplate] = useState<{ theme: Program["theme"]; src: string }>();
  const [failed, setFailed] = useState(false);
  const templates = mode === "templates";
  const preview = open && templates && template?.theme === theme ? template.src : undefined;
  const collect = t("loyalty.posterCollect", { count: program.goal });
  const join = t("loyalty.posterJoin");
  const instructions = t("loyalty.posterInstructions");

  useEffect(() => {
    if (!open || !templates || !sample || !gift.current || sample.dataset.card !== theme) return;
    let current = true;
    let src: string | undefined;
    setTemplate(undefined);
    setFailed(false);
    void loyaltyPoster({ ...program, theme }, image, { business, sample, gift: gift.current },
      { collect, join, instructions }).then(blob => {
        if (!current) return;
        src = URL.createObjectURL(blob);
        setTemplate({ theme, src });
      }).catch(() => { if (current) setFailed(true); });
    return () => {
      current = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [open, templates, sample, theme, program, image, business, collect, join, instructions]);

  const plain = <>
    <strong>{business}</strong>
    <h1>{program.reward}</h1>
    <p>{t("loyalty.goal", { count: program.goal })}</p>
    <img src={image} alt=""/>
    <h2>{t("loyalty.qr")}</h2>
    <small>{url}</small>
  </>;
  const ready = mode === "plain" || (!!preview && loaded === preview);
  return <>
    <Dialog.Root open={open} onOpenChange={next => {
      if (!next) { setMode("templates"); setTemplate(undefined); setFailed(false); }
      setOpen(next);
    }}>
      <Dialog.Trigger className="nl-btn"><Printer size={17}/>{t("loyalty.print")}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="ly-install-backdrop"/>
        <Dialog.Content className="ly-print-dialog">
          <Dialog.Close className="ly-print-close" aria-label={t("common.close")}><X size={19}/></Dialog.Close>
          <div className="ly-proof" data-template={templates}>
            {preview ? <img src={preview} onLoad={() => setLoaded(preview)} alt={t("loyalty.templatePreview", { theme: t("loyalty." + theme) })}/>
              : !templates && <div>{plain}</div>}
            {templates && !ready && !failed && <span role="status"><LoaderCircle className="animate-spin"/>{t("common.loading")}</span>}
          </div>
          <div className="ly-print-options">
            <Dialog.Title>{t("loyalty.print")}</Dialog.Title>
            <div className="ly-print-modes">
              {(["templates", "plain"] as const).map(key =>
                <button key={key} aria-pressed={mode === key} onClick={() => {
                  if (mode === key) return;
                  setMode(key);
                  setTemplate(undefined);
                  setFailed(false);
                }}>{t("loyalty.printMode." + key)}</button>)}
            </div>
            <Dialog.Description>{t(templates ? "loyalty.templateInfo" : "loyalty.shareInfo")}</Dialog.Description>
            {templates && <>
              <div className="ly-themes" role="group" aria-label={t("loyalty.theme")}>
                {themes.map(key => <button key={key}
                  onClick={() => { if (key !== theme) { setTheme(key); setFailed(false); } }} aria-pressed={key === theme}>
                  <ThemeSample theme={key} sampleRef={theme === key ? setSample : null}/>{t("loyalty." + key)}{theme === key && <Check size={20}/>}
                </button>)}
              </div>
              <span hidden><Gift ref={gift}/></span>
            </>}
            {templates && failed && <p role="alert">{t("loyalty.templateFailed")}</p>}
            <button className="ly-print-action ly-print-primary" onClick={() => window.print()} disabled={!ready}>
              <Printer size={17}/>{t(templates ? "loyalty.printPoster" : "loyalty.plainPrint")}
            </button>
            {templates && <a className="ly-print-action" href={preview} aria-disabled={!preview} download="loyalty-poster.png">
              <Download size={17}/>{t("loyalty.posterDownload")}
            </a>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    {createPortal(preview ? <section className="ly-print ly-print-poster"><img src={preview} alt=""/></section>
      : <section className="ly-print">{plain}</section>, document.body)}
  </>;
}
