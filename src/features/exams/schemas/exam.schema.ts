import { z } from 'zod';

import { MAX_QUESTION_COUNT, MAX_SCORE_LIMIT } from '../types/exam.types';

/*
 * Form schemas of the exams feature. Messages are translation keys. Times are
 * `datetime-local` values in Africa/Cairo (converted to UTC when sent). Only
 * what the API documents is checked here; the API decides the rest (e.g. a
 * start in the future is required only to schedule).
 */

const WALL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/;

export const examFormSchema = z
  .object({
    startAt: z.string().regex(WALL, 'exams:validation.startRequired'),
    /** Optional: without it, the School Manager completes the exam. */
    endAt: z.string().refine((value) => value === '' || WALL.test(value), 'exams:validation.time'),
    questionCount: z
      .string()
      .trim()
      .regex(/^\d+$/, 'exams:validation.questionCount')
      .refine((value) => {
        const count = Number(value);
        return count >= 1 && count <= MAX_QUESTION_COUNT;
      }, 'exams:validation.questionCount'),
    maxScore: z
      .string()
      .trim()
      .regex(TWO_DECIMALS, 'exams:validation.maxScore')
      .refine((value) => {
        const score = Number(value);
        return score > 0 && score <= MAX_SCORE_LIMIT;
      }, 'exams:validation.maxScore'),
    wholeSchool: z.boolean(),
    groupIds: z.array(z.string()),
    /** Create only: Teachers of the school. */
    examinerTeacherIds: z.array(z.string()),
  })
  .refine((exam) => exam.wholeSchool || exam.groupIds.length > 0, {
    path: ['groupIds'],
    message: 'exams:validation.targetRequired',
  })
  .refine((exam) => exam.endAt === '' || !WALL.test(exam.startAt) || exam.endAt > exam.startAt, {
    path: ['endAt'],
    message: 'exams:validation.endAfterStart',
  });
export type ExamFormInput = z.input<typeof examFormSchema>;
export type ExamFormValues = z.output<typeof examFormSchema>;

/** A new end time for a STARTED exam (never cleared). */
export const endTimeSchema = z.object({
  endAt: z.string().regex(WALL, 'exams:validation.endRequired'),
});
export type EndTimeInput = z.input<typeof endTimeSchema>;
