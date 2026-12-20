import type { ReactNode } from "react";
import logo from "@assets/logo.png";
import "@/components/newsletter/newsletter.css";
import "@/components/tasky-forms.css";
import "./tasky-standalone.css";

/**
 * Full-page Tasky shell for routes outside AppLayout (sign-up and verification steps):
 * the Authentik brand on the left, optional actions on the right, and the page below.
 * Follows the light/dark theme like the rest of the app.
 */
export function StandaloneShell({ actions, children, className = "", hideBrand = false }: {
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Leave out the Authentik header, e.g. on a shop's public pages. */
  hideBrand?: boolean;
}) {
  return (
    <main className={`newsletter-shell tasky-vars ts-shell ${className}`.trim()}>
      {!hideBrand && <header className="ts-header nl-width">
        <span className="nl-brand">
          <span aria-hidden style={{ maskImage: `url(${logo})`, WebkitMaskImage: `url(${logo})` }} />
          Authentik
        </span>
        {actions && <div className="ts-header-actions">{actions}</div>}
      </header>}
      <div className="ts-body">{children}</div>
    </main>
  );
}

export type StateTone = "blue" | "green" | "peach" | "yellow" | "pink" | "lilac";

/** A centred panel with a pastel icon tile, a heading, a line of text and actions. */
export function StatePanel({ tone, icon, title, text, children, testId }: {
  tone: StateTone;
  icon: ReactNode;
  title: ReactNode;
  text?: ReactNode;
  children?: ReactNode;
  testId?: string;
}) {
  return (
    <section className="ts-panel tasky-form" data-tone={tone} data-testid={testId}>
      <span className="ts-icon" aria-hidden>{icon}</span>
      <h1>{title}</h1>
      {text && <p className="ts-text">{text}</p>}
      {children && <div className="ts-content">{children}</div>}
    </section>
  );
}
