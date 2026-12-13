import { describe, expect, it } from 'vitest';

import type {
  AttendanceBatchResult,
  AttendanceRecord,
  AttendanceStatus,
} from '@/features/academics';
import type { GroupMember } from '@/features/groups';

import {
  attendanceRows,
  draftRestPresent,
  missingReasons,
  outcomeCounts,
  pendingWrites,
  toWriteRecords,
} from './attendance-draft';

const member = (studentId: string, fullName: string): GroupMember => ({
  studentId,
  fullName,
  status: 'ACTIVE',
  assignedAt: '2026-10-01T08:00:00.000Z',
});

function record(subjectId: string, status: AttendanceStatus): AttendanceRecord {
  return {
    id: `record-${subjectId}`,
    sessionId: 'session-1',
    schoolId: 'school-1',
    groupId: 'group-1',
    subjectType: 'STUDENT',
    subjectId,
    status,
    occurrenceDate: '2026-12-02',
    scheduledStart: '2026-12-02T16:00:00.000Z',
    recordedBy: 'user-1',
    recordedByRole: 'TEACHER',
    recordedAt: '2026-12-02T16:05:00.000Z',
    updatedBy: 'user-1',
    updatedByRole: 'TEACHER',
    updatedAt: '2026-12-02T16:05:00.000Z',
  };
}

const ROSTER = [member('omar', 'Omar'), member('yusuf', 'Yusuf'), member('ali', 'Ali')];
const ATTENDANCE = {
  sessionId: 'session-1',
  teacher: null,
  students: [record('omar', 'PRESENT'), record('former', 'ABSENT')],
  substituteTeacherId: null,
};

describe('attendanceRows', () => {
  it('lists the current members in roster order, then former members with a record, read only', () => {
    const rows = attendanceRows(ROSTER, ATTENDANCE);
    expect(
      rows.map((row) => [row.studentId, row.name, row.member, row.record?.status ?? null]),
    ).toEqual([
      ['omar', 'Omar', true, 'PRESENT'],
      ['yusuf', 'Yusuf', true, null],
      ['ali', 'Ali', true, null],
      ['former', null, false, 'ABSENT'],
    ]);
  });
});

describe('pendingWrites', () => {
  const rows = attendanceRows(ROSTER, ATTENDANCE);

  it('sends first markings and corrections, never a choice equal to the saved record', () => {
    expect(pendingWrites(rows, { omar: 'PRESENT', yusuf: 'ABSENT', former: 'PRESENT' })).toEqual([
      { studentId: 'yusuf', status: 'ABSENT', kind: 'first' },
    ]);
    expect(pendingWrites(rows, { omar: 'ABSENT' })).toEqual([
      { studentId: 'omar', status: 'ABSENT', kind: 'correction' },
    ]);
  });

  it('requires a non-blank reason for every correction, and sends it trimmed (first markings without one)', () => {
    const writes = pendingWrites(rows, { omar: 'ABSENT', yusuf: 'PRESENT' });
    expect(missingReasons(writes, {})).toEqual(['omar']);
    expect(missingReasons(writes, { omar: '   ' })).toEqual(['omar']);
    expect(missingReasons(writes, { omar: 'Marked by mistake' })).toEqual([]);
    expect(toWriteRecords(writes, { omar: '  Marked by mistake ', yusuf: 'ignored' })).toEqual([
      { studentId: 'omar', status: 'ABSENT', reason: 'Marked by mistake' },
      { studentId: 'yusuf', status: 'PRESENT' },
    ]);
  });
});

describe('draftRestPresent', () => {
  it('chooses PRESENT only for current members with no record and no choice yet', () => {
    const rows = attendanceRows(ROSTER, ATTENDANCE);
    expect(draftRestPresent(rows, { yusuf: 'ABSENT' })).toEqual({
      yusuf: 'ABSENT',
      ali: 'PRESENT',
    });
  });
});

describe('outcomeCounts', () => {
  it('counts the API outcomes', () => {
    const result: AttendanceBatchResult = {
      sessionId: 'session-1',
      results: [
        { subjectId: 'a', outcome: 'RECORDED', record: record('a', 'PRESENT') },
        { subjectId: 'b', outcome: 'RECORDED', record: record('b', 'ABSENT') },
        { subjectId: 'c', outcome: 'CORRECTED', record: record('c', 'PRESENT') },
      ],
    };
    expect(outcomeCounts(result)).toEqual({ RECORDED: 2, CORRECTED: 1, UNCHANGED: 0 });
  });
});
