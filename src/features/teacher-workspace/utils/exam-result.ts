/**
 * An examiner's view of an exam as plain data: when results can be recorded,
 * the order of the assigned exams, and how a result's scores and counters are
 * read (the checks per question are in `exam-result-steps.ts`). The API stays
 * the judge (Module 30).
 */
import type { Exam, ExamStatus } from '@/features/exams';
import { toAsciiDigits } from '@/features/auth';
import { hasErrorCode } from '@/lib/axios';

import { parseBoundedScore, roundScore } from './score';

/**
 * Results are recorded only while the exam is STARTED (before its end);
 * a SCHEDULED exam has not started; COMPLETED (or later) is closed.
 */
export type ExamRecording = 'notStarted' | 'open' | 'closed';

export function examRecording(status: ExamStatus): ExamRecording {
  if (status === 'STARTED') return 'open';
  if (status === 'DRAFT' || status === 'SCHEDULED') return 'notStarted';
  return 'closed';
}

const RANK: Record<ExamStatus, number> = {
  STARTED: 0,
  SCHEDULED: 1,
  DRAFT: 1,
  COMPLETED: 2,
  ENDED: 3,
  CANCELLED: 3,
};

/** In progress first; then the next to start, soonest first; then completed, latest first. */
export function orderAssignedExams(exams: readonly Exam[]): Exam[] {
  return [...exams].sort((a, b) => {
    const rank = RANK[a.status] - RANK[b.status];
    if (rank !== 0) return rank;
    const time = Date.parse(a.startAt) - Date.parse(b.startAt);
    return RANK[a.status] >= 2 ? -time : time;
  });
}

/** Why a question's score cannot be sent: missing, or not from 0 to the maximum. */
export type ExamScoreError = 'required' | 'invalid';

/** The highest value the API accepts for a counter (`EXAM_INVALID_ERROR_COUNTS`). */
export const MAX_ERROR_COUNT = 1000;

/** The tajweed counters of one question as typed (0.83.0): hidden errors, clear errors, prompts. */
export interface ErrorCountTexts {
  hiddenErrors: string;
  clearErrors: string;
  prompts: string;
}

export const ERROR_COUNTERS = ['hiddenErrors', 'clearErrors', 'prompts'] as const;
export type ErrorCounter = (typeof ERROR_COUNTERS)[number];

export const emptyErrorCounts = (): ErrorCountTexts => ({
  hiddenErrors: '0',
  clearErrors: '0',
  prompts: '0',
});

/** A whole number from 0 to 1000 typed as text (Arabic-Indic digits accepted), or null. */
export function parseErrorCount(text: string): number | null {
  const value = toAsciiDigits(text.trim());
  if (!/^\d{1,4}$/.test(value)) return null;
  const count = Number(value);
  return count <= MAX_ERROR_COUNT ? count : null;
}

/**
 * The total of the scores typed so far, as the API will compute it (each
 * rounded to two decimals, then summed); invalid or empty ones count as 0.
 * Shown while typing only: the API keeps the total.
 */
export function provisionalTotal(texts: readonly string[], maxScore: number): number {
  return roundScore(
    texts.reduce((sum, text) => {
      const score = parseBoundedScore(text, maxScore);
      return score === null ? sum : sum + roundScore(score);
    }, 0),
  );
}

/**
 * An exam the examiner can no longer open: unknown, malformed id, or refused
 * (`ACCESS_DENIED`: not, or no longer, an assigned examiner; an ENDED exam).
 */
export function isExamUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'ACCESS_DENIED', 'EXAM_NOT_FOUND', 'VALIDATION_FAILED');
}
