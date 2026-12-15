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
  /** Every Parent of the school (the pickers of the reports). */
  everyone: (schoolId: string) => ['parents', schoolId, 'everyone'] as const,
  /** The school's Parent with this phone, if any (`search` by phone digits; the student registration). */
  byPhone: (schoolId: string, digits: string) => ['parents', schoolId, 'by-phone', digits] as const,
  detail: (schoolId: string, parentId: string) =>
    ['parents', schoolId, 'detail', parentId] as const,
  children: (schoolId: string, parentId: string) =>
    ['parents', schoolId, 'detail', parentId, 'children'] as const,
};
