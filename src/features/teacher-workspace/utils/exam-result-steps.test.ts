import { describe, expect, it } from 'vitest';

import {
  finishSteps,
  goToStep,
  isReview,
  nextStep,
  previousStep,
  questionProblems,
  questionState,
  setCounter,
  setScore,
  startResultSteps,
  type ResultSteps,
} from './exam-result-steps';

const MAX = 10;

/** Fills a question and goes on. */
const answer = (steps: ResultSteps, score: string) =>
  nextStep(setScore(steps, steps.step, score), MAX);

describe('recording a result question by question', () => {
  it('starts empty on the first question, counters at 0', () => {
    const steps = startResultSteps('student-1', 3);
    expect(steps.step).toBe(0);
    expect(steps.reached).toBe(0);
    expect(steps.scores).toEqual(['', '', '']);
    expect(steps.counts[2]).toEqual({ hiddenErrors: '0', clearErrors: '0', prompts: '0' });
    expect(isReview(steps)).toBe(false);
  });

  it('goes to the next question only when this one is valid', () => {
    let steps = startResultSteps('student-1', 3);
    steps = nextStep(steps, MAX);
    expect(steps.step).toBe(0);
    expect(questionProblems(steps, 0, MAX).score).toBe('required');
    expect(questionState(steps, 0, MAX)).toBe('current');

    steps = nextStep(setScore(steps, 0, '11'), MAX);
    expect(steps.step).toBe(0);
    expect(questionProblems(steps, 0, MAX).score).toBe('invalid');

    steps = nextStep(setCounter(setScore(steps, 0, '8'), 0, 'prompts', 'x'), MAX);
    expect(steps.step).toBe(0);
    expect(questionProblems(steps, 0, MAX).counters).toEqual(['prompts']);

    steps = nextStep(setCounter(steps, 0, 'prompts', '1001'), MAX);
    expect(steps.step).toBe(0);
    expect(questionProblems(steps, 0, MAX).counters).toEqual(['prompts']);

    steps = nextStep(setCounter(steps, 0, 'prompts', '٢'), MAX);
    expect(steps.step).toBe(1);
    expect(steps.reached).toBe(1);
    expect(questionState(steps, 0, MAX)).toBe('done');
    expect(questionState(steps, 2, MAX)).toBe('upcoming');
  });

  it('ends on the review after the last question', () => {
    let steps = startResultSteps('student-1', 2);
    steps = answer(steps, '8');
    steps = answer(steps, '9,5');
    expect(isReview(steps)).toBe(true);
    expect(steps.reached).toBe(2);
    expect(nextStep(steps, MAX)).toBe(steps);
  });

  it('comes back without checking, and keeps what is typed', () => {
    let steps = answer(startResultSteps('student-1', 3), '8');
    steps = setScore(steps, 1, '4');
    steps = previousStep(steps);
    expect(steps.step).toBe(0);
    expect(steps.scores).toEqual(['8', '4', '']);
    expect(previousStep(steps)).toBe(steps);
  });

  it('opens only the steps already reached, and shows the problems of a question left forward', () => {
    let steps = answer(answer(startResultSteps('student-1', 3), '8'), '9');
    expect(goToStep(steps, 0).step).toBe(0);
    steps = goToStep(steps, 0);
    expect(goToStep(steps, 3)).toBe(steps);

    steps = goToStep(setScore(steps, 0, ''), 2);
    expect(steps.step).toBe(2);
    expect(questionState(steps, 0, MAX)).toBe('problem');
  });

  it('saves every question at once, or opens the first one to fix', () => {
    // Arabic-Indic digits and the Arabic decimal separator are read as typed.
    let steps = answer(answer(startResultSteps('student-1', 2), '8'), '٩٫٥');
    steps = setCounter(steps, 0, 'hiddenErrors', '2');
    expect(finishSteps(steps, MAX)).toEqual({
      result: {
        scores: [8, 9.5],
        errors: [
          { hiddenErrors: 2, clearErrors: 0, prompts: 0 },
          { hiddenErrors: 0, clearErrors: 0, prompts: 0 },
        ],
      },
    });

    const broken = setScore(setScore(steps, 1, ''), 0, '12');
    const finished = finishSteps(broken, MAX);
    expect('steps' in finished && finished.steps.step).toBe(0);
    expect('steps' in finished && [...finished.steps.checked].sort()).toEqual([0, 1]);
  });
});
