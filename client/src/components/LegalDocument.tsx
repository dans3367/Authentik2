import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Printer } from "lucide-react";
import logo from "@assets/logo.png";
import "@/components/newsletter/newsletter.css";
import "@/components/audience.css";
import "./legal.css";

type TocEntry = { id: string; label: string };

const WIDE = "(min-width: 1001px)";

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** The legal pages' Tasky hero: date line, title, actions. */
export function LegalHero({ title, subtitle, actions }: { title: string; subtitle: ReactNode; actions?: ReactNode }) {
  return (
    <div className="ct-hero">
      <div>
        <div className="nl-subtitle">{subtitle}</div>
        <h1>{title}</h1>
      </div>
      {actions && <div className="nl-actions">{actions}</div>}
    </div>
  );
}

/**
 * A legal document in the Tasky style: hero, a sticky "On this page" list built
 * from the document's section headings, and the document itself on a panel.
 * `standalone` renders its own shell for routes outside the app frame.
 */
export function LegalDocument({
  title,
  updated,
  footer,
  standalone = false,
  children,
}: {
  title: string;
  updated: ReactNode;
  footer?: ReactNode;
  standalone?: boolean;
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  const [location] = useLocation();
  const doc = useRef<HTMLElement>(null);
  const [toc, setToc] = useState<TocEntry[]>([]);
  const [active, setActive] = useState<string>();
  // The contents list is always open beside the document; on narrow screens it starts collapsed above it.
  const [tocOpen, setTocOpen] = useState(() => window.matchMedia(WIDE).matches);

  useEffect(() => {
    const wide = window.matchMedia(WIDE);
    const sync = () => wide.matches && setTocOpen(true);
    wide.addEventListener("change", sync);
    return () => wide.removeEventListener("change", sync);
  }, []);

  // Give every section heading an id and list it in the table of contents.
  useEffect(() => {
    const headings = Array.from(doc.current?.querySelectorAll<HTMLHeadingElement>(":scope > section > h2") ?? []);
    const entries = headings.map((h) => {
      h.id ||= slug(h.textContent ?? "");
      return { id: h.id, label: h.textContent ?? "" };
    });
    setToc(entries);
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (changes) => {
        changes.forEach((c) => seen.set(c.target.id, c.isIntersecting));
        const first = entries.find((e) => seen.get(e.id));
        if (first) setActive(first.id);
      },
      { rootMargin: "-80px 0px -60% 0px" },
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, []);

  const jump = (id: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    history.replaceState(null, "", `#${id}`);
    setActive(id);
    // On narrow screens collapse the list first, then scroll once the layout has settled.
    if (!window.matchMedia(WIDE).matches) setTocOpen(false);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })),
    );
  };

  const today = new Intl.DateTimeFormat(i18n.language, { dateStyle: "full" }).format(new Date());
  const body = (
    <div className={`nl-width nl-page legal-page${standalone ? " legal-standalone" : ""}`}>
      <LegalHero
        title={title}
        subtitle={standalone ? "Zendwise LLC" : today}
        actions={
          <>
            {!standalone && location !== "/legal-agreements" && (
              <Link href="/legal-agreements" className="nl-btn">
                <ArrowLeft size={16} />
                All Legal Agreements
              </Link>
            )}
            <button className="nl-btn" onClick={() => window.print()}>
              <Printer size={16} />
              Print
            </button>
          </>
        }
      />
      <p className="lg-updated">{updated}</p>

      <div className="lg-layout">
        {toc.length > 1 && (
          <details
            className="lg-toc"
            open={tocOpen}
            onToggle={(event) => setTocOpen((event.currentTarget as HTMLDetailsElement).open)}
          >
            <summary>
              On this page
              <span>{toc.length} sections</span>
            </summary>
            <nav aria-label="On this page">
              <ol>
                {toc.map((entry) => (
                  <li key={entry.id}>
                    <a href={`#${entry.id}`} aria-current={active === entry.id ? "location" : undefined} onClick={jump(entry.id)}>
                      {entry.label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </details>
        )}
        <div className="lg-main">
          <article ref={doc} className="lg-doc">
            {children}
          </article>
          {footer && <footer className="lg-footer">{footer}</footer>}
        </div>
      </div>
    </div>
  );

  if (!standalone) return body;
  return (
    <main className="newsletter-shell flex min-h-dvh flex-col">
      <div className="nl-width py-5 md:py-7">
        <Link href="/" className="nl-brand">
          <span aria-hidden style={{ maskImage: `url(${logo})` }} />
          Authentik
        </Link>
      </div>
      {body}
    </main>
  );
}
