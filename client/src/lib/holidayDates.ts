/** Western Easter Sunday (anonymous Gregorian algorithm). */
function easter(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

const holidays: Record<string, (year: number) => Date> = {
  newyear: (year) => new Date(year, 0, 1),
  valentine: (year) => new Date(year, 1, 14),
  stpatrick: (year) => new Date(year, 2, 17),
  easter,
  independence: (year) => new Date(year, 6, 4),
};

/** The next time a preset holiday falls, counting today. */
export function nextHolidayDate(id: string, from = new Date()): Date | undefined {
  const dateIn = holidays[id];
  if (!dateIn) return undefined;
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const date = dateIn(today.getFullYear());
  return date < today ? dateIn(today.getFullYear() + 1) : date;
}
