/**
 * Types mirroring the Swagger "Attendance", "Memorization", "Revision" and
 * "Evaluations" contracts (API 0.82.0), School Manager view. Field names,
 * enums and nullability follow Swagger.
 */

// ---------------------------------------------------------------- attendance

export type AttendanceStatus = 'PRESENT' | 'ABSENT';
export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = ['PRESENT', 'ABSENT'];

export type AttendanceActorRole = 'TEACHER' | 'SCHOOL_MANAGER' | 'SYSTEM';

/** `AttendanceRecord`: one subject (a student or the session's Teacher) in one session. */
export interface AttendanceRecord {
  id: string;
  sessionId: string;
  schoolId: string;
  groupId: string;
  subjectType: 'STUDENT' | 'TEACHER';
  /** The Student id, or the Teacher id. */
  subjectId: string;
  status: AttendanceStatus;
  /** The session's calendar date (Africa/Cairo). */
  occurrenceDate: string;
  /** The session's scheduled start (UTC). */
  scheduledStart: string;
  /** The user who made the first marking. */
  recordedBy: string;
  recordedByRole: AttendanceActorRole;
  recordedAt: string;
  /** The user who last changed the status (the same as recordedBy until a correction). */
  updatedBy: string;
  updatedByRole: AttendanceActorRole;
  updatedAt: string;
}

/** `SessionAttendance`: only subjects with a record; a student without one is UNMARKED. */
export interface SessionAttendance {
  sessionId: string;
  /** Always the record of the group's OWN Teacher, also while a substitute covers the session. */
  teacher: AttendanceRecord | null;
  students: AttendanceRecord[];
  /** 0.82.0: the substitute Teacher assigned to this session, or null. */
  substituteTeacherId: string | null;
}

/**
 * `SessionSubstituteChange`: the answer of `POST /attendance/sessions/{id}/substitute`
 * (the group's Teacher is recorded ABSENT) and of `…/substitute/remove` (recorded PRESENT).
 */
export interface SessionSubstituteChange {
  sessionId: string;
  /** The group's own Teacher. */
  groupTeacherId: string;
  /** The substitute now; null after a removal. */
  substituteTeacherId: string | null;
  groupTeacherAttendance: AttendanceRecord;
}

/** Bodies of the substitute operations; the reason (≤ 500) is optional and kept in the history. */
export interface AssignSubstituteRequest {
  teacherId: string;
  reason: string | null;
}

/** RECORDED: first marking. CORRECTED: status changed (reason kept). UNCHANGED: same status sent. */
export type AttendanceOutcome = 'RECORDED' | 'CORRECTED' | 'UNCHANGED';

/** `AttendanceBatchResult` */
export interface AttendanceBatchResult {
  sessionId: string;
  results: { subjectId: string; outcome: AttendanceOutcome; record: AttendanceRecord }[];
}

/**
 * Body of `PUT /attendance/sessions/{id}/teacher` and
 * `PUT /attendance/sessions/{id}/students/{studentId}`. `reason` is required
 * (non-empty, ≤ 500) only when an existing record changes status.
 */
export interface AttendanceMarkRequest {
  status: AttendanceStatus;
  reason?: string;
}

export const MAX_ATTENDANCE_REASON_LENGTH = 500;

// ---------------------------------------------------------------- Quran ranges

export interface QuranPoint {
  surah: number;
  ayah: number;
}

export type RangeUnit = 'SURAHS' | 'AYAHS' | 'QUARTERS' | 'PAGES' | 'LINES';
export type RangeDirection = 'FORWARD' | 'BACKWARD';

/** A range as the Quran Range Engine calculated it (the ayahs covered). */
export interface QuranRange {
  request: {
    start: { surah: number; ayah: number | null };
    unit: RangeUnit;
    amount: number;
    direction: RangeDirection;
  };
  first: QuranPoint;
  last: QuranPoint;
  /** The ayahs covered, per surah, in Quran order. */
  segments: { surah: number; firstAyah: number; lastAyah: number }[];
  ayahCount: number;
}

/** A revision range also keeps the input exactly as the Teacher entered it. */
export interface RevisionRange extends QuranRange {
  input: {
    form: 'START_UNIT_AMOUNT' | 'FROM_SURAH_TO_SURAH';
    unit?: 'AYAHS' | 'PAGES' | 'QUARTERS' | 'SURAHS';
    surah?: number | null;
    start?: number;
    amount?: number;
    direction?: RangeDirection;
    fromSurah?: number;
    toSurah?: number;
  };
}

// ---------------------------------------------------------------- memorization & revision

/** Memorization or revision: the two share their shapes (only the range differs). */
export type StudyKind = 'memorization' | 'revision';
export const STUDY_KINDS: readonly StudyKind[] = ['memorization', 'revision'];

/** `MemorizationAssignment` / `RevisionAssignment` */
export interface StudyAssignment<R extends QuranRange = QuranRange> {
  id: string;
  schoolId: string;
  groupId: string;
  /** null = the ONE shared assignment of a GROUP-mode group; otherwise one per student. */
  studentId: string | null;
  /** The session during which the Teacher defined it, for the group's NEXT session. */
  definedInSessionId: string;
  definedByUserId: string;
  range: R;
  /** CANCELLED assignments are kept. */
  status: 'ACTIVE' | 'CANCELLED';
  createdAt: string;
  updatedAt: string;
}

/** `MemorizationRecord` / `RevisionRecord` */
export interface StudyRecord<R extends QuranRange = QuranRange> {
  id: string;
  sessionId: string;
  schoolId: string;
  groupId: string;
  studentId: string;
  /** The scheduled assignment it was evaluated against; null when nothing was scheduled. */
  assignmentId: string | null;
  range: R;
  /** true: exactly the assigned range; false: a different range; null: nothing scheduled. */
  matchesAssignment: boolean | null;
  recordedBy: string;
  recordedAt: string;
  updatedBy: string;
  updatedAt: string;
}

/** `SessionMemorization` / `SessionRevision` */
export interface SessionStudy<R extends QuranRange = QuranRange> {
  sessionId: string;
  /** Assignments scheduled for this session; empty = nothing scheduled. */
  scheduled: StudyAssignment<R>[];
  /** Assignments defined during this session for the next one (cancelled ones included). */
  defined: StudyAssignment<R>[];
  records: StudyRecord<R>[];
}

/**
 * `SessionRecitation` (`GET /recitation/sessions/{id}`): a session's
 * memorization and revision in one answer, each exactly as its own module
 * gives it.
 */
export interface SessionRecitation {
  sessionId: string;
  memorization: SessionStudy;
  revision: SessionStudy<RevisionRange>;
}

// ---------------------------------------------------------------- evaluations

export type EvaluationCategory = 'MEMORIZATION' | 'REVISION' | 'PERFORMANCE' | 'TAJWEED';
export const EVALUATION_CATEGORIES: readonly EvaluationCategory[] = [
  'MEMORIZATION',
  'REVISION',
  'PERFORMANCE',
  'TAJWEED',
];

export interface EvaluationScore {
  category: EvaluationCategory;
  /** 0.00 to 10.00. */
  score: number;
  memorizationAssignmentId: string | null;
  revisionAssignmentId: string | null;
  memorizationAssignment?: StudyAssignment;
  revisionAssignment?: StudyAssignment<RevisionRange>;
}

/** `Evaluation`: current scores and the one optional note; no previous values exist. */
export interface Evaluation {
  id: string;
  sessionId: string;
  schoolId: string;
  groupId: string;
  studentId: string;
  occurrenceDate: string;
  scheduledStart: string;
  scores: EvaluationScore[];
  note: string | null;
  recordedAt: string;
}

/** `SessionEvaluations`: only students with an evaluation. */
export interface SessionEvaluations {
  sessionId: string;
  evaluations: Evaluation[];
}

export const MAX_SCORE = 10;

// ---------------------------------------------------------------- a student's history

/** Every student history endpoint sorts by `scheduledStart` only. */
export type HistorySort = '-scheduledStart' | 'scheduledStart';
export const HISTORY_SORTS: readonly HistorySort[] = ['-scheduledStart', 'scheduledStart'];

export interface HistoryParams {
  page: number;
  pageSize: number;
  sort: HistorySort;
}
