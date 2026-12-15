import { formatInterval, formatPercent } from '../lib/format';

/** "72.5% [56.6, 84.2]": a rate with its Wilson interval. */
export function rateWithInterval(rate: number, lower: number, upper: number): string {
  return `${formatPercent(rate)} ${formatInterval(lower, upper)}`;
}

export function score(value: number): string {
  return value.toFixed(2);
}

/** "256, 512" -> [256, 512]; parts that are not whole numbers are dropped. */
export function parseNumbers(text: string): number[] {
  return text
    .split(',')
    .filter((part) => part.trim() !== '')
    .map((part) => Number(part.trim()))
    .filter((value) => Number.isInteger(value) && value >= 0);
}
