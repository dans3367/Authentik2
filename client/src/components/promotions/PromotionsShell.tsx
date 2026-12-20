import type { ReactNode } from "react";
import { TaskyPage } from "@/components/TaskyPage";
import "@/pages/promotions.css";

export function MegaphoneIllustration() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 72"
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g stroke="#17171d" transform="rotate(-12 46 38)">
        <path d="M26 48 33 62q1.5 3 5 2l3-1q3-1.5 2-5l-4-11" fill="#a8edbf" />
        <path d="M20 30h12l30-16v46L32 46H20q-4 0-4-4V34q0-4 4-4Z" fill="#c7b2ff" />
        <path d="M32 30v16" />
        <rect x="60" y="10" width="9" height="54" rx="4.5" fill="#ff9cbc" />
        <path d="M74 31q4 6 0 12" />
      </g>
      <path stroke="currentColor" d="M8 14v11M2.5 19.5h11M84 8l2-6m4 13 6-3M6 58l6-3" />
      <path stroke="#17171d" d="m82 42 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffda62" />
    </svg>
  );
}

/** The Tasky page frame shared by /promotions and its create and edit pages. */
export function PromotionsShell({
  title,
  actions,
  intro,
  className,
  children,
}: {
  title: string;
  actions?: ReactNode;
  intro?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <TaskyPage
      title={title}
      titleTestId="text-promotions-title"
      illustration={<MegaphoneIllustration />}
      actions={actions}
      intro={intro}
      className={`promotions-page ${className ?? ""}`}
    >
      {children}
    </TaskyPage>
  );
}
