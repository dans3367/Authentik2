import { useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { endOfMonth, endOfYear, format, parseISO, startOfMonth, startOfYear, subDays, subMonths } from "date-fns";
import { enUS } from "date-fns/locale/en-US";
import { es } from "date-fns/locale/es";
import { DayPicker } from "react-day-picker";
import { useCampaign } from "@/hooks/useCampaign";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { DateRange } from "@/utils/newsletter-report";

type Props = {
  range: DateRange;
  onChange: (range: DateRange) => void;
};

const isoDay = (date: Date) => format(date, "yyyy-MM-dd");
const icons = {
  IconLeft: () => <ChevronLeft size={17} aria-hidden />,
  IconRight: () => <ChevronRight size={17} aria-hidden />,
  IconDropdown: () => <ChevronDown size={14} aria-hidden />,
};

/** Holds the button's place in its row, so the calendar stays put while the button's label changes. */
function placeInRow(button: HTMLElement) {
  const row = button.parentElement!;
  const start = row.getBoundingClientRect();
  const { x, y, width, height } = button.getBoundingClientRect();
  return {
    contextElement: row,
    getBoundingClientRect() {
      const now = row.getBoundingClientRect();
      return new DOMRect(now.x + x - start.x, now.y + y - start.y, width, height);
    },
  };
}

export function LibraryDateFilter({ range, onChange }: Props) {
  const { t, i18n } = useCampaign();
  const { from, to } = range;
  const active = Boolean(from || to);
  const today = new Date();
  const [open, setOpen] = useState(false);
  /** Which end of the range the next click on the calendar sets. */
  const [end, setEnd] = useState<keyof DateRange>("from");
  const [month, setMonth] = useState(today);
  const [hovered, setHovered] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const anchor = useRef<ReturnType<typeof placeInRow>>(null!);

  const medium = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" });
  const long = new Intl.DateTimeFormat(i18n.language, { dateStyle: "long" });

  function label() {
    if (from && to) return medium.formatRange(parseISO(from), parseISO(to));
    if (from) return t("newsletter.ui.since", { date: medium.format(parseISO(from)) });
    if (to) return t("newsletter.ui.until", { date: medium.format(parseISO(to)) });
    return t("newsletter.ui.dates");
  }

  function toggle(next: boolean) {
    if (next && button.current) {
      button.current.scrollIntoView({ block: "nearest", inline: "nearest" });
      anchor.current = placeInRow(button.current);
      setEnd("from");
      setHovered("");
      setMonth(active ? parseISO(from || to) : today);
    }
    setOpen(next);
  }

  function pick(date: Date) {
    const day = isoDay(date);
    setMonth(date);
    if (end === "from") {
      onChange({ from: day, to: to < day ? "" : to });
      setEnd("to");
    } else if (day < from) {
      // An end before the start begins a new range.
      onChange({ from: day, to: "" });
    } else {
      onChange({ from, to: day });
      setEnd("from");
    }
  }

  const lastMonth = subMonths(today, 1);
  const presets = [
    { name: t("newsletter.ui.days", { count: 7 }), first: subDays(today, 6), last: today },
    { name: t("newsletter.ui.days", { count: 30 }), first: subDays(today, 29), last: today },
    { name: t("newsletter.ui.thisMonth"), first: startOfMonth(today), last: endOfMonth(today) },
    { name: t("newsletter.ui.lastMonth"), first: startOfMonth(lastMonth), last: endOfMonth(lastMonth) },
    { name: t("newsletter.ui.thisYear"), first: startOfYear(today), last: endOfYear(today) },
  ];

  // While the end is being chosen, shade up to the day under the pointer.
  const shadeTo = to || (end === "to" && hovered > from ? hovered : "");
  const shaded = Boolean(from && shadeTo && from !== shadeTo);
  const on = (value: string) => (date: Date) => isoDay(date) === value;

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverTrigger ref={button} className="nl-date" data-active={active}>
        <CalendarDays size={16} aria-hidden />
        {label()}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        collisionPadding={12}
        className="nl-date-menu w-auto p-0 shadow-lg"
        aria-label={t("newsletter.ui.dates")}
      >
        <div className="nl-date-presets">
          {presets.map(({ name, first, last }) => {
            const preset = { from: isoDay(first), to: isoDay(last) };
            return (
              <button
                key={name}
                aria-pressed={from === preset.from && to === preset.to}
                onClick={() => {
                  onChange(preset);
                  setEnd("from");
                  setMonth(last > today ? today : last);
                }}
              >
                {name}
              </button>
            );
          })}
        </div>
        <div className="nl-date-main">
          <div className="nl-date-ends">
            {(["from", "to"] as const).map((key) => (
              <button key={key} aria-pressed={end === key} onClick={() => setEnd(key)}>
                <small>{t(key === "from" ? "newsletter.ui.dateFrom" : "newsletter.ui.dateTo")}</small>
                <span data-empty={!range[key]}>
                  {range[key] ? medium.format(parseISO(range[key])) : t("newsletter.ui.anyDate")}
                </span>
              </button>
            ))}
          </div>
          <DayPicker
            locale={i18n.language.startsWith("es") ? es : enUS}
            month={month}
            onMonthChange={setMonth}
            captionLayout="dropdown-buttons"
            fromYear={today.getFullYear() - 10}
            toYear={today.getFullYear() + 1}
            showOutsideDays
            fixedWeeks
            components={icons}
            labels={{
              labelMonthDropdown: () => t("newsletter.ui.month"),
              labelYearDropdown: () => t("newsletter.ui.year"),
              labelPrevious: () => t("newsletter.ui.previousMonth"),
              labelNext: () => t("newsletter.ui.nextMonth"),
            }}
            formatters={{
              formatDay: (date) => (
                <>
                  <span aria-hidden>{date.getDate()}</span>
                  <span className="sr-only">{long.format(date)}</span>
                </>
              ),
            }}
            selected={[on(from), on(to), (date) => shaded && isoDay(date) > from && isoDay(date) < to]}
            modifiers={{
              edge: [on(from), on(to)],
              first: (date) => shaded && isoDay(date) === from,
              middle: (date) => shaded && isoDay(date) > from && isoDay(date) < shadeTo,
              last: (date) => shaded && isoDay(date) === shadeTo,
            }}
            modifiersClassNames={{ edge: "is-edge", first: "is-first", middle: "is-middle", last: "is-last" }}
            onDayClick={pick}
            onDayMouseEnter={(date) => setHovered(isoDay(date))}
            onDayMouseLeave={() => setHovered("")}
          />
          <div className="nl-date-footer">
            <button
              disabled={!active}
              onClick={() => {
                onChange({ from: "", to: "" });
                setEnd("from");
              }}
            >
              {t("newsletter.ui.clearDates")}
            </button>
            <button onClick={() => setOpen(false)}>{t("newsletter.ui.done")}</button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
