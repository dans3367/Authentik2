import type { ReactNode } from "react";
import { AuthIllustration } from "./AuthIllustration";
import { ZippLogo } from "./ZippLogo";
import type { StateTone } from "./TaskyStandalone";
import "./newsletter/newsletter.css";
import "./tasky-forms.css";
import "./tasky-standalone.css";
import "./account-panel.css";

/** The same illustrated masthead as the account emails. */
export function AccountPanel({
  tone,
  label,
  title,
  text,
  testId,
  children,
}: {
  tone: StateTone;
  label: string;
  title: string;
  text: ReactNode;
  testId?: string;
  children?: ReactNode;
}) {
  return (
    <main className="newsletter-shell tasky-vars account-page">
      <section
        className="account-panel tasky-form"
        data-tone={tone}
        data-testid={testId}
        aria-labelledby="account-title"
      >
        <header>
          <ZippLogo symbol="line" />
          <AuthIllustration />
        </header>
        <div className="account-copy">
          <p className="account-label">{label}</p>
          <h1 id="account-title">{title}</h1>
          <div className="account-text">{text}</div>
          {children && <div className="ts-content">{children}</div>}
        </div>
      </section>
    </main>
  );
}
