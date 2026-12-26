import { ArrowUpRight, CodeXml, PanelsTopLeft, Sparkles } from "lucide-react";

interface Choice {
  badge?: string;
  label: string;
  description: string;
  onClick: () => void;
}

export function EditorChoices({ manual, html, ai }: { manual: Choice; html?: Choice; ai: Choice }) {
  return (
    <div className={`grid gap-2.5 overflow-y-auto px-3 pb-3 pt-5 sm:gap-4 sm:p-6 ${html ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2"}`}>
      {([
        {
          ...manual, id: "manual", Icon: PanelsTopLeft,
          colors: "border-neutral-200 bg-white text-black hover:border-neutral-500",
        },
        ...(html ? [{
          ...html, id: "html", Icon: CodeXml,
          colors: "border-violet-200 bg-violet-50 text-violet-950 hover:border-violet-500",
        }] : []),
        {
          ...ai, id: "ai", Icon: Sparkles,
          colors: "border-neutral-900 bg-neutral-900 text-white hover:bg-black dark:border-neutral-600",
        },
      ] as const).map(({ id, badge, onClick, label, description, Icon, colors }) => (
        <button
          key={id}
          type="button"
          data-testid={`editor-picker-${badge ?? id}`}
          onClick={onClick}
          className={`group relative flex flex-col items-center rounded-2xl border px-2 pb-6 pt-12 text-center transition hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground motion-safe:hover:-translate-y-0.5 sm:px-6 sm:pb-9 sm:pt-14 ${html ? "max-sm:items-start max-sm:py-4 max-sm:pl-16 max-sm:pr-10 max-sm:text-left" : ""} ${colors}`}
        >
          <Icon className={`mb-4 h-10 w-10 sm:mb-5 sm:h-14 sm:w-14 ${html ? "max-sm:absolute max-sm:left-4 max-sm:top-1/2 max-sm:mt-0.5 max-sm:size-7" : ""}`} strokeWidth={1.5} aria-hidden="true" />
          <span className="text-base font-semibold tracking-tight sm:text-xl">{label}</span>
          {badge && <span className="absolute left-3 top-3 rounded-full border border-current px-2 text-xs font-medium opacity-70 sm:left-4 sm:top-4">
            {badge}
          </span>}
          <span className="mt-2 max-w-[13rem] text-pretty text-xs leading-relaxed opacity-75 sm:text-sm">
            {description}
          </span>
          <ArrowUpRight
            className="absolute right-3 top-3 h-5 w-5 opacity-60 transition group-hover:opacity-100 sm:right-4 sm:top-4"
            aria-hidden="true"
          />
        </button>
      ))}
    </div>
  );
}
