import type { ParentListParams } from '../types/parent.types';

/**
 * Every key starts with the ACTIVE school id, so Parents of two schools never
 * share a cache entry (switching also clears the whole cache).
 */
export const parentKeys = {
  all: (schoolId: string) => ['parents', schoolId] as const,
  lists: (schoolId: string) => ['parents', schoolId, 'list'] as const,
  list: (schoolId: string, params: ParentListParams) =>
    ['parents', schoolId, 'list', params] as const,
  /** Every Parent of the school (the picker of the student registration). */
  everyone: (schoolId: string) => ['parents', schoolId, 'everyone'] as const,
  detail: (schoolId: string, parentId: string) =>
    ['parents', schoolId, 'detail', parentId] as const,
  children: (schoolId: string, parentId: string) =>
    ['parents', schoolId, 'detail', parentId, 'children'] as const,
};
