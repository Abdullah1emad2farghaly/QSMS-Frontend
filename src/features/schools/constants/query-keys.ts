import type { SchoolListParams } from '../types/school.types';

/**
 * Every key starts with the ACTIVE organization id, so schools of two
 * organizations can never share a cache entry (switching also clears the cache).
 */
export const schoolKeys = {
  all: (organizationId: string) => ['schools', organizationId] as const,
  lists: (organizationId: string) => ['schools', organizationId, 'list'] as const,
  list: (organizationId: string, params: SchoolListParams) =>
    ['schools', organizationId, 'list', params] as const,
  detail: (organizationId: string, schoolId: string) =>
    ['schools', organizationId, 'detail', schoolId] as const,
  manager: (organizationId: string, schoolId: string) =>
    ['schools', organizationId, 'detail', schoolId, 'manager'] as const,
  managerHistory: (organizationId: string, schoolId: string) =>
    ['schools', organizationId, 'detail', schoolId, 'manager-history'] as const,
};

/**
 * Keys of the School Manager area. Every key starts with the session's ACTIVE
 * school id, so data of two schools never share a cache entry (switching also
 * clears the whole cache).
 */
export const activeSchoolKeys = {
  all: (schoolId: string) => ['active-school', schoolId] as const,
  dashboard: (schoolId: string) => ['active-school', schoolId, 'dashboard'] as const,
  /** `GET /schools/{id}` of the active school (its address is the address of its Parents). */
  detail: (schoolId: string) => ['active-school', schoolId, 'detail'] as const,
};
