import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export interface UnsplashPhoto {
  id: string;
  url: string;
  thumbUrl: string;
  alt: string;
  attribution: { name: string; profileUrl?: string };
}

// Unsplash asks apps to credit photographers with a link that names the app.
const credit = (url?: string) => {
  if (!url) return undefined;
  const link = new URL(url);
  link.searchParams.set("utm_source", "authentik");
  link.searchParams.set("utm_medium", "referral");
  return link.href;
};

const reason = (error: unknown) => (error instanceof Error ? error.message.replace(/^\d+:\s*/, "") : "");

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & (
  | { target?: 'card'; onSelect: (url: string) => void }
  | { target: 'form'; background?: boolean; onSelect: (photo: UnsplashPhoto) => void }
);

export function UnsplashCoverPicker(props: Props) {
  const { open, onOpenChange } = props;
  const isForm = props.target === 'form';
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer.unsplash" });
  const { t: header } = useTranslation(undefined, { keyPrefix: "formBuilder.headerImage" });
  const { toast } = useToast();
  const [adding, setAdding] = useState<string | null>(null);

  async function choose(photo: UnsplashPhoto) {
    // Forms stage the selection until Save, including for a new form with no ID yet.
    if (props.target === 'form') {
      props.onSelect(photo);
      onOpenChange(false);
      return;
    }
    setAdding(photo.id);
    try {
      const res = await apiRequest("POST", "/api/card-images/unsplash", { photoId: photo.id });
      const data = await res.json();
      props.onSelect(data.url);
      onOpenChange(false);
    } catch (error) {
      toast({ title: t("addFailed"), description: reason(error), variant: "destructive" });
    } finally {
      setAdding(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !adding && onOpenChange(next)}>
      <DialogContent className="flex max-h-[85vh] max-w-[95vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 pb-3 pt-6">
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{isForm ? header(props.background ? "backgroundDescription" : "description") : t("description")}</DialogDescription>
        </DialogHeader>

        <UnsplashSearch resource={isForm ? "forms" : "card-images"} adding={adding} choose={choose}
          placeholder={isForm ? header("placeholder") : t("placeholder")}
          empty={isForm ? header(props.background ? "backgroundEmpty" : "empty") : t("empty")} />
      </DialogContent>
    </Dialog>
  );
}

export function UnsplashSearch({ resource, adding, choose, placeholder, empty, gallery, shopId }: {
  resource: "forms" | "card-images" | "newsletter-images";
  adding: string | null;
  choose: (photo: UnsplashPhoto) => void;
  placeholder: string;
  empty: React.ReactNode;
  gallery?: boolean;
  shopId?: string;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: "ecards.designer.unsplash" });
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");
  const [results, setResults] = useState<UnsplashPhoto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    if (gallery) void search("Nature");
    return () => pending.current?.abort();
  }, [gallery]);

  async function search(term: string, nextPage = 1) {
    if (!term.trim()) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setSearching(true);
    setSearchError("");
    try {
      const params = new URLSearchParams({ q: term.trim(), page: String(nextPage) });
      const res = await apiRequest("GET", `/api/${resource}/unsplash/search?${params}`, undefined, { signal: controller.signal, shopId });
      const data = await res.json();
      if (controller.signal.aborted) return;
      setResults((prev) => {
        if (nextPage === 1) return data.results;
        const seen = new Set(prev.map((photo) => photo.id));
        return [...prev, ...data.results.filter((photo: UnsplashPhoto) => !seen.has(photo.id))];
      });
      setSearched(term.trim());
      setPage(nextPage);
      setTotalPages(data.totalPages);
    } catch (error) {
      if (!controller.signal.aborted) setSearchError(reason(error) || t("searchFailed"));
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }

  return <>
    <form
      className="flex gap-2 border-b px-6 py-4"
      onSubmit={(event) => {
        event.preventDefault();
        void search(query);
      }}
    >
      <div className="relative min-w-0 flex-1">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="pl-8"
          maxLength={100}
          autoFocus
        />
      </div>
      <Button type="submit" disabled={!query.trim() || (searching && !gallery) || !!adding}>
        {searching && page === 1 ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
        {t("search")}
      </Button>
    </form>

    {gallery && <div className="flex shrink-0 gap-2 overflow-x-auto px-6 pt-3" aria-label="Photo topics" role="group">
      {["Nature", "Food", "Travel", "People", "Business", "Abstract"].map(topic =>
        <button key={topic} type="button" disabled={!!adding} aria-pressed={searched === topic}
          className="rounded-full border px-3 py-1 text-xs font-medium hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          onClick={() => { setQuery(""); void search(topic); }}>{topic}</button>)}
    </div>}
    {searchError && <p role="alert" className="px-6 pt-3 text-sm text-destructive">{searchError}</p>}
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
      {searching && !results.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="aspect-[3/2] animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : !results.length ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {searched ? t("noResults", { query: searched }) : empty}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {results.map((photo) => (
              <figure key={photo.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => void choose(photo)}
                  disabled={!!adding}
                  aria-label={photo.alt || photo.attribution.name}
                  className="relative block aspect-[3/2] w-full overflow-hidden rounded-lg border-2 border-transparent transition-colors hover:border-primary focus-visible:border-primary disabled:opacity-60"
                >
                  <img src={photo.thumbUrl} alt="" loading="lazy" className="size-full object-cover" />
                  {adding === photo.id && (
                    <span role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-black/50 text-xs text-white">
                      <Loader2 className="size-4 animate-spin" />
                      {t("adding")}
                    </span>
                  )}
                </button>
                <figcaption className="mt-1 truncate text-[11px] text-muted-foreground">
                  <a href={credit(photo.attribution.profileUrl)} target="_blank" rel="noreferrer" className="hover:underline">
                    {photo.attribution.name}
                  </a>
                  {" · "}
                  <a href={credit("https://unsplash.com/")} target="_blank" rel="noreferrer" className="hover:underline">
                    Unsplash
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>
          {page < totalPages && (
            <div className="mt-4 flex justify-center">
              <Button type="button" variant="outline" onClick={() => void search(searched, page + 1)} disabled={searching || !!adding}>
                {searching && <Loader2 className="size-4 animate-spin" />}
                {t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  </>;
}
