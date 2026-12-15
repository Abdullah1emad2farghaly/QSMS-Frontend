import { toAsciiDigits } from '@/features/auth';

/** The digits of a phone as typed (Arabic-Indic digits converted, everything else dropped). */
export function phoneDigits(value: string): string {
  return toAsciiDigits(value).replace(/\D/g, '');
}

/** Digits enough to look a Parent up by phone (fewer would match too many numbers). */
export const MIN_LOOKUP_DIGITS = 9;

/**
 * Whether a stored phone (E.164, e.g. `+201001234567`) is the phone typed in
 * any accepted form (`01001234567`, `+20 100 123 4567`, `00201001234567`,
 * Arabic digits). It only decides what the form SHOWS: the API normalizes the
 * phone itself and is the one that finds the Parent.
 */
export function samePhone(stored: string, typed: string): boolean {
  const saved = phoneDigits(stored);
  const local = phoneDigits(typed).replace(/^0+/, '');
  if (local.length < MIN_LOOKUP_DIGITS || saved === '') return false;
  return saved === local || saved.endsWith(local);
}
