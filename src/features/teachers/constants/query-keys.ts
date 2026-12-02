import type { TeacherListParams } from '../types/teacher.types';

/**
 * Every key starts with the ACTIVE school id, so Teachers of two schools never
 * share a cache entry (switching also clears the whole cache).
 */
export const teacherKeys = {
  all: (schoolId: string) => ['teachers', schoolId] as const,
  lists: (schoolId: string) => ['teachers', schoolId, 'list'] as const,
  list: (schoolId: string, params: TeacherListParams) =>
    ['teachers', schoolId, 'list', params] as const,
  /** Every Teacher of the school (pickers). */
  everyone: (schoolId: string) => ['teachers', schoolId, 'everyone'] as const,
  detail: (schoolId: string, teacherId: string) =>
    ['teachers', schoolId, 'detail', teacherId] as const,
  /** The groups of every Teacher (refreshed when a group, its teacher or its students change). */
  allGroups: (schoolId: string) => ['teachers', schoolId, 'groups'] as const,
  /** `GET /groups/teacher/{id}`, kept to the active school. */
  groups: (schoolId: string, teacherId: string) =>
    ['teachers', schoolId, 'groups', teacherId] as const,
};
