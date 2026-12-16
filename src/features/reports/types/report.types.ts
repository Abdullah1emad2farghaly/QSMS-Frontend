/*
 * Report contracts (Swagger 0.73.0, tag "Reports"). Every report is DATA ONLY:
 * counts and, for evaluations, per-category means the API computed. Nothing
 * here is derived by the frontend except shares of a documented total.
 */

export type PeriodKind = 'THIS_MONTH' | 'LAST_MONTH' | 'ACROSS_TIME' | 'CUSTOM';
export const PERIOD_KINDS: readonly PeriodKind[] = [
  'THIS_MONTH',
  'LAST_MONTH',
  'ACROSS_TIME',
  'CUSTOM',
];

/** The period the API actually covered (dates are null for ACROSS_TIME). */
export interface ReportPeriod {
  kind: PeriodKind;
  startDate: string | null;
  endDate: string | null;
}

interface ReportBase<TType extends string> {
  type: TType;
  period: ReportPeriod;
  /** When the report was produced (UTC). */
  generatedAt: string;
}

export interface AttendanceCounts {
  present: number;
  absent: number;
  total: number;
}

export interface FulfilmentCounts {
  records: number;
  fulfilled: number;
  notFulfilled: number;
  unscheduled: number;
}

export type ScoreCategory = 'MEMORIZATION' | 'REVISION' | 'PERFORMANCE' | 'TAJWEED';
export const SCORE_CATEGORIES: readonly ScoreCategory[] = [
  'MEMORIZATION',
  'REVISION',
  'PERFORMANCE',
  'TAJWEED',
];

/** How many scores exist and their mean (0.00–10.00); `average` is null when there is no score. */
export interface CategoryScore {
  count: number;
  average: number | null;
}

export interface EvaluationFigures {
  evaluations: number;
  scores: Record<ScoreCategory, CategoryScore>;
}

export interface ExamCounts {
  examined: number;
  absent: number;
  total: number;
}

/* ---------- Aggregated reports ---------- */

export interface PaymentCounts {
  paid: number;
  unpaid: number;
  waived: number;
  /** paid + unpaid + waived. */
  subscriptions: number;
  paymentsRecorded: number;
  paymentsReversed: number;
}

export interface PaymentRow extends PaymentCounts {
  schoolId: string;
  schoolName: string | null;
  /** Billing month `YYYY-MM`. */
  month: string;
}

/** `GET /reports/payment`: every row at once (no pagination in the contract). */
export interface PaymentReport extends ReportBase<'PAYMENT'> {
  rows: PaymentRow[];
  totals: PaymentCounts;
}

export interface AttendanceRow extends AttendanceCounts {
  subjectType: 'STUDENT' | 'TEACHER';
  subjectId: string;
  subjectName: string | null;
  schoolId: string;
  schoolName: string | null;
  groupId: string;
  groupName: string | null;
}

/** `GET /reports/attendance`: every row at once (no pagination in the contract). */
export interface AttendanceReport extends ReportBase<'ATTENDANCE'> {
  rows: AttendanceRow[];
  totals: { students: AttendanceCounts; teachers: AttendanceCounts };
}

export interface FulfilmentRow extends FulfilmentCounts {
  studentId: string;
  studentName: string | null;
  schoolId: string;
  schoolName: string | null;
  groupId: string;
  groupName: string | null;
}

/** `GET /reports/memorization` and `/reports/revision`: a page of rows, totals over every row. */
export interface FulfilmentReport extends ReportBase<'MEMORIZATION' | 'REVISION'> {
  rows: FulfilmentRow[];
  totals: FulfilmentCounts;
}

export interface EvaluationRow extends EvaluationFigures {
  studentId: string;
  studentName: string | null;
  schoolId: string;
  schoolName: string | null;
  groupId: string;
  groupName: string | null;
}

/** `GET /reports/evaluation`: a page of rows, totals over every row. */
export interface EvaluationReport extends ReportBase<'EVALUATION'> {
  rows: EvaluationRow[];
  totals: EvaluationFigures;
}

/* ---------- Detailed reports ---------- */

interface PerGroup {
  groupId: string;
  groupName: string | null;
}

export interface ExamResultRow {
  examId: string;
  /** `YYYY-MM-DD` */
  examDate: string;
  startAt: string;
  groupId: string;
  groupName: string | null;
  outcome: 'EXAMINED' | 'ABSENT';
  questionCount: number;
  maxScorePerQuestion: number;
  scores: (number | null)[];
  /** null for ABSENT. */
  total: number | null;
  maxTotal: number;
}

/** A range as the per-session report gives it (0.91.0): computed by the API, never recalculated. */
export interface SessionRange {
  /** The unit the Teacher defined the range in. */
  unit: 'AYAHS' | 'SURAHS' | 'PAGES' | 'QUARTERS' | 'LINES';
  first: { surah: number; ayah: number };
  last: { surah: number; ayah: number };
  segments: { surah: number; firstAyah: number; lastAyah: number }[];
  ayahCount: number;
}

/** Memorization or revision in one session: what was ASSIGNED, and what was RECITED (each record). */
export interface SessionStudyPart {
  assigned: { assignmentId: string; range: SessionRange }[];
  recited: {
    recordId: string;
    assignmentId: string | null;
    range: SessionRange;
    /** true = exactly the assignment; false = a different range; null = nothing was assigned. */
    matchesAssignment: boolean | null;
  }[];
}

/** One session of the student, oldest first (`GET /reports/student/sessions`). */
export interface StudentSessionRow {
  sessionId: string;
  /** The business date (Africa/Cairo). */
  date: string;
  scheduledStart: string;
  scheduledEnd: string;
  sessionStatus: 'COMPLETED' | 'IN_PROGRESS';
  groupId: string;
  groupName: string | null;
  /** The Teacher who acted in it (the substitute when one was assigned). */
  teacherId: string;
  teacherName: string | null;
  /** null: no attendance was recorded for the student. */
  attendance: 'PRESENT' | 'ABSENT' | null;
  memorization: SessionStudyPart;
  revision: SessionStudyPart;
  /**
   * The stored scores (a category the student did not have is null) and the
   * Teacher's note; null when not evaluated (for a Teacher, also when another
   * Teacher recorded it).
   */
  evaluation: { scores: Record<ScoreCategory, number | null>; note: string | null } | null;
}

/**
 * The per-session STUDENT report (0.91.0): ONE student, ONE row per session
 * (COMPLETED and IN_PROGRESS) from MAX(join date, period start). Data only:
 * nothing is summed, averaged or ranked. The JSON is paged by session; the
 * files hold every session.
 */
export interface StudentSessionsReport extends ReportBase<'STUDENT_SESSIONS'> {
  student: StudentReport['student'];
  effectiveStartDate: string | null;
  rows: StudentSessionRow[];
}

export interface StudentReport extends ReportBase<'STUDENT'> {
  student: {
    id: string;
    name: string | null;
    schoolId: string;
    schoolName: string | null;
    joinDate: string;
  };
  effectiveStartDate: string | null;
  sections: {
    attendance: { rows: (PerGroup & AttendanceCounts)[]; totals: AttendanceCounts };
    memorization: { rows: (PerGroup & FulfilmentCounts)[]; totals: FulfilmentCounts };
    revision: { rows: (PerGroup & FulfilmentCounts)[]; totals: FulfilmentCounts };
    evaluations: { rows: (PerGroup & EvaluationFigures)[]; totals: EvaluationFigures };
    /** Counts cover every exam; `rows` is the requested page. */
    examResults: { counts: ExamCounts; rows: ExamResultRow[] };
    /** Organization and School Managers only. */
    subscriptions?: {
      statusAsOf: string;
      rows: { month: string; status: 'PAID' | 'UNPAID' | 'WAIVED' }[];
      totals: { paid: number; unpaid: number; waived: number; total: number };
    };
    groupHistory: { rows: (PerGroup & { from: string; to: string | null; current: boolean })[] };
  };
}

export interface GroupStudentFigures {
  attendance: AttendanceCounts;
  memorization: FulfilmentCounts;
  revision: FulfilmentCounts;
  evaluations: EvaluationFigures;
  exams: ExamCounts;
}

export interface GroupReport extends ReportBase<'GROUP'> {
  group: {
    id: string;
    name: string;
    schoolId: string;
    schoolName: string | null;
    learningMode: string;
    status: string;
    teacherName: string | null;
  };
  /** A page of the roster. */
  students: (GroupStudentFigures & {
    studentId: string;
    name: string;
    effectiveStartDate: string;
  })[];
  /** Over the complete roster. */
  totals: GroupStudentFigures & { students: number };
  /** Managers only. */
  teacherAttendance?: AttendanceCounts;
}

export interface TeacherGroupStint extends GroupStudentFigures {
  groupId: string;
  groupName: string;
  schoolId: string;
  schoolName: string | null;
  learningMode: string;
  taughtFrom: string;
  taughtTo: string;
  stillTeaching: boolean;
  teacherAttendance: AttendanceCounts;
  /** Roster size for the stint. */
  students: number;
}

export interface TeacherReport extends ReportBase<'TEACHER'> {
  teacher: { id: string; name: string; schools: { id: string; name: string | null }[] };
  /** A page of the teaching stints. */
  groups: TeacherGroupStint[];
}

/* ---------- Selectors (not reports) ---------- */

/** `ReportSelectorGroup` (`GET /reports/schools/{schoolId}/groups`). */
export interface SelectorGroup {
  id: string;
  schoolId: string;
  name: string;
  status: 'ACTIVE' | 'ARCHIVED';
  teacherId: string | null;
  teacherName: string | null;
  studentsCount: number;
}

/** `ReportSelectorStudent` (`GET /reports/schools/{schoolId}/students`). */
export interface SelectorStudent {
  id: string;
  schoolId: string;
  fullName: string;
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
  joinDate: string;
  currentGroupId: string | null;
  currentGroupName: string | null;
}

/** `Teacher` (`GET /teachers/organizations/{organizationId}`), the fields the picker reads. */
export interface OrganizationTeacher {
  id: string;
  name: string;
  phone: string;
  schoolIds: string[];
}

/** `ParentListReport.rows[]` (0.74.0): one Parent, with links and children INSIDE the scope only. */
export interface ParentListRow {
  parentId: string;
  name: string | null;
  /** The login phone (E.164). */
  phone: string | null;
  schools: { schoolId: string; schoolName: string | null }[];
  children: { studentId: string; name: string; schoolId: string; schoolName: string | null }[];
  childrenCount: number;
}

/** `ParentListReport` (0.74.0): no period, the current links; `totals.parents` counts every Parent of the scope. */
export interface ParentListReport {
  type: 'PARENT_LIST';
  generatedAt: string;
  rows: ParentListRow[];
  totals: { parents: number };
}

/** `ParentReport`: one Parent; `childReports` are the complete STUDENT reports of the children of the requested page. */
export interface ParentReport extends ReportBase<'PARENT'> {
  parent: { id: string; name: string; children: { id: string; name: string | null }[] };
  childReports: StudentReport[];
}
