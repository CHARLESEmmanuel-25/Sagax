// Calendar-day helpers. Days are 'YYYY-MM-DD' strings in the player's time zone.

const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`);

export const addDays = (day: string, n: number) =>
  new Date(toUtc(day) + n * 86_400_000).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) =>
  Math.round((toUtc(to) - toUtc(from)) / 86_400_000);

/** ISO-8601 week, e.g. 2026-W49 (weeks start on Monday). */
export function isoWeek(day: string): string {
  const d = new Date(toUtc(day));
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7)); // Thursday of the same week
  const year = d.getUTCFullYear();
  const week = 1 + Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / 604_800_000);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Calendar day of an instant in the player's time zone (Europe/Paris if unknown). */
export function localDay(isoInstant: string, timezone: string): string {
  const format = (timeZone: string) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(isoInstant));
  try {
    return format(timezone);
  } catch {
    return format('Europe/Paris');
  }
}
