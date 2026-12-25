import "./appointment-dialogs.css";
import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { mergeDateAndTime, toLocalTimeString } from "@/utils/appointment-utils";
import { parseTime, slotIndex, TIME_SLOTS } from "@/utils/time-input";

interface AppointmentTimePickerProps {
  id: string;
  label: string;
  /** The appointment's date and time. Times already gone on that day are greyed out. */
  value: Date;
  /** Receives "HH:MM" on a 24-hour clock. */
  onChange: (time: string) => void;
}

/** Keeps one of its options in the middle, starting when the popover actually shows it. */
function SlotList({ id, label, centered, children }: { id: string; label: string; centered: number; children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const { current } = list;
    const option = current?.children[centered] as HTMLElement | undefined;
    if (current && option) current.scrollTop = option.offsetTop - (current.clientHeight - option.offsetHeight) / 2;
  }, [centered]);
  return <div ref={list} id={id} role="listbox" aria-label={label} className="ap-times-list">{children}</div>;
}

/** A time field: type any time, or choose a quarter hour from the list. */
export function AppointmentTimePicker({ id, label, value, onChange }: AppointmentTimePickerProps) {
  const { i18n } = useTranslation();
  const time = toLocalTimeString(value);
  const [open, setOpen] = useState(false);
  /** What is being typed, or null while the field shows the chosen time. */
  const [text, setText] = useState<string | null>(null);
  /** The slot reached with the arrow keys. */
  const [active, setActive] = useState<number | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const listId = useId();
  // Phones and tablets have good time wheels of their own, and typing there would cover the list.
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);

  const { names, hour12 } = useMemo(() => {
    const format = new Intl.DateTimeFormat(i18n.language, { hour: "numeric", minute: "2-digit" });
    return {
      names: (slot: string) => format.format(new Date(`2000-01-01T${slot}`)),
      hour12: !!format.resolvedOptions().hour12,
    };
  }, [i18n.language]);

  const typed = text === null ? null : parseTime(text, hour12);
  const nearest = active ?? slotIndex(typed ?? time);

  function close() {
    setOpen(false);
    setText(null);
    setActive(null);
  }

  function choose(next: string | null) {
    if (next && next !== time) onChange(next);
    close();
  }

  const chosen = active === null ? typed : TIME_SLOTS[active];

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      const down = event.key === "ArrowDown";
      // From a time between two slots, up goes to the one just before it.
      const between = active === null && TIME_SLOTS[nearest] !== (typed ?? time);
      const next = down ? nearest + 1 : between ? nearest : nearest - 1;
      setActive((next + TIME_SLOTS.length) % TIME_SLOTS.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(chosen);
    }
  }

  if (touch) {
    return (
      <Input
        id={id}
        type="time"
        aria-label={label}
        value={time}
        onChange={event => event.target.value && onChange(event.target.value)}
        className="focus-visible:ring-0"
      />
    );
  }

  return (
    <Popover open={open} onOpenChange={next => { if (!next) choose(chosen); }}>
      <PopoverAnchor asChild>
        <div ref={field} className="ap-time-field">
          <Input
            id={id}
            role="combobox"
            aria-label={label}
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-activedescendant={open && active !== null ? `${listId}-${active}` : undefined}
            autoComplete="off"
            value={text ?? names(time)}
            onChange={event => {
              setText(event.target.value);
              setActive(null);
              setOpen(true);
            }}
            // Typing replaces the time, however the field was reached.
            onFocus={event => event.currentTarget.select()}
            onClick={event => {
              if (!open) event.currentTarget.select();
              setOpen(true);
            }}
            onBlur={() => choose(chosen)}
            onKeyDown={onKeyDown}
            className="focus-visible:ring-0"
          />
          <Clock size={16} aria-hidden />
        </div>
      </PopoverAnchor>
      <PopoverContent
        usePortal={false}
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className="ap-times"
        onOpenAutoFocus={event => event.preventDefault()}
        onCloseAutoFocus={event => event.preventDefault()}
        // Escape drops what was typed; leaving the field any other way keeps it.
        onEscapeKeyDown={event => {
          event.preventDefault();
          close();
        }}
        onInteractOutside={event => {
          if (field.current?.contains(event.target as Node)) event.preventDefault();
        }}
        // Keep focus in the field, so choosing or scrolling doesn't end the edit first.
        onMouseDown={event => event.preventDefault()}
      >
        <SlotList id={listId} label={label} centered={nearest}>
          {TIME_SLOTS.map((slot, index) => (
            <div
              key={slot}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={slot === (typed ?? time)}
              data-active={index === active}
              data-past={mergeDateAndTime(value, undefined, slot) < new Date()}
              onClick={() => choose(slot)}
            >
              {names(slot)}
            </div>
          ))}
        </SlotList>
      </PopoverContent>
    </Popover>
  );
}
