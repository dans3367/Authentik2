import "./appointment-dialogs.css";
import { useState } from "react";
import { addDays, isBefore, isSameDay, startOfDay } from "date-fns";
import { enUS } from "date-fns/locale/en-US";
import { es } from "date-fns/locale/es";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { useTranslation } from "react-i18next";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface AppointmentDatePickerProps {
  id: string;
  /** Names the field for screen readers, together with the chosen date. */
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  /** Days before this one can't be chosen. */
  min?: Date;
  /** Offered when the date is optional. */
  onClear?: () => void;
  placeholder?: string;
}

const icons = {
  IconLeft: () => <ChevronLeft size={17} aria-hidden />,
  IconRight: () => <ChevronRight size={17} aria-hidden />,
};

export function AppointmentDatePicker({ id, label, value, onChange, min, onClear, placeholder }: AppointmentDatePickerProps) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: "reminders.appointments.calendar" });
  const [open, setOpen] = useState(false);
  const today = startOfDay(new Date());
  const firstDay = min && startOfDay(min);

  // The weekday helps with nearby dates; other years need the space for the year.
  const short = new Intl.DateTimeFormat(i18n.language, value?.getFullYear() === today.getFullYear()
    ? { weekday: "short", month: "short", day: "numeric" }
    : { dateStyle: "medium" });
  const long = new Intl.DateTimeFormat(i18n.language, { dateStyle: "full" });
  const text = value ? short.format(value) : placeholder;

  const shortcuts = [
    { name: t("today"), date: today },
    { name: t("tomorrow"), date: addDays(today, 1) },
    { name: t("inAWeek"), date: addDays(today, 7) },
  ];

  function pick(date: Date) {
    onChange(date);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          className="ap-date-field"
          data-empty={!value}
          aria-label={`${label}: ${value ? long.format(value) : placeholder ?? ""}`}
        >
          <span>{text}</span>
          <CalendarDays size={16} aria-hidden />
        </button>
      </PopoverTrigger>
      {/* Rendered in place so it scrolls and takes clicks inside the modal sheet. */}
      <PopoverContent
        usePortal={false}
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className="ap-calendar"
        aria-label={label}
        onOpenAutoFocus={event => event.preventDefault()}
      >
        {onClear ? value && (
          <div className="ap-calendar-shortcuts">
            <button type="button" onClick={() => { onClear(); setOpen(false); }}>{t("clear")}</button>
          </div>
        ) : (
          <div className="ap-calendar-shortcuts">
            {shortcuts.map(({ name, date }) => (
              <button
                key={name}
                type="button"
                aria-pressed={!!value && isSameDay(value, date)}
                disabled={!!firstDay && isBefore(date, firstDay)}
                onClick={() => pick(date)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        <DayPicker
          initialFocus
          locale={i18n.language.startsWith("es") ? es : enUS}
          defaultMonth={value ?? firstDay ?? today}
          selected={value ?? undefined}
          disabled={firstDay && { before: firstDay }}
          modifiers={{ past: { before: today } }}
          modifiersClassNames={{ past: "is-past" }}
          showOutsideDays
          fixedWeeks
          components={icons}
          labels={{ labelPrevious: () => t("previousMonth"), labelNext: () => t("nextMonth") }}
          formatters={{
            formatDay: date => (
              <>
                <span aria-hidden>{date.getDate()}</span>
                <span className="sr-only">{long.format(date)}</span>
              </>
            ),
          }}
          onDayClick={(date, { disabled }) => { if (!disabled) pick(date); }}
        />
      </PopoverContent>
    </Popover>
  );
}
