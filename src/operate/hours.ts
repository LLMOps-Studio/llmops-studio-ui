/** An hour of the day in UTC, as the clock of the user shows it. */
export function localHour(utc: number): string {
  const date = new Date();
  date.setUTCHours(utc, 0, 0, 0);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Every hour of the day, in the order of the clock of the user. */
export const HOURS = Array.from({ length: 24 }, (_, utc) => ({ utc, label: localHour(utc) })).sort((a, b) => a.label.localeCompare(b.label));
