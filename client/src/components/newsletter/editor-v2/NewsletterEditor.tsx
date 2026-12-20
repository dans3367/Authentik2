import { useRef, useState } from "react";
import { ArrowUp, ArrowUpRight, CalendarDays, Dumbbell, Medal, UserRound, Loader2, Megaphone, Newspaper, Sparkles, Undo2, Tags, ShoppingBag, Gift } from "lucide-react";
import { unsplashReferral } from "@shared/newsletterV1";
import { newsletterLayouts } from "@shared/newsletterLayouts";
import type { PhotoStyles } from "@shared/newsletterPhoto";
import { draftSchema, newsletterThemes, sectionTitle, type Draft, type NewsletterPhoto, type NewsletterTheme } from "@shared/newsletterV2";
import { apiRequest } from "@/lib/queryClient";
import "./editor.css";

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
    <figcaption style={styles?.credit}>
      Photo by <a href={photo.credit.profileUrl} target="_blank" rel="noopener noreferrer">{photo.credit.name}</a>
      {" on "}<a href={unsplashReferral} target="_blank" rel="noopener noreferrer">Unsplash</a>
    </figcaption>
  </figure>;
}

function Letter({ draft }: { draft: Draft }) {
  const { letter } = draft;
  const { Layout } = newsletterLayouts[letter.theme ?? "basic"];
  function photoAt(slot: number) {
    const photo = letter.photos?.find(item => item.slot === slot);
    return photo && <Photo key={photo.src} photo={photo} />;
  }
  return <article className="nv-paper" data-theme={letter.theme ?? "basic"} aria-label="Newsletter draft">
    <div className="nv-envelope"><span>Subject</span><strong>{draft.subject}</strong></div>
    {Layout ? (
      <Layout letter={letter} renderPhoto={(photo, styles) => <Photo key={photo.src} photo={photo} styles={styles} />} />
    ) : <div className="nv-copy">
      <small>{letter.kicker}</small>
      <h1>{letter.headline}</h1>
      {photoAt(0)}
      <p>{letter.intro}</p>
      {letter.sections.map((section, i) => <section key={i}>
        <h2>{sectionTitle(section)}</h2>
        <p>{section.text}</p>
        {photoAt(i + 1)}
        {section.action && <a href={section.action.href} target="_blank" rel="noopener noreferrer">{section.action.label}<ArrowUpRight size={15}/></a>}
      </section>)}
      {letter.action && <a href={letter.action.href} target="_blank" rel="noopener noreferrer">{letter.action.label}<ArrowUpRight size={15}/></a>}
      <p className="nv-closing">{letter.closing}</p>
    </div>}
  </article>;
}

interface Props {
  draft?: Draft;
  publisher?: string;
  onChange: (draft: Draft) => void;
  writing: boolean;
  onWriting: (writing: boolean) => void;
  disabled: boolean;
}

export default function NewsletterEditor({ draft, publisher, onChange, writing, onWriting, disabled }: Props) {
  const [prompt, setPrompt] = useState("");
  const [history, setHistory] = useState<Draft[]>([]);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const reader = useRef<HTMLDivElement>(null);
  const busy = writing || disabled;
  const [initialTheme, setInitialTheme] = useState<NewsletterTheme>("basic");
  const theme = draft ? draft.letter.theme ?? "basic" : initialTheme;

  const themePrompt = themePrompts[theme];
  const shortcut = navigator.platform.includes("Mac") ? "⌘ Enter" : "Ctrl Enter";

  // Theme changes are local. Undo restores the copy without rolling back the design.
  function applyDraft(next: Draft, selected = theme) {
    const letter = { ...next.letter, theme: selected, edition: draft?.letter.edition };
    if ((selected === "spectrum" || selected === "folio") && !letter.edition) {
      const now = new Date();
      letter.edition = {
        date: new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10),
        publisher: publisher?.trim().replace(/\s+/g, " ").slice(0, 160) || undefined,
      };
    }
    onChange({ ...next, letter });
    reader.current?.scrollTo(0, 0);
  }

  const themePicker = <div className="nv-themes" role="group" aria-label="Newsletter theme">
    {newsletterThemes.map(name => (
      <button key={name} type="button" aria-pressed={theme === name} disabled={busy}
        onClick={() => {
          if (name === theme) return;
          if (draft) applyDraft(draft, name);
          else setInitialTheme(name);
        }}>
        <span aria-hidden="true" data-swatch={name} />
        {newsletterLayouts[name].label}
      </button>
    ))}
  </div>;

  function fill(text: string) {
    setPrompt(text);
    setError("");
    input.current?.focus();
  }

  async function write() {
    if (busy || prompt.trim().length < 3) return;
    onWriting(true);
    setError("");
    try {
      const response = await apiRequest("POST", "/api/newsletters/ai/editor-v2", { prompt, current: draft, theme });
      const data = await response.json();
      const result = draftSchema.parse(data);
      if (data.photosUnavailable) setError("Some photos weren’t available. Ask for different photos to try again.");
      if (draft) setHistory(previous => [...previous.slice(-9), draft]);
      applyDraft(result);
      setPrompt("");
    } catch (e) {
      const { status, data } = e as { status?: number; data?: { message?: unknown } };
      const message = typeof data?.message === "string" ? data.message :
        status === 429 ? "Please wait a minute before trying again." :
        status === 401 ? "Your session has expired. Sign in to continue." :
        status === 403 ? "You don’t have permission to generate newsletters." :
        e instanceof TypeError ? "Couldn’t reach the server. Check your connection and try again." :
        "Couldn’t read the draft. Please try again.";
      setError(message + (draft ? " Your draft is unchanged." : " Your idea is still here."));
    } finally {
      onWriting(false);
    }
  }

  const composer = <form className="nv-composer" onSubmit={event => { event.preventDefault(); void write(); }}>
    <textarea
      ref={input}
      aria-label={draft ? "Revision instructions" : "Newsletter idea"}
      placeholder={draft ? "What would you like to change?" :
        themePrompt?.placeholder ?? "Tell me what’s happening, who it’s for and what you’d like them to do…"}
      value={prompt}
      maxLength={4000}
      disabled={writing}
      onChange={event => { setError(""); setPrompt(event.target.value); }}
      onKeyDown={event => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          void write();
        }
      }}
    />
    {!draft && themePicker}
    {prompt.length > 3500 && !draft && <span className="nv-count">{prompt.length} / 4000</span>}
    <button className="nv-submit" type="submit" title={shortcut} aria-keyshortcuts="Meta+Enter Control+Enter" disabled={busy || prompt.trim().length < 3}
      aria-label={draft ? "Apply changes" : "Create newsletter"}>
      {writing ? <Loader2 size={18} className="animate-spin"/> : draft ? <ArrowUp size={21}/> : <Sparkles size={17}/>}
      {!draft && (writing ? "Writing and finding photos…" : "Create newsletter")}
    </button>
  </form>;

  return <div className="nv-studio">
    {!draft ? <div className="nv-start">
      <div className="nv-welcome">
        <PaperPlane/>
        <div className="nv-eyebrow">Editor v2</div>
        <h1>What’s the <em>story?</em></h1>
        <p>Share your idea and AI will write the newsletter and find matching photos.</p>
        {composer}
        {error && <p className="nv-error" role="alert">{error}</p>}
        <h2>Try an example</h2>
        <div className="nv-starters">
          {(themePrompt?.examples ?? starters).map(({ icon: Icon, name, hint, prompt }) =>
            <button key={name} disabled={busy} onClick={() => fill(prompt)}>
              <span><Icon size={19}/></span><ArrowUpRight size={16}/>
              <strong>{name}</strong>{hint}
            </button>)}
        </div>
      </div>
    </div> : <>
      <div key="draft" className="nv-reader" ref={reader}>
        <div className="nv-caption">
          <span className="nv-eyebrow">Editor v2</span>
          <span aria-live="polite">{writing ? "Revising…" : "Draft"}</span>
          {themePicker}
          {history.length > 0 && <button className="nv-undo" disabled={busy} onClick={() => {
            applyDraft(history[history.length - 1]);
            setHistory(history.slice(0, -1));
            setError("");
          }}><Undo2 size={15}/> Undo revision</button>}
        </div>
        <Letter draft={draft}/>
      </div>
      <div className="nv-dock">
        {error && <p className="nv-error" role="alert">{error}</p>}
        <div className="nv-prompts">
          {["Make it shorter", draft.letter.photos?.length ? "Change the photos" : "Add photos", "Rewrite the subject"].map(label =>
            <button key={label} disabled={busy} onClick={() => fill(label)}>{label}</button>)}
        </div>
        {composer}
      </div>
    </>}
  </div>;
}
