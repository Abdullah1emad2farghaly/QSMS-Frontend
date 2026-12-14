import { describe, expect, it } from 'vitest';

import type { RevisionRange, StudyRecord } from '@/features/academics';

import {
  assignmentsRequest,
  draftCounts,
  EMPTY_DRAFT,
  recitationRows,
  recitationWindow,
  recordRequest,
  withStaged,
} from './recitation';

const END = '2026-12-02T17:00:00.000Z';
const at = (iso: string) => Date.parse(iso);
const GPS = { latitude: 30, longitude: 31, accuracyMeters: 8 };
const AYAHS = {
  start: { surah: 78, ayah: 1 },
  unit: 'AYAHS' as const,
  amount: 5,
  direction: 'FORWARD' as const,
};

describe('recitationWindow', () => {
  it('records from the opening through the scheduled end, assigns only in progress', () => {
    expect(
      recitationWindow({ status: 'OPEN', scheduledEnd: END }, at('2026-12-02T15:50:00Z')),
    ).toEqual({
      record: true,
      correct: true,
      assign: false,
      correctUntil: '2026-12-02T17:30:00.000Z',
    });
    const live = recitationWindow(
      { status: 'IN_PROGRESS', scheduledEnd: END },
      at('2026-12-02T16:30:00Z'),
    );
    expect([live.record, live.correct, live.assign]).toEqual([true, true, true]);
  });

  it('keeps corrections open for 30 minutes after the scheduled end, then closes everything', () => {
    const grace = recitationWindow(
      { status: 'COMPLETED', scheduledEnd: END },
      at('2026-12-02T17:30:00Z'),
    );
    expect([grace.record, grace.correct, grace.assign]).toEqual([false, true, false]);
    const after = recitationWindow(
      { status: 'COMPLETED', scheduledEnd: END },
      at('2026-12-02T17:30:01Z'),
    );
    expect([after.record, after.correct, after.assign]).toEqual([false, false, false]);
  });

  it('allows nothing before the opening or for a cancelled session', () => {
    for (const status of ['SCHEDULED', 'CANCELLED'] as const) {
      const window = recitationWindow({ status, scheduledEnd: END }, at('2026-12-02T16:00:00Z'));
      expect([window.record, window.correct, window.assign]).toEqual([false, false, false]);
    }
  });
});

describe('recitationRows', () => {
  // A revision record is also a record of a range: it fits both kinds.
  const record = (id: string, studentId: string, recordedAt: string) =>
    ({ id, studentId, recordedAt }) as StudyRecord<RevisionRange>;

  it('lists the roster, then former members with a record of either kind', () => {
    const rows = recitationRows(
      [
        { studentId: 's-1', fullName: 'Omar' },
        { studentId: 's-2', fullName: 'Yusuf' },
      ] as never,
      {
        memorization: {
          sessionId: 'x',
          scheduled: [],
          defined: [],
          records: [
            record('m-2', 's-1', '2026-12-02T16:20:00Z'),
            record('m-1', 's-1', '2026-12-02T16:10:00Z'),
          ],
        },
        revision: {
          sessionId: 'x',
          scheduled: [],
          defined: [],
          records: [record('r-1', 's-9', '2026-12-02T16:05:00Z')],
        },
      },
    );
    expect(rows.map((row) => [row.studentId, row.member])).toEqual([
      ['s-1', true],
      ['s-2', true],
      ['s-9', false],
    ]);
    // Oldest first, each kind on its own.
    expect(rows[0]?.memorization.map((item) => item.id)).toEqual(['m-1', 'm-2']);
    expect(rows[0]?.revision).toEqual([]);
    expect(rows[2]?.name).toBeNull();
  });
});

describe('the draft', () => {
  it('stages memorization and revision together and sends them in ONE request', () => {
    let draft = withStaged(EMPTY_DRAFT, 'memorization', 's-1', {
      source: 'assigned',
      range: AYAHS,
    });
    draft = withStaged(draft, 'revision', 's-1', {
      source: 'other',
      range: { fromSurah: 67, toSurah: 78 },
    });
    draft = withStaged(draft, 'revision', 's-2', {
      source: 'other',
      range: { fromSurah: 1, toSurah: 1 },
    });
    expect(draftCounts(draft)).toEqual({ memorization: 1, revision: 2, total: 3 });
    expect(recordRequest(draft, GPS)).toEqual({
      gps: GPS,
      memorization: [{ studentId: 's-1', range: AYAHS }],
      revision: [
        { studentId: 's-1', range: { fromSurah: 67, toSurah: 78 } },
        { studentId: 's-2', range: { fromSurah: 1, toSurah: 1 } },
      ],
    });
    // The original draft is never changed.
    expect(draftCounts(EMPTY_DRAFT).total).toBe(0);
  });

  it('leaves out a part with nothing staged, and removes an entry', () => {
    let draft = withStaged(EMPTY_DRAFT, 'revision', 's-1', {
      source: 'other',
      range: { fromSurah: 1, toSurah: 1 },
    });
    expect(Object.keys(recordRequest(draft, GPS))).toEqual(['gps', 'revision']);
    draft = withStaged(draft, 'revision', 's-1', null);
    expect(draftCounts(draft).total).toBe(0);
  });

  it('sends the shared assignment of a GROUP-mode group without a student', () => {
    let draft = withStaged(EMPTY_DRAFT, 'memorization', '', { source: 'other', range: AYAHS });
    draft = withStaged(draft, 'revision', 's-3', {
      source: 'other',
      range: { fromSurah: 2, toSurah: 3 },
    });
    expect(assignmentsRequest(draft)).toEqual({
      memorization: [{ range: AYAHS }],
      revision: [{ studentId: 's-3', range: { fromSurah: 2, toSurah: 3 } }],
    });
  });
});
