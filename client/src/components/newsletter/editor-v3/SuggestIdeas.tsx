import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Loader2, Newspaper, Sparkles, Tag } from "lucide-react";
import { ideaBatchSchema, type NewsletterIdea } from "@shared/newsletterIdeas";
import { apiRequest } from "@/lib/queryClient";
import "./suggestIdeas.css";

interface Props {
  businessType?: string | null;
  starterTitles: string[];
  disabled: boolean;
  onPick: (prompt: string) => void;
}

export function SuggestIdeas({ businessType, starterTitles, disabled, onPick }: Props) {
  const [batches, setBatches] = useState<NewsletterIdea[][]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const panel = useRef<HTMLElement>(null);
  const ideas = batches[page];

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    // The user may have started writing while the model was working.
    if (ideas && !(document.activeElement instanceof HTMLTextAreaElement)) {
      panel.current?.scrollIntoView({ block: "nearest" });
    }
  }, [ideas]);

  async function suggest() {
    if (disabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest("POST", "/api/newsletters/ai/editor-v3/ideas", {
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        exclude: [...starterTitles, ...batches.slice(-10).flat().map(idea => idea.title)],
      }, { signal: controller.signal });
      const batch = ideaBatchSchema.parse(await response.json());
      if (controller.signal.aborted) return;
      setBatches([...batches, batch.ideas]);
      setPage(batches.length);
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

  return <section className="nv-ideas" ref={panel} aria-label="Newsletter and promotion ideas">
    <div className="nv-ideas-heading">
      <h2>Try an example{businessType && <span> · {businessType}</span>}</h2>
      <button type="button" className="nv-suggest" disabled={disabled || loading} onClick={suggest}>
        {loading ? <Loader2 size={16} className="animate-spin"/> : <Sparkles size={16}/>}
        {loading ? "Finding ideas…" : "Suggest more"}
      </button>
    </div>
    <div className="sr-only" role="status">
      {loading ? "Finding five new ideas" : ideas && `Showing five ideas, set ${page + 1} of ${batches.length}`}
    </div>
    {error && <p className="nv-error" role="alert">{error}</p>}
    {ideas && <>
      <div className="nv-idea-nav">
        <p>Choose an idea to edit it before creating your email.</p>
        {batches.length > 1 && <div>
          <button type="button" aria-label="Previous ideas" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={16}/></button>
          {page + 1} / {batches.length}
          <button type="button" aria-label="Next ideas" disabled={page + 1 === batches.length} onClick={() => setPage(page + 1)}><ChevronRight size={16}/></button>
        </div>}
      </div>
      <div className="nv-idea-list">
        {ideas.map(idea => {
          const promotion = idea.kind === "promotion";
          const Icon = promotion ? Tag : Newspaper;
          return <button key={idea.title} type="button" disabled={disabled} onClick={() => onPick(idea.prompt)}>
            <span data-kind={idea.kind}><Icon size={14}/>{promotion ? "Promotion" : "Newsletter"}</span>
            <strong>{idea.title}</strong>
            <small>{idea.hook}</small>
            <ArrowUpRight size={16}/>
          </button>;
        })}
      </div>
    </>}
  </section>;
}
