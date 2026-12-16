import type { QuranRange, RangeDirection, RevisionRange } from '@/features/academics';
import { QURAN_PAGES } from '@/features/quran';

import {
  QURAN_QUARTERS,
  type RevisionRangeRequest,
  type RevisionUnit,
} from '../types/teacher-workspace.types';
import { positiveInteger, type RangeFieldError } from './memorization';

/** The two input forms of a revision range (`RevisionRange.input.form`). */
export type RevisionForm = 'START_UNIT_AMOUNT' | 'FROM_SURAH_TO_SURAH';

/**
 * What the revision range form holds. Numbers are typed as text (Arabic-Indic
 * digits accepted). `surah` is the surah of the starting ayah (AYAHS) or the
 * starting surah (SURAHS); `start` is the ayah (AYAHS), the page (PAGES) or
 * the quarter (QUARTERS).
 */
export interface RevisionDraft {
  form: RevisionForm;
  unit: RevisionUnit;
  surah: number | null;
  start: string;
  amount: string;
  direction: RangeDirection;
  fromSurah: number | null;
  toSurah: number | null;
}

export type RevisionErrors = Partial<
  Record<'surah' | 'start' | 'amount' | 'fromSurah' | 'toSurah', RangeFieldError>
>;

/** Whether a unit's start is chosen as a surah (AYAHS, SURAHS) rather than typed alone. */
export const startsWithSurah = (unit: RevisionUnit) => unit === 'AYAHS' || unit === 'SURAHS';

export function emptyRevisionDraft(direction: RangeDirection): RevisionDraft {
  return {
    form: 'START_UNIT_AMOUNT',
    unit: 'AYAHS',
    surah: null,
    start: '',
    amount: '',
    direction,
    fromSurah: null,
    toSurah: null,
  };
}

/** A revision range keeps the input exactly as the Teacher entered it. */
export function isRevisionRange(range: QuranRange): range is RevisionRange {
  return 'input' in range;
}

/**
 * The request a revision range was entered as (`range.input`), to send it
 * again as it is ("as assigned"). Null when the input is incomplete, which the
 * API does not document; such a range can only be entered anew.
 */
export function revisionRequestOf(range: QuranRange): RevisionRangeRequest | null {
  if (!isRevisionRange(range)) return null;
  const { input } = range;
  if (input.form === 'FROM_SURAH_TO_SURAH') {
    return input.fromSurah !== undefined && input.toSurah !== undefined
      ? { fromSurah: input.fromSurah, toSurah: input.toSurah }
      : null;
  }
  const { unit, start, amount, direction } = input;
  if (unit === undefined || start === undefined || amount === undefined || !direction) return null;
  if (unit === 'AYAHS') {
    return typeof input.surah === 'number'
      ? { unit, surah: input.surah, start, amount, direction }
      : null;
  }
  return { unit, start, amount, direction };
}

/**
 * A form filled with the input a range came from (to change it, or to start
 * from it), in the group's direction.
 */
export function draftFromRevisionRange(
  range: QuranRange | null,
  direction: RangeDirection,
): RevisionDraft {
  const empty = emptyRevisionDraft(direction);
  const request = range ? revisionRequestOf(range) : null;
  if (!request) return empty;
  if ('fromSurah' in request) {
    return {
      ...empty,
      form: 'FROM_SURAH_TO_SURAH',
      fromSurah: request.fromSurah,
      toSurah: request.toSurah,
    };
  }
  // 0.89.0: the direction is the group's progression (a stored one is not offered again).
  const common = {
    ...empty,
    unit: request.unit,
    amount: String(request.amount),
  };
  if (request.unit === 'AYAHS') {
    return { ...common, surah: request.surah, start: String(request.start) };
  }
  if (request.unit === 'SURAHS') return { ...common, surah: request.start };
  return { ...common, start: String(request.start) };
}

/**
 * Checks what the form can know before sending: the fields the chosen form
 * needs, whole numbers of 1 or more, an ayah within its surah (`ayahCount`
 * from the Quran structure, when loaded), a quarter within the documented 240
 * and a page within the edition's 604. Everything else (a range past the end
 * of the Quran) is the Quran Range Engine's to decide.
 */
export function validateRevisionRange(
  draft: RevisionDraft,
  ayahCount: number | null,
): { errors: RevisionErrors; request: RevisionRangeRequest | null } {
  const errors: RevisionErrors = {};

  if (draft.form === 'FROM_SURAH_TO_SURAH') {
    if (draft.fromSurah === null) errors.fromSurah = 'required';
    if (draft.toSurah === null) errors.toSurah = 'required';
    if (draft.fromSurah === null || draft.toSurah === null) return { errors, request: null };
    return { errors, request: { fromSurah: draft.fromSurah, toSurah: draft.toSurah } };
  }

  const withSurah = startsWithSurah(draft.unit);
  if (withSurah && draft.surah === null) errors.surah = 'required';

  let start: number | null = null;
  if (draft.unit === 'SURAHS') {
    start = draft.surah;
  } else {
    start = positiveInteger(draft.start);
    const max =
      draft.unit === 'AYAHS' ? ayahCount : draft.unit === 'QUARTERS' ? QURAN_QUARTERS : QURAN_PAGES;
    if (draft.start.trim() === '') errors.start = 'required';
    else if (start === null) errors.start = 'invalid';
    else if (max !== null && start > max) errors.start = 'outOfRange';
  }

  const amount = positiveInteger(draft.amount);
  if (draft.amount.trim() === '') errors.amount = 'required';
  else if (amount === null) errors.amount = 'invalid';

  if (Object.keys(errors).length > 0 || start === null || amount === null) {
    return { errors, request: null };
  }
  const { direction } = draft;
  if (draft.unit === 'AYAHS') {
    return draft.surah === null
      ? { errors, request: null }
      : { errors, request: { unit: 'AYAHS', surah: draft.surah, start, amount, direction } };
  }
  return { errors, request: { unit: draft.unit, start, amount, direction } };
}
