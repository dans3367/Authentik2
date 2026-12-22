import type { ComponentType, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import "./management-users.css";
import "./management-panels.css";

// Shared pieces of the Tasky-themed Tags, Review & Send and Custom Fields tabs.

export interface SummaryItem {
  icon: LucideIcon;
  title: string;
  value: ReactNode;
  detail: ReactNode;
}

export function PanelSummary({ items }: { items: SummaryItem[] }) {
  return (
    <div className="nl-summary ct-overview mu-summary">
      {items.map(({ icon: Icon, title, value, detail }) => (
        <section key={title}>
          <span className="ct-icon">
            <Icon size={21} />
          </span>
          <div>
            <h3>{title}</h3>
            <strong>{value}</strong>
            <p>{detail}</p>
          </div>
        </section>
      ))}
    </div>
  );
}

export function HelpAside({
  id,
  className,
  icon: Icon,
  title,
  children,
}: {
  id: string;
  className?: string;
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <aside className={className ? `mp-help ${className}` : "mp-help"} aria-labelledby={id}>
      <h2 id={id}>
        <span className="mp-help-icon">
          <Icon size={18} />
        </span>
        {title}
      </h2>
      {children}
    </aside>
  );
}

export function HelpSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mp-help-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

export function PanelState({
  icon: Icon,
  title,
  description,
  tone,
  children,
}: {
  icon: ComponentType<{ size?: number }>;
  title: string;
  description?: string;
  tone?: "warn" | "plain";
  children?: ReactNode;
}) {
  return (
    <div className="mp-empty" data-tone={tone}>
      <span className="mp-empty-icon">
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {children}
    </div>
  );
}

export function DialogHead({
  icon: Icon,
  tone,
  title,
  description,
}: {
  icon: LucideIcon;
  tone?: "danger" | "edit" | "shop";
  title: string;
  description: ReactNode;
}) {
  return (
    <div className="mp-dialog-head" data-tone={tone}>
      <span>
        <Icon size={19} />
      </span>
      <div>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </div>
    </div>
  );
}

/** Loading state of the list tabs: summary, toolbar, list. */
export function ListSkeleton() {
  return (
    <div className="mp-tab" aria-busy="true">
      <div className="mp-skeleton" style={{ height: 120 }} />
      <div className="mp-skeleton" style={{ height: 44 }} />
      <div className="mp-skeleton" style={{ height: 420 }} />
    </div>
  );
}

export function PanelSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="mp-tab" aria-busy="true">
      <div className="mp-layout">
        <div className="mp-main">
          <div className="mp-skeleton" style={{ height: 44, width: "min(100%, 320px)" }} />
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="mp-skeleton" style={{ height: 76 }} />
          ))}
        </div>
        <div className="mp-skeleton" style={{ height: 320, borderRadius: 26 }} />
      </div>
    </div>
  );
}
