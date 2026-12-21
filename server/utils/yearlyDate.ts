import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

export interface YearlyDate {
  month: number;
  day: number;
  /** HH:MM in `timezone` */
  time: string;
  timezone: string;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** The first time a yearly date comes round after `after`. Feb 29 falls on Feb 28 in other years. */
export function nextYearlyDate({ month, day, time, timezone }: YearlyDate, after: Date): Date {
  for (let year = Number(formatInTimeZone(after, timezone, 'yyyy')); ; year++) {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const date = fromZonedTime(`${year}-${pad(month)}-${pad(Math.min(day, daysInMonth))}T${time}:00`, timezone);
    if (Number.isNaN(date.getTime())) throw new Error('Invalid yearly date');
    if (date > after) return date;
  }
}
