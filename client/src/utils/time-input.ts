/** Times are "HH:MM" on a 24-hour clock, like the value of a native time input. */
export const TIME_STEP_MINUTES = 15;

const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export const TIME_SLOTS = Array.from({ length: (24 * 60) / TIME_STEP_MINUTES }, (_, i) => toTime(i * TIME_STEP_MINUTES));

/** The slot at or just before a time. */
export function slotIndex(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return Math.floor((hours * 60 + minutes) / TIME_STEP_MINUTES);
}

/**
 * Reads a typed time such as "2:30 pm", "2p", "1430" or "9". Returns null when it isn't one.
 * On a 12-hour clock, a bare hour from 1 to 6 means the afternoon; "02:30" and "14:30" are taken as written.
 */
export function parseTime(text: string, hour12: boolean): string | null {
  const match = text.trim().toLowerCase().match(/^(\d{1,2})(?:[:.h\s]?(\d{2}))?\s*(?:([ap])\.?\s*(?:m\.?)?)?$/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const period = match[3];
  if (minutes > 59 || hours > 23) return null;
  if (period) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (period === "p" ? 12 : 0);
  } else if (hour12 && hours >= 1 && hours <= 6 && !match[1].startsWith("0")) {
    hours += 12;
  }
  return toTime(hours * 60 + minutes);
}
