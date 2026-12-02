import type {
  AttendanceRecord,
  Evaluation,
  QuranRange,
  StudyAssignment,
  StudyRecord,
} from '@/features/academics/types/academics.types';

/*
 * Attendance, memorization, revision and evaluations of a session of
 * group-1 (school-1), in the Swagger shapes. The session is session-1:
 * 30 November 2026, 18:00–19:00 in Cairo.
 */

export function attendanceRecord(overrides: Partial<AttendanceRecord> = {}): AttendanceRecord {
  return {
    id: 'att-1',
    sessionId: 'session-1',
    schoolId: 'school-1',
    groupId: 'group-1',
    subjectType: 'STUDENT',
    subjectId: 'student-1',
    status: 'PRESENT',
    occurrenceDate: '2026-11-30',
    scheduledStart: '2026-11-30T16:00:00.000Z',
    recordedBy: 'user-21',
    recordedByRole: 'TEACHER',
    recordedAt: '2026-11-30T16:05:00.000Z',
    updatedBy: 'user-21',
    updatedByRole: 'TEACHER',
    updatedAt: '2026-11-30T16:05:00.000Z',
    ...overrides,
  };
}

/** An-Naba 1–16, 16 ayahs, asked as "16 ayahs forward from 78:1". */
export function range(overrides: Partial<QuranRange> = {}): QuranRange {
  return {
    request: { start: { surah: 78, ayah: 1 }, unit: 'AYAHS', amount: 16, direction: 'FORWARD' },
    first: { surah: 78, ayah: 1 },
    last: { surah: 78, ayah: 16 },
    segments: [{ surah: 78, firstAyah: 1, lastAyah: 16 }],
    ayahCount: 16,
    ...overrides,
  };
}

export function assignment(overrides: Partial<StudyAssignment> = {}): StudyAssignment {
  return {
    id: 'asg-1',
    schoolId: 'school-1',
    groupId: 'group-1',
    studentId: null,
    definedInSessionId: 'session-0',
    definedByUserId: 'user-21',
    range: range(),
    status: 'ACTIVE',
    createdAt: '2026-11-23T16:30:00.000Z',
    updatedAt: '2026-11-23T16:30:00.000Z',
    ...overrides,
  };
}

export function studyRecord(overrides: Partial<StudyRecord> = {}): StudyRecord {
  return {
    id: 'mem-1',
    sessionId: 'session-1',
    schoolId: 'school-1',
    groupId: 'group-1',
    studentId: 'student-1',
    assignmentId: 'asg-1',
    range: range(),
    matchesAssignment: true,
    recordedBy: 'user-21',
    recordedAt: '2026-11-30T16:40:00.000Z',
    updatedBy: 'user-21',
    updatedAt: '2026-11-30T16:40:00.000Z',
    ...overrides,
  };
}

export function evaluation(overrides: Partial<Evaluation> = {}): Evaluation {
  return {
    id: 'ev-1',
    sessionId: 'session-1',
    schoolId: 'school-1',
    groupId: 'group-1',
    studentId: 'student-1',
    occurrenceDate: '2026-11-30',
    scheduledStart: '2026-11-30T16:00:00.000Z',
    scores: [
      {
        category: 'MEMORIZATION',
        score: 8.5,
        memorizationAssignmentId: 'asg-1',
        revisionAssignmentId: null,
      },
      { category: 'TAJWEED', score: 7, memorizationAssignmentId: null, revisionAssignmentId: null },
    ],
    note: 'Steady progress this week',
    recordedAt: '2026-11-30T16:55:00.000Z',
    ...overrides,
  };
}
