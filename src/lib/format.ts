import { I18n } from '../i18n';

const DATE = new Intl.DateTimeFormat(I18n.language, { dateStyle: 'medium', timeStyle: 'short' });

export function formatDate(value: string): string {
  return DATE.format(new Date(value));
}

/** A proportion (0..1) as a percent, e.g. 0.975 -> "97.5%". */
export function formatPercent(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

/** A Wilson interval as "[93.6, 98.6]" in percent. */
export function formatInterval(lower: number, upper: number): string {
  return `[${(lower * 100).toFixed(1)}, ${(upper * 100).toFixed(1)}]`;
}

/** Seconds as "0.61 s" or "6 m 12 s". */
export function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds < 10 ? seconds.toFixed(2) : seconds.toFixed(0)} s`;
  return `${Math.floor(seconds / 60)} m ${Math.round(seconds % 60)} s`;
}

const RELATIVE = new Intl.RelativeTimeFormat(I18n.language, { numeric: 'auto' });

/** "5 minutes ago", "yesterday"; dates older than a week in full. */
export function formatAgo(value: string, now = Date.now()): string {
  const seconds = (new Date(value).getTime() - now) / 1000;
  // [below this many seconds, unit, seconds per unit]
  const steps: [number, Intl.RelativeTimeFormatUnit, number][] = [
    [60, 'second', 1],
    [3600, 'minute', 60],
    [86400, 'hour', 3600],
    [604800, 'day', 86400],
  ];
  for (const [limit, unit, size] of steps) {
    if (Math.abs(seconds) < limit) return RELATIVE.format(Math.round(seconds / size), unit);
  }
  return formatDate(value);
}

/** A gate record names its suite as "name@version"; pages link by name. */
export function suiteName(suite: string): string {
  return suite.split('@')[0];
}
