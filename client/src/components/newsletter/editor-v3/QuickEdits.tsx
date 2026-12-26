import { useRef } from "react";
import {
  ArrowLeftToLine, ArrowRightToLine, Asterisk, BriefcaseBusiness, ChevronUp,
  Columns2, Heart, LayoutGrid, LetterText, List, Mail, MousePointerClick,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const buttonPrompt = "Add a button at the bottom that links to ";

const addButton = { icon: MousePointerClick, label: "Add button", prompt: buttonPrompt };
const layout = [
  addButton,
  { icon: Asterisk, label: "Use asterisks", prompt: "Replace bullets with asterisks." },
  { icon: Columns2, label: "Two columns", prompt: "Use a two-column layout." },
];

const productLayout = [
  addButton,
  { icon: LayoutGrid, label: "Product grid", prompt: "Show the products in a two-column grid with photos above the details. Keep each price and link with its product." },
  { icon: List, label: "Product list", prompt: "Show each product in a compact row with its photo on the left, details in the middle and price on the right. Keep each product’s link." },
];

const writing = [
  { icon: ArrowLeftToLine, label: "Shorten", prompt: "Shorten the copy. Keep key details." },
  { icon: ArrowRightToLine, label: "Make longer", prompt: "Expand on the existing points." },
  { icon: Heart, label: "Make warmer", prompt: "Use a warmer, more personal tone." },
  { icon: BriefcaseBusiness, label: "Make more professional", prompt: "Use a more professional tone." },
  { icon: LetterText, label: "Simplify wording", prompt: "Rewrite in plain language." },
  { icon: Mail, label: "New subject", prompt: "Rewrite only the subject line." },
];

export function QuickEdits({ promotion, disabled, onPick }: { promotion?: boolean; disabled: boolean; onPick: (prompt: string) => void }) {
  const selected = useRef<string | undefined>(undefined);

  function group(title: string, edits: typeof layout) {
    return <DropdownMenuGroup>
      <DropdownMenuLabel className="px-3 text-xs text-muted-foreground">{title}</DropdownMenuLabel>
      {edits.map(({ icon: Icon, label, prompt }) =>
        <DropdownMenuItem key={label} disabled={disabled} onSelect={() => { selected.current = prompt; }}
          className="cursor-pointer gap-3 rounded-lg px-3 py-2 focus:bg-violet-50 dark:focus:bg-violet-950">
          <Icon aria-hidden="true" className="text-violet-600 dark:text-violet-300"/>{label}
        </DropdownMenuItem>)}
    </DropdownMenuGroup>;
  }

  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <button type="button" disabled={disabled}
        className="group inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--nv-border)] bg-[var(--nl-panel)] px-3 text-xs font-semibold text-[var(--nv-accent)] hover:border-current data-[state=open]:border-current disabled:opacity-50">
        <Asterisk aria-hidden="true" size={18} strokeWidth={2.5}/>Quick edits
        <ChevronUp aria-hidden="true" size={14} className="group-data-[state=open]:rotate-180"/>
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent side="top" align="start" sideOffset={8} collisionPadding={12}
      className="w-60 rounded-2xl p-1.5 shadow-lg"
      onCloseAutoFocus={event => {
        // Let the composer take focus after a selection. Escape returns to the pill.
        if (!selected.current) return;
        event.preventDefault();
        onPick(selected.current);
        selected.current = undefined;
      }}>
      {group("Layout", promotion ? productLayout : layout)}
      <DropdownMenuSeparator/>
      {group("Writing", writing)}
    </DropdownMenuContent>
  </DropdownMenu>;
}
