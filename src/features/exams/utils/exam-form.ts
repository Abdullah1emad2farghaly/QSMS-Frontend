import type { ExamFormInput, ExamFormValues } from '../schemas/exam.schema';
import type { CreateExamRequest, Exam, UpdateExamRequest } from '../types/exam.types';
import { isoToWallTime, wallTimeToIso } from './cairo-time';

export const EMPTY_EXAM_FORM: ExamFormInput = {
  startAt: '',
  endAt: '',
  questionCount: '',
  maxScore: '',
  wholeSchool: false,
  groupIds: [],
  examinerTeacherIds: [],
};

/** An exam's current configuration as form values (times in Africa/Cairo). */
export function examToForm(exam: Exam): ExamFormInput {
  return {
    startAt: isoToWallTime(exam.startAt),
    endAt: exam.endAt === null ? '' : isoToWallTime(exam.endAt),
    questionCount: String(exam.questionCount),
    maxScore: String(exam.maxScore),
    wholeSchool: exam.wholeSchool,
    groupIds: [...exam.groupIds],
    examinerTeacherIds: [],
  };
}

function configuration(values: ExamFormValues) {
  return {
    startAt: wallTimeToIso(values.startAt) ?? values.startAt,
    endAt: values.endAt === '' ? null : (wallTimeToIso(values.endAt) ?? values.endAt),
    questionCount: Number(values.questionCount),
    maxScore: Number(values.maxScore),
    wholeSchool: values.wholeSchool,
    // A whole-school exam has no groups.
    groupIds: values.wholeSchool ? [] : values.groupIds,
  };
}

export function toCreateRequest(values: ExamFormValues, schoolId: string): CreateExamRequest {
  return { schoolId, ...configuration(values), examinerTeacherIds: values.examinerTeacherIds };
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/** `PATCH /exams/{id}`: only what changed (an empty object means nothing changed). */
export function toUpdateRequest(values: ExamFormValues, exam: Exam): UpdateExamRequest {
  const next = configuration(values);
  const body: UpdateExamRequest = {};
  if (Date.parse(next.startAt) !== Date.parse(exam.startAt)) body.startAt = next.startAt;
  const endChanged =
    next.endAt === null || exam.endAt === null
      ? next.endAt !== exam.endAt
      : Date.parse(next.endAt) !== Date.parse(exam.endAt);
  if (endChanged) body.endAt = next.endAt;
  if (next.questionCount !== exam.questionCount) body.questionCount = next.questionCount;
  if (next.maxScore !== exam.maxScore) body.maxScore = next.maxScore;
  if (next.wholeSchool !== exam.wholeSchool) body.wholeSchool = next.wholeSchool;
  if (!sameSet(next.groupIds, exam.groupIds)) body.groupIds = next.groupIds;
  return body;
}
