import { describe, expect, it } from 'vitest';

import type { QuranRange, RevisionRange } from '@/features/academics';

import {
  draftFromRevisionRange,
  emptyRevisionDraft,
  isRevisionRange,
  revisionRequestOf,
  validateRevisionRange,
  type RevisionDraft,
} from './revision';

const CALCULATED: QuranRange = {
  request: { start: { surah: 78, ayah: 1 }, unit: 'AYAHS', amount: 5, direction: 'FORWARD' },
  first: { surah: 78, ayah: 1 },
  last: { surah: 78, ayah: 5 },
  segments: [{ surah: 78, firstAyah: 1, lastAyah: 5 }],
  ayahCount: 5,
};

function revisionRange(input: RevisionRange['input']): RevisionRange {
  return { ...CALCULATED, input };
}

const draft = (overrides: Partial<RevisionDraft>): RevisionDraft => ({
  ...emptyRevisionDraft('FORWARD'),
  ...overrides,
});

describe('validateRevisionRange', () => {
  it('sends AYAHS with the surah of the starting ayah', () => {
    const result = validateRevisionRange(
      draft({ unit: 'AYAHS', surah: 2, start: '٢٥٥', amount: '3', direction: 'BACKWARD' }),
      286,
    );
    expect(result.errors).toEqual({});
    expect(result.request).toEqual({
      unit: 'AYAHS',
      surah: 2,
      start: 255,
      amount: 3,
      direction: 'BACKWARD',
    });
  });

  it('checks the ayah against the surah, and what is missing', () => {
    expect(
      validateRevisionRange(draft({ unit: 'AYAHS', surah: 78, start: '41', amount: '1' }), 40)
        .errors,
    ).toEqual({ start: 'outOfRange' });
    expect(validateRevisionRange(draft({ unit: 'AYAHS' }), null).errors).toEqual({
      surah: 'required',
      start: 'required',
      amount: 'required',
    });
    expect(
      validateRevisionRange(draft({ unit: 'PAGES', start: '1.5', amount: '0' }), null).errors,
    ).toEqual({ start: 'invalid', amount: 'invalid' });
  });

  it('sends PAGES and QUARTERS without a surah, the page within 604 and the quarter within 240', () => {
    expect(
      validateRevisionRange(draft({ unit: 'PAGES', surah: 2, start: '50', amount: '2' }), null)
        .request,
    ).toEqual({ unit: 'PAGES', start: 50, amount: 2, direction: 'FORWARD' });
    expect(
      validateRevisionRange(draft({ unit: 'QUARTERS', start: '241', amount: '1' }), null).errors,
    ).toEqual({ start: 'outOfRange' });
    expect(
      validateRevisionRange(draft({ unit: 'PAGES', start: '605', amount: '1' }), null).errors,
    ).toEqual({ start: 'outOfRange' });
    expect(
      validateRevisionRange(draft({ unit: 'QUARTERS', start: '240', amount: '1' }), null).request,
    ).toEqual({ unit: 'QUARTERS', start: 240, amount: 1, direction: 'FORWARD' });
  });

  it('sends SURAHS with the starting surah as the start', () => {
    expect(
      validateRevisionRange(draft({ unit: 'SURAHS', surah: 67, start: '9', amount: '3' }), null)
        .request,
    ).toEqual({ unit: 'SURAHS', start: 67, amount: 3, direction: 'FORWARD' });
    expect(validateRevisionRange(draft({ unit: 'SURAHS', amount: '3' }), null).errors).toEqual({
      surah: 'required',
    });
  });

  it('sends only the two surahs in the from-to form', () => {
    expect(
      validateRevisionRange(
        draft({ form: 'FROM_SURAH_TO_SURAH', fromSurah: 4, toSurah: 2, unit: 'AYAHS', start: '1' }),
        null,
      ).request,
    ).toEqual({ fromSurah: 4, toSurah: 2 });
    expect(validateRevisionRange(draft({ form: 'FROM_SURAH_TO_SURAH' }), null).errors).toEqual({
      fromSurah: 'required',
      toSurah: 'required',
    });
  });
});

describe('revision ranges from the API', () => {
  it('resends the input exactly as the Teacher entered it', () => {
    expect(
      revisionRequestOf(
        revisionRange({
          form: 'START_UNIT_AMOUNT',
          unit: 'AYAHS',
          surah: 78,
          start: 1,
          amount: 5,
          direction: 'FORWARD',
        }),
      ),
    ).toEqual({ unit: 'AYAHS', surah: 78, start: 1, amount: 5, direction: 'FORWARD' });
    expect(
      revisionRequestOf(
        revisionRange({
          form: 'START_UNIT_AMOUNT',
          unit: 'PAGES',
          surah: null,
          start: 582,
          amount: 2,
          direction: 'BACKWARD',
        }),
      ),
    ).toEqual({ unit: 'PAGES', start: 582, amount: 2, direction: 'BACKWARD' });
    expect(
      revisionRequestOf(revisionRange({ form: 'FROM_SURAH_TO_SURAH', fromSurah: 78, toSurah: 80 })),
    ).toEqual({ fromSurah: 78, toSurah: 80 });
  });

  it('cannot resend an incomplete input or a range without one', () => {
    expect(isRevisionRange(CALCULATED)).toBe(false);
    expect(revisionRequestOf(CALCULATED)).toBeNull();
    expect(revisionRequestOf(revisionRange({ form: 'FROM_SURAH_TO_SURAH' }))).toBeNull();
    expect(
      revisionRequestOf(
        revisionRange({ form: 'START_UNIT_AMOUNT', unit: 'AYAHS', start: 1, amount: 5 }),
      ),
    ).toBeNull();
  });

  it('fills the form from the input, always in the group direction (0.89.0)', () => {
    expect(
      draftFromRevisionRange(
        revisionRange({
          form: 'START_UNIT_AMOUNT',
          unit: 'SURAHS',
          start: 67,
          amount: 3,
          direction: 'FORWARD',
        }),
        'BACKWARD',
      ),
    ).toEqual(draft({ unit: 'SURAHS', surah: 67, amount: '3', direction: 'BACKWARD' }));
    expect(
      draftFromRevisionRange(
        revisionRange({ form: 'FROM_SURAH_TO_SURAH', fromSurah: 78, toSurah: 80 }),
        'FORWARD',
      ),
    ).toEqual(draft({ form: 'FROM_SURAH_TO_SURAH', fromSurah: 78, toSurah: 80 }));
    expect(draftFromRevisionRange(null, 'BACKWARD')).toEqual(emptyRevisionDraft('BACKWARD'));
  });
});
