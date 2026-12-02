import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth';
import { STALE_TIME } from '@/lib/query';

import { schoolsApi } from '../api/schools.api';
import { activeSchoolKeys } from '../constants/query-keys';

/**
 * The session's active school id: the ONLY school id the School Manager area
 * may send. Read from the backend-confirmed session (never from the URL), so it
 * changes exactly when `switch-entity` succeeds. `null` when the session does
 * not act in a school.
 */
export function useActiveSchoolId(): string | null {
  const { session } = useAuth();
  if (session?.entityKind !== 'SCHOOL' || session.activeEntity?.kind !== 'SCHOOL') return null;
  return session.activeEntity.id;
}

/**
 * `GET /schools/{id}` for the active school (SCHOOL_MANAGER is authorized for
 * its own school). Used where the school's own record matters, e.g. its address,
 * which every Parent registered through it takes.
 */
export function useActiveSchool() {
  const schoolId = useActiveSchoolId();
  return useQuery({
    queryKey: activeSchoolKeys.detail(schoolId ?? 'none'),
    queryFn: () => schoolsApi.get(schoolId ?? ''),
    enabled: schoolId !== null,
    staleTime: STALE_TIME.default,
  });
}
