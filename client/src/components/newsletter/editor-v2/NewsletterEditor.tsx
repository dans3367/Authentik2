import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Images, PanelsTopLeft, ArrowUp, ArrowUpLeft, ArrowUpRight, Check, SlidersHorizontal, CalendarDays, Dumbbell, Medal, UserRound, Loader2, Megaphone, Newspaper, Sparkles, Undo2, Tags, ShoppingBag, Gift } from "lucide-react";
import { LetterLayout } from "@shared/newsletterLayouts";
import type { PhotoStyles } from "@shared/newsletterPhoto";
import { draftSchema, type Draft, type NewsletterPhoto, type NewsletterTheme, type PhotoIssue } from "@shared/newsletterV2";
import { showcaseTheme, v3StreamType, type DraftV3, type V3Stage } from "@shared/newsletterV3";
import type { NewsletterV1 } from "@shared/newsletterV1";
import { toV1 } from "../editor-v3/toV1";
import { HtmlLetter, type ImageTarget } from "../editor-v3/HtmlLetter";
import type { ImagePreviewState } from "../editor-v3/ImagePreview";
import { useDraftZoom } from "../editor-v3/useDraftZoom";
import { ChangeImage } from "../editor-v3/ChangeImage";
import { ImageDirection } from "../editor-v3/ImageDirection";
import { buttonPrompt, QuickEdits } from "../editor-v3/QuickEdits";
import { BuildingNewsletter } from "../editor-v3/BuildingNewsletter";
import { emptyOffer, filledItems, OfferItems, readOffer } from "../editor-v3/OfferItems";
import { SuggestIdeas } from "../editor-v3/SuggestIdeas";
import { businessExamples, promotionExamples } from "../editor-v3/businessExamples";
import { readDraft } from "../editor-v3/readDraft";
import { prepareRevision } from "../editor-v3/textRevision";
import { apiRequest } from "@/lib/queryClient";
import { Switch } from "@/components/ui/switch";
import { DesignControls } from "./DesignControls";
import { themeEdition, ThemePicker, ThemeShowcase, type DefaultThemeProps } from "./ThemePicker";
import { themeSamples } from "./themeSamples";
import "./editor.css";
import "../editor-v3/studio.css";

const starters = [
  {
    icon: Megaphone, name: "Product launch", hint: "Introduce something new",
    prompt: "Introduce our new small-batch coffee subscription to regular customers. Each month we pick two single-origin coffees and include brew tips. Invite readers to reply with their favorite roast.",
  },
  {
    icon: Newspaper, name: "Monthly roundup", hint: "Share news and highlights",
    prompt: "Write a warm monthly update for our bookshop. We’ve opened a reading nook, started a staff picks shelf and brought back Sunday story time. Ask readers what we should read next.",
  },
  {
    icon: CalendarDays, name: "Event invite", hint: "Bring people together",
    prompt: "Invite our community to a beginner pottery workshop this Saturday at 10 am in our studio. Clay and tools are included. Keep it personal and ask people to reply to reserve a spot.",
  },
];

const marketStarters = [
  {
    icon: Tags, name: "Weekend sale", hint: "Promote a discount code",
    prompt: "Run a weekend sale on coffee gear. Use code BREW20 for 20% off through Sunday. Feature a French press ($42, https://example.com/press) and a coffee grinder ($65, https://example.com/grinder). Show the listed prices. Link the main Shop the sale button to https://example.com/coffee.",
  },
  {
    icon: ShoppingBag, name: "New arrivals", hint: "Show off a collection",
    prompt: "Launch our new everyday bags. Introduce a canvas tote for $38 and a black backpack for $75. Use a product photo for each. Invite people to explore the collection at https://example.com/bags.",
  },
  {
    icon: Gift, name: "Gift guide", hint: "Pair products by occasion",
    prompt: "Create a housewarming gift guide for a friend who loves hosting. Feature our olive wood serving board ($48) and linen napkin set ($32). Invite readers to reply for help choosing a gift.",
  },
];

const pulseStarters = [
  {
    icon: Dumbbell, name: "Class lineup", hint: "Share this week’s schedule",
    prompt: "Announce our weekly gym lineup. Strength Club meets Monday at 6 pm for 45 minutes with barbells. Boxing Basics is Wednesday at 7 am for 30 minutes with bags and gloves. Welcome first-timers and link Book a class to https://example.com/classes.",
  },
  {
    icon: Medal, name: "Gym challenge", hint: "Invite members to join in",
    prompt: "Invite members to our four-week attendance challenge starting next Monday. They can pick any two classes each week and collect a stamp at reception after each visit. Ask them to reply to join. Keep it friendly and team-focused.",
  },
  {
    icon: UserRound, name: "Coach spotlight", hint: "Introduce a new trainer",
    prompt: "Introduce Alex, our new strength coach who loves making the weights room feel welcoming. Invite beginners to a free studio tour this Saturday at 10 am. Ask members to reply with questions for Alex.",
  },
];

const themePrompts: Partial<Record<NewsletterTheme, { examples: typeof starters; placeholder: string }>> = {
  market: { examples: marketStarters, placeholder: "Share the offer, product names, prices and shop links you want to feature…" },
  pulse: { examples: pulseStarters, placeholder: "Share your classes, coaches, session times and booking link…" },
};

function themeIdeas(theme: NewsletterTheme): { examples: typeof starters; placeholder?: string } {
  const preset = themePrompts[theme];
  if (preset) return preset;
  if (theme === "basic") return { examples: starters };
  const sample = themeSamples[theme];
  return { examples: [
    { icon: Newspaper, name: sample.kicker, hint: "Try the featured example",
      prompt: [sample.headline, sample.intro, ...sample.stories.flat(), sample.closing].join("\n") },
    ...sample.stories.map(([name, text], index) => ({
      icon: index ? Megaphone : Sparkles, name, hint: index ? "Write an announcement" : "Spotlight a story",
      prompt: (index ? "Write a short announcement" : "Write a newsletter feature") + " about “" + name + "”. " + text,
    })),
  ] };
}

function PaperPlane() {
  return <svg className="nv-plane" viewBox="0 0 220 100" fill="none" aria-hidden="true">
    <path d="M4 63C21 36 73 41 72 68C71 90 40 85 51 64C60 46 80 79 106 58" stroke="#9976DC" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="4 6"/>
    <g stroke="#342655" strokeWidth="2.3" strokeLinejoin="round">
      <path d="M79 38L163 8L132 79L114 57L105 72L103 49Z" fill="#D2BCFF"/>
      <path d="M79 38L163 8L103 49Z" fill="#F7F1FF"/>
      <path d="M103 49L163 8L111 54L105 72Z" fill="#9769F6"/>
      <path d="M105 72L111 54L119 62Z" fill="#553692"/>
      <path d="M111 54L163 8L132 79Z" fill="#B895FF"/>
    </g>
    <path d="M171 46Q173 58 184 59Q173 61 171 72Q169 61 158 59Q169 58 171 46Z" fill="#FFB45F" stroke="#643A25" strokeWidth="1.5"/>
    <path d="M85 8V22M78 15H92M191 27V35M187 31H195" stroke="#9D76E7" strokeWidth="2.6" strokeLinecap="round"/>
  </svg>;
}

function Photo({ photo, styles }: { photo: NewsletterPhoto; styles?: PhotoStyles }) {
  const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
  return <figure className="nv-photo" data-state={state}>
    {state === "failed" ? (
      <div role="status">
        <span>Couldn’t load this photo. {photo.alt}</span>
        <button type="button" onClick={() => setState("loading")}>Retry photo</button>
      </div>
    ) : (
      <img src={photo.src} alt={photo.alt} width="100%" loading="eager" style={styles?.image}
        onLoad={() => setState("loaded")} onError={() => setState("failed")} />
    )}
  </figure>;
}

function Letter({ draft }: { draft: Draft }) {
  const { letter } = draft;
  return <article className="nv-paper" data-theme={letter.theme ?? "basic"} aria-label="Newsletter draft">
    <div className="nv-envelope"><span>Subject</span><strong>{draft.subject}</strong></div>
    <LetterLayout letter={letter} renderPhoto={(photo, styles) => <Photo key={photo.src} photo={photo} styles={styles} />} />
  </article>;
}

const photoMessages: Record<PhotoIssue["reason"], string> = {
  rateLimited: "Unsplash has reached its search limit. You can keep editing and retry photos later.",
  configuration: "Photo search needs an administrator to check the Unsplash access key.",
  unavailable: "Photo search is temporarily unavailable. You can retry photos without changing the text.",
  noMatch: "No matching photo was found for part of the draft. Try describing a different scene.",
};

function PhotoNotice({ issue, busy, retry }: { issue: PhotoIssue; busy: boolean; retry: () => void }) {
  const [waiting, setWaiting] = useState(Boolean(issue.retryAfterMs));
  useEffect(() => {
    if (!issue.retryAfterMs) return;
    const timer = window.setTimeout(() => setWaiting(false), issue.retryAfterMs);
    return () => window.clearTimeout(timer);
  }, [issue]);
  return <p className="nv-photo-notice" role="status">
    {photoMessages[issue.reason]}
    {issue.reason !== "noMatch" && <button type="button" disabled={busy || waiting} onClick={retry}>Retry photos</button>}
  </p>;
}

type StudioDraft = Draft | DraftV3;

interface Props extends DefaultThemeProps {
  promotion?: boolean;
  shopId?: string;
  version: "v2" | "v3";
  onCopyToV1: (doc: NewsletterV1) => void;
  draft?: StudioDraft;
  publisher?: string;
  businessType?: string | null;
  loadingBusinessType?: boolean;
  suggestionScope?: string;
  onChange: (draft: StudioDraft) => void;
  writing: boolean;
  onWriting: (writing: boolean) => void;
  onPromptPending?: (pending: boolean) => void;
  disabled: boolean;
}

export default function NewsletterEditor({ promotion, shopId, version, onCopyToV1, draft, publisher, businessType, loadingBusinessType, suggestionScope, onChange, writing, onWriting, onPromptPending, disabled, defaultTheme, onDefaultTheme }: Props) {
  const [prompt, setPrompt] = useState("");
  const [generateImages, setGenerateImages] = useState(false);
  const [imageDirection, setImageDirection] = useState("");
  const isV3 = version === "v3";
  const canGenerateImages = isV3 && !draft;
  const aiImagesEnabled = canGenerateImages && generateImages;
  const [offerDraft, setOfferDraft] = useState(emptyOffer);
  const showcase = version === "v3" && promotion;
  // Items only shape a new email. Afterwards the draft itself holds them.
  const items = showcase && !draft ? filledItems(offerDraft) : [];
  const [missingDetails, setMissingDetails] = useState<string[]>([]);
  const hasPrompt = prompt.trim().length > 0 || items.length > 0 || (aiImagesEnabled && !!imageDirection.trim());
  useLayoutEffect(() => {
    if (!hasPrompt || !onPromptPending) return;
    onPromptPending(true);
    return () => onPromptPending(false);
  }, [hasPrompt, onPromptPending]);

  const canSubmit = (prompt.trim().length >= 3 || (items.length > 0 && !prompt.trim())) && prompt.trim() !== buttonPrompt.trim();
  const [history, setHistory] = useState<{ draft: StudioDraft; issue?: PhotoIssue; missingPhotos: boolean }[]>([]);
  const [missingPhotos, setMissingPhotos] = useState(false);
  const [image, setImage] = useState<ImageTarget | { html: string }>();
  const [issue, setIssue] = useState<PhotoIssue>();
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const reader = useRef<HTMLDivElement>(null);
  const zoom = useDraftZoom(reader, !!draft && "html" in draft);
  const busy = writing || disabled;
  const [pickedTheme, setPickedTheme] = useState<NewsletterTheme>();
  const [customizing, setCustomizing] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const editGroup = useRef<string | symbol | undefined>(undefined);
  const structured = draft && "letter" in draft ? draft : undefined;
  const selectedTheme = pickedTheme ?? defaultTheme;
  const theme = showcase ? showcaseTheme(selectedTheme)
    : structured ? structured.letter.theme ?? "basic" : selectedTheme ?? (promotion ? "market" : "basic");
  const request = useRef<AbortController | null>(null);
  const [stage, setStage] = useState<V3Stage>();
  const [reveal, setReveal] = useState<"created" | "revised">();
  const [imagePreview, setImagePreview] = useState<ImagePreviewState>();
  const building = isV3 && writing && !imagePreview;

  useEffect(() => () => request.current?.abort(), []);

  // Keep the outgoing illustration mounted until the reader settles. With
  // reduced motion there is no animation to wait for.
  useLayoutEffect(() => {
    if (!reveal) return;
    const entrance = reader.current?.getAnimations().find(a => a instanceof CSSAnimation && a.animationName === "nv-reveal");
    if (!entrance) {
      setReveal(undefined);
      return;
    }
    let active = true;
    const finish = () => { if (active) setReveal(undefined); };
    entrance.finished.then(finish, finish);
    return () => { active = false; };
  }, [reveal]);

  function cancel() {
    request.current?.abort();
    request.current = null;
    setImagePreview(undefined);
    onWriting(false);
    requestAnimationFrame(() => input.current?.focus());
  }

  const createLabel = promotion ? "Create promotional email" : "Create newsletter";
  const { examples, placeholder } = promotion
    ? { examples: showcase ? promotionExamples(businessType) : marketStarters, placeholder: showcase
      ? items.length ? "Anything else? Add the occasion, a discount, promo code or deadline (optional)…"
      : "Or describe your offer, who it’s for and how to order or book. Include any prices, links or promo codes…"
      : "Describe the offer, who qualifies, when it ends and how to redeem it…" }
    : isV3
    ? { examples: businessExamples(businessType), placeholder: undefined }
    : themeIdeas(theme);
  const shortcut = navigator.platform.includes("Mac") ? "⌘ Enter" : "Ctrl Enter";

  // One undo step per field edit or color picker drag.
  function remember(group?: string | symbol) {
    if (draft && (!group || editGroup.current !== group)) {
      setHistory(previous => [...previous.slice(-9), { draft, issue, missingPhotos }]);
    }
    editGroup.current = group;
  }

  function editionFor(selected: NewsletterTheme) {
    return structured?.letter.edition ?? themeEdition(selected, publisher);
  }

  // V2 theme switches are independent of copy and design revisions.
  // V3 revisions and undo always restore the complete HTML snapshot.
  function applyDraft(next: StudioDraft, selected = theme) {
    editGroup.current = undefined;
    if ("html" in next) onChange(next);
    else onChange({ ...next, letter: { ...next.letter, promotion, theme: selected, edition: editionFor(selected) } });
    reader.current?.scrollTo(0, 0);
  }

  const themePicker = <ThemePicker promotion={promotion} showcaseOnly={showcase} theme={theme} disabled={busy} defaultTheme={defaultTheme} onDefaultTheme={onDefaultTheme}
    open={browsing} onOpenChange={setBrowsing} onSelect={name => {
    if (structured) applyDraft(structured, name);
    else setPickedTheme(name);
  }}/>;

  function fill(text: string) {
    setPrompt(text);
    setError("");
    input.current?.focus();
    // Suggestions can sit well below the composer. Show the text they filled in.
    if (isV3) input.current?.form?.scrollIntoView({ block: "nearest" });
  }

  async function write(retryPhotos = false) {
    if (busy || request.current || (retryPhotos ? !draft || !issue : !canSubmit)) return;
    const { offer, problem } = items.length ? readOffer(offerDraft) : {};
    if (problem) {
      setError(problem);
      return;
    }
    const controller = isV3 ? new AbortController() : null;
    request.current = controller;
    setReveal(undefined);
    setStage(undefined);
    onWriting(true);
    setRetrying(retryPhotos);
    setError("");
    let previewShown = false;
    try {
      if (controller) {
        const { signal } = controller;
        const revision = draft && "html" in draft ? prepareRevision(draft) : undefined;
        const response = await apiRequest("POST", "/api/newsletters/ai/editor-v3", {
          prompt, offer, promotion, ...(revision?.request ?? { theme, edition: editionFor(theme) }),
          ...(aiImagesEnabled && { generateImages: true, imageDirection: imageDirection.trim() || undefined }),
        }, { shopId, signal, headers: { Accept: v3StreamType } });
        const downloads: Promise<void>[] = [];
        const { photosUnavailable, missingDetails: missing, requestedRewrites, ...result } = await readDraft(response, next => {
          if (!signal.aborted) setStage(next);
        }, ({ draft: snapshot, update }) => {
          if (signal.aborted) return;
          if ("layout" in update) {
            previewShown = true;
            setPrompt("");
            setReveal("created");
            setImagePreview({ layout: update.layout, results: {} });
          } else {
            downloads.push(new Promise<void>(loaded => {
              setImagePreview(previous => previous && {
                ...previous, results: { ...previous.results, [update.slot]: { src: update.src, loaded } },
              });
            }));
          }
          onChange(snapshot);
        });
        // The last URL and the final draft can arrive together. Keep the
        // placeholders up until the browser loads the images, even on slow links.
        if (downloads.length && !signal.aborted) {
          const limit = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
          await Promise.race([Promise.all(downloads), new Promise<void>(resolve => {
            limit.addEventListener("abort", () => resolve(), { once: true });
          })]);
        }
        if (signal.aborted) return;
        const next = revision ? revision.apply(result, requestedRewrites) : result;
        remember();
        setMissingPhotos(!!photosUnavailable);
        if (!draft) setMissingDetails(missing ?? []);
        if (previewShown) onChange(next);
        else {
          setReveal(draft ? "revised" : "created");
          applyDraft(next);
        }
        setPrompt("");
        return;
      }
      const response = retryPhotos
        ? await apiRequest("POST", "/api/newsletters/ai/editor-v2/photos", { current: draft, requests: issue?.requests }, { shopId })
        : await apiRequest("POST", "/api/newsletters/ai/editor-v2", { prompt, promotion, current: draft, theme, pendingPhotos: issue?.requests }, { shopId });
      const data = await response.json();
      const result = draftSchema.parse(data);
      if (!data.designOnly) setIssue(data.photoIssue);
      if (retryPhotos && JSON.stringify(result.letter.photos) === JSON.stringify(structured?.letter.photos)) return;
      remember();
      applyDraft(result);
      if (!retryPhotos) setPrompt("");
    } catch (e) {
      if (controller?.signal.aborted) return;
      if (previewShown) {
        setError("Image generation stopped. Your draft and finished images are still here.");
        return;
      }
      const { status, data } = e as { status?: number; data?: { message?: unknown } };
      const message = typeof data?.message === "string" ? data.message :
        status === 429 ? "Please wait a minute before trying again." :
        status === 401 ? "Your session has expired. Sign in to continue." :
        status === 403 ? "You don’t have permission to generate newsletters." :
        e instanceof TypeError ? "Couldn’t reach the server. Check your connection and try again." :
        "Couldn’t read the draft. Please try again.";
      setError(message + (draft ? " Your draft is unchanged." : " Your idea is still here."));
    } finally {
      // Cancel releases the editor immediately. A late response must not
      // clear the busy state of a subsequent request.
      if (!controller?.signal.aborted) {
        request.current = null;
        setImagePreview(undefined);
        setRetrying(false);
        onWriting(false);
      }
    }
  }

  function submitShortcut(event: React.KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void write();
    }
  }

  const imageOptions = canGenerateImages && <div className={showcase ? "nv-ad-options" : undefined}
    onKeyDown={showcase ? undefined : submitShortcut}>
    <label className="nv-ai-images">
      <Switch checked={generateImages} onCheckedChange={setGenerateImages} disabled={busy}
        aria-describedby={showcase ? "nv-ad-help" : undefined}/>
      Generate images with AI
      <span aria-hidden="true">{showcase ? "Experimental" : "Beta"}</span>
    </label>
    {showcase && <p id="nv-ad-help">{generateImages
      ? "Each ad includes the item name and any price you enter. Editing the email later won’t change the image."
      : "Turn on to create ads with your item names and prices. Leave off to use stock photos."}</p>}
    {generateImages && <ImageDirection promotion={promotion} value={imageDirection} onChange={setImageDirection} disabled={busy}/>}
  </div>;

  const composer = <form className="nv-composer" onSubmit={event => { event.preventDefault(); void write(); }}
    onKeyDown={submitShortcut}>
    {showcase && !draft && <OfferItems value={offerDraft} ads={aiImagesEnabled} disabled={busy} onChange={next => { setError(""); setOfferDraft(next); }}/>}
    {showcase && imageOptions}
    <textarea
      ref={input}
      aria-label={draft ? "Revision instructions" : promotion ? "Promotional email idea" : "Newsletter idea"}
      placeholder={draft ? (isV3 ? "What would you like to change?"
        : "Ask for edits, like “Use bullet points and a navy background”") :
        placeholder ?? "Tell me what’s happening, who it’s for and what you’d like them to do…"}
      value={prompt}
      maxLength={4000}
      disabled={writing}
      onChange={event => { setError(""); setPrompt(event.target.value); }}
    />
    {!draft && themePicker}
    {prompt.length > 3500 && !draft && <span className="nv-count">{prompt.length} / 4000</span>}
    {isV3 && !draft && canSubmit && !busy && <span className="nv-shortcut" aria-hidden="true">{shortcut}</span>}
    <button className="nv-submit" type="submit" title={shortcut} aria-keyshortcuts="Meta+Enter Control+Enter" disabled={busy || !canSubmit}
      aria-label={draft ? "Apply changes" : createLabel}>
      {writing ? <Loader2 size={18} className="animate-spin"/> : draft ? <ArrowUp size={21}/> : <Sparkles size={17}/>}
      {!draft && (writing ? "Writing and finding photos…" : createLabel)}
    </button>
  </form>;

  const intro = <>
    {!isV3 && <div className="nv-eyebrow">Editor {version}</div>}
    <h1>{showcase ? "What are you showcasing?" : <>What’s the <em>{promotion ? "offer?" : "story?"}</em></>}</h1>
    <p>{showcase ? "Add your products or services and we’ll build the email around them."
      : promotion ? "Give customers a reason to act. Include the benefit, a deadline and a link or promo code."
      : isV3 ? "Describe your story and how it should look. You can change any detail as you go."
      : "Share your idea and AI will write the newsletter and find matching photos."}</p>
  </>;

  return <div className="nv-studio" data-building={building || undefined} data-reveal={reveal}>
    {(building || reveal) && <BuildingNewsletter promotion={promotion} revising={reveal ? reveal === "revised" : !!draft}
      leaving={!!reveal} stage={stage} onCancel={cancel}/>}
    {!draft ? <div className="nv-start">
      <div className="nv-welcome">
        {isV3 ? <div className="nv-intro">
          {intro}
          <img src="/images/zippy-painter.webp" alt="" width="720" height="720"/>
        </div> : <><PaperPlane/>{intro}</>}
        {composer}
        {!showcase && imageOptions}
        {error && <p className="nv-error" role="alert">{error}</p>}
        {isV3 ? <SuggestIdeas key={suggestionScope} promotionOnly={promotion} featured={items.some(item => item.name.trim()) ? `Promote these ${offerDraft.kind}s: ${items.map(item => item.name.trim()).filter(Boolean).join(", ")}.` : undefined} businessType={businessType}
          starterTitles={examples.map(example => example.name)} disabled={busy || !!loadingBusinessType} picked={prompt} onPick={fill}/>
          : <h2>Try an example</h2>}
        <div className="nv-starters" aria-busy={loadingBusinessType}>
          {loadingBusinessType ? <p role="status">Loading examples…</p> : examples.map(({ icon: Icon, name, hint, prompt: example }) => {
            const picked = isV3 && prompt === example;
            const Action = picked ? Check : isV3 ? ArrowUpLeft : ArrowUpRight;
            return <button key={name} disabled={busy} aria-pressed={isV3 ? picked : undefined} onClick={() => fill(example)}>
              <span><Icon size={19}/></span><Action size={16}/>
              <strong>{name}</strong>{hint}
            </button>;
          })}
        </div>
      </div>
      {isV3 && <ThemeShowcase promotion={promotion} theme={theme} disabled={busy} onBrowse={() => setBrowsing(true)}/>}
    </div> : <>
      <div key="draft" className="nv-reader" ref={reader}>
        <div className="nv-caption" ref={zoom.caption}>
          {!isV3 && <span className="nv-eyebrow">Editor {version}</span>}
          <span className="nv-stage" aria-live="polite">
            {imagePreview ? "Creating images…" : retrying ? "Finding photos…" : writing ? "Revising…" : isV3 && !history.length ? "Click text to edit" : "Draft"}
          </span>
          {imagePreview && <button type="button" className="nv-undo" onClick={cancel}>Stop generating</button>}
          {history.length > 0 && <button className="nv-undo" disabled={busy} onClick={() => {
            const previous = history[history.length - 1];
            applyDraft(previous.draft);
            setIssue(previous.issue);
            setMissingPhotos(previous.missingPhotos);
            setHistory(history.slice(0, -1));
            setError("");
          }}><Undo2 size={15}/> Undo revision</button>}
          {"html" in draft && !imagePreview && <button type="button" className="nv-customize" disabled={busy}
            onClick={() => setImage({ html: draft.html })}>
            <Images size={15}/>Generated images
          </button>}
          {"html" in draft && !imagePreview && <button type="button" className="nv-customize" disabled={busy}
            onClick={() => onCopyToV1(toV1(draft.html))}>
            <PanelsTopLeft size={15}/>Edit in v1
          </button>}
          {structured && <>
            <button type="button" className="nv-customize" disabled={busy} aria-expanded={customizing}
              aria-controls="nv-design" onClick={() => {
                editGroup.current = undefined;
                setCustomizing(!customizing);
              }}>
              <SlidersHorizontal size={15}/>Customize
            </button>
            {themePicker}
            {customizing && <DesignControls theme={theme} design={structured.letter.design} disabled={busy}
              onChange={(design, group) => {
                remember(group);
                onChange({ ...structured, letter: { ...structured.letter, design } });
              }} />}
          </>}
        </div>
        {"html" in draft ? <>
          <div className="nv-canvas" ref={zoom.canvas} style={zoom.style}>
            <HtmlLetter draft={draft} imagePreview={imagePreview} disabled={busy} onImage={setImage} onError={setError} onText={(patch, group) => {
              remember(group);
              setError("");
              onChange({ ...draft, ...patch });
            }}/>
          </div>
          {image && image.html === draft.html && <ChangeImage target={image} shopId={shopId} generated onClose={() => setImage(undefined)}
            onReplace={html => {
              setImage(undefined);
              if (html === draft.html) return;
              remember();
              setError("");
              onChange({ ...draft, html });
            }}/>}
        </> : <Letter draft={draft}/>}
      </div>
      <div className="nv-dock">
        {error && <p className="nv-error" role="alert">{error}</p>}
        {missingDetails.length > 0 && !writing && <p className="nv-photo-notice" role="status">
          Not found in the draft as you entered them: {missingDetails.join("; ")}.
          <button type="button" disabled={busy} onClick={() => {
            fill("Add these details exactly as written, each with its own item:\n" + missingDetails.join("\n"));
            setMissingDetails([]);
          }}>Add them</button>
          <button type="button" onClick={() => setMissingDetails([])}>Dismiss</button>
        </p>}
        {missingPhotos && !writing && <p className="nv-photo-notice" role="status">
          {showcase && generateImages
            ? "Some ads couldn’t be created. Check the offer details and use Generated images to add a saved image."
            : "Some photos were unavailable. Ask for photos again or describe a different scene."}
        </p>}
        {issue && !writing && <PhotoNotice issue={issue} busy={busy} retry={() => void write(true)} />}
        {"html" in draft ? <div className="nv-draft-tools">
          <QuickEdits promotion={promotion} disabled={busy} onPick={fill}/>
          {zoom.controls}
        </div> : <div className="nv-prompts">
          <button type="button" disabled={busy} onClick={() => fill(buttonPrompt)}>Add button</button>
          {["Shorten", draft.letter.design?.layout === "paragraphs" ? "Use bullets" : "Use paragraphs",
            draft.letter.photos?.length ? "Swap photos" : "Add photos", "New subject"].map(label =>
            <button key={label} disabled={busy} onClick={() => fill(label)}>{label}</button>)}
        </div>}
        {composer}
      </div>
    </>}
  </div>;
}
