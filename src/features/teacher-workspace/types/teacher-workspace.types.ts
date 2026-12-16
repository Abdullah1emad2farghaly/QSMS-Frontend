/**
 * Types of the Teacher's endpoints (Swagger 0.77.2). Field names and
 * nullability follow Swagger. `Teacher` (`GET /teachers/me`), `ClassSession`
 * (`GET /sessions/…`), `GroupWithSessionState` (`GET /groups/mine`,
 * `GET /groups/{id}`), `GroupMember` (`GroupStudent`, `GET /groups/{id}/students`)
 * and `ScheduleSlot` (`GET /group-schedules/{id}/slots`) are the same schemas the
 * School Manager reads, so their types are reused from their features.
 */
import type {
  AttendanceStatus,
  Evaluation,
  EvaluationCategory,
  QuranRange,
  RangeDirection,
  RangeUnit,
  RevisionRange,
  StudyAssignment,
  StudyRecord,
} from '@/features/academics';
import type { ClassSessionStatus, DayOfWeek, SessionSort } from '@/features/groups';
import type { Gps } from '@/features/public-creation';
import type { StudentStatus } from '@/features/students';

/** `OwnScheduleItem`: one ACTIVE weekly slot of an ACTIVE group the caller teaches. */
export interface OwnScheduleItem {
  /** The slot id. */
  id: string;
  groupId: string;
  groupName: string;
  schoolId: string;
  dayOfWeek: DayOfWeek;
  /** Local wall-clock `HH:MM` (the school's time, no zone). */
  startTime: string;
  endTime: string;
}

/**
 * `StudentTeacherView`: what `GET /students/{id}` answers a TEACHER (the
 * minimal view: no National ID, no Parent reference, no address, no group).
 */
export interface StudentTeacherView {
  id: string;
  schoolId: string;
  fullName: string;
  /** Business date (`YYYY-MM-DD`, Africa/Cairo). */
  joinDate: string;
  status: StudentStatus;
}

/** `GET /groups/{id}/students`: sort by `assignedAt` only. */
export type GroupStudentSort = 'assignedAt' | '-assignedAt';
export const GROUP_STUDENT_SORTS: readonly GroupStudentSort[] = ['assignedAt', '-assignedAt'];

export interface GroupStudentParams {
  page: number;
  pageSize: number;
  sort: GroupStudentSort;
}

/** `GET /sessions/groups/{id}`: sort by `scheduledStart`, optional `filter[status]`. */
export const GROUP_SESSION_SORTS: readonly SessionSort[] = ['-scheduledStart', 'scheduledStart'];

export interface GroupSessionParams {
  page: number;
  pageSize: number;
  sort: SessionSort;
  statuses: ClassSessionStatus[];
}

/** A moment read in the business zone (Africa/Cairo). */
export interface BusinessMoment {
  /** Calendar date `YYYY-MM-DD`. */
  date: string;
  dayOfWeek: DayOfWeek;
  /** Wall-clock `HH:MM`, 24-hour. */
  time: string;
}

/** One record of `POST /attendance/sessions/{id}/students`. `reason` only for a correction (1–500). */
export interface StudentAttendanceWrite {
  studentId: string;
  status: AttendanceStatus;
  reason?: string;
}

/** Body of `POST /attendance/sessions/{id}/students`: ONE GPS reading and 1–200 records, atomic. */
export interface RecordStudentsRequest {
  gps: Gps;
  records: StudentAttendanceWrite[];
}

/** Body of `POST /attendance/sessions/{id}/teacher/check-in`; `reason` only to correct an ABSENT record. */
export interface CheckInRequest {
  gps: Gps;
  reason?: string;
}

/** The API's limit of student records per request. */
export const MAX_ATTENDANCE_RECORDS = 200;

/** The two directions of a range, in the order the forms offer them. */
export const RANGE_DIRECTIONS: readonly RangeDirection[] = ['FORWARD', 'BACKWARD'];

/** Units of a memorization range (Quran Range Engine, Module 22). */
export const MEMORIZATION_UNITS: readonly RangeUnit[] = [
  'AYAHS',
  'PAGES',
  'QUARTERS',
  'LINES',
  'SURAHS',
];

/**
 * A range as the Teacher sends it: a start, a unit, an amount and a
 * direction. The API calculates the ayahs covered (and refuses invalid ranges
 * with `QURAN_RANGE_*`).
 */
export interface RangeRequest {
  /** The form always sends an ayah; an assignment's own request is resent as the API stored it. */
  start: { surah: number; ayah: number | null };
  unit: RangeUnit;
  amount: number;
  direction: RangeDirection;
}

/** One memorization assignment for the next session: `studentId` only for an INDIVIDUAL group. */
export interface DefineAssignmentRequest {
  studentId?: string;
  range: RangeRequest;
}

/** One student's memorization record. */
export interface MemorizationRecordWrite {
  studentId: string;
  range: RangeRequest;
}

/** Body of `PUT /memorization/records/{id}`: ONE GPS reading, the corrected range, an optional reason. */
export interface CorrectMemorizationRequest {
  gps: Gps;
  range: RangeRequest;
  reason?: string;
}

/** `MemorizationCorrectionResult`. */
export interface MemorizationCorrectionResult {
  outcome: 'CORRECTED' | 'UNCHANGED';
  record: StudyRecord<QuranRange>;
}

/** The API's limit of memorization records per request. */
export const MAX_MEMORIZATION_RECORDS = 200;

/** Units of a revision range: LINES is not supported for revision (`REVISION_UNIT_NOT_SUPPORTED`). */
export type RevisionUnit = 'AYAHS' | 'PAGES' | 'QUARTERS' | 'SURAHS';
export const REVISION_UNITS: readonly RevisionUnit[] = ['AYAHS', 'PAGES', 'QUARTERS', 'SURAHS'];

/** The quarters of the Mushaf, as the API documents them for the QUARTERS unit (1–240). */
export const QURAN_QUARTERS = 240;

/**
 * A revision range as the Teacher sends it, in EXACTLY ONE of two forms.
 * A: a start, a unit, an amount and a direction, with `surah` only for AYAHS
 * (`start` is then the ayah inside it; otherwise the page, the quarter or the
 * surah). B: complete surahs from one to another, both included. The API
 * calculates the ayahs covered.
 */
export type RevisionRangeRequest =
  | { unit: 'AYAHS'; surah: number; start: number; amount: number; direction: RangeDirection }
  | {
      unit: Exclude<RevisionUnit, 'AYAHS'>;
      start: number;
      amount: number;
      direction: RangeDirection;
    }
  | { fromSurah: number; toSurah: number };

/** One revision assignment for the next session: `studentId` only for an INDIVIDUAL group. */
export interface DefineRevisionAssignmentRequest {
  studentId?: string;
  range: RevisionRangeRequest;
}

/** One student's revision record. */
export interface RevisionRecordWrite {
  studentId: string;
  range: RevisionRangeRequest;
}

/** Body of `PUT /revision/records/{id}`: ONE GPS reading, the corrected range, an optional reason. */
export interface CorrectRevisionRequest {
  gps: Gps;
  range: RevisionRangeRequest;
  reason?: string;
}

/** `RevisionCorrectionResult`. */
export interface RevisionCorrectionResult {
  outcome: 'CORRECTED' | 'UNCHANGED';
  record: StudyRecord<RevisionRange>;
}

/** The API's limit of revision records per request. */
export const MAX_REVISION_RECORDS = 200;

// ---------------------------------------------------------------- session recitation

/**
 * Body of `POST /recitation/sessions/{id}/records`: ONE GPS reading for the
 * whole request, and memorization and/or revision records (at least one part;
 * an absent or empty part sends nothing). Each part keeps its own module's
 * rules and limit; the whole request is saved or nothing is.
 */
export interface RecordRecitationRequest {
  gps: Gps;
  memorization?: MemorizationRecordWrite[];
  revision?: RevisionRecordWrite[];
}

/** One record created by a batch (`MemorizationBatchResult` / `RevisionBatchResult` results). */
export interface RecordedStudy<R extends QuranRange> {
  studentId: string;
  outcome: 'RECORDED';
  record: StudyRecord<R>;
}

/** One part of `RecitationBatchResult`: the records created, in the order sent. */
export interface StudyBatchResult<R extends QuranRange> {
  sessionId: string;
  results: RecordedStudy<R>[];
}

/** `RecitationBatchResult`: each part's results, or null for a part not sent. */
export interface RecitationBatchResult {
  sessionId: string;
  memorization: StudyBatchResult<QuranRange> | null;
  revision: StudyBatchResult<RevisionRange> | null;
}

/**
 * Body of `POST /recitation/sessions/{id}/assignments` (while the session is
 * IN_PROGRESS): any number of memorization and revision assignments for the
 * next session, at least one in total; all saved or none.
 */
export interface DefineRecitationAssignmentsRequest {
  memorization?: DefineAssignmentRequest[];
  revision?: DefineRevisionAssignmentRequest[];
}

/** `RecitationAssignments`: the new assignments, in the order sent. */
export interface RecitationAssignments {
  sessionId: string;
  memorization: StudyAssignment[];
  revision: StudyAssignment<RevisionRange>[];
}

/** One score of an evaluation write: 0 to 10 (the API rounds to two decimals). */
export interface EvaluationScoreWrite {
  category: EvaluationCategory;
  score: number;
}

/**
 * One student in `POST /evaluations/sessions/{id}/records`. Creating needs
 * exactly the categories available to the student, and may carry the note;
 * modifying sends only the categories that change, and never a note.
 */
export interface EvaluationWrite {
  studentId: string;
  scores: EvaluationScoreWrite[];
  note?: string;
  /**
   * 0.90.0: also record that the student recited the memorization EXACTLY as
   * assigned (the server takes the range from the ACTIVE assignment of the
   * session, `matchesAssignment = true`, same transaction and GPS reading).
   */
  memorizationAsAssigned?: true;
  /** 0.90.0: the same for revision. */
  revisionAsAssigned?: true;
}

/** Body of `POST /evaluations/sessions/{id}/records`: ONE GPS reading and 1–200 students, atomic. */
export interface RecordEvaluationsRequest {
  gps: Gps;
  records: EvaluationWrite[];
}

/** RECORDED: created. UPDATED: scores changed. UNCHANGED: the same scores were sent again. */
export type EvaluationOutcome = 'RECORDED' | 'UPDATED' | 'UNCHANGED';

/**
 * 0.90.0: what became of a recitation asked "as assigned": RECORDED (a new
 * record with the assignment's range) or ALREADY_RECORDED (it was already
 * fulfilled in this session; nothing new). null: not asked.
 */
export type AsAssignedOutcome = 'RECORDED' | 'ALREADY_RECORDED';

/** `EvaluationBatchResult`. */
export interface EvaluationBatchResult {
  sessionId: string;
  results: {
    studentId: string;
    outcome: EvaluationOutcome;
    evaluation: Evaluation;
    memorizationRecord: StudyRecord | null;
    memorizationRecordOutcome: AsAssignedOutcome | null;
    revisionRecord: StudyRecord | null;
    revisionRecordOutcome: AsAssignedOutcome | null;
  }[];
}

/** The API's limit of students per evaluation request. */
export const MAX_EVALUATION_RECORDS = 200;
/** The note's maximum length (saved once, with the evaluation). */
export const MAX_EVALUATION_NOTE_LENGTH = 200;

/**
 * Body of `POST /exams/{id}/results`: ONE student, exactly one score per
 * question in order (0 to the exam's maximum per question), ONE GPS reading.
 */
export interface SubmitExamResultRequest {
  studentId: string;
  /** One score per question, in order; typed by the examiner, never derived from the counters. */
  scores: number[];
  /**
   * 0.83.0, required: one entry per question, in the same order as `scores`:
   * hidden errors (لحن خفي), clear errors (لحن جلي) and prompts (استفتاح), 0–1000 each.
   */
  errors: { hiddenErrors: number; clearErrors: number; prompts: number }[];
  gps: Gps;
}

/** `ExamResultReceipt`: the result itself is never returned to an examiner. */
export interface ExamResultReceipt {
  examId: string;
  studentId: string;
  groupId: string;
}
