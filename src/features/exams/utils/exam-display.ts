import type { StatusTone } from '@/components/ui';
import { hasErrorCode } from '@/lib/axios';

import type { Exam, ExamStatus } from '../types/exam.types';

export const EXAM_STATUS_TONE: Record<ExamStatus, StatusTone> = {
  DRAFT: 'neutral',
  SCHEDULED: 'info',
  STARTED: 'success',
  COMPLETED: 'warning',
  ENDED: 'neutral',
  CANCELLED: 'danger',
};

/** The normal path of an exam (CANCELLED leaves it from DRAFT or SCHEDULED). */
export const LIFECYCLE: readonly ExamStatus[] = [
  'DRAFT',
  'SCHEDULED',
  'STARTED',
  'COMPLETED',
  'ENDED',
];

/**
 * What the School Manager may do with an exam in its CURRENT status, exactly
 * as the API documents it. The API still decides (e.g. a start in the past).
 */
export function examActions(exam: Exam) {
  const beforeStart = exam.status === 'DRAFT' || exam.status === 'SCHEDULED';
  return {
    /** `PATCH /exams/{id}`: DRAFT or SCHEDULED. */
    edit: beforeStart,
    /** `DELETE /exams/{id}`: DRAFT or SCHEDULED; separate from cancelling. */
    remove: beforeStart,
    /** `POST …/schedule`: DRAFT only. */
    schedule: exam.status === 'DRAFT',
    /** `POST …/cancel`: DRAFT or SCHEDULED. */
    cancel: beforeStart,
    /** `POST …/complete`: STARTED without an end time. */
    complete: exam.status === 'STARTED' && exam.endAt === null,
    /** `PUT …/end-time`: STARTED only. */
    changeEndTime: exam.status === 'STARTED',
    /** `POST …/end`: COMPLETED only (final). */
    end: exam.status === 'COMPLETED',
    /** Examiners change until ENDED (refused for ENDED and CANCELLED). */
    examiners: exam.status !== 'ENDED' && exam.status !== 'CANCELLED',
  };
}

/**
 * Where the approval of an exam's results stands (0.83.0): `approved` once
 * `resultsApprovedAt` is set; `ready` when the School Manager can approve
 * (COMPLETED or ENDED); `recording` while examiners still record (STARTED);
 * `none` before the start or for a cancelled exam.
 */
export type ResultsApproval = 'approved' | 'ready' | 'recording' | 'none';

export function resultsApproval(exam: Pick<Exam, 'status' | 'resultsApprovedAt'>): ResultsApproval {
  if (exam.resultsApprovedAt !== null) return 'approved';
  if (exam.status === 'COMPLETED' || exam.status === 'ENDED') return 'ready';
  if (exam.status === 'STARTED') return 'recording';
  return 'none';
}

/** Results exist only once the exam has started. */
export const hasResults = (status: ExamStatus) =>
  status === 'STARTED' || status === 'COMPLETED' || status === 'ENDED';

/** A score as returned (two decimals at most). */
export function formatScore(value: number, language: string): string {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(value);
}

export function isExamUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'EXAM_NOT_FOUND', 'ACCESS_DENIED', 'VALIDATION_FAILED');
}

/** Configuration errors, by API code, on the form field they concern. */
export const EXAM_CODE_FIELDS = {
  EXAM_INVALID_START: 'startAt',
  EXAM_START_NOT_IN_FUTURE: 'startAt',
  EXAM_INVALID_END: 'endAt',
  EXAM_INVALID_QUESTION_COUNT: 'questionCount',
  EXAM_INVALID_MAX_SCORE: 'maxScore',
  EXAM_TARGET_REQUIRED: 'groupIds',
  EXAM_INVALID_TARGET: 'groupIds',
  EXAM_EXAMINER_NOT_ELIGIBLE: 'examinerTeacherIds',
} as const;

/** The form fields the API's field errors may name. */
export const EXAM_FORM_FIELDS = [
  'startAt',
  'endAt',
  'questionCount',
  'maxScore',
  'wholeSchool',
  'groupIds',
  'examinerTeacherIds',
] as const;
