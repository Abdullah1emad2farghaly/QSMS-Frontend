/**
 * Recording one student's result question by question, as plain data: the
 * examiner fills a question (its score and its three counters), goes on to the
 * next, may come back to any question already reached, and ends on a review of
 * every question before saving. Nothing is sent before the review's save, which
 * sends every question in ONE request (`POST /exams/{id}/results`).
 */
import {
  emptyErrorCounts,
  ERROR_COUNTERS,
  parseErrorCount,
  type ErrorCounter,
  type ErrorCountTexts,
  type ExamScoreError,
} from './exam-result';
import { parseBoundedScore } from './score';

export interface ResultSteps {
  /** The student being examined: a new student starts a new draft. */
  studentId: string;
  /** The score of every question, as typed. */
  scores: string[];
  /** The counters of every question, as typed (they start at 0). */
  counts: ErrorCountTexts[];
  /** 0 … questionCount − 1: a question; questionCount: the review. */
  step: number;
  /** The furthest step reached: any step up to it can be opened again. */
  reached: number;
  /** The questions whose problems are shown: the examiner tried to leave them. */
  checked: readonly number[];
}

export interface QuestionProblems {
  score: ExamScoreError | null;
  counters: ErrorCounter[];
}

export function startResultSteps(studentId: string, questionCount: number): ResultSteps {
  return {
    studentId,
    scores: Array.from({ length: questionCount }, () => ''),
    counts: Array.from({ length: questionCount }, emptyErrorCounts),
    step: 0,
    reached: 0,
    checked: [],
  };
}

export const questionCountOf = (steps: ResultSteps) => steps.scores.length;
export const isReview = (steps: ResultSteps) => steps.step >= questionCountOf(steps);

/** A score from 0 to the maximum per question, and three whole counters from 0 to 1000. */
export function questionProblems(
  steps: ResultSteps,
  index: number,
  maxScore: number,
): QuestionProblems {
  const text = steps.scores[index] ?? '';
  const score: ExamScoreError | null =
    text.trim() === '' ? 'required' : parseBoundedScore(text, maxScore) === null ? 'invalid' : null;
  const row = steps.counts[index] ?? emptyErrorCounts();
  return {
    score,
    counters: ERROR_COUNTERS.filter((counter) => parseErrorCount(row[counter]) === null),
  };
}

export const hasProblems = (problems: QuestionProblems) =>
  problems.score !== null || problems.counters.length > 0;

/** What a question's marker shows: problems only once the examiner tried to leave it. */
export type QuestionState = 'current' | 'done' | 'problem' | 'upcoming';

export function questionState(steps: ResultSteps, index: number, maxScore: number): QuestionState {
  if (index === steps.step) return 'current';
  if (index > steps.reached) return 'upcoming';
  if (steps.checked.includes(index) && hasProblems(questionProblems(steps, index, maxScore)))
    return 'problem';
  return 'done';
}

const withChecked = (steps: ResultSteps, index: number): readonly number[] =>
  steps.checked.includes(index) ? steps.checked : [...steps.checked, index];

export function setScore(steps: ResultSteps, index: number, text: string): ResultSteps {
  return { ...steps, scores: steps.scores.map((value, i) => (i === index ? text : value)) };
}

export function setCounter(
  steps: ResultSteps,
  index: number,
  counter: ErrorCounter,
  text: string,
): ResultSteps {
  return {
    ...steps,
    counts: steps.counts.map((row, i) => (i === index ? { ...row, [counter]: text } : row)),
  };
}

/**
 * Next: the current question must be complete and valid; otherwise it stays
 * open with its problems shown. After the last question comes the review.
 */
export function nextStep(steps: ResultSteps, maxScore: number): ResultSteps {
  if (isReview(steps)) return steps;
  const checked = withChecked(steps, steps.step);
  if (hasProblems(questionProblems(steps, steps.step, maxScore))) return { ...steps, checked };
  const step = steps.step + 1;
  return { ...steps, checked, step, reached: Math.max(steps.reached, step) };
}

/** Previous: no check, what is typed is kept. */
export function previousStep(steps: ResultSteps): ResultSteps {
  return steps.step === 0 ? steps : { ...steps, step: steps.step - 1 };
}

/**
 * Opens a step already reached (a question, or the review). Leaving a
 * question forward shows its problems, if any.
 */
export function goToStep(steps: ResultSteps, step: number): ResultSteps {
  if (step < 0 || step > steps.reached || step === steps.step) return steps;
  const checked =
    step > steps.step && !isReview(steps) ? withChecked(steps, steps.step) : steps.checked;
  return { ...steps, step, checked };
}

/**
 * The review's save: every question is checked again (a question may have
 * been changed after it was left). The answer is either the values to send,
 * or the steps opened at the first question to fix, with every problem shown.
 */
export function finishSteps(
  steps: ResultSteps,
  maxScore: number,
):
  | {
      result: {
        scores: number[];
        errors: { hiddenErrors: number; clearErrors: number; prompts: number }[];
      };
    }
  | { steps: ResultSteps } {
  const count = questionCountOf(steps);
  const wrong = Array.from({ length: count }, (_, index) => index).filter((index) =>
    hasProblems(questionProblems(steps, index, maxScore)),
  );
  const first = wrong[0];
  if (first !== undefined) {
    return {
      steps: { ...steps, step: first, checked: [...new Set([...steps.checked, ...wrong])] },
    };
  }
  return {
    result: {
      scores: steps.scores.map((text) => parseBoundedScore(text, maxScore) ?? 0),
      errors: steps.counts.map((row) => ({
        hiddenErrors: parseErrorCount(row.hiddenErrors) ?? 0,
        clearErrors: parseErrorCount(row.clearErrors) ?? 0,
        prompts: parseErrorCount(row.prompts) ?? 0,
      })),
    },
  };
}
