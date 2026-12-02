import { hasErrorCode } from '@/lib/axios';

import type { SchoolDashboard } from '../types/school.types';

/**
 * The API's answer when the active school is no longer the caller's to manage
 * (403 `ACCESS_DENIED`) or no longer exists (404 `SCHOOL_NOT_FOUND`).
 * `ACCOUNT_INACTIVE` and 401s end the session globally (auth bridge).
 */
export function isActiveSchoolUnavailable(error: unknown): boolean {
  return hasErrorCode(error, 'ACCESS_DENIED', 'SCHOOL_NOT_FOUND');
}

/** A dashboard is only shown for the school that was asked for: the session's active school. */
export function isDashboardOf(dashboard: SchoolDashboard, schoolId: string): boolean {
  return dashboard.schoolId === schoolId && dashboard.school.id === schoolId;
}
