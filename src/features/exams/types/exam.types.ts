/**
 * Types mirroring the Swagger "Exams" contracts (Module 30, API 0.83.0),
 * School Manager view. Field names, enums and nullability follow Swagger.
 */

/**
 * DRAFT → SCHEDULED → STARTED (automatic at the start) → COMPLETED (automatic
 * at the end, or manual when there is no end) → ENDED (manual, final).
 * CANCELLED only from DRAFT or SCHEDULED.
 */
export type ExamStatus = 'DRAFT' | 'SCHEDULED' | 'STARTED' | 'COMPLETED' | 'ENDED' | 'CANCELLED';
export const EXAM_STATUSES: readonly ExamStatus[] = [
  'DRAFT',
  'SCHEDULED',
  'STARTED',
  'COMPLETED',
  'ENDED',
  'CANCELLED',
];

export interface ExamExaminer {
  teacherId: string;
  assignedAt: string;
}

/** `Exam`: configuration, targets and CURRENT examiners. Never a result. */
export interface Exam {
  id: string;
  schoolId: string;
  status: ExamStatus;
  /** true: every student in a group of the school; false: the students of `groupIds`. */
  wholeSchool: boolean;
  /** Empty for a whole-school exam. */
  groupIds: string[];
  /** UTC; entered in Africa/Cairo. */
  startAt: string;
  /** null: the School Manager completes the exam. */
  endAt: string | null;
  questionCount: number;
  /** ONE uniform maximum score for every question. */
  maxScore: number;
  /** questionCount × maxScore, as returned. */
  maxTotal: number;
  examiners: ExamExaminer[];
  createdAt: string;
  /**
   * 0.83.0: when the School Manager approved the results
   * (`POST /exams/{id}/approve-results`); null: not approved yet. Until then a
   * Parent sees no score, only that the child was examined.
   */
  resultsApprovedAt: string | null;
}

export type ExamSort = '-startAt' | 'startAt';
export const EXAM_SORTS: readonly ExamSort[] = ['-startAt', 'startAt'];

export interface ExamListParams {
  page: number;
  pageSize: number;
  sort: ExamSort;
  /** `status` (comma separated); empty means every status. */
  statuses: ExamStatus[];
}

/** `POST /exams` body. */
export interface CreateExamRequest {
  schoolId: string;
  startAt: string;
  endAt: string | null;
  questionCount: number;
  maxScore: number;
  wholeSchool: boolean;
  groupIds: string[];
  examinerTeacherIds: string[];
}

/** `PATCH /exams/{id}` body: only the fields that change. */
export type UpdateExamRequest = Partial<
  Pick<
    CreateExamRequest,
    'startAt' | 'endAt' | 'questionCount' | 'maxScore' | 'wholeSchool' | 'groupIds'
  >
>;

/** `ExamPendingGroup`: a target group with its students still to be examined. */
export interface ExamPendingGroup {
  groupId: string;
  groupName: string;
  total: number;
  pending: number;
}

/** `ExamPendingStudent`: never carries a result. */
export interface ExamPendingStudent {
  studentId: string;
  fullName: string;
  groupId: string;
  groupName: string;
  examinationStatus: 'PENDING';
}

/** Tajweed counters of one question (0.83.0), each a whole number from 0 to 1000. */
export interface ExamErrorCounts {
  /** Hidden errors (لحن خفي). */
  hiddenErrors: number;
  /** Clear errors (لحن جلي). */
  clearErrors: number;
  /** Prompts (استفتاح): how many times the examiner opened for the student. */
  prompts: number;
}

/** A question of a recorded result; the counters are null for a result recorded before 0.83.0. */
export interface ExamQuestionResult {
  /** The question number (1-based). */
  question: number;
  score: number;
  hiddenErrors: number | null;
  clearErrors: number | null;
  prompts: number | null;
}

export interface ExamResult {
  id: string;
  examId: string;
  studentId: string;
  groupId: string;
  /** One score per question, in order. */
  scores: number[];
  total: number;
  maxTotal: number;
  recordedAt: string;
  /** 0.83.0: every question with its score and counters. */
  questions: ExamQuestionResult[];
  /** The counters summed over the questions; null for a result recorded before 0.83.0. */
  errorTotals: ExamErrorCounts | null;
}

/** `ExamResults` (School Manager only). */
export interface ExamResults {
  examId: string;
  status: ExamStatus;
  /** 0.83.0: when the School Manager approved the results; null: not yet. */
  resultsApprovedAt: string | null;
  results: ExamResult[];
  /** Marked ABSENT when the exam COMPLETED: no result and no score. */
  absent: { studentId: string; groupId: string; fullName: string }[];
}

/** `StudentExamOutcome`: recorded results and absences only, newest first. */
export interface StudentExamOutcome {
  exam: {
    id: string;
    schoolId: string;
    status: ExamStatus;
    wholeSchool: boolean;
    startAt: string;
    endAt: string | null;
    /** 0.83.0: whether the School Manager approved the exam's results. */
    resultsApproved: boolean;
    questionCount: number;
    maxScore: number;
  };
  outcome: 'EXAMINED' | 'ABSENT';
  /** 0.83.0: whether the School Manager approved the exam's results. */
  resultApproved: boolean;
  /**
   * null for ABSENT, and for a Parent while the results are not approved (the
   * outcome EXAMINED then only says the child was examined).
   */
  result: {
    scores: number[];
    total: number;
    maxTotal: number;
    recordedAt: string;
    questions: ExamQuestionResult[];
    errorTotals: ExamErrorCounts | null;
  } | null;
}

export const MAX_QUESTION_COUNT = 200;
export const MAX_SCORE_LIMIT = 1000;
/** The exam schedule is entered and shown in the business zone. */
export const EXAM_TIME_ZONE = 'Africa/Cairo';
