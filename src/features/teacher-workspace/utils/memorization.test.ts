import { describe, expect, it } from 'vitest';

import type { QuranRange, StudyAssignment, StudyRecord } from '@/features/academics';
import type { GroupMember } from '@/features/groups';

import { draftFromRange, emptyRangeDraft, requestOf, validateRange } from './memorization';
import { assignmentFor, fulfilled, isCorrectedRecord, studyRows } from './study';

const RANGE: QuranRange = {
  request: { start: { surah: 78, ayah: 1 }, unit: 'AYAHS', amount: 5, direction: 'FORWARD' },
  first: { surah: 78, ayah: 1 },
  last: { surah: 78, ayah: 5 },
  segments: [{ surah: 78, firstAyah: 1, lastAyah: 5 }],
  ayahCount: 5,
};

function assignment(
  overrides: Partial<StudyAssignment> & Pick<StudyAssignment, 'id'>,
): StudyAssignment {
  return {
    schoolId: 'school-1',
    groupId: 'group-1',
    studentId: null,
    definedInSessionId: 'previous',
    definedByUserId: 'user-1',
    range: RANGE,
    status: 'ACTIVE',
    createdAt: '2026-11-30T16:10:00.000Z',
    updatedAt: '2026-11-30T16:10:00.000Z',
    ...overrides,
  };
}

function record(
  overrides: Partial<StudyRecord> & Pick<StudyRecord, 'id' | 'studentId'>,
): StudyRecord {
  return {
    sessionId: 'session-1',
    schoolId: 'school-1',
    groupId: 'group-1',
    assignmentId: null,
    range: RANGE,
    matchesAssignment: null,
    recordedBy: 'user-1',
    recordedAt: '2026-12-02T16:10:00.000Z',
    updatedBy: 'user-1',
    updatedAt: '2026-12-02T16:10:00.000Z',
    ...overrides,
  };
}

describe('validateRange', () => {
  it('builds the request the API takes, accepting Arabic-Indic digits', () => {
    expect(
      validateRange(
        { surah: 78, ayah: '١', unit: 'PAGES', amount: ' 2 ', direction: 'BACKWARD' },
        40,
      ),
    ).toEqual({
      errors: {},
      request: { start: { surah: 78, ayah: 1 }, unit: 'PAGES', amount: 2, direction: 'BACKWARD' },
    });
  });

  it('says what is missing or wrong, and keeps the ayah inside the surah', () => {
    expect(validateRange(emptyRangeDraft('FORWARD'), null)).toEqual({
      errors: { surah: 'required', ayah: 'required', amount: 'required' },
      request: null,
    });
    expect(
      validateRange({ surah: 78, ayah: '41', unit: 'AYAHS', amount: '0', direction: 'FORWARD' }, 40)
        .errors,
    ).toEqual({ ayah: 'outOfRange', amount: 'invalid' });
    expect(
      validateRange(
        { surah: 78, ayah: '2.5', unit: 'AYAHS', amount: '3', direction: 'FORWARD' },
        40,
      ).errors,
    ).toEqual({ ayah: 'invalid' });
  });
});

describe('ranges from the API', () => {
  it('fills the form and re-sends the request exactly as stored (a null ayah stays null)', () => {
    expect(draftFromRange(RANGE)).toEqual({
      surah: 78,
      ayah: '1',
      unit: 'AYAHS',
      amount: '5',
      direction: 'FORWARD',
    });
    const whole: QuranRange = {
      ...RANGE,
      request: { ...RANGE.request, start: { surah: 67, ayah: null }, unit: 'SURAHS', amount: 1 },
    };
    expect(requestOf(whole)).toEqual({
      start: { surah: 67, ayah: null },
      unit: 'SURAHS',
      amount: 1,
      direction: 'FORWARD',
    });
    expect(draftFromRange(whole).ayah).toBe('');
  });
});

describe('assignmentFor', () => {
  const list = [
    assignment({ id: 'shared' }),
    assignment({ id: 'omar-cancelled', studentId: 'omar', status: 'CANCELLED' }),
    assignment({ id: 'omar', studentId: 'omar' }),
  ];

  it('is the shared assignment in a GROUP-mode group, the student’s own active one in an INDIVIDUAL group', () => {
    expect(assignmentFor('omar', list, 'GROUP')?.id).toBe('shared');
    expect(assignmentFor('omar', list, 'INDIVIDUAL')?.id).toBe('omar');
    expect(assignmentFor('yusuf', list, 'INDIVIDUAL')).toBeNull();
  });
});

describe('studyRows and records', () => {
  const roster: GroupMember[] = [
    {
      studentId: 'omar',
      fullName: 'Omar',
      status: 'ACTIVE',
      assignedAt: '2026-10-01T08:00:00.000Z',
    },
  ];

  it('lists members with their records oldest first, then former students with records', () => {
    const rows = studyRows(roster, {
      sessionId: 'session-1',
      scheduled: [],
      defined: [],
      records: [
        record({ id: 'late', studentId: 'omar', recordedAt: '2026-12-02T16:40:00.000Z' }),
        record({ id: 'early', studentId: 'omar', recordedAt: '2026-12-02T16:05:00.000Z' }),
        record({ id: 'former', studentId: 'left' }),
      ],
    });
    expect(
      rows.map((row) => [row.studentId, row.name, row.member, row.records.map((r) => r.id)]),
    ).toEqual([
      ['omar', 'Omar', true, ['early', 'late']],
      ['left', null, false, ['former']],
    ]);
  });

  it('takes fulfilment from the API’s matchesAssignment and spots corrected records', () => {
    expect(fulfilled([record({ id: 'a', studentId: 'omar', matchesAssignment: false })])).toBe(
      false,
    );
    expect(fulfilled([record({ id: 'a', studentId: 'omar', matchesAssignment: true })])).toBe(true);
    expect(isCorrectedRecord(record({ id: 'a', studentId: 'omar' }))).toBe(false);
    expect(
      isCorrectedRecord(
        record({ id: 'a', studentId: 'omar', updatedAt: '2026-12-02T16:30:00.000Z' }),
      ),
    ).toBe(true);
  });
});
