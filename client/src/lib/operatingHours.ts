/** Opening hours as the shop forms save them: a JSON string with a day each. */

export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export type Day = (typeof DAYS)[number];
/** null is closed, undefined is not filled in */
export type DayHours = { open: string; close: string } | null | undefined;

/** The hours of each day, or the text itself for shops that saved hours as free text. */
export function parseOperatingHours(value?: unknown): Record<Day, DayHours> | string | null {
  if (!value) return null;
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return value;
    }
  }
  if (typeof parsed === "string") return parsed || null;
  if (typeof parsed !== "object" || parsed === null) return null;
  const hours = Object.fromEntries(
    DAYS.map((day) => {
      const entry = (parsed as Record<string, any>)[day];
      if (!entry) return [day, undefined];
      if (entry.closed) return [day, null];
      const [open, close] = Array.isArray(entry) ? entry : [entry.open, entry.close];
      return [day, open && close ? { open, close } : undefined];
    }),
  ) as Record<Day, DayHours>;
  return DAYS.some((day) => hours[day] !== undefined) ? hours : null;
}

// January 1st 2024 was a Monday
export const dayName = (day: Day, language: string) =>
  new Intl.DateTimeFormat(language, { weekday: "long" }).format(new Date(2024, 0, 1 + DAYS.indexOf(day)));

export const today = (): Day => DAYS[(new Date().getDay() + 6) % 7];

function time(value: string, language: string) {
  const [hours, minutes] = value.split(":").map(Number);
  if (Number.isNaN(hours)) return value;
  return new Intl.DateTimeFormat(language, { timeStyle: "short" }).format(new Date(2024, 0, 1, hours, minutes || 0));
}

export const timeRange = ({ open, close }: { open: string; close: string }, language: string) =>
  `${time(open, language)} – ${time(close, language)}`;
