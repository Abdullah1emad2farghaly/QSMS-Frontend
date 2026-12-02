import type { StudentListParams } from '../types/student.types';

/**
 * Every key starts with the ACTIVE school id, so students of two schools never
 * share a cache entry (switching also clears the whole cache).
 */
export const studentKeys = {
  all: (schoolId: string) => ['students', schoolId] as const,
  lists: (schoolId: string) => ['students', schoolId, 'list'] as const,
  list: (schoolId: string, params: StudentListParams) =>
    ['students', schoolId, 'list', params] as const,
  /** Every ACTIVE student of the school (pickers). */
  activeEveryone: (schoolId: string) => ['students', schoolId, 'active-everyone'] as const,
  detail: (schoolId: string, studentId: string) =>
    ['students', schoolId, 'detail', studentId] as const,
  history: (schoolId: string, studentId: string) =>
    ['students', schoolId, 'detail', studentId, 'history'] as const,
};
