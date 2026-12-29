import { formatInTimeZone } from 'date-fns-tz';

/** Local hours in which cards go out: from 9:00 up to 20:00 */
const FIRST_HOUR = 9;
const LAST_HOUR = 20;
const DAY = 24 * 60 * 60 * 1000;

export interface DueBirthday {
  /** The year of the birthday being celebrated */
  year: number;
  /** Birthdays as MM-DD */
  dates: string[];
}

function birthdaysOn(date: string): DueBirthday {
  const year = Number(date.slice(0, 4));
  const day = date.slice(5);
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  // Feb 29 falls on Feb 28 in other years.
  return { year, dates: day === '02-28' && !leap ? [day, '02-29'] : [day] };
}

/**
 * Birthdays to send cards for right now. Includes yesterday, so a short outage
 * doesn't cost anyone their card. Empty outside daytime hours.
 */
export function dueBirthdays(now: Date, timezone: string): DueBirthday[] {
  const hour = Number(formatInTimeZone(now, timezone, 'H'));
  if (hour < FIRST_HOUR || hour >= LAST_HOUR) return [];
  const today = formatInTimeZone(now, timezone, 'yyyy-MM-dd');
  // Step through the calendar rather than 24 hours, which a clock change would shift.
  const yesterday = new Date(Date.parse(today + 'T00:00:00Z') - DAY).toISOString().slice(0, 10);
  return [birthdaysOn(today), birthdaysOn(yesterday)];
}

export function validTimezone(timezone?: string | null) {
  try {
    if (timezone) return new Intl.DateTimeFormat('en', { timeZone: timezone }) && timezone;
  } catch {
    // Saved before time zones were validated.
  }
  return 'America/Chicago';
}
