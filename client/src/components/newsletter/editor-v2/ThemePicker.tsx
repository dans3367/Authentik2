import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft, BookOpen, BriefcaseBusiness, Check, ChevronDown, ChevronLeft, ChevronRight, CloudSun,
  Coffee, Cog, Earth, Expand, Flag, Gamepad2, GraduationCap, HeartPulse, Languages, LayoutGrid,
  Leaf, Newspaper, Palette, PartyPopper, PawPrint,
  Pin, Plane, Search, ShoppingBag, Sprout, Users, Utensils, Wrench, X,
} from "lucide-react";
import { isIllustratedTheme } from "@shared/newsletterArtwork";
import { newsletterLayouts } from "@shared/newsletterLayouts";
import { isProductTheme, productThemes, type ProductTheme } from "@shared/newsletterV1";
import { PromotionLetter } from "@shared/promotionProducts";
import { promotionSample, promotionSamples } from "./promotionSamples";
import { coverPlaceholder } from "@shared/newsletterPhoto";
import { newsletterThemes, type Draft, type NewsletterTheme } from "@shared/newsletterV2";
import { themeSamples, type Sample } from "./themeSamples";
import "./themes.css";

const showcaseLabels: Record<ProductTheme, string> = {
  market: "Product grid", pulse: "Price badges", roast: "Menu rows",
  habitat: "Photo listings", postcard: "Alternating photos",
  sundae: "Large photos", sprout: "Outlined cards", nook: "Catalog spreads",
  muse: "Lookbook grid", stack: "Color cards", spritz: "Framed cards",
  summit: "Ticket stubs", ribbon: "Gift grid", crumb: "Price lines",
  fret: "Caption bars", maker: "Title cards", harvest: "Price stickers",
  still: "Round portraits", encore: "Event posters", fetch: "Dashed cards",
  chapter: "Offset frames", brickyard: "Color blocks",
  canvas: "Framed prints", detour: "Road signs", shutter: "Film strips", tide: "Light cards", blueprint: "Spec sheets",
  petal: "Ringed photos", bistro: "Menu first", launch: "Plan cards", rally: "Scoreboards", primer: "Flash cards",
  savanna: "Split captions", lantern: "Tall lanterns", station: "Checkerboard", lodge: "Titled photos", gather: "Giving bars",
  vow: "Arched photos", glow: "Dotted prices", smile: "Hanging tabs", ledger: "Striped rows", cinema: "Marquee signs",
  brew: "Chalk frames", confetti: "Party bubbles", aloft: "Boarding passes", garage: "Number plates", clipper: "Barber stripes",
  creamery: "Jar labels", archive: "Swing tags", metro: "Route map", girder: "Hazard tape", airwave: "Track list",
  cellar: "Wine labels", masa: "Paper flags", facet: "Jewel settings", drift: "Pillow cards", workshop: "Sticky notes",
  guide: "Paint chips", quasar: "Starry cards", relay: "Shipping labels", canopy: "Leaf cuts", stride: "Race bibs",
  patch: "Seed packets", console: "Neon frames", sonata: "Piano keys", alpine: "Mountain peaks", octopus: "Portholes",
  gazette: "News columns", counsel: "Section marks", steep: "Tea tags", doorstep: "Door hangers", wreath: "Candy stripes",
  balance: "Sunrise domes", slice: "Checkered cloth", malt: "Foam tops", atlas: "Camp patches", nourish: "Bento boxes",
  vinyl: "Record sleeves", cocoa: "Candy wrappers", colosseum: "Stone columns", whiskers: "Cat ears", hotline: "Speech bubbles",
  iron: "Weight plates", rialto: "Rolling waves", skein: "Knit bands", latch: "House roofs", flask: "Graph paper",
  syntax: "Code windows", pasture: "Barn doors", freestyle: "Lane ropes", thesis: "Ruled paper", frost: "Icing drips",
  range: "Suitcases", cadence: "Bike chains", reef: "Dive flags", gambit: "Chess squares", fairway: "Flag pins",
  lavender: "Lavender rows", baseline: "Court lines", beam: "Spotlight cones", clay: "Glaze dips", facade: "Dimension lines",
  skyrocket: "Wristbands", pigment: "Crop marks", sakura: "Blossom garlands", snowfall: "Chairlifts", bonsoir: "Phrasebook tabs",
  homebase: "Keycaps", squeeze: "Citrus slices", circle: "Bunting", forum: "Lanyard badges", arctic: "Certificates",
  umami: "Shop curtains", lounge: "Fringed rugs", tempo: "Minute marks", boulder: "Climbing ropes", highway: "Open road",
  stables: "Prize rosettes", aurora: "Aurora glow", crossing: "City skyline", linen: "Clotheslines", spark: "Light switches",
  fountain: "Mosaic bands", vanitas: "Velvet ropes", pagi: "Temple roofs", seedbed: "Picket fences", dunk: "Basketball nets",
  brunch: "Fried eggs", hush: "Quiet ripples", wingtip: "Departure boards", shelf: "Book spines", haven: "Paw prints",
};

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

type PreviewProps = { theme: NewsletterTheme; promotion?: boolean };

function SampleLetter({ theme, promotion }: PreviewProps) {
  return <div inert className="nt-sample">{promotion && isProductTheme(theme)
    ? <PromotionLetter theme={theme} letter={promotionSample(theme)}/>
    : <ThemeSample theme={theme}/>}</div>;
}

function Thumbnail({ theme, promotion }: PreviewProps) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = frame.current!;
    const observer = new ResizeObserver(([entry]) => {
      box.style.setProperty("--scale", String(entry.contentRect.width / 600));
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return <div ref={frame} className="nt-thumb" aria-hidden="true"><SampleLetter theme={theme} promotion={promotion}/></div>;
}

export interface DefaultThemeProps {
  /** The theme new newsletters start with. Unset when the user has no default. */
  defaultTheme?: NewsletterTheme;
  onDefaultTheme?: (theme: NewsletterTheme | null) => Promise<unknown>;
}

interface Props extends DefaultThemeProps, PreviewProps {
  showcaseOnly?: boolean;
  disabled: boolean;
  onSelect: (theme: NewsletterTheme) => void;
  /** Whether the gallery is open. The V3 theme preview opens it too. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A large sample of the chosen theme, shown beside the V3 composer on wide screens. */
export function ThemeShowcase({ theme, promotion, disabled, onBrowse }: Pick<Props, "theme" | "promotion" | "disabled"> & { onBrowse: () => void }) {
  return <aside className="nt-showcase" aria-label="Theme preview">
    <Thumbnail theme={theme} promotion={promotion}/>
    <div className="nt-showcase-label">
      <div><strong>{newsletterLayouts[theme].label}</strong>{promotion && isProductTheme(theme) ? showcaseLabels[theme] : "Sample content"}</div>
      <button type="button" disabled={disabled} aria-haspopup="dialog" onClick={onBrowse}>
        {promotion ? `See all ${productThemes.length} styles` : `See all ${newsletterThemes.length} themes`}
      </button>
    </div>
  </aside>;
}

export function ThemePicker({ theme, promotion, showcaseOnly, disabled, onSelect, defaultTheme, onDefaultTheme, open, onOpenChange }: Props) {
  return <>
    <button className="nt-trigger" type="button" title={showcaseOnly ? "Browse product showcase styles" : `Browse all ${newsletterThemes.length} themes`} aria-haspopup="dialog" aria-expanded={open}
      disabled={disabled} onClick={() => onOpenChange(true)}>
      <img key={theme} src={"/images/newsletter-themes/" + theme + ".webp"} alt=""/>
      <span>{showcaseOnly ? "Style" : "Theme"} <strong>{newsletterLayouts[theme].label}</strong></span>
      <ChevronDown size={16}/>
    </button>
    {open && <ThemeGallery promotion={promotion} showcaseOnly={showcaseOnly} theme={theme} onSelect={onSelect} onClose={() => onOpenChange(false)}
      defaultTheme={defaultTheme} onDefaultTheme={onDefaultTheme}/>}
  </>;
}

export function ThemeGallery({ theme, promotion, showcaseOnly, onSelect, onClose, defaultTheme, onDefaultTheme,
  title = showcaseOnly ? "Choose a product showcase style" : promotion ? "Choose a promotion theme" : "Choose a theme", confirmation }: DefaultThemeProps & {
  theme?: NewsletterTheme;
  promotion?: boolean;
  showcaseOnly?: boolean;
  title?: string;
  /** Keep the gallery open while choosing a theme for a separate action. */
  confirmation?: ReactNode;
  onSelect: Props["onSelect"];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const featured = "Product layouts";
  const filters = promotion ? { [featured]: ShoppingBag, ...categories } : categories;
  const [category, setCategory] = useState(promotion && (!theme || isProductTheme(theme)) ? featured : "All themes");
  function subtitle(name: NewsletterTheme) {
    if (!promotion || !isProductTheme(name)) return themeSamples[name].industry;
    return showcaseOnly ? showcaseLabels[name] : promotionSamples[name].industry;
  }
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<NewsletterTheme>();
  const [saving, setSaving] = useState<NewsletterTheme>();
  const [failed, setFailed] = useState(false);
  const lastPreview = useRef<HTMLButtonElement | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  const themes = showcaseOnly ? productThemes
    : promotion ? [...productThemes, ...newsletterThemes.filter(name => !isProductTheme(name))] : newsletterThemes;
  const matches = themes.filter(name => {
    const { category, industry, keywords } = themeSamples[name];
    const medium = isIllustratedTheme(name) ? "illustration illustrated vector drawing" : "photo";
    const products = promotion && isProductTheme(name) ? ["products", ...promotionSamples[name].products.map(([name]) => name)] : [];
    const text = [name, category, industry, subtitle(name), keywords, medium, ...products].join(" ").toLowerCase();
    return query.trim().toLowerCase().split(/\s+/).every(term => text.includes(term));
  });
  const inCategory = (key: string) => matches.filter(name => key === featured ? isProductTheme(name) : key === "All themes" || themeSamples[name].category === key);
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
      title={isDefault ? "Your default. Click to remove it." : showcaseOnly ? "Set as default for promotions and newsletters" : "Start new newsletters with this theme"}>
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
        {!showcaseOnly && <label className="nt-search"><Search size={17}/>
          <input type="search" aria-label="Search themes" placeholder="Search themes or industries" value={query}
            onChange={event => { setQuery(event.target.value); setCategory("All themes"); }}
            onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }}/>
        </label>}
        {close}
      </div>
      {problem}
      <div className={showcaseOnly ? "nt-showcase-content" : "nt-content"}>
        {!showcaseOnly && <div className="nt-categories" role="group" aria-label="Categories">
          {Object.entries(filters).map(([name, Icon]) =>
            <button type="button" key={name} aria-pressed={name === category} onClick={() => setCategory(name)}>
              <Icon size={17}/>{name}<span>{inCategory(name).length}</span>
            </button>)}
        </div>}
        {!showcaseOnly && <select aria-label="Category" className="nt-mobile" value={category} onChange={event => setCategory(event.target.value)}>
          {Object.keys(filters).map(name => <option key={name} value={name}>{name} ({inCategory(name).length})</option>)}
        </select>}
        <div className="nt-results" key={category + query}>
          <span className="sr-only" role="status">{results.length} {showcaseOnly ? "styles" : "themes"}</span>
          {results.map(name => {
            const label = newsletterLayouts[name].label;
            return <div className="nt-card" key={name}>
              <Thumbnail theme={name} promotion={promotion}/>
              <div className="nt-label">
                <div><strong>{label}</strong>{subtitle(name)}</div>
                {pin(name, "nt-icon nt-pin")}
                <button type="button" aria-label={"Preview " + label} title={promotion ? "Preview promotion" : "Preview full newsletter"} className="nt-icon"
                  onClick={event => { lastPreview.current = event.currentTarget; setPreview(name); }}><Expand size={16}/></button>
              </div>
              <button type="button" className="nt-select" aria-label={"Choose " + label + " · " + subtitle(name)}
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
      <div className="nt-sheet" key={preview} tabIndex={0} aria-label={promotion ? "Promotion preview" : "Newsletter preview"}><SampleLetter theme={preview} promotion={promotion}/></div>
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
