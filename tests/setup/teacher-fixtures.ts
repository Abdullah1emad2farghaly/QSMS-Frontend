import type {
  AttendanceBatchResult,
  AttendanceRecord,
  Evaluation,
  QuranRange,
  RevisionRange,
  SessionAttendance,
  SessionRecitation,
  SessionStudy,
  StudyAssignment,
  StudyRecord,
} from '@/features/academics';
import type { AuthTokens } from '@/features/auth/types/auth.types';
import type { Exam, ExamPendingGroup, ExamPendingStudent } from '@/features/exams';
import type { QuranAyah, QuranPage } from '@/features/quran';
import type {
  ClassSession,
  GroupMember,
  GroupWithSessionState,
  ScheduleSlot,
} from '@/features/groups';
import type { Teacher } from '@/features/teachers';
import type {
  OwnScheduleItem,
  RecitationAssignments,
  RecitationBatchResult,
  StudentTeacherView,
} from '@/features/teacher-workspace/types/teacher-workspace.types';

import { entity, tokens } from './auth-fixtures';
import { ok, type mockApi } from './fake-api';
import { SURAHS } from './group-fixtures';

/*
 * The Teacher's own endpoints (Swagger 0.77.2): `GET /teachers/me`,
 * `GET /groups/mine`, `GET /group-schedules/mine`, `GET /sessions/mine`.
 * Times: Wednesday 2 December 2026; 16:00Z is 18:00 in Cairo (UTC+2).
 */

export const TEACHER_SCHOOL_1 = entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School');
export const TEACHER_SCHOOL_2 = entity('SCHOOL', 'school-2', 'org-1', 'Al Huda School');

/** 17:50 in Cairo on Wednesday 2 December 2026 (Al Fajr's 18:00 session opened at 17:45). */
export const TEACHER_NOW = new Date('2026-12-02T15:50:00.000Z');

/** A login/refresh answer of a Teacher acting in school-1. */
export function teacherTokens(
  entities = [TEACHER_SCHOOL_1],
  overrides: Partial<AuthTokens> = {},
): AuthTokens {
  return tokens({
    roles: ['TEACHER'],
    activeRole: 'TEACHER',
    entityKind: 'SCHOOL',
    availableEntities: entities,
    activeEntity: TEACHER_SCHOOL_1,
    schoolId: TEACHER_SCHOOL_1.id,
    autoSelected: entities.length === 1,
    ...overrides,
  });
}

/** `Teacher` (`GET /teachers/me`). */
export function teacherProfile(overrides: Partial<Teacher> = {}): Teacher {
  return {
    id: 'teacher-1',
    userId: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
    organizationId: 'org-1',
    name: 'Khaled Ahmed Hassan',
    phone: '+201001234568',
    schoolIds: ['school-1'],
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-09-01T08:00:00.000Z',
    ...overrides,
  };
}

/** `GroupWithSessionState` (`GET /groups/mine`). */
export function myGroup(
  overrides: Partial<GroupWithSessionState> & Pick<GroupWithSessionState, 'id' | 'name'>,
): GroupWithSessionState {
  return {
    schoolId: 'school-1',
    organizationId: 'org-1',
    teacher: { id: 'teacher-1', name: 'Khaled Ahmed Hassan' },
    learningMode: 'GROUP',
    progression: 'FORWARD',
    startingSurah: 78,
    status: 'ACTIVE',
    studentsCount: 0,
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-09-01T08:00:00.000Z',
    sessionState: 'CLOSED',
    ...overrides,
  };
}

/** `OwnScheduleItem` (`GET /group-schedules/mine`). */
export function mySlot(
  overrides: Partial<OwnScheduleItem> & Pick<OwnScheduleItem, 'id' | 'groupId' | 'groupName'>,
): OwnScheduleItem {
  return {
    schoolId: 'school-1',
    dayOfWeek: 'WEDNESDAY',
    startTime: '18:00',
    endTime: '19:00',
    ...overrides,
  };
}

/** `ClassSession` (`GET /sessions/mine`). */
export function mySession(
  overrides: Partial<ClassSession> & Pick<ClassSession, 'id' | 'groupId' | 'slotId'>,
): ClassSession {
  return {
    schoolId: 'school-1',
    teacherId: 'teacher-1',
    occurrenceDate: '2026-12-02',
    scheduledStart: '2026-12-02T16:00:00.000Z',
    scheduledEnd: '2026-12-02T17:00:00.000Z',
    status: 'OPEN',
    createdAt: '2026-12-02T15:45:00.000Z',
    startedAt: null,
    completedAt: null,
    cancelledAt: null,
    cancelledBy: null,
    cancelSource: null,
    cancelReason: null,
    slotRetireReason: null,
    substituteTeacherId: null,
    ...overrides,
  };
}

/** A page of a paginated list (`PaginationMeta`). */
export function pageOf(items: unknown[], { page = 1, pageSize = 20, total = items.length } = {}) {
  return ok(items, { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
}

/*
 * A typical day at school-1: Al Fajr is in session now (18:00–19:00), Al Noor
 * comes later (20:00–21:00); Al Fajr also meets on Saturday. School-2 data is
 * returned too (the endpoints cover every school of the Teacher) and must
 * never be shown while school-1 is active.
 */
export const GROUP_FAJR = myGroup({
  id: 'group-fajr',
  name: 'Al Fajr Circle',
  studentsCount: 18,
  sessionState: 'OPEN',
});
export const GROUP_NOOR = myGroup({
  id: 'group-noor',
  name: 'Al Noor Circle',
  studentsCount: 12,
  learningMode: 'INDIVIDUAL',
});
export const GROUP_OTHER_SCHOOL = myGroup({
  id: 'group-other',
  name: 'Other School Circle',
  schoolId: 'school-2',
  studentsCount: 40,
});

export const SCHEDULE = [
  mySlot({
    id: 'slot-fajr-sat',
    groupId: 'group-fajr',
    groupName: 'Al Fajr Circle',
    dayOfWeek: 'SATURDAY',
    startTime: '16:00',
    endTime: '17:00',
  }),
  mySlot({ id: 'slot-fajr-wed', groupId: 'group-fajr', groupName: 'Al Fajr Circle' }),
  mySlot({
    id: 'slot-noor-wed',
    groupId: 'group-noor',
    groupName: 'Al Noor Circle',
    startTime: '20:00',
    endTime: '21:00',
  }),
  mySlot({
    id: 'slot-other',
    groupId: 'group-other',
    groupName: 'Other School Circle',
    schoolId: 'school-2',
    dayOfWeek: 'WEDNESDAY',
    startTime: '09:00',
    endTime: '10:00',
  }),
];

export const SESSION_FAJR_NOW = mySession({
  id: 'session-fajr',
  groupId: 'group-fajr',
  slotId: 'slot-fajr-wed',
  status: 'OPEN',
});
export const SESSION_OTHER_SCHOOL = mySession({
  id: 'session-other',
  groupId: 'group-other',
  slotId: 'slot-other',
  schoolId: 'school-2',
  status: 'COMPLETED',
  scheduledStart: '2026-12-02T07:00:00.000Z',
  scheduledEnd: '2026-12-02T08:00:00.000Z',
});
/** Yesterday's session: reading stops at it. */
export const SESSION_YESTERDAY = mySession({
  id: 'session-yesterday',
  groupId: 'group-noor',
  slotId: 'slot-noor-tue',
  occurrenceDate: '2026-12-01',
  status: 'COMPLETED',
  scheduledStart: '2026-12-01T18:00:00.000Z',
  scheduledEnd: '2026-12-01T19:00:00.000Z',
});

/** Every endpoint of the Teacher's dashboard, answered for a typical day. */
export function teacherDashboardApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return {
    'GET /organizations/lookup': ok([{ id: 'org-1', name: 'Al Furqan Foundation' }], {
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
    }),
    'GET /quran/surahs': SURAHS,
    'GET /teachers/me': ok(teacherProfile({ schoolIds: ['school-1', 'school-2'] })),
    'GET /groups/mine': pageOf([GROUP_FAJR, GROUP_NOOR, GROUP_OTHER_SCHOOL], { pageSize: 100 }),
    'GET /group-schedules/mine': ok(SCHEDULE),
    'GET /sessions/mine': pageOf([SESSION_FAJR_NOW, SESSION_OTHER_SCHOOL, SESSION_YESTERDAY], {
      total: 3,
    }),
    ...overrides,
  };
}

/* ── Phase 2: one group, its students, schedule and sessions ─────────────── */

/** `GroupStudent` (`GET /groups/{id}/students`). */
export function groupStudent(
  overrides: Partial<GroupMember> & Pick<GroupMember, 'studentId' | 'fullName'>,
): GroupMember {
  return { status: 'ACTIVE', assignedAt: '2026-10-01T08:00:00.000Z', ...overrides };
}

/** `ScheduleSlot` (`GET /group-schedules/{id}/slots`). */
export function groupSlot(
  overrides: Partial<ScheduleSlot> & Pick<ScheduleSlot, 'id' | 'dayOfWeek'>,
): ScheduleSlot {
  return {
    groupId: 'group-fajr',
    startTime: '18:00',
    endTime: '19:00',
    status: 'ACTIVE',
    createdAt: '2026-09-01T08:00:00.000Z',
    createdBy: 'manager-1',
    retiredAt: null,
    retiredBy: null,
    retireReason: null,
    replacedBySlotId: null,
    ...overrides,
  };
}

/** `StudentTeacherView` (`GET /students/{id}` answered to a Teacher). */
export function studentTeacherView(
  overrides: Partial<StudentTeacherView> & Pick<StudentTeacherView, 'id' | 'fullName'>,
): StudentTeacherView {
  return { schoolId: 'school-1', joinDate: '2026-10-18', status: 'ACTIVE', ...overrides };
}

export const FAJR_STUDENTS = [
  groupStudent({ studentId: 'student-omar', fullName: 'Omar Ahmed Mohamed' }),
  groupStudent({
    studentId: 'student-yusuf',
    fullName: 'Yusuf Karim Saleh',
    status: 'INACTIVE',
    assignedAt: '2026-11-15T08:00:00.000Z',
  }),
];

export const FAJR_SLOTS = [
  groupSlot({ id: 'slot-fajr-sat', dayOfWeek: 'SATURDAY', startTime: '16:00', endTime: '17:00' }),
  groupSlot({ id: 'slot-fajr-wed', dayOfWeek: 'WEDNESDAY' }),
];

export const SESSION_FAJR_CANCELLED = mySession({
  id: 'session-fajr-cancelled',
  groupId: 'group-fajr',
  slotId: 'slot-fajr-sat',
  occurrenceDate: '2026-11-28',
  scheduledStart: '2026-11-28T14:00:00.000Z',
  scheduledEnd: '2026-11-28T15:00:00.000Z',
  status: 'CANCELLED',
  cancelledAt: '2026-11-28T14:10:00.000Z',
  cancelledBy: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
  cancelSource: 'TEACHER',
  cancelReason: 'Mosque maintenance',
});

/** Everything the pages of one group read (Al Fajr, at school-1), plus the dashboard's own endpoints. */
export function teacherGroupApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return teacherDashboardApi({
    'GET /groups/group-fajr': ok(GROUP_FAJR),
    'GET /groups/group-fajr/students': pageOf(FAJR_STUDENTS),
    'GET /group-schedules/group-fajr/slots': ok(FAJR_SLOTS),
    'GET /sessions/groups/group-fajr': pageOf([SESSION_FAJR_NOW, SESSION_FAJR_CANCELLED]),
    'GET /sessions/session-fajr': ok(SESSION_FAJR_NOW),
    'GET /students/student-omar': ok(
      studentTeacherView({ id: 'student-omar', fullName: 'Omar Ahmed Mohamed' }),
    ),
    ...overrides,
  });
}

/* ── Phase 3: attendance of a session ────────────────────────────────────── */

/** `AttendanceRecord` (`GET /attendance/sessions/{id}`, write results). */
export function attendanceRecord(
  overrides: Partial<AttendanceRecord> & Pick<AttendanceRecord, 'subjectId' | 'status'>,
): AttendanceRecord {
  return {
    id: `attendance-${overrides.subjectId}`,
    sessionId: 'session-fajr',
    schoolId: 'school-1',
    groupId: 'group-fajr',
    subjectType: 'STUDENT',
    occurrenceDate: '2026-12-02',
    scheduledStart: '2026-12-02T16:00:00.000Z',
    recordedBy: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
    recordedByRole: 'TEACHER',
    recordedAt: '2026-12-02T15:48:00.000Z',
    updatedBy: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
    updatedByRole: 'TEACHER',
    updatedAt: '2026-12-02T15:48:00.000Z',
    ...overrides,
  };
}

/** `SessionAttendance`. */
export function sessionAttendance(overrides: Partial<SessionAttendance> = {}): SessionAttendance {
  return {
    sessionId: 'session-fajr',
    teacher: null,
    students: [],
    substituteTeacherId: null,
    ...overrides,
  };
}

/** `AttendanceBatchResult`: one result per record, in order. */
export function batchResult(
  results: {
    record: AttendanceRecord;
    outcome: AttendanceBatchResult['results'][number]['outcome'];
  }[],
): AttendanceBatchResult {
  return {
    sessionId: 'session-fajr',
    results: results.map(({ record, outcome }) => ({
      subjectId: record.subjectId,
      outcome,
      record,
    })),
  };
}

/** The session page of Al Fajr's open session, with its (empty) attendance. */
export function teacherAttendanceApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return teacherGroupApi({
    'GET /attendance/sessions/session-fajr': ok(sessionAttendance()),
    ...overrides,
  });
}

/* ── Phase 4: memorization of a session ──────────────────────────────────── */

/** A range as the Quran Range Engine calculates it, within one surah. */
export function quranRange(
  surah: number,
  from: number,
  amount: number,
  unit: QuranRange['request']['unit'] = 'AYAHS',
): QuranRange {
  return {
    request: { start: { surah, ayah: from }, unit, amount, direction: 'FORWARD' },
    first: { surah, ayah: from },
    last: { surah, ayah: from + amount - 1 },
    segments: [{ surah, firstAyah: from, lastAyah: from + amount - 1 }],
    ayahCount: amount,
  };
}

/** `MemorizationAssignment`. */
export function studyAssignment(
  overrides: Partial<StudyAssignment> & Pick<StudyAssignment, 'id'>,
): StudyAssignment {
  return {
    schoolId: 'school-1',
    groupId: 'group-fajr',
    studentId: null,
    definedInSessionId: 'session-before',
    definedByUserId: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
    range: quranRange(78, 1, 5),
    status: 'ACTIVE',
    createdAt: '2026-11-28T14:20:00.000Z',
    updatedAt: '2026-11-28T14:20:00.000Z',
    ...overrides,
  };
}

/** `MemorizationRecord`. */
export function studyRecord(
  overrides: Partial<StudyRecord> & Pick<StudyRecord, 'id' | 'studentId'>,
): StudyRecord {
  return {
    sessionId: 'session-fajr',
    schoolId: 'school-1',
    groupId: 'group-fajr',
    assignmentId: null,
    range: quranRange(78, 1, 5),
    matchesAssignment: null,
    recordedBy: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
    recordedAt: '2026-12-02T16:05:00.000Z',
    updatedBy: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
    updatedAt: '2026-12-02T16:05:00.000Z',
    ...overrides,
  };
}

/** `SessionMemorization`. */
export function sessionMemorization(overrides: Partial<SessionStudy> = {}): SessionStudy {
  return { sessionId: 'session-fajr', scheduled: [], defined: [], records: [], ...overrides };
}

/** Al Fajr's session with its memorization: the shared assignment 78:1–5 was scheduled for it. */
export const SHARED_SCHEDULED = studyAssignment({ id: 'scheduled-shared' });

/** The session's recitation endpoints (`/recitation/sessions/{id}`), memorization and revision together. */
export const RECITATION = 'GET /recitation/sessions/session-fajr';
export const RECITATION_RECORDS = 'POST /recitation/sessions/session-fajr/records';
export const RECITATION_ASSIGNMENTS = 'POST /recitation/sessions/session-fajr/assignments';

/**
 * `SessionRecitation`: the session's memorization and revision in one answer
 * (each empty unless given).
 */
export function sessionRecitation(
  parts: { memorization?: SessionStudy; revision?: SessionStudy<RevisionRange> } = {},
): SessionRecitation {
  return {
    sessionId: 'session-fajr',
    memorization: parts.memorization ?? sessionMemorization(),
    revision: parts.revision ?? sessionRevision(),
  };
}

/** `RecitationBatchResult` of a request that sent only one part (the other is null). */
export function recitationBatch(
  kind: 'memorization' | 'revision',
  records: StudyRecord<QuranRange>[],
): RecitationBatchResult {
  const part = {
    sessionId: 'session-fajr',
    results: records.map((record) => ({
      studentId: record.studentId,
      outcome: 'RECORDED' as const,
      record,
    })),
  };
  return {
    sessionId: 'session-fajr',
    memorization: kind === 'memorization' ? part : null,
    revision: kind === 'revision' ? (part as RecitationBatchResult['revision']) : null,
  };
}

/** `RecitationAssignments` of a request that sent only one part. */
export function recitationAssignments(
  kind: 'memorization' | 'revision',
  assignments: StudyAssignment<QuranRange>[],
): RecitationAssignments {
  return {
    sessionId: 'session-fajr',
    memorization: kind === 'memorization' ? assignments : [],
    revision: kind === 'revision' ? (assignments as StudyAssignment<RevisionRange>[]) : [],
  };
}

export function teacherMemorizationApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return teacherAttendanceApi({
    [RECITATION]: ok(
      sessionRecitation({ memorization: sessionMemorization({ scheduled: [SHARED_SCHEDULED] }) }),
    ),
    ...overrides,
  });
}

/* ── Phase 5: revision of a session ──────────────────────────────────────── */

/**
 * A revision range: the input as the Teacher entered it (form A, AYAHS) and
 * the range the Quran Range Engine calculated from it, within one surah.
 */
export function revisionRange(surah: number, from: number, amount: number): RevisionRange {
  return {
    ...quranRange(surah, from, amount),
    input: {
      form: 'START_UNIT_AMOUNT',
      unit: 'AYAHS',
      surah,
      start: from,
      amount,
      direction: 'FORWARD',
    },
  };
}

/** The complete surahs `fromSurah`–`toSurah` (form B), as calculated (78: 40 ayahs). */
export function surahsRevisionRange(fromSurah: number, toSurah: number): RevisionRange {
  return {
    request: {
      start: { surah: fromSurah, ayah: null },
      unit: 'SURAHS',
      amount: 1,
      direction: 'FORWARD',
    },
    first: { surah: fromSurah, ayah: 1 },
    last: { surah: toSurah, ayah: 40 },
    segments: [{ surah: fromSurah, firstAyah: 1, lastAyah: 40 }],
    ayahCount: 40,
    input: { form: 'FROM_SURAH_TO_SURAH', fromSurah, toSurah },
  };
}

/** `RevisionAssignment`. */
export function revisionAssignment(
  overrides: Partial<StudyAssignment<RevisionRange>> & Pick<StudyAssignment, 'id'>,
): StudyAssignment<RevisionRange> {
  return {
    ...studyAssignment({ id: overrides.id }),
    range: revisionRange(67, 1, 10),
    ...overrides,
  };
}

/** `RevisionRecord`. */
export function revisionRecord(
  overrides: Partial<StudyRecord<RevisionRange>> & Pick<StudyRecord, 'id' | 'studentId'>,
): StudyRecord<RevisionRange> {
  return {
    ...studyRecord({ id: overrides.id, studentId: overrides.studentId }),
    range: revisionRange(67, 1, 10),
    ...overrides,
  };
}

/** `SessionRevision`. */
export function sessionRevision(
  overrides: Partial<SessionStudy<RevisionRange>> = {},
): SessionStudy<RevisionRange> {
  return { sessionId: 'session-fajr', scheduled: [], defined: [], records: [], ...overrides };
}

/** Al Fajr's session with its revision: the shared assignment 67:1–10 was scheduled for it. */
export const SHARED_REVISION = revisionAssignment({ id: 'revision-shared' });

/**
 * Al Fajr's session with both kinds scheduled (Swagger 0.85.0: one
 * `/recitation/sessions/{id}`): the shared memorization 78:1–5 and the shared
 * revision 67:1–10.
 */
export function teacherRecitationApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return teacherAttendanceApi({
    [RECITATION]: ok(
      sessionRecitation({
        memorization: sessionMemorization({ scheduled: [SHARED_SCHEDULED] }),
        revision: sessionRevision({ scheduled: [SHARED_REVISION] }),
      }),
    ),
    ...overrides,
  });
}

/**
 * The same session in an INDIVIDUAL group (since 0.90.0 only such a group shows
 * each student's lanes on the recitation tab): Omar and Yusuf each have their
 * own copy of the scheduled memorization (78:1–5) and revision (67:1–10).
 */
export function teacherIndividualRecitationApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  const own = (studentId: string) => ({
    memorization: studyAssignment({ id: `m-${studentId}`, studentId }),
    revision: revisionAssignment({ id: `r-${studentId}`, studentId }),
  });
  const students = [own('student-omar'), own('student-yusuf')];
  return teacherRecitationApi({
    'GET /groups/group-fajr': ok({ ...GROUP_FAJR, learningMode: 'INDIVIDUAL' }),
    [RECITATION]: ok(
      sessionRecitation({
        memorization: sessionMemorization({ scheduled: students.map((item) => item.memorization) }),
        revision: sessionRevision({ scheduled: students.map((item) => item.revision) }),
      }),
    ),
    ...overrides,
  });
}

/* ── Phase 6: evaluations of a session ───────────────────────────────────── */

/** `Evaluation` (scores in the order given). */
export function evaluationOf(
  studentId: string,
  scores: Partial<Record<Evaluation['scores'][number]['category'], number>>,
  overrides: Partial<Evaluation> = {},
): Evaluation {
  return {
    id: `evaluation-${studentId}`,
    sessionId: 'session-fajr',
    schoolId: 'school-1',
    groupId: 'group-fajr',
    studentId,
    occurrenceDate: '2026-12-02',
    scheduledStart: '2026-12-02T16:00:00.000Z',
    scores: Object.entries(scores).map(([category, score]) => ({
      category: category as Evaluation['scores'][number]['category'],
      score: score ?? 0,
      memorizationAssignmentId: category === 'REVISION' ? null : SHARED_SCHEDULED.id,
      revisionAssignmentId: null,
    })),
    note: null,
    recordedAt: '2026-12-02T16:20:00.000Z',
    ...overrides,
  };
}

/**
 * Al Fajr's session ready to evaluate: the shared memorization 78:1–5 was
 * scheduled for it (MEMORIZATION, PERFORMANCE, TAJWEED for everyone), no
 * revision, nobody marked yet, nobody evaluated yet.
 */
export function teacherEvaluationsApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return teacherMemorizationApi({
    'GET /evaluations/sessions/session-fajr': ok({ sessionId: 'session-fajr', evaluations: [] }),
    ...overrides,
  });
}

/* ── Phase 7: exams the Teacher examines ─────────────────────────────────── */

/** `Exam` as an examiner reads it (no title: an exam is named by its date). */
export function assignedExam(overrides: Partial<Exam> & Pick<Exam, 'id'>): Exam {
  return {
    schoolId: 'school-1',
    status: 'STARTED',
    wholeSchool: false,
    groupIds: ['group-fajr', 'group-noor'],
    startAt: '2026-12-02T15:30:00.000Z',
    endAt: '2026-12-02T17:30:00.000Z',
    questionCount: 3,
    maxScore: 10,
    maxTotal: 30,
    examiners: [{ teacherId: 'teacher-1', assignedAt: '2026-11-25T09:00:00.000Z' }],
    createdAt: '2026-11-25T09:00:00.000Z',
    resultsApprovedAt: null,
    ...overrides,
  };
}

export function pendingStudent(
  studentId: string,
  fullName: string,
  groupId = 'group-fajr',
  groupName = 'Al Fajr',
): ExamPendingStudent {
  return { studentId, fullName, groupId, groupName, examinationStatus: 'PENDING' };
}

export const EXAM_NOW = assignedExam({ id: 'exam-now' });
export const EXAM_NEXT = assignedExam({
  id: 'exam-next',
  status: 'SCHEDULED',
  wholeSchool: true,
  groupIds: [],
  startAt: '2026-12-09T15:30:00.000Z',
  endAt: null,
});
/** An exam of the Teacher's other school: not listed at school-1. */
export const EXAM_OTHER_SCHOOL = assignedExam({ id: 'exam-other', schoolId: 'school-2' });

export const EXAM_GROUPS: ExamPendingGroup[] = [
  { groupId: 'group-fajr', groupName: 'Al Fajr', total: 3, pending: 2 },
  { groupId: 'group-noor', groupName: 'Al Noor', total: 1, pending: 0 },
];

/** The examiner's exams at school-1 and the open one's groups and pending students. */
export function teacherExamsApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return teacherDashboardApi({
    'GET /exams/assigned': pageOf([EXAM_NEXT, EXAM_OTHER_SCHOOL, EXAM_NOW]),
    'GET /exams/exam-now': ok(EXAM_NOW),
    'GET /exams/exam-next': ok(EXAM_NEXT),
    'GET /exams/exam-now/groups': ok(EXAM_GROUPS),
    'GET /exams/exam-now/groups/group-fajr/students': pageOf([
      pendingStudent('student-omar', 'Omar Ahmed Mohamed'),
      pendingStudent('student-yusuf', 'Yusuf Karim Saleh'),
    ]),
    'GET /exams/exam-now/groups/group-noor/students': pageOf([]),
    ...overrides,
  });
}

/* ── The Mushaf (Quran structure) ────────────────────────────────────────── */

/**
 * An-Naba (78, 40 ayahs) laid out on pages 582 and 583: ayahs 1–30 start on
 * 582, the rest on 583. The texts are stand-ins: the tests check what the
 * reader does with the API's data, not the Quran text itself.
 */
export function nabaAyah(number: number): QuranAyah {
  const page = number <= 30 ? 582 : 583;
  return {
    globalPosition: 5672 + number,
    surah: 78,
    ayah: number,
    text: `نص النبأ ${number}`,
    firstPage: page,
    firstLine: 1,
    lastPage: page,
    lastLine: 1,
    juz: 30,
    quarter: 233,
    hizb: 59,
    startsRubMarker: number === 1,
  };
}

export const NABA_AYAHS = Array.from({ length: 40 }, (_, index) => nabaAyah(index + 1));

export const PAGE_582: QuranPage = {
  page: 582,
  lineCount: 3,
  firstAyah: { surah: 78, ayah: 1, globalPosition: 5673 },
  lastAyah: { surah: 78, ayah: 30, globalPosition: 5702 },
  lines: [
    {
      globalLine: 1,
      page: 582,
      line: 1,
      kind: 'SURAH_HEADER',
      surah: 78,
      firstAyah: null,
      lastAyah: null,
    },
    {
      globalLine: 2,
      page: 582,
      line: 2,
      kind: 'BASMALA',
      surah: 78,
      firstAyah: null,
      lastAyah: null,
    },
    {
      globalLine: 3,
      page: 582,
      line: 3,
      kind: 'TEXT',
      surah: null,
      firstAyah: { surah: 78, ayah: 1, globalPosition: 5673 },
      lastAyah: { surah: 78, ayah: 30, globalPosition: 5702 },
    },
  ],
};

/**
 * Single-ayah, page and quarter reads of the Quran structure, and the two
 * selection endpoints (`/memorization/ayahs`, `/revision/ayahs`), answered with
 * An-Naba wherever they are asked to start (block 57 holds An-Naba).
 */
export function quranStructureMocks(): Parameters<typeof mockApi>[0] {
  const block = pageOf(NABA_AYAHS, { page: 57, pageSize: 100, total: 6236 });
  return {
    'GET /quran/surahs/78/ayahs/1': ok(nabaAyah(1)),
    'GET /quran/surahs/78/ayahs/7': ok(nabaAyah(7)),
    'GET /quran/pages/582': ok(PAGE_582),
    'GET /quran/quarters': ok([
      { quarter: 233, hizb: 59, start: { surah: 78, ayah: 1, globalPosition: 5673 } },
      { quarter: 234, hizb: 59, start: { surah: 78, ayah: 31, globalPosition: 5703 } },
    ]),
    'GET /memorization/ayahs': block,
    'GET /revision/ayahs': block,
  };
}

/** The Quran structure endpoints the Mushaf reads, on top of the dashboard's. */
export function teacherMushafApi(
  overrides: Parameters<typeof mockApi>[0] = {},
): Parameters<typeof mockApi>[0] {
  return teacherDashboardApi({
    'GET /quran/surahs/78/ayahs': pageOf(NABA_AYAHS, { pageSize: 100 }),
    'GET /quran/surahs/1/ayahs': pageOf(
      [{ ...nabaAyah(1), surah: 1, ayah: 1, globalPosition: 1, text: 'بسملة ١' }],
      { pageSize: 100 },
    ),
    'GET /quran/juz': ok([
      {
        juz: 30,
        start: { surah: 78, ayah: 1, globalPosition: 5673 },
        verification: 'SURAH_START_NO_MARKER',
      },
    ]),
    'GET /quran/quarters': ok([
      { quarter: 233, hizb: 59, start: { surah: 78, ayah: 1, globalPosition: 5673 } },
      { quarter: 234, hizb: 59, start: { surah: 78, ayah: 31, globalPosition: 5703 } },
    ]),
    'GET /quran/pages/582': ok(PAGE_582),
    'GET /quran/dataset': ok({
      editionCode: 'MADINAH_MUSHAF_HAFS_604',
      source: {
        provider: 'King Fahd Complex',
        name: 'Uthmanic Hafs text',
        version: '2.0',
        url: null,
        license: null,
        retrievedOn: null,
        files: [],
        attributions: [],
      },
      counts: {
        surahs: 114,
        ayahs: 6236,
        pages: 604,
        lines: 9046,
        quarters: 240,
        quarterMarks: 240,
      },
    }),
    ...overrides,
  });
}
