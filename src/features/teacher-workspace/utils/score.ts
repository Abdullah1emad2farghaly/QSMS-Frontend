import { toAsciiDigits } from '@/features/auth';

/**
 * A score typed as text, from 0 to `max`: a decimal point, a comma or the
 * Arabic decimal separator, Arabic-Indic digits accepted. Null if it is not
 * such a number. Nothing is rounded: the API rounds scores to two decimals.
 */
export function parseBoundedScore(text: string, max: number): number | null {
  const value = toAsciiDigits(text.trim()).replace(/[٫,]/g, '.');
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(value)) return null;
  const score = Number(value);
  return score >= 0 && score <= max ? score : null;
}

/**
 * A score rounded to two decimals, half up, on its decimal digits (shifting
 * the exponent avoids binary errors: 2.345 gives 2.35, not 2.34).
 */
export function roundScore(score: number): number {
  const shifted = Number(`${score}e2`);
  return Math.round(Number.isFinite(shifted) ? shifted : score * 100) / 100;
}
