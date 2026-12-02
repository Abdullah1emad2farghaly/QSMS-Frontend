import type { ExamListParams } from '../types/exam.types';

/**
 * Every key starts with the ACTIVE school id (switching also clears the whole
 * cache). Everything about one exam sits under its `detail` key.
 */
export const examKeys = {
  all: (schoolId: string) => ['exams', schoolId] as const,
  lists: (schoolId: string) => ['exams', schoolId, 'list'] as const,
  list: (schoolId: string, params: ExamListParams) => ['exams', schoolId, 'list', params] as const,
  detail: (schoolId: string, examId: string) => ['exams', schoolId, 'detail', examId] as const,
  groups: (schoolId: string, examId: string) =>
    ['exams', schoolId, 'detail', examId, 'groups'] as const,
  pending: (schoolId: string, examId: string, groupId: string, page: number) =>
    ['exams', schoolId, 'detail', examId, 'groups', groupId, page] as const,
  results: (schoolId: string, examId: string) =>
    ['exams', schoolId, 'detail', examId, 'results'] as const,
  student: (schoolId: string, studentId: string, page: number, sort: string) =>
    ['exams', schoolId, 'student', studentId, page, sort] as const,
  students: (schoolId: string) => ['exams', schoolId, 'student'] as const,
};
