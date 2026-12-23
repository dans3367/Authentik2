import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft, BookOpen, BriefcaseBusiness, Check, ChevronDown, ChevronLeft, ChevronRight, CloudSun,
  Coffee, Cog, Earth, Expand, Flag, Gamepad2, GraduationCap, HeartPulse, Languages, LayoutGrid,
  Leaf, Newspaper, Palette, PartyPopper, PawPrint,
  Pin, Plane, Search, ShoppingBag, Sprout, Users, Utensils, Wrench, X,
} from "lucide-react";
import { isIllustratedTheme } from "@shared/newsletterArtwork";
import { newsletterLayouts } from "@shared/newsletterLayouts";
import { coverPlaceholder } from "@shared/newsletterPhoto";
import { newsletterThemes, type Draft, type NewsletterTheme } from "@shared/newsletterV2";
import { themeSamples, type Sample } from "./themeSamples";
import "./themes.css";

const categories = {
  "All themes": LayoutGrid, Editorial: Newspaper, Business: BriefcaseBusiness, Retail: ShoppingBag,
  "Food & drink": Utensils, Wellness: HeartPulse, "Travel & events": Plane, Community: Users,
  "Home & garden": Sprout, "Arts & culture": Palette, Learning: GraduationCap,
  Celebrations: PartyPopper, Wildlife: PawPrint,
  "Local services": Wrench, "Earth science": Earth, Seasons: Leaf, "Work life": Coffee, Pastimes: Gamepad2,
  Engineering: Cog, Weather: CloudSun, Languages, "Serial fiction": BookOpen, Milestones: Flag,
};

export function themeEdition(theme: NewsletterTheme, publisher?: string) {
  if (theme !== "spectrum" && theme !== "folio") return;
  const now = new Date();
  return {
    date: new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    publisher: publisher?.trim().replace(/\s+/g, " ").slice(0, 160) || undefined,
  };
}

export function ThemeSample({ theme, edition, editable }: {
  theme: NewsletterTheme;
  edition?: Draft["letter"]["edition"];
  editable?: boolean;
}) {
  const { Layout } = newsletterLayouts[theme];
  const { kicker, headline, intro, stories, closing, action, photoId }: Sample = themeSamples[theme];
  // Local thumbnails and dummy links must never end up in a sent email.
  const src = editable ? `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=1200&q=80`
    : "/images/newsletter-themes/" + theme + ".webp";
  return <Layout letter={{
    theme, edition, kicker, headline, intro, closing, sections: stories.map(([heading, text]) => ({ heading, text })),
    photos: photoId ? [coverPlaceholder(src)] : [], action: { label: action, href: editable ? "" : "#" },
  }}/>;
}

function SampleLetter({ theme }: { theme: NewsletterTheme }) {
  return <div inert className="nt-sample"><ThemeSample theme={theme}/></div>;
}

function Thumbnail({ theme }: { theme: NewsletterTheme }) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = frame.current!;
    const observer = new ResizeObserver(([entry]) => {
      box.style.setProperty("--scale", String(entry.contentRect.width / 600));
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return <div ref={frame} className="nt-thumb" aria-hidden="true"><SampleLetter theme={theme}/></div>;
}

export interface DefaultThemeProps {
  /** The theme new newsletters start with. Unset when the user has no default. */
  defaultTheme?: NewsletterTheme;
  onDefaultTheme?: (theme: NewsletterTheme | null) => Promise<unknown>;
}

interface Props extends DefaultThemeProps {
  theme: NewsletterTheme;
  disabled: boolean;
  onSelect: (theme: NewsletterTheme) => void;
  /** Whether the gallery is open. The V3 theme preview opens it too. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A large sample of the chosen theme, shown beside the V3 composer on wide screens. */
export function ThemeShowcase({ theme, disabled, onBrowse }: Pick<Props, "theme" | "disabled"> & { onBrowse: () => void }) {
  return <aside className="nt-showcase" aria-label="Theme preview">
    <Thumbnail theme={theme}/>
    <div className="nt-showcase-label">
      <div><strong>{newsletterLayouts[theme].label}</strong>Sample content</div>
      <button type="button" disabled={disabled} aria-haspopup="dialog" onClick={onBrowse}>
        See all {newsletterThemes.length} themes
      </button>
    </div>
  </aside>;
}

export function ThemePicker({ theme, disabled, onSelect, defaultTheme, onDefaultTheme, open, onOpenChange }: Props) {
  return <>
    <button className="nt-trigger" type="button" title={`Browse all ${newsletterThemes.length} themes`} aria-haspopup="dialog" aria-expanded={open}
      disabled={disabled} onClick={() => onOpenChange(true)}>
      <img key={theme} src={"/images/newsletter-themes/" + theme + ".webp"} alt=""/>
      <span>Theme <strong>{newsletterLayouts[theme].label}</strong></span>
      <ChevronDown size={16}/>
    </button>
    {open && <ThemeGallery theme={theme} onSelect={onSelect} onClose={() => onOpenChange(false)}
      defaultTheme={defaultTheme} onDefaultTheme={onDefaultTheme}/>}
  </>;
}

export function ThemeGallery({ theme, onSelect, onClose, defaultTheme, onDefaultTheme, title = "Choose a theme", confirmation }: DefaultThemeProps & {
  theme?: NewsletterTheme;
  title?: string;
  /** Keep the gallery open while choosing a theme for a separate action. */
  confirmation?: ReactNode;
  onSelect: Props["onSelect"];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [category, setCategory] = useState("All themes");
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<NewsletterTheme>();
  const [saving, setSaving] = useState<NewsletterTheme>();
  const [failed, setFailed] = useState(false);
  const lastPreview = useRef<HTMLButtonElement | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  const matches = newsletterThemes.filter(name => {
    const { category, industry, keywords } = themeSamples[name];
    const medium = isIllustratedTheme(name) ? "illustration illustrated vector drawing" : "photo";
    const text = [name, category, industry, keywords, medium].join(" ").toLowerCase();
    return query.trim().toLowerCase().split(/\s+/).every(term => text.includes(term));
  });
  const inCategory = (key: string) => matches.filter(name => key === "All themes" || themeSamples[name].category === key);
  const results = inCategory(category);

  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    modal.querySelector('[aria-pressed="true"].nt-select')?.scrollIntoView({ block: "nearest" });
    return () => modal.close();
  }, []);
  const inspecting = !!preview;
  useLayoutEffect(() => {
    if (inspecting) back.current?.focus();
    else lastPreview.current?.focus();
  }, [inspecting]);

  function choose(name: NewsletterTheme) {
    if (confirmation) setPreview(undefined);
    else onClose();
    if (name !== theme) onSelect(name);
  }
  function step(by: number) {
    if (preview) setPreview(results[(results.indexOf(preview) + by + results.length) % results.length]);
  }
  async function toggleDefault(name: NewsletterTheme) {
    if (!onDefaultTheme || saving) return;
    setFailed(false);
    setSaving(name);
    try {
      await onDefaultTheme(name === defaultTheme ? null : name);
    } catch {
      setFailed(true);
    } finally {
      setSaving(undefined);
    }
  }
  // aria-disabled keeps keyboard focus on the button while it saves.
  const pin = (name: NewsletterTheme, className: string, text?: boolean) => {
    const isDefault = name === defaultTheme;
    return onDefaultTheme && <button type="button" className={className} aria-pressed={isDefault} aria-disabled={!!saving}
      aria-label={newsletterLayouts[name].label + " as default"} onClick={() => void toggleDefault(name)}
      title={isDefault ? "Your default. Click to remove it." : "Start new newsletters with this theme"}>
      <Pin size={16} fill={isDefault ? "currentColor" : "none"}/>
      {text && <span>{isDefault ? "Default theme" : "Set as default"}</span>}
    </button>;
  };
  // Toasts render behind a modal dialog, so report a failed save inside it.
  const problem = failed && <p className="nt-error" role="alert">Couldn’t save your default theme. Please try again.</p>;
  const close = <button type="button" aria-label="Close theme gallery" className="nt-icon" onClick={onClose}><X size={19}/></button>;

  return <dialog ref={dialog} className="nt-gallery" aria-label={title}
    onClick={e => { if (e.target === dialog.current) onClose(); }}
    onCancel={event => {
      if (!preview || !event.cancelable) return onClose();
      event.preventDefault();
      setPreview(undefined);
    }}
    onKeyDown={event => {
      // Repeated native dialog cancellations can become non-cancelable.
      // Handle Escape in the detail view before it reaches the dialog.
      if (preview && event.key === "Escape") {
        event.preventDefault();
        setPreview(undefined);
      }
      if (preview && event.key === "ArrowLeft") step(-1);
      if (preview && event.key === "ArrowRight") step(1);
    }}>
    <div className="nt-browser" hidden={!!preview}>
      <div className="nt-toolbar">
        <div className="nt-heading" role="heading" aria-level={2} tabIndex={-1}>{title}</div>
        <label className="nt-search"><Search size={17}/>
          <input type="search" aria-label="Search themes" placeholder="Search themes or industries" value={query}
            onChange={event => { setQuery(event.target.value); setCategory("All themes"); }}
            onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }}/>
        </label>
        {close}
      </div>
      {problem}
      <div className="nt-content">
        <div className="nt-categories" role="group" aria-label="Categories">
          {Object.entries(categories).map(([name, Icon]) =>
            <button type="button" key={name} aria-pressed={name === category} onClick={() => setCategory(name)}>
              <Icon size={17}/>{name}<span>{inCategory(name).length}</span>
            </button>)}
        </div>
        <select aria-label="Category" className="nt-mobile" value={category} onChange={event => setCategory(event.target.value)}>
          {Object.keys(categories).map(name => <option key={name} value={name}>{name} ({inCategory(name).length})</option>)}
        </select>
        <div className="nt-results" key={category + query}>
          <span className="sr-only" role="status">{results.length} themes</span>
          {results.map(name => {
            const label = newsletterLayouts[name].label;
            return <div className="nt-card" key={name}>
              <Thumbnail theme={name}/>
              <div className="nt-label">
                <div><strong>{label}</strong>{themeSamples[name].industry}</div>
                {pin(name, "nt-icon nt-pin")}
                <button type="button" aria-label={"Preview " + label} title="Preview full newsletter" className="nt-icon"
                  onClick={event => { lastPreview.current = event.currentTarget; setPreview(name); }}><Expand size={16}/></button>
              </div>
              <button type="button" className="nt-select" aria-label={"Choose " + label + " · " + themeSamples[name].industry}
                aria-pressed={name === theme} onClick={() => choose(name)}>
                {name === theme && <span><Check size={15} strokeWidth={3}/></span>}
              </button>
              {name === defaultTheme && <span className="nt-default">Default</span>}
            </div>;
          })}
          {!results.length && <div className="nt-empty">
            <Search size={26}/><strong>No themes found</strong>
            <button type="button" onClick={() => { setCategory("All themes"); setQuery(""); }}>Show all themes</button>
          </div>}
        </div>
      </div>
      {confirmation}
    </div>
    {preview && <div className="nt-detail">
      <div className="nt-toolbar">
        <button type="button" className="nt-icon" aria-label="Back to themes" ref={back} onClick={() => setPreview(undefined)}><ArrowLeft size={20}/></button>
        <div className="nt-heading" aria-live="polite">{newsletterLayouts[preview].label}</div>
        {close}
      </div>
      {problem}
      <div className="nt-sheet" key={preview} tabIndex={0} aria-label="Newsletter preview"><SampleLetter theme={preview}/></div>
      <div className="nt-footer">
        <button className="nt-icon" type="button" disabled={results.length < 2} aria-label="Previous theme" onClick={() => step(-1)}><ChevronLeft size={19}/></button>
        {results.indexOf(preview) + 1} / {results.length}
        <button className="nt-icon" type="button" disabled={results.length < 2} aria-label="Next theme" onClick={() => step(1)}><ChevronRight size={19}/></button>
        {pin(preview, "nt-set-default", true)}
        <button className="nt-apply" type="button" onClick={() => choose(preview)}>Use {newsletterLayouts[preview].label}</button>
      </div>
    </div>}
  </dialog>;
}
