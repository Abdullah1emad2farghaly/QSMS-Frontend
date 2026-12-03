/**
 * An examiner's view of an exam as plain data: when results can be recorded,
 * the order of the assigned exams, and the checks a result can pass before it
 * is sent. The API stays the judge (Module 30).
 */
import type { Exam, ExamStatus } from '@/features/exams';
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

export type ExamScoreError = 'required' | 'invalid';

/**
 * Every question needs a score from 0 to the exam's maximum per question.
 * The scores are sent as typed (the API rounds them to two decimals).
 */
export function validateExamScores(
  texts: readonly string[],
  questionCount: number,
  maxScore: number,
): { errors: (ExamScoreError | null)[]; scores: number[] | null } {
  const scores: number[] = [];
  const errors = Array.from({ length: questionCount }, (_, index): ExamScoreError | null => {
    const text = texts[index] ?? '';
    if (text.trim() === '') return 'required';
    const score = parseBoundedScore(text, maxScore);
    if (score === null) return 'invalid';
    scores.push(score);
    return null;
  });
  return { errors, scores: errors.every((error) => error === null) ? scores : null };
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
