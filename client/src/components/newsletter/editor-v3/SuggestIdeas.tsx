import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, History, Loader2, Newspaper, PencilLine, Sparkles, Star, Tag, X } from "lucide-react";
import { ideaBriefLimit, ideaHistorySchema, savedIdeaBatchSchema, type IdeaHistoryView, type IdeaKind, type SavedIdeaBatch } from "@shared/newsletterIdeas";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiRequest } from "@/lib/queryClient";
import "./suggestIdeas.css";

interface Props {
  promotionOnly?: boolean;
  businessType?: string | null;
  /** Names the items already entered, so quick ideas are about them. */
  featured?: string;
  starterTitles: string[];
  disabled: boolean;
  /** The composer's current text, used to mark the idea it came from. */
  picked?: string;
  onPick: (prompt: string) => void;
}

const endpoint = "/api/newsletters/ai/editor-v3/ideas";
const day = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });
const time = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });
type Picker = Pick<Props, "disabled" | "onPick"> & { favorites: ReturnType<typeof useIdeaFavorites> };

function useIdeaFavorites() {
  // Both the inline list and the dialog can display the same saved suggestion.
  const [changes, setChanges] = useState<Record<string, { value: boolean; pending?: boolean; failed?: boolean }>>({});

  function state(batch: SavedIdeaBatch, index: number) {
    return changes[batch.id + ":" + index] ?? { value: !!batch.ideas[index].favorite };
  }

  async function toggle(batch: SavedIdeaBatch, index: number) {
    const current = state(batch, index);
    if (current.pending) return;
    const key = batch.id + ":" + index;
    const favorite = !current.value;
    setChanges(prev => ({ ...prev, [key]: { value: current.value, pending: true } }));
    try {
      const response = await apiRequest("PATCH", endpoint + "/favorite", { batchId: batch.id, index, favorite });
      if ((await response.json()).favorite !== favorite) throw new Error("Favorite was not saved");
      setChanges(prev => ({ ...prev, [key]: { value: favorite } }));
    } catch {
      setChanges(prev => ({ ...prev, [key]: { value: current.value, failed: true } }));
    }
  }
  return { state, toggle, saving: Object.values(changes).some(change => change.pending) };
}

function IdeaList({ batch, disabled, picked, onPick, favorites, favoritesOnly }: Picker & Pick<Props, "picked"> & { batch: SavedIdeaBatch; favoritesOnly?: boolean }) {
  return <div className="nv-idea-list">
    {batch.ideas.map((idea, index) => {
      const { value, pending, failed } = favorites.state(batch, index);
      if (favoritesOnly && !value) return null;
      const promotion = idea.kind === "promotion";
      const Icon = promotion ? Tag : Newspaper;
      return <div key={index} className="nv-idea-card" data-kind={idea.kind}>
        <button className="nv-idea-pick" type="button" disabled={disabled} aria-pressed={picked === undefined ? undefined : picked === idea.prompt} onClick={() => onPick(idea.prompt)}>
          <span aria-hidden={favoritesOnly ? undefined : true}>{favoritesOnly ? <Icon size={16} aria-label={promotion ? "Promotional email" : "Newsletter"}/> : index + 1}</span>
          <strong>{idea.title}</strong>
          <small>{idea.hook}</small>
        </button>
        <button type="button" className="nv-idea-star" aria-pressed={value} aria-label={`Favorite ${idea.title}`}
          title={value ? "Remove from favorites" : "Add to favorites"} disabled={disabled || pending}
          onClick={() => favorites.toggle(batch, index)}>
          {pending ? <Loader2 size={17} className="animate-spin"/> : <Star size={18} fill={value ? "currentColor" : "none"}/>}
        </button>
        {failed && <p role="alert">Couldn’t save this change. Try the star again.</p>}
      </div>;
    })}
  </div>;
}

function PastIdeas({ kind, latest, promotionOnly, ...picker }: Picker & Pick<Props, "promotionOnly"> & { kind: IdeaHistoryView; latest?: SavedIdeaBatch }) {
  const [batches, setBatches] = useState<SavedIdeaBatch[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [before, setBefore] = useState<number>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  // Opening Favorites immediately after starring an idea must include that write.
  const waiting = kind === "favorites" && !batches.length && picker.favorites.saving;
  useEffect(() => {
    if (waiting) return;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setFailed(false);
      try {
        const url = endpoint + "?kind=" + kind + (before ? "&before=" + before : "");
        const response = await apiRequest("GET", url, undefined, { signal: controller.signal });
        const page = ideaHistorySchema(kind).parse(await response.json());
        if (controller.signal.aborted) return;
        setBatches(previous => before ? [...previous, ...page.batches] : page.batches);
        setHasMore(page.hasMore);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [kind, before, retry, waiting]);

  // A generation can finish while the user is reading an earlier set.
  const history = latest && !batches.some(row => row.id === latest.id) ? [latest, ...batches] : batches;
  const favoritesOnly = kind === "favorites";
  const rows = favoritesOnly
    ? history.filter(batch => (!promotionOnly || batch.ideas[0].kind === "promotion") &&
      batch.ideas.some((_, i) => picker.favorites.state(batch, i).value))
    : history;
  return <>
    {rows.map((batch, index) => {
      const date = new Date(batch.createdAt);
      const label = day.format(date);
      return <div key={batch.id}>
        {(!index || day.format(new Date(rows[index - 1].createdAt)) !== label) && <h3>{label}</h3>}
        {favoritesOnly ? <IdeaList batch={batch} {...picker} favoritesOnly/> : <details className="nv-idea-run">
          <summary>
            <time dateTime={batch.createdAt}>{time.format(date)}</time>
            <strong>{batch.ideas[0].title}</strong>
            <ChevronDown size={16} aria-hidden="true"/>
          </summary>
          <IdeaList batch={batch} {...picker}/>
        </details>}
      </div>;
    })}
    {loading ? <p role="status">Loading past ideas…</p> : failed ? <div role="alert">
      Couldn’t load past ideas. <button type="button" onClick={() => setRetry(retry + 1)}>Try again</button>
    </div> : hasMore ? <button type="button" className="nv-older" onClick={() => setBefore(batches.at(-1)?.id)}>
      {favoritesOnly ? "Load older favorites" : "Load older ideas"}
    </button> : !rows.length && <p role="status">{favoritesOnly
      ? "Star an idea to find it here."
      : `No past ${kind} ideas yet.`}</p>}
  </>;
}

function useIdeaDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return dialog;
}

type Suggestion = { kind: IdeaKind; brief?: string };

function BriefDialog({ kind, setKind, value, onChange, onSubmit, disabled, onClose }: {
  kind: IdeaKind; setKind?: (kind: IdeaKind) => void;
  value: string; onChange: (value: string) => void;
  onSubmit: (suggestion: Suggestion) => void; disabled: boolean; onClose: () => void;
}) {
  const dialog = useIdeaDialog();
  const promotion = kind === "promotion";
  const brief = value.trim();
  return <dialog ref={dialog} className="nv-idea-dialog nv-brief" data-kind={kind} aria-labelledby="nv-brief-title"
    onClick={event => { if (event.target === dialog.current) onClose(); }}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <form onSubmit={event => {
      event.preventDefault();
      if (!disabled && brief) onSubmit({ kind, brief });
    }}>
      <div className="nv-idea-title">
        <Sparkles size={21} aria-hidden="true"/>
        <h2 id="nv-brief-title">What do you have in mind?</h2>
        <button type="button" aria-label="Close details" onClick={onClose}><X size={18}/></button>
      </div>
      {setKind && <div className="nv-idea-switch" role="group" aria-label="Idea type">
        <button type="button" aria-pressed={!promotion} onClick={() => setKind("newsletter")}><Newspaper size={16}/>Newsletter</button>
        <button type="button" aria-pressed={promotion} onClick={() => setKind("promotion")}><Tag size={16}/>Promotional email</button>
      </div>}
      <div className="nv-brief-body">
        <label htmlFor="nv-brief">{promotion ? "What’s the offer and who can use it?" : "What do you want to share with readers?"}</label>
        <textarea id="nv-brief" maxLength={ideaBriefLimit} value={value} onChange={event => onChange(event.target.value)}
          placeholder={promotion
            ? "This weekend, first-time customers get 20% off their first order with code WELCOME."
            : "Show new subscribers how we choose local ingredients. Keep it friendly and invite them to ask questions."}/>
        <div className="nv-brief-actions">
          <span>{value.length} / {ideaBriefLimit}</span>
          <button type="submit" className="nv-submit" disabled={disabled || !brief}><Sparkles size={16}/>Suggest 5 ideas</button>
        </div>
      </div>
    </form>
  </dialog>;
}

function HistoryDialog({ initialKind, latest, disabled, onPick, onClose, favorites, promotionOnly }: Picker & Pick<Props, "promotionOnly"> & {
  initialKind: IdeaKind; latest?: SavedIdeaBatch; onClose: () => void;
}) {
  const dialog = useIdeaDialog();
  const [kind, setKind] = useState<IdeaHistoryView>(initialKind);

  function pick(prompt: string) {
    dialog.current?.close();
    onPick(prompt);
    onClose();
  }

  return <dialog ref={dialog} className="nv-idea-dialog" data-kind={kind} aria-labelledby="nv-idea-title"
    onClick={event => { if (event.target === dialog.current) onClose(); }}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="nv-idea-window">
      <div className="nv-idea-title">
        <History size={21} aria-hidden="true"/>
        <h2 id="nv-idea-title">Past suggestions</h2>
        <button type="button" aria-label="Close past suggestions" onClick={onClose}><X size={18}/></button>
      </div>
      <div className="nv-idea-switch" role="group" aria-label="Idea type">
        {!promotionOnly && <button type="button" aria-pressed={kind === "newsletter"} onClick={() => setKind("newsletter")}><Newspaper size={16}/>Newsletters</button>}
        <button type="button" aria-pressed={kind === "promotion"} onClick={() => setKind("promotion")}><Tag size={16}/>Promotional emails</button>
        <button type="button" aria-pressed={kind === "favorites"} onClick={() => setKind("favorites")}><Star size={16}/>Favorites</button>
      </div>
      <div className="nv-idea-scroll" key={kind}>
        <PastIdeas promotionOnly={promotionOnly} favorites={favorites} kind={kind} latest={latest?.ideas[0].kind === kind ? latest : undefined} disabled={disabled} onPick={pick}/>
      </div>
      <div className="nv-idea-footer">Choose an idea to edit it in the composer.</div>
    </div>
  </dialog>;
}

export function SuggestIdeas({ promotionOnly, featured, businessType, starterTitles, disabled, picked, onPick }: Props) {
  const initialKind = promotionOnly ? "promotion" : "newsletter";
  const favorites = useIdeaFavorites();
  const panel = useRef<HTMLElement>(null);
  const request = useRef<AbortController | null>(null);
  const [batches, setBatches] = useState<SavedIdeaBatch[]>([]);
  const [page, setPage] = useState(0);
  // Only a new generation fades in. Paging back to an earlier set is instant.
  const [arrived, setArrived] = useState(false);
  const [requested, setRequested] = useState<Suggestion>({ kind: initialKind });
  const [briefKind, setBriefKind] = useState<IdeaKind>();
  const [briefs, setBriefs] = useState({ newsletter: "", promotion: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<IdeaKind>();
  const batch = batches[page];
  const kind = batch?.ideas[0].kind ?? requested.kind;
  const Icon = kind === "promotion" ? Tag : Newspaper;

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (batch && !panel.current?.querySelector("dialog[open]") && !(document.activeElement instanceof HTMLTextAreaElement)) {
      panel.current?.scrollIntoView({ block: "nearest" });
    }
  }, [batch]);

  async function generate(suggestion: Suggestion) {
    if (disabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setRequested(suggestion);
    setBriefKind(undefined);
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest("POST", endpoint, {
        ...suggestion, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, exclude: starterTitles,
      }, { signal: controller.signal });
      const batch = savedIdeaBatchSchema(suggestion.kind).parse(await response.json());
      if (controller.signal.aborted) return;
      setBatches(previous => [batch, ...previous]);
      setPage(0);
      setArrived(true);
    } catch (error) {
      if (controller.signal.aborted) return;
      const { status, data } = error as { status?: number; data?: { message?: unknown } };
      setError(typeof data?.message === "string" ? data.message :
        status === 429 ? "Please wait a minute before asking for more ideas." :
        "Couldn’t load suggestions. Try again in a moment.");
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  function turnTo(next: number) {
    setArrived(false);
    setPage(next);
  }

  const suggestLabel = <>
    {loading ? <Loader2 size={16} className="animate-spin"/> : <Sparkles size={16}/>}
    {loading ? "Finding ideas…" : "Suggest more"}
  </>;

  return <section ref={panel} className="nv-ideas" aria-label={initialKind === "promotion" ? "Offer suggestions" : "Newsletter and promotional email ideas"}>
    <div className="nv-ideas-heading">
      <h2>{promotionOnly ? <>Promotion ideas{businessType && <span> · {businessType}</span>}</> : "Ideas for your business"}</h2>
      <div className="nv-idea-actions">
        <button type="button" className="nv-suggest nv-past" disabled={disabled} aria-haspopup="dialog"
          onClick={() => setHistory(loading ? requested.kind : kind)}>
          <History size={16}/>Past suggestions
        </button>
        {promotionOnly ? <>
          <button type="button" className="nv-suggest nv-details" disabled={disabled || loading}
            aria-label="Add details" title="Add details" aria-haspopup="dialog" onClick={() => setBriefKind("promotion")}>
            <PencilLine size={16}/>
          </button>
          <button type="button" className="nv-suggest" disabled={disabled || loading} onClick={() => generate({ kind: "promotion", brief: featured?.slice(0, ideaBriefLimit) })}>
            {suggestLabel}
          </button>
        </> : <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="nv-suggest" disabled={disabled || loading}>
              {suggestLabel}
              {!loading && <ChevronDown size={14} aria-hidden="true"/>}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} className="w-48 rounded-2xl p-1.5 shadow-lg">
            <DropdownMenuLabel className="px-3 text-xs text-muted-foreground">Quick ideas</DropdownMenuLabel>
            <DropdownMenuItem disabled={disabled} onSelect={() => generate({ kind: "newsletter" })}
              className="cursor-pointer gap-3 rounded-lg px-3 py-2.5 focus:bg-violet-50 dark:focus:bg-violet-950">
              <Newspaper aria-hidden="true" className="text-violet-600 dark:text-violet-300"/>Newsletter
            </DropdownMenuItem>
            <DropdownMenuItem disabled={disabled} onSelect={() => generate({ kind: "promotion" })}
              className="cursor-pointer gap-3 rounded-lg px-3 py-2.5 focus:bg-emerald-50 dark:focus:bg-emerald-950">
              <Tag aria-hidden="true" className="text-emerald-700 dark:text-emerald-300"/>Promotional email
            </DropdownMenuItem>
            <DropdownMenuSeparator/>
            <DropdownMenuItem disabled={disabled} aria-haspopup="dialog" onSelect={() => setBriefKind(error ? requested.kind : kind)}
              className="cursor-pointer gap-3 rounded-lg px-3 py-2.5">
              <PencilLine aria-hidden="true"/>Add details…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>}
      </div>
    </div>
    <div role="status" className="sr-only">
      {loading ? `Finding five new ${requested.kind === "promotion" ? "promotional email" : "newsletter"} ideas` : batch && `Showing five ${kind === "promotion" ? "promotional email" : "newsletter"} ideas, set ${batches.length - page} of ${batches.length}`}
    </div>
    {error && <p role="alert" className="nv-error">{error} <button type="button" disabled={disabled} onClick={() => generate(requested)}>Try again</button></p>}
    {batch && <div className="nv-idea-results" data-kind={kind} data-arrived={arrived || undefined}>
      <div className="nv-idea-caption">
        <h3><Icon size={16}/>{kind === "promotion" ? "Promotional email ideas" : "Newsletter ideas"}</h3>
        {batches.length > 1 && <div className="nv-idea-pages">
          <button type="button" aria-label="Previous ideas" disabled={page + 1 === batches.length} onClick={() => turnTo(page + 1)}><ChevronLeft size={16}/></button>
          {batches.length - page} / {batches.length}
          <button type="button" aria-label="Next ideas" disabled={page === 0} onClick={() => turnTo(page - 1)}><ChevronRight size={16}/></button>
        </div>}
      </div>
      <IdeaList key={batch.id} batch={batch} favorites={favorites} disabled={disabled} picked={picked} onPick={onPick}/>
      <button type="button" className="nv-history-link" aria-haspopup="dialog" disabled={disabled} onClick={() => setHistory(kind)}>
        <History size={15}/>View past suggestions
      </button>
    </div>}
    {briefKind && <BriefDialog kind={briefKind} setKind={promotionOnly ? undefined : setBriefKind} value={briefs[briefKind]}
      onChange={value => setBriefs(prev => ({ ...prev, [briefKind]: value }))}
      disabled={disabled || loading} onSubmit={generate} onClose={() => setBriefKind(undefined)}/>}
    {history && <HistoryDialog promotionOnly={promotionOnly} favorites={favorites} initialKind={history} latest={batches[0]} disabled={disabled} onPick={onPick} onClose={() => setHistory(undefined)}/>}
  </section>;
}
