/**
 * Types mirroring the Swagger "Exams" contracts (Module 30, API 0.77.2),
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
}

/** `ExamResults` (School Manager only). */
export interface ExamResults {
  examId: string;
  status: ExamStatus;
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
    questionCount: number;
    maxScore: number;
  };
  outcome: 'EXAMINED' | 'ABSENT';
  /** null for ABSENT. */
  result: { scores: number[]; total: number; maxTotal: number; recordedAt: string } | null;
}

export const MAX_QUESTION_COUNT = 200;
export const MAX_SCORE_LIMIT = 1000;
/** The exam schedule is entered and shown in the business zone. */
export const EXAM_TIME_ZONE = 'Africa/Cairo';
