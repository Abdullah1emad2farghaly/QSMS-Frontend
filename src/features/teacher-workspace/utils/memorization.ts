import type { QuranRange, RangeDirection, RangeUnit } from '@/features/academics';
import { toAsciiDigits } from '@/features/auth';

import type { RangeRequest } from '../types/teacher-workspace.types';

/** What the range form holds: numbers are typed as text (Arabic-Indic digits accepted). */
export interface RangeDraft {
  surah: number | null;
  ayah: string;
  unit: RangeUnit;
  amount: string;
  direction: RangeDirection;
}

export type RangeFieldError = 'required' | 'invalid' | 'outOfRange';
export type RangeErrors = Partial<Record<'surah' | 'ayah' | 'amount', RangeFieldError>>;

export function emptyRangeDraft(direction: RangeDirection): RangeDraft {
  return { surah: null, ayah: '', unit: 'AYAHS', amount: '', direction };
}

/** A form filled with the request a range came from (to change it, or to start from it). */
export function draftFromRange(range: QuranRange): RangeDraft {
  const { start, unit, amount, direction } = range.request;
  return {
    surah: start.surah,
    ayah: start.ayah === null ? '' : String(start.ayah),
    unit,
    amount: String(amount),
    direction,
  };
}

/** The request an API range came from, to send it again as it is ("as assigned"). */
export function requestOf(range: QuranRange): RangeRequest {
  const { start, unit, amount, direction } = range.request;
  return { start: { surah: start.surah, ayah: start.ayah }, unit, amount, direction };
}

/** A whole number of 1 or more typed as text (Arabic-Indic digits accepted), or null. */
export function positiveInteger(text: string): number | null {
  const value = toAsciiDigits(text.trim());
  return /^\d+$/.test(value) && Number(value) >= 1 ? Number(value) : null;
}

/**
 * Checks what the form can know before sending: a surah, an ayah within that
 * surah (`ayahCount` from the Quran structure, when loaded), and a whole
 * amount of at least 1. Everything else about the range (its end, whether it
 * passes the end of the Quran) is the Quran Range Engine's to decide.
 */
export function validateRange(
  draft: RangeDraft,
  ayahCount: number | null,
): { errors: RangeErrors; request: RangeRequest | null } {
  const errors: RangeErrors = {};
  if (draft.surah === null) errors.surah = 'required';

  const ayah = positiveInteger(draft.ayah);
  if (draft.ayah.trim() === '') errors.ayah = 'required';
  else if (ayah === null) errors.ayah = 'invalid';
  else if (ayahCount !== null && ayah > ayahCount) errors.ayah = 'outOfRange';

  const amount = positiveInteger(draft.amount);
  if (draft.amount.trim() === '') errors.amount = 'required';
  else if (amount === null) errors.amount = 'invalid';

  if (Object.keys(errors).length > 0 || draft.surah === null || ayah === null || amount === null) {
    return { errors, request: null };
  }
  return {
    errors,
    request: {
      start: { surah: draft.surah, ayah },
      unit: draft.unit,
      amount,
      direction: draft.direction,
    },
  };
}
